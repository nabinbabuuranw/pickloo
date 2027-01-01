import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { query, withTransaction } from "./db";
import { auditLog } from "./audit";
import { CLAIM_GENERIC_ERROR, claimDecision, nextClaimAttempts, phonesMatch } from "@/lib/order-claim";

/** 6-digit claim code, hashed order-scoped. Plain code never stored/logged. */
export function hashClaimCode(code: string, orderId: string): string {
  return createHash("sha256").update(`${code}:${orderId.toUpperCase()}`).digest("hex");
}
export function generateClaimCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}
function codeMatches(code: string, orderId: string, storedHash: string): boolean {
  const a = Buffer.from(hashClaimCode(code, orderId));
  const b = Buffer.from(storedHash);
  return a.length === b.length && timingSafeEqual(a, b);
}
/** Issue/replace a code inside an existing transaction client (order insert). */
export async function issueClaimCodeTx(client: { query: (sql: string, params?: unknown[]) => Promise<unknown> }, orderId: string): Promise<string> {
  const code = generateClaimCode();
  await client.query(
    `INSERT INTO order_claim_codes (order_id, code_hash) VALUES ($1,$2)
     ON CONFLICT (order_id) DO UPDATE SET code_hash=EXCLUDED.code_hash,
       attempts=0, locked_until=NULL, consumed_at=NULL, created_at=now()`,
    [orderId, hashClaimCode(code, orderId)],
  );
  return code;
}
export async function issueClaimCode(orderId: string): Promise<string> {
  const code = generateClaimCode();
  await query(
    `INSERT INTO order_claim_codes (order_id, code_hash) VALUES ($1,$2)
     ON CONFLICT (order_id) DO UPDATE SET code_hash=EXCLUDED.code_hash,
       attempts=0, locked_until=NULL, consumed_at=NULL, created_at=now()`,
    [orderId, hashClaimCode(code, orderId)],
  );
  return code;
}
export type ClaimResult =
  | { ok: true; orderId: string }
  | { ok: false; status: number; error: string };

/** Claim a guest order. Generic errors: never reveal which factor failed. */
export async function claimOrder(input: { orderId: string; phone: string; code: string; userId: string }): Promise<ClaimResult> {
  const generic = { ok: false as const, status: 404, error: CLAIM_GENERIC_ERROR };
  const rows = await query(
    "SELECT id, phone, clerk_user_id FROM orders WHERE UPPER(id)=UPPER($1)",
    [input.orderId.trim()],
  );
  const order = rows[0];
  if (!order || !phonesMatch(input.phone, order.phone)) return generic;
  const codes = await query("SELECT * FROM order_claim_codes WHERE order_id=$1", [order.id]);
  const row = codes[0];
  if (!row) return generic;
  const locked = Boolean(row.locked_until && new Date(row.locked_until).getTime() > Date.now());
  const codeOk = /^\d{6}$/.test(input.code.trim()) && codeMatches(input.code.trim(), order.id, row.code_hash);
  const decision = claimDecision({
    orderClerkUserId: order.clerk_user_id, currentUserId: input.userId,
    codeOk, locked, consumed: Boolean(row.consumed_at),
  });
  if (decision === "locked")
    return { ok: false, status: 429, error: "Too many tries for this order. Wait a while, check the code, or contact us." };
  if (decision === "reject") {
    if (!codeOk && !row.consumed_at) {
      const next = nextClaimAttempts(Number(row.attempts ?? 0));
      await query(
        "UPDATE order_claim_codes SET attempts=$2, locked_until=CASE WHEN $3 THEN now()+interval '30 minutes' ELSE locked_until END WHERE order_id=$1",
        [order.id, next.attempts, next.locked],
      ).catch(() => undefined);
    }
    return generic;
  }
  if (decision === "already-mine") return { ok: true, orderId: order.id };
  if (decision === "conflict")
    return { ok: false, status: 409, error: "This order is already linked to another account. If that was you, contact us and we will sort it out." };
  // attach: one transaction, race-safe conditional update
  let attached = false;
  await withTransaction(async (client) => {
    const upd = await client.query(
      `UPDATE orders SET clerk_user_id=$2, claimed_at=now(), claimed_via='code'
        WHERE id=$1 AND clerk_user_id IS NULL RETURNING id`,
      [order.id, input.userId],
    );
    attached = upd.rows.length > 0;
    if (attached)
      await client.query("UPDATE order_claim_codes SET consumed_at=now() WHERE order_id=$1", [order.id]);
  });
  if (!attached) {
    const again = await query("SELECT clerk_user_id FROM orders WHERE id=$1", [order.id]);
    if (again[0]?.clerk_user_id === input.userId) return { ok: true, orderId: order.id };
    return { ok: false, status: 409, error: "This order is already linked to another account. If that was you, contact us and we will sort it out." };
  }
  await auditLog(input.userId, "order.claim", "via code", { entity: "order", entityId: order.id });
  return { ok: true, orderId: order.id };
}
