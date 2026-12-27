import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import {
  configuredGateways, decideFromRedirect, esewaFormFields,
  evaluateVerifiedPayment, fonepayHostedParams, fonepayQrBody,
  fonepayStatusBody, gatewayConfigs, isAttemptExpired, khaltiInitiateBody,
  redactRaw, verifyEsewaRedirectData, verifyFonepayReturn,
} from "@/lib/payments";
import { fetchProviderResult } from "@/lib/server/payments";

const read = (p: string) => readFileSync(p, "utf8");
const attempt = { our_reference: "PKLABC123", provider_reference: "pidx-1", amount_paisa: 47500 };
const jsonFetch = (body: unknown, ok = true) =>
  (async () => ({ ok, json: async () => body })) as never;

describe("gateway config / hidden at checkout", () => {
  it("no env pair = not configured, hidden", () => {
    expect(configuredGateways({})).toEqual([]);
    expect(configuredGateways({ ESEWA_MERCHANT_CODE: "EPAYTEST" })).toEqual([]);
    expect(configuredGateways({ KHALTI_SECRET_KEY: "x" })).toEqual([]);
  });
  it("env pairs configure each gateway; env selects sandbox/production", () => {
    const env = {
      ESEWA_MERCHANT_CODE: "EPAYTEST", ESEWA_SECRET: "s", ESEWA_ENV: "sandbox",
      KHALTI_PUBLIC_KEY: "pk", KHALTI_SECRET_KEY: "sk", KHALTI_ENV: "production",
      FONEPAY_MERCHANT_CODE: "NBQM", FONEPAY_SECRET: "fs",
    };
    expect(configuredGateways(env)).toEqual(["esewa", "khalti", "fonepay"]);
    expect(gatewayConfigs(env).khalti.environment).toBe("production");
    expect(gatewayConfigs(env).esewa.environment).toBe("sandbox");
  });
  it("checkout only offers configured gateways; health lists names only", () => {
    const checkout = read("src/app/checkout/page.tsx");
    expect(checkout).toContain('gateways.includes(method.id)');
    expect(read("src/app/api/health/route.ts")).toContain("paymentGateways");
    expect(read("src/app/api/orders/route.ts")).toContain("paymentGatewayNames().includes(method)");
  });
});

describe("redirect is never proof", () => {
  it("forged success redirect does not mark paid", () => {
    expect(decideFromRedirect().outcome).toBe("pending");
    const route = read("src/app/api/payments/[gateway]/return/route.ts");
    expect(route).toContain("verifyAttempt");
    expect(route).not.toContain('searchParams.get("status")');
  });
  it("provider pending/unknown never pays", () => {
    for (const status of ["pending", "unknown", ""]) {
      expect(evaluateVerifiedPayment({
        expectedAmountPaisa: 47500, expectedReference: "PKLABC123",
        result: { status, amountPaisa: 47500, reference: "PKLABC123", providerReference: "t1", raw: {} },
      }).outcome).toBe("pending");
    }
  });
});

describe("verified callback decision", () => {
  const complete = { status: "complete", amountPaisa: 47500, reference: "PKLABC123", providerReference: "txn-9", raw: {} };
  it("verified complete + amount + reference + txn = paid", () => {
    expect(evaluateVerifiedPayment({
      expectedAmountPaisa: 47500, expectedReference: "PKLABC123", result: complete,
    }).outcome).toBe("paid");
  });
  it("amount mismatch is rejected", () => {
    expect(evaluateVerifiedPayment({
      expectedAmountPaisa: 47500, expectedReference: "PKLABC123",
      result: { ...complete, amountPaisa: 100 },
    }).outcome).toBe("rejected");
  });
  it("reference mismatch / missing txn is rejected", () => {
    expect(evaluateVerifiedPayment({
      expectedAmountPaisa: 47500, expectedReference: "PKLABC123",
      result: { ...complete, reference: "OTHER" },
    }).outcome).toBe("rejected");
    expect(evaluateVerifiedPayment({
      expectedAmountPaisa: 47500, expectedReference: "PKLABC123",
      result: { ...complete, providerReference: "" },
    }).outcome).toBe("rejected");
  });
  it("duplicate callback cannot double-pay or double-deduct (structure)", () => {
    const server = read("src/lib/server/payments.ts");
    expect(server).toContain('attempt.status === "verified"');
    expect(server).toContain("already_paid");
    expect(server).toContain("ON CONFLICT (attempt_id)");
    expect(server).toContain("FOR UPDATE");
    // Stock deducts only at order creation; verification never touches stock.
    expect(server).not.toContain("recordSaleDeduction");
    expect(read("src/lib/server/db.ts")).toContain("payments_attempt_idx");
  });
});

describe("provider signing + status parsing (mocked HTTP)", () => {
  it("eSewa form is HMAC-SHA256 signed; redirect data verifies", () => {
    const fields = esewaFormFields({
      merchantCode: "EPAYTEST", secret: "test-secret", amountPaisa: 47500,
      reference: "PKLABC123", successUrl: "https://x/s", failureUrl: "https://x/f",
    });
    expect(fields.total_amount).toBe("475");
    expect(fields.signed_field_names).toBe("total_amount,transaction_uuid,product_code");
    expect(fields.signature.length).toBeGreaterThan(20);
    const data = {
      transaction_code: "000A", status: "COMPLETE", total_amount: "475.0",
      transaction_uuid: "PKLABC123", product_code: "EPAYTEST",
      signed_field_names: "transaction_code,status,total_amount,transaction_uuid,product_code",
      signature: "",
    };
    // Sign like eSewa would, then verify; tampering breaks it.
    const msg = data.signed_field_names.split(",")
      .map((n) => `${n}=${(data as Record<string, string>)[n]}`).join(",");
    data.signature = createHmac("sha256", "test-secret").update(msg).digest("base64");
    expect(verifyEsewaRedirectData(data, "test-secret")).toBe(true);
    expect(verifyEsewaRedirectData({ ...data, total_amount: "1" }, "test-secret")).toBe(false);
  });
  it("eSewa status API COMPLETE parses to a payable result", async () => {
    const config = gatewayConfigs({ ESEWA_MERCHANT_CODE: "EPAYTEST", ESEWA_SECRET: "s" }).esewa;
    const result = await fetchProviderResult(config, attempt, jsonFetch({
      status: "COMPLETE", total_amount: 475, transaction_uuid: "PKLABC123", ref_id: "REF1",
    }));
    expect(evaluateVerifiedPayment({
      expectedAmountPaisa: 47500, expectedReference: "PKLABC123", result,
    }).outcome).toBe("paid");
  });
  it("Khalti initiate body is paisa; lookup Completed pays, mismatch rejects", async () => {
    const body = khaltiInitiateBody({
      amountPaisa: 47500, reference: "PKLABC123", orderId: "PKL-1",
      returnUrl: "https://x/r", websiteUrl: "https://x",
      customerName: "A", customerEmail: "", customerPhone: "98",
    });
    expect(body.amount).toBe(47500);
    const config = gatewayConfigs({ KHALTI_PUBLIC_KEY: "pk", KHALTI_SECRET_KEY: "sk" }).khalti;
    const ok = await fetchProviderResult(config, attempt, jsonFetch({
      status: "Completed", total_amount: 47500, transaction_id: "ktx1", pidx: "pidx-1",
    }));
    expect(evaluateVerifiedPayment({
      expectedAmountPaisa: 47500, expectedReference: "PKLABC123", result: ok,
    }).outcome).toBe("paid");
    const bad = await fetchProviderResult(config, attempt, jsonFetch({
      status: "Completed", total_amount: 100, transaction_id: "ktx1",
    }));
    expect(evaluateVerifiedPayment({
      expectedAmountPaisa: 47500, expectedReference: "PKLABC123", result: bad,
    }).outcome).toBe("rejected");
  });
  it("Fonepay hosted DV + QR/status HMAC-SHA512; return DV verifies", async () => {
    const params = fonepayHostedParams({
      merchantCode: "NBQM", secret: "fs", amountPaisa: 47500,
      reference: "PKLABC123", returnUrl: "https://x/r", remarks: "Pickloo",
      now: new Date("2026-12-28T00:00:00Z"),
    });
    expect(params.AMT).toBe("475");
    expect(params.DV).toMatch(/^[0-9a-f]{128}$/);
    expect(fonepayQrBody({ merchantCode: "NBQM", secret: "fs", amountPaisa: 47500, reference: "PKLABC123", remarks: "Pickloo" }).dataValidation)
      .toMatch(/^[0-9a-f]{128}$/);
    expect(fonepayStatusBody({ merchantCode: "NBQM", secret: "fs", reference: "PKLABC123" }).dataValidation)
      .toMatch(/^[0-9a-f]{128}$/);
    const ret: Record<string, string> = {
      PRN: "PKLABC123", PID: "NBQM", PS: "true", RC: "successful",
      UID: "u1", BC: "bank", INI: "98", P_AMT: "475", R_AMT: "475", DV: "",
    };
    ret.DV = createHmac("sha512", "fs")
      .update(["PRN","PID","PS","RC","UID","BC","INI","P_AMT","R_AMT"].map((k) => ret[k]).join(","))
      .digest("hex");
    expect(verifyFonepayReturn(ret, "fs")).toBe(true);
    expect(verifyFonepayReturn({ ...ret, P_AMT: "1" }, "fs")).toBe(false);
    // No merchant username/password = verification fails closed.
    const config = gatewayConfigs({ FONEPAY_MERCHANT_CODE: "NBQM", FONEPAY_SECRET: "fs" }).fonepay;
    const result = await fetchProviderResult(config, attempt, jsonFetch({ paymentStatus: "success" }));
    expect(result.status).toBe("unknown");
  });
});

describe("expiry, redaction, refunds", () => {
  it("attempt expires after the defined timeout", () => {
    const old = new Date(Date.now() - 31 * 60_000);
    expect(isAttemptExpired(old)).toBe(true);
    expect(isAttemptExpired(new Date())).toBe(false);
    const server = read("src/lib/server/payments.ts");
    expect(server).toContain("sweepExpiredPayments");
    expect(server).toContain("restoreOrderStock");
  });
  it("raw payloads are redacted before storage", () => {
    expect(redactRaw({ secret: "x", signature: "y", status: "COMPLETE" }))
      .toEqual({ secret: "[redacted]", signature: "[redacted]", status: "COMPLETE" });
  });
  it("gateway refund needs provider ref unless manual", () => {
    const admin = read("src/lib/server/admin-resources.ts");
    expect(admin).toContain("providerReference");
    expect(admin).toContain("isManual");
    expect(read("src/lib/server/db.ts")).toContain("is_manual");
  });
});
