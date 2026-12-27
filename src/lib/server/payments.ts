import { randomBytes } from "node:crypto";
import { query, withTransaction } from "./db";
import { SITE } from "@/lib/site";
import { restoreOrderStock, notifyLowStockAlerts } from "./stock";
import {
  ESEWA_URLS, FONEPAY_URLS, KHALTI_BASE, PAYMENT_TIMEOUT_MINUTES,
  configuredGateways, esewaFormFields, evaluateVerifiedPayment,
  fonepayHostedParams, fonepayQrBody, fonepayStatusBody, gatewayConfigs,
  khaltiInitiateBody, paisaFromRupees, redactRaw,
  type GatewayConfig, type GatewayId, type ProviderResult,
} from "@/lib/payments";
import type { RealOrder } from "@/lib/orders-shared";

/**
 * Server payment orchestration (Prompt 13). Redirects never mark an
 * order paid: verifyAttempt() calls the provider status/lookup API
 * server-to-server and only a complete + amount/reference/txn match
 * moves the order to paid, exactly once (attempt + order rows locked,
 * payments.attempt_id unique). COD is untouched.
 */
export const paymentGatewayNames = () => configuredGateways(process.env);
const configFor = (g: GatewayId): GatewayConfig => gatewayConfigs(process.env)[g];
type FetchFn = typeof fetch;

export interface PaymentAction {
  attemptId: string;
  gateway: GatewayId;
  type: "form" | "redirect" | "qr";
  action?: string;
  fields?: Record<string, string>;
  url?: string;
  qrData?: string;
  websocketUrl?: string;
}

const newReference = () => `PKL${randomBytes(8).toString("hex").toUpperCase()}`; // 19 chars, Fonepay PRN-safe
const returnUrl = (g: GatewayId, attemptId: string) =>
  `${SITE.url}/api/payments/${g}/return?attempt=${attemptId}`;

async function insertAttempt(order: RealOrder, gateway: GatewayId) {
  const reference = newReference();
  const [row] = await query(
    `INSERT INTO payment_attempts (order_id, gateway, amount_paisa, our_reference, status)
     VALUES ($1,$2,$3,$4,'initiated') RETURNING *`,
    [order.id, gateway, order.totalPaisa, reference]);
  return row as { id: string; our_reference: string };
}

async function updateAttempt(id: string, patch: {
  status?: string; providerReference?: string; raw?: unknown;
}) {
  await query(
    `UPDATE payment_attempts SET
       status = COALESCE($2, status),
       provider_reference = COALESCE($3, provider_reference),
       raw_response = COALESCE($4::jsonb, raw_response),
       updated_at = now()
     WHERE id = $1`,
    [id, patch.status ?? null, patch.providerReference ?? null,
     patch.raw === undefined ? null : JSON.stringify(redactRaw(patch.raw))]);
}

/** Create an attempt row and start the provider flow. Throws with a
 *  customer-safe message when the provider cannot be started; the
 *  order stays payment_pending and the customer can retry. */
export async function initiatePayment(
  order: RealOrder, gateway: GatewayId, fetchFn: FetchFn = fetch,
): Promise<PaymentAction> {
  const config = configFor(gateway);
  if (!config.configured)
    throw new Error(`${gateway} is not available right now. Please choose Cash on Delivery.`);
  const attempt = await insertAttempt(order, gateway);
  const reference = attempt.our_reference;
  try {
    if (gateway === "esewa") {
      const fields = esewaFormFields({
        merchantCode: config.merchantCode, secret: config.secret,
        amountPaisa: order.totalPaisa, reference,
        successUrl: returnUrl(gateway, attempt.id),
        failureUrl: returnUrl(gateway, attempt.id),
      });
      await updateAttempt(attempt.id, { status: "pending" });
      return { attemptId: attempt.id, gateway, type: "form",
        action: ESEWA_URLS[config.environment].form, fields };
    }
    if (gateway === "khalti") {
      const res = await fetchFn(`${KHALTI_BASE[config.environment]}/epayment/initiate/`, {
        method: "POST",
        headers: { Authorization: `Key ${config.secret}`, "Content-Type": "application/json" },
        body: JSON.stringify(khaltiInitiateBody({
          amountPaisa: order.totalPaisa, reference, orderId: order.id,
          returnUrl: returnUrl(gateway, attempt.id), websiteUrl: SITE.url,
          customerName: order.customerName, customerEmail: order.email,
          customerPhone: order.phone,
        })),
      });
      const body = await res.json().catch(() => ({})) as Record<string, unknown>;
      if (!res.ok || !body.payment_url || !body.pidx)
        throw new Error("Khalti could not start the payment. Please retry or choose Cash on Delivery.");
      await updateAttempt(attempt.id, {
        status: "pending", providerReference: String(body.pidx), raw: body });
      return { attemptId: attempt.id, gateway, type: "redirect",
        url: String(body.payment_url) };
    }
    // Fonepay: Dynamic QR when merchant-panel credentials exist,
    // otherwise the signed hosted web redirect.
    if (config.username && config.password) {
      const res = await fetchFn(
        `${FONEPAY_URLS[config.environment].merchantApi}/merchant/merchantDetailsForThirdParty/thirdPartyDynamicQrDownload`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Basic ${Buffer.from(`${config.username}:${config.password}`).toString("base64")}`,
          },
          body: JSON.stringify(fonepayQrBody({
            merchantCode: config.merchantCode, secret: config.secret,
            amountPaisa: order.totalPaisa, reference,
            remarks: `Pickloo order ${order.id}`,
          })),
        });
      const body = await res.json().catch(() => ({})) as Record<string, unknown>;
      const qrData = String(body.qrMessage ?? body.qrCode ?? body.qr_code ?? "");
      if (!res.ok || !qrData)
        throw new Error("Fonepay could not create the QR. Please retry or choose Cash on Delivery.");
      await updateAttempt(attempt.id, { status: "pending", raw: body });
      return { attemptId: attempt.id, gateway, type: "qr", qrData,
        websocketUrl: String(body.thirdpartyQrWebSocketUrl ?? "") || undefined };
    }
    const params = fonepayHostedParams({
      merchantCode: config.merchantCode, secret: config.secret,
      amountPaisa: order.totalPaisa, reference,
      returnUrl: returnUrl(gateway, attempt.id),
      remarks: `Pickloo order ${order.id}`,
    });
    await updateAttempt(attempt.id, { status: "pending" });
    const url = `${FONEPAY_URLS[config.environment].hosted}?${new URLSearchParams(params)}`;
    return { attemptId: attempt.id, gateway, type: "redirect", url };
  } catch (err) {
    await updateAttempt(attempt.id, {
      status: "failed",
      raw: { error: err instanceof Error ? err.message : "initiate failed" },
    }).catch(() => undefined);
    throw err;
  }
}

/* ------- Provider status calls (the only source of truth) ------- */
export async function fetchProviderResult(
  config: GatewayConfig,
  attempt: { our_reference: string; provider_reference: string; amount_paisa: number },
  fetchFn: FetchFn = fetch,
): Promise<ProviderResult> {
  if (config.gateway === "esewa") {
    const url = new URL(ESEWA_URLS[config.environment].status);
    url.search = new URLSearchParams({
      product_code: config.merchantCode,
      total_amount: String(attempt.amount_paisa / 100),
      transaction_uuid: attempt.our_reference,
    }).toString();
    const res = await fetchFn(url.toString());
    const body = await res.json().catch(() => ({})) as Record<string, unknown>;
    const status = String(body.status ?? "").toUpperCase();
    return {
      status: status === "COMPLETE" ? "complete"
        : status === "CANCELED" || status === "CANCELLED" ? "cancelled"
        : status === "NOT_FOUND" || status === "PENDING" || status === "AMBIGUOUS" ? "pending"
        : "unknown",
      amountPaisa: paisaFromRupees(body.total_amount),
      reference: String(body.transaction_uuid ?? ""),
      providerReference: String(body.ref_id ?? ""),
      raw: body,
    };
  }
  if (config.gateway === "khalti") {
    if (!attempt.provider_reference)
      return { status: "unknown", amountPaisa: null, reference: "",
        providerReference: "", raw: { error: "no pidx stored" } };
    const res = await fetchFn(`${KHALTI_BASE[config.environment]}/epayment/lookup/`, {
      method: "POST",
      headers: { Authorization: `Key ${config.secret}`, "Content-Type": "application/json" },
      body: JSON.stringify({ pidx: attempt.provider_reference }),
    });
    const body = await res.json().catch(() => ({})) as Record<string, unknown>;
    const status = String(body.status ?? "");
    return {
      status: status === "Completed" ? "complete"
        : status === "Pending" || status === "Initiated" ? "pending"
        : status === "Expired" ? "expired"
        : /cancel/i.test(status) ? "cancelled"
        : status ? "failed" : "unknown",
      amountPaisa: typeof body.total_amount === "number" ? body.total_amount : null,
      // Lookup echoes no purchase_order_id; the stored pidx binds it.
      reference: attempt.our_reference,
      providerReference: String(body.transaction_id ?? ""),
      raw: body,
    };
  }
  // Fonepay status query — fails closed without merchant credentials.
  if (!config.username || !config.password)
    return { status: "unknown", amountPaisa: null, reference: "",
      providerReference: "",
      raw: { error: "FONEPAY_USERNAME/FONEPAY_PASSWORD not configured — cannot verify" } };
  const res = await fetchFn(
    `${FONEPAY_URLS[config.environment].merchantApi}/merchant/merchantDetailsForThirdParty/thirdPartyDynamicQrGetStatus`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${Buffer.from(`${config.username}:${config.password}`).toString("base64")}`,
      },
      body: JSON.stringify(fonepayStatusBody({
        merchantCode: config.merchantCode, secret: config.secret,
        reference: attempt.our_reference,
      })),
    });
  const body = await res.json().catch(() => ({})) as Record<string, unknown>;
  const status = String(body.paymentStatus ?? body.status ?? "").toLowerCase();
  return {
    status: status === "success" || status === "successful" ? "complete"
      : status === "pending" || status === "initiated" ? "pending"
      : status ? "failed" : "unknown",
    amountPaisa: paisaFromRupees(body.amount ?? body.requestedAmount ?? body.totalAmount),
    reference: String(body.prn ?? attempt.our_reference),
    providerReference: String(body.traceId ?? body.trace_id ?? body.transactionId ?? ""),
    raw: body,
  };
}

export interface VerifyOutcome {
  outcome: "paid" | "pending" | "failed" | "rejected" | "already_paid";
  orderId: string;
  reason: string;
}

/**
 * Verify one attempt server-to-server and apply the decision exactly
 * once. Duplicate callbacks / replays see the verified state and do
 * nothing again — no second payment row, no second stock change
 * (stock only ever deducts at order creation, restores on cancel).
 */
export async function verifyAttempt(
  attemptId: string, fetchFn: FetchFn = fetch,
): Promise<VerifyOutcome> {
  const [attempt] = await query(
    "SELECT * FROM payment_attempts WHERE id = $1", [attemptId]);
  if (!attempt) throw new Error("Payment attempt not found");
  if (attempt.status === "verified")
    return { outcome: "already_paid", orderId: attempt.order_id,
      reason: "Already verified — duplicate callback ignored." };
  const config = configFor(attempt.gateway as GatewayId);
  if (!config.configured)
    return { outcome: "pending", orderId: attempt.order_id,
      reason: "Gateway is not configured; cannot verify." };
  const result = await fetchProviderResult(config, attempt as never, fetchFn);
  const decision = evaluateVerifiedPayment({
    expectedAmountPaisa: attempt.amount_paisa,
    expectedReference: attempt.our_reference,
    result,
  });
  await withTransaction(async (client) => {
    const { rows } = await client.query(
      "SELECT * FROM payment_attempts WHERE id = $1 FOR UPDATE", [attemptId]);
    const locked = rows[0];
    if (!locked || locked.status === "verified") return; // replay race
    await client.query(
      `UPDATE payment_attempts SET status = $2, provider_reference = $3,
         raw_response = $4::jsonb, verified_at = CASE WHEN $2 = 'verified' THEN now() ELSE verified_at END,
         updated_at = now() WHERE id = $1`,
      [attemptId,
       decision.outcome === "paid" ? "verified" : decision.outcome,
       result.providerReference || locked.provider_reference || "",
       JSON.stringify(redactRaw(result.raw))]);
    if (decision.outcome === "paid") {
      await client.query(
        `UPDATE orders SET payment_status = 'paid', payment_method = $2,
           updated_at = now() WHERE id = $1 AND payment_status <> 'paid'`,
        [locked.order_id, locked.gateway]);
      await client.query(
        `INSERT INTO payments (order_id, method, amount_paisa, status, reference, actor, attempt_id)
         VALUES ($1,$2,$3,'paid',$4,'gateway-verification',$5)
         ON CONFLICT (attempt_id) WHERE attempt_id IS NOT NULL DO NOTHING`,
        [locked.order_id, locked.gateway, locked.amount_paisa,
         result.providerReference, attemptId]);
      await client.query(
        "INSERT INTO order_status_history (order_id, status, note) VALUES ($1,'pending',$2)",
        [locked.order_id,
         `Payment verified via ${locked.gateway} (txn ${result.providerReference})`]);
    } else if (decision.outcome === "failed") {
      await client.query(
        `UPDATE orders SET payment_status = 'failed', updated_at = now()
         WHERE id = $1 AND payment_status = 'payment_pending'`,
        [locked.order_id]);
    }
  });
  return { outcome: decision.outcome, orderId: attempt.order_id, reason: decision.reason };
}

/**
 * Lazy expiry sweep (no cron dependency): online orders still
 * payment_pending/failed after PAYMENT_TIMEOUT_MINUTES are cancelled
 * and stock restored exactly once. A verified payment always wins —
 * the order row is locked and re-checked inside the transaction.
 */
export async function sweepExpiredPayments(): Promise<number> {
  const stale = await query(
    `SELECT id FROM orders
      WHERE payment_method IN ('esewa','khalti','fonepay')
        AND payment_status IN ('payment_pending','failed')
        AND status = 'pending'
        AND created_at < now() - ($1 || ' minutes')::interval
      LIMIT 50`,
    [String(PAYMENT_TIMEOUT_MINUTES)]).catch(() => []);
  let cancelled = 0;
  for (const row of stale) {
    const alerts = await withTransaction(async (client) => {
      const { rows } = await client.query(
        "SELECT status, payment_status FROM orders WHERE id = $1 FOR UPDATE", [row.id]);
      if (!rows[0] || rows[0].status !== "pending" ||
          !["payment_pending", "failed"].includes(rows[0].payment_status))
        return [];
      const paid = await client.query(
        "SELECT 1 FROM payment_attempts WHERE order_id = $1 AND status = 'verified'", [row.id]);
      if (paid.rows.length) return [];
      await client.query(
        `UPDATE orders SET status = 'cancelled', payment_status = 'failed',
           updated_at = now() WHERE id = $1`, [row.id]);
      await client.query(
        "INSERT INTO order_status_history (order_id, status, note) VALUES ($1,'cancelled',$2)",
        [row.id, `Online payment not completed within ${PAYMENT_TIMEOUT_MINUTES} minutes — cancelled, stock restored`]);
      await client.query(
        `UPDATE payment_attempts SET status = 'expired', updated_at = now()
         WHERE order_id = $1 AND status IN ('initiated','pending')`, [row.id]);
      cancelled++;
      return restoreOrderStock(client,
        { orderId: row.id, to: "cancelled", actor: "payment-expiry" });
    }).catch(() => []);
    await notifyLowStockAlerts(alerts).catch(() => undefined);
  }
  return cancelled;
}

export async function listPaymentAttempts(orderId: string) {
  return query(
    `SELECT id, gateway, amount_paisa, our_reference, provider_reference,
            status, verified_at, created_at, updated_at
       FROM payment_attempts WHERE order_id = $1 ORDER BY created_at`,
    [orderId]).catch(() => []);
}
