import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Nepal payment gateways (Prompt 13) — pure helpers, unit-tested.
 *
 * NON-NEGOTIABLE RULE: a browser redirect is a hint, never proof. An
 * order is marked paid only after a server-to-server status/lookup
 * call to the provider confirms status + amount + reference +
 * transaction id (see evaluateVerifiedPayment). Anyone can type a
 * success URL or replay an old one; decideFromRedirect therefore
 * never returns "paid".
 */
export const GATEWAYS = ["esewa", "khalti", "fonepay"] as const;
export type GatewayId = (typeof GATEWAYS)[number];
export type PaymentMethodId = "cod" | GatewayId;
export const GATEWAY_LABELS: Record<GatewayId, string> = {
  esewa: "eSewa", khalti: "Khalti", fonepay: "Fonepay",
};
/** Unpaid online orders are cancelled + stock restored after this. */
export const PAYMENT_TIMEOUT_MINUTES = 30;

export interface GatewayConfig {
  gateway: GatewayId;
  configured: boolean;
  environment: "sandbox" | "production";
  merchantCode: string;
  secret: string;
  publicKey: string;
  username: string;
  password: string;
}

type Env = Record<string, string | undefined>;
const clean = (v: string | undefined) => (v ?? "").trim();
const envName = (v: string | undefined): "sandbox" | "production" =>
  /^(prod|production|live)$/i.test(clean(v)) ? "production" : "sandbox";

/**
 * A gateway is configured only when its env pair is present; until
 * then it stays hidden at checkout. Fonepay Dynamic QR / status also
 * need the merchant-panel username+password issued at onboarding —
 * without them the hosted web flow is used and status verification
 * fails closed (never marks paid).
 */
export function gatewayConfigs(env: Env): Record<GatewayId, GatewayConfig> {
  const esewaCode = clean(env.ESEWA_MERCHANT_CODE);
  const esewaSecret = clean(env.ESEWA_SECRET);
  const khaltiPublic = clean(env.KHALTI_PUBLIC_KEY);
  const khaltiSecret = clean(env.KHALTI_SECRET_KEY);
  const fonepayCode = clean(env.FONEPAY_MERCHANT_CODE);
  const fonepaySecret = clean(env.FONEPAY_SECRET);
  return {
    esewa: {
      gateway: "esewa", configured: Boolean(esewaCode && esewaSecret),
      environment: envName(env.ESEWA_ENV), merchantCode: esewaCode,
      secret: esewaSecret, publicKey: "", username: "", password: "",
    },
    khalti: {
      gateway: "khalti", configured: Boolean(khaltiPublic && khaltiSecret),
      environment: envName(env.KHALTI_ENV), merchantCode: "",
      secret: khaltiSecret, publicKey: khaltiPublic, username: "", password: "",
    },
    fonepay: {
      gateway: "fonepay", configured: Boolean(fonepayCode && fonepaySecret),
      environment: envName(env.FONEPAY_ENV), merchantCode: fonepayCode,
      secret: fonepaySecret, publicKey: "",
      username: clean(env.FONEPAY_USERNAME),
      password: clean(env.FONEPAY_PASSWORD),
    },
  };
}

export function configuredGateways(env: Env): GatewayId[] {
  const configs = gatewayConfigs(env);
  return GATEWAYS.filter((g) => configs[g].configured);
}

/** Paisa -> rupee string providers expect ("475", "475.50"). */
export function rupees(paisa: number): string {
  const whole = Math.trunc(paisa / 100);
  const rem = Math.abs(paisa % 100);
  return rem === 0 ? String(whole) : `${whole}.${String(rem).padStart(2, "0")}`;
}
export function paisaFromRupees(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

const hmacB64 = (secret: string, message: string) =>
  createHmac("sha256", secret).update(message).digest("base64");
const hmac512Hex = (secret: string, message: string) =>
  createHmac("sha512", secret).update(message).digest("hex");
function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a); const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/* ---------------- eSewa ePay v2 ---------------- */
export const ESEWA_URLS = {
  sandbox: {
    form: "https://rc-epay.esewa.com.np/api/epay/main/v2/form",
    status: "https://rc.esewa.com.np/api/epay/transaction/status/",
  },
  production: {
    form: "https://epay.esewa.com.np/api/epay/main/v2/form",
    status: "https://esewa.com.np/api/epay/transaction/status/",
  },
} as const;

export function esewaFormFields(input: {
  merchantCode: string; secret: string; amountPaisa: number;
  reference: string; successUrl: string; failureUrl: string;
}): Record<string, string> {
  const total = rupees(input.amountPaisa);
  const message =
    `total_amount=${total},transaction_uuid=${input.reference},product_code=${input.merchantCode}`;
  return {
    amount: total, tax_amount: "0", total_amount: total,
    transaction_uuid: input.reference, product_code: input.merchantCode,
    product_service_charge: "0", product_delivery_charge: "0",
    success_url: input.successUrl, failure_url: input.failureUrl,
    signed_field_names: "total_amount,transaction_uuid,product_code",
    signature: hmacB64(input.secret, message),
  };
}

/** Verify the signed Base64 `data` on eSewa's success redirect (hint only). */
export function verifyEsewaRedirectData(
  data: Record<string, unknown>, secret: string,
): boolean {
  const names = String(data.signed_field_names ?? "").split(",").filter(Boolean);
  const signature = String(data.signature ?? "");
  if (!names.length || !signature) return false;
  const message = names.map((n) => `${n}=${String(data[n] ?? "")}`).join(",");
  return safeEqual(hmacB64(secret, message), signature);
}

/* ---------------- Khalti KPG-2 ---------------- */
export const KHALTI_BASE = {
  sandbox: "https://dev.khalti.com/api/v2",
  production: "https://khalti.com/api/v2",
} as const;

export function khaltiInitiateBody(input: {
  amountPaisa: number; reference: string; orderId: string;
  returnUrl: string; websiteUrl: string;
  customerName: string; customerEmail: string; customerPhone: string;
}) {
  return {
    return_url: input.returnUrl,
    website_url: input.websiteUrl,
    amount: input.amountPaisa, // integer paisa
    purchase_order_id: input.reference,
    purchase_order_name: `Pickloo order ${input.orderId}`,
    customer_info: {
      name: input.customerName,
      email: input.customerEmail || undefined,
      phone: input.customerPhone,
    },
  };
}

/* ---------------- Fonepay ---------------- */
export const FONEPAY_URLS = {
  sandbox: {
    hosted: "https://dev-clientapi.fonepay.com/api/merchantRequest",
    merchantApi: "https://dev-merchantapi.fonepay.com/api",
  },
  production: {
    hosted: "https://clientapi.fonepay.com/api/merchantRequest",
    merchantApi: "https://merchantapi.fonepay.com/api",
  },
} as const;

/** MM/DD/YYYY in Asia/Kathmandu, as Fonepay's DT field requires. */
export function fonepayDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kathmandu", month: "2-digit", day: "2-digit", year: "numeric",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("month")}/${get("day")}/${get("year")}`;
}

export function fonepayHostedParams(input: {
  merchantCode: string; secret: string; amountPaisa: number;
  reference: string; returnUrl: string; remarks: string; now?: Date;
}): Record<string, string> {
  const params: Record<string, string> = {
    PID: input.merchantCode, MD: "P", PRN: input.reference,
    AMT: rupees(input.amountPaisa), CRN: "NPR", DT: fonepayDate(input.now),
    R1: input.remarks.slice(0, 160), R2: "N/A", RU: input.returnUrl,
  };
  const message = ["PID","MD","PRN","AMT","CRN","DT","R1","R2","RU"]
    .map((k) => params[k]).join(",");
  params.DV = hmac512Hex(input.secret, message);
  return params;
}

/** Verify DV on Fonepay's browser return (hint only, status API decides). */
export function verifyFonepayReturn(
  params: Record<string, string>, secret: string,
): boolean {
  const message = ["PRN","PID","PS","RC","UID","BC","INI","P_AMT","R_AMT"]
    .map((k) => params[k] ?? "").join(",");
  return Boolean(params.DV) &&
    safeEqual(hmac512Hex(secret, message), params.DV.toLowerCase());
}

export function fonepayQrBody(input: {
  merchantCode: string; secret: string; amountPaisa: number;
  reference: string; remarks: string;
}) {
  const amount = rupees(input.amountPaisa);
  const remarks1 = input.remarks.slice(0, 160);
  const remarks2 = "N/A";
  return {
    amount, prn: input.reference, merchantCode: input.merchantCode,
    remarks1, remarks2,
    dataValidation: hmac512Hex(input.secret,
      `${amount},${input.reference},${input.merchantCode},${remarks1},${remarks2}`),
  };
}

export function fonepayStatusBody(input: {
  merchantCode: string; secret: string; reference: string;
}) {
  return {
    prn: input.reference, merchantCode: input.merchantCode,
    dataValidation: hmac512Hex(input.secret,
      `${input.reference},${input.merchantCode}`),
  };
}

/* ---------------- Verification decision ---------------- */
export interface ProviderResult {
  /** Normalised: complete | pending | failed | cancelled | expired | unknown */
  status: string;
  amountPaisa: number | null;
  /** Our reference as echoed by the provider, when it echoes one. */
  reference: string;
  /** Provider transaction id (eSewa ref_id, Khalti transaction_id, Fonepay traceId). */
  providerReference: string;
  raw: unknown;
}
export type PaymentDecision =
  | { outcome: "paid"; reason: string }
  | { outcome: "pending" | "failed" | "rejected"; reason: string };

/** A redirect alone NEVER pays an order, whatever its parameters claim. */
export function decideFromRedirect(): PaymentDecision {
  return { outcome: "pending", reason: "Redirect is a hint only — awaiting server-to-server verification." };
}

/**
 * The only path to "paid": provider status complete AND amount AND
 * reference match the attempt. Any mismatch is rejected outright.
 */
export function evaluateVerifiedPayment(input: {
  expectedAmountPaisa: number;
  expectedReference: string;
  result: ProviderResult;
}): PaymentDecision {
  const { result } = input;
  if (result.reference && result.reference !== input.expectedReference)
    return { outcome: "rejected", reason: "Provider reference does not match this payment attempt." };
  if (result.status === "complete") {
    if (result.amountPaisa === null)
      return { outcome: "rejected", reason: "Provider did not report an amount." };
    if (result.amountPaisa !== input.expectedAmountPaisa)
      return { outcome: "rejected", reason: `Amount mismatch: expected ${input.expectedAmountPaisa} paisa, provider reported ${result.amountPaisa} paisa.` };
    if (!result.providerReference)
      return { outcome: "rejected", reason: "Provider did not report a transaction id." };
    return { outcome: "paid", reason: "Verified server-to-server with the provider." };
  }
  if (["failed", "cancelled", "expired"].includes(result.status))
    return { outcome: "failed", reason: `Provider reported ${result.status}.` };
  return { outcome: "pending", reason: `Provider reported ${result.status || "unknown"} — not final.` };
}

export function isAttemptExpired(createdAt: Date, now = new Date()): boolean {
  return now.getTime() - createdAt.getTime() > PAYMENT_TIMEOUT_MINUTES * 60_000;
}

const SECRET_KEYS = /secret|password|token|signature|authorization|key/i;
/** Raw provider payloads are stored for audit with secrets stripped. */
export function redactRaw(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactRaw);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => [k, SECRET_KEYS.test(k) ? "[redacted]" : redactRaw(v)]));
  }
  return value;
}
