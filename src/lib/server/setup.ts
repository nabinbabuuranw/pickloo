import { dbConfigured, query } from "./db";
import { auditLog } from "./audit";
import { getCatalogue } from "./catalogue";
import { listRecipients } from "./recipients";
import { missingNotificationVars, notificationChannels } from "./notify-order";
import {
  buildNotificationRecheck, derivePriceSnapshot, EMPTY_SETUP_VALUES,
  envStatus, envStatusSummary, parseSetupValues, priceConfirmation,
  SETUP_FIELDS, type NotificationRecheck, type PriceSnapshotEntry,
  type SetupKey, type SetupValues,
} from "@/lib/setup";

/**
 * Track B storage: setup_values (migration 0012, mirrored in db.ts).
 * One row per owner-confirmed fact; no row = not confirmed = hidden
 * on the storefront. Credentials never live here (Track A env only).
 */

interface SetupRow {
  key: string; value: string; updated_by: string; updated_at: string;
}

export interface SetupValueMeta {
  key: SetupKey; value: string; updatedBy: string; updatedAt: string;
}

async function readRows(): Promise<SetupRow[]> {
  return query<SetupRow>(
    "SELECT key, value, updated_by, updated_at FROM setup_values ORDER BY key",
  );
}

/** Typed values for storefront/readiness. Safe: empty on no-DB/error. */
export async function getSetupValues(): Promise<SetupValues> {
  if (!dbConfigured) return EMPTY_SETUP_VALUES;
  try {
    const rows = await readRows();
    return parseSetupValues(Object.fromEntries(rows.map((r) => [r.key, r.value])));
  } catch {
    return EMPTY_SETUP_VALUES;
  }
}

/** Upsert one value ("" clears the row) with a before/after audit entry. */
export async function setSetupValue(
  actor: string, key: SetupKey, value: string,
): Promise<SetupValues> {
  const before = await readRows().catch(() => [] as SetupRow[]);
  const previous = before.find((r) => r.key === key)?.value ?? "";
  if (value) {
    await query(
      `INSERT INTO setup_values (key, value, updated_by) VALUES ($1,$2,$3)
       ON CONFLICT (key) DO UPDATE
         SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by,
             updated_at = now()`,
      [key, value, actor],
    );
  } else {
    await query("DELETE FROM setup_values WHERE key = $1", [key]);
  }
  await auditLog(actor, value ? "setup.set" : "setup.clear", key, {
    entity: "setup_value", entityId: key,
    before: { value: previous }, after: { value },
  });
  const rows = await readRows();
  return parseSetupValues(Object.fromEntries(rows.map((r) => [r.key, r.value])));
}

/** Owner confirms the CURRENT catalogue prices; the snapshot is
 *  derived server-side, so a later price edit makes it stale. */
export async function confirmPrices(actor: string): Promise<{
  values: SetupValues; snapshot: PriceSnapshotEntry[];
}> {
  const { products, fromDb, degraded } = await getCatalogue({ bypassCache: true });
  if (!fromDb || degraded || products.length === 0)
    throw Object.assign(
      new Error("Live catalogue unavailable — prices can only be confirmed against the database catalogue."),
      { status: 503 },
    );
  const snapshot = derivePriceSnapshot(products);
  await setSetupValue(actor, "prices_snapshot", JSON.stringify(snapshot));
  const values = await setSetupValue(
    actor, "prices_confirmed_at", new Date().toISOString());
  return { values, snapshot };
}

export async function setPoliciesApproved(
  actor: string, approved: boolean,
): Promise<SetupValues> {
  return setSetupValue(
    actor, "policies_approved_at",
    approved ? new Date().toISOString() : "");
}

/**
 * DEMO10 deactivation — an explicit admin action only, never run
 * automatically (bootstrap/readiness only report it). Returns how
 * many rows were switched off; 0 = already inactive/absent. The
 * coupon row is kept (history/audit), never deleted or re-seeded.
 */
export async function deactivateDemo10(actor: string): Promise<{
  deactivated: number; exists: boolean; active: boolean;
}> {
  const rows = await query<{ code: string; is_active: boolean }>(
    "SELECT code, is_active FROM coupons WHERE code = 'DEMO10'",
  );
  const exists = rows.length > 0;
  const wasActive = rows.some((r) => r.is_active);
  let deactivated = 0;
  if (wasActive) {
    const updated = await query(
      `UPDATE coupons SET is_active = false
        WHERE code = 'DEMO10' AND is_active RETURNING code`,
    );
    deactivated = updated.length;
  }
  await auditLog(actor, "coupon.deactivate-demo10",
    deactivated ? "DEMO10 deactivated" : "DEMO10 already inactive/absent", {
      entity: "coupon", entityId: "DEMO10",
      before: { is_active: wasActive }, after: { is_active: false },
    });
  return { deactivated, exists, active: false };
}

/** Notifications recheck: provider booleans + missing names +
 *  enabled recipients + last attempt per channel. Sends nothing. */
export async function notificationRecheck(): Promise<NotificationRecheck> {
  const [recipients, attempts] = await Promise.all([
    listRecipients().catch(() => []),
    query<{ kind: string; status: string; detail: string; created_at: string }>(
      `SELECT DISTINCT ON (kind) kind, status, detail, created_at
         FROM email_attempts
        WHERE kind IN ('owner-order','owner-telegram','owner-whatsapp')
        ORDER BY kind, created_at DESC`,
    ).catch(() => []),
  ]);
  const channels = notificationChannels();
  const emailRecipients = recipients.filter((r) => r.channel === "email" && r.enabled).length;
  const hasEmailRecipient = emailRecipients > 0 || Boolean(process.env.ORDER_NOTIFICATION_TO?.trim() || process.env.ORDER_NOTIFICATION_EMAIL?.trim());
  return buildNotificationRecheck({
    configured: { ...channels, email: channels.email && hasEmailRecipient },
    missing: {
      email: [...missingNotificationVars("email"), ...(hasEmailRecipient ? [] : ["ORDER_NOTIFICATION_TO (or an enabled DB email recipient)"])],
      telegram: missingNotificationVars("telegram"),
      whatsapp: missingNotificationVars("whatsapp"),
    },
    enabledRecipients: {
      email: recipients.filter((r) => r.channel === "email" && r.enabled).length,
      whatsapp: recipients.filter((r) => r.channel === "whatsapp" && r.enabled).length,
    },
    lastAttempts: attempts.map((a) => ({
      kind: a.kind, status: a.status, detail: a.detail ?? "",
      createdAt: new Date(a.created_at).toISOString(),
    })),
  });
}

/** Everything /admin/setup renders. Env = names + booleans only. */
export async function getSetupState() {
  const env = envStatus();
  const base = {
    env, envSummary: envStatusSummary(env),
    fields: SETUP_FIELDS,
    dbConfigured,
  };
  if (!dbConfigured) {
    return {
      ...base,
      values: EMPTY_SETUP_VALUES,
      valueMeta: [] as SetupValueMeta[],
      currentPrices: [] as PriceSnapshotEntry[],
      pricesFromDb: false,
      priceConfirmation: priceConfirmation(EMPTY_SETUP_VALUES, []),
      demo10: { exists: false, active: false },
      notifications: await notificationRecheck().catch(() => null),
    };
  }
  const [rows, catalogue, coupons, notifications] = await Promise.all([
    readRows(),
    getCatalogue().catch(() => null),
    query<{ code: string; is_active: boolean }>(
      "SELECT code, is_active FROM coupons WHERE code = 'DEMO10'",
    ).catch(() => []),
    notificationRecheck().catch(() => null),
  ]);
  const values = parseSetupValues(
    Object.fromEntries(rows.map((r) => [r.key, r.value])));
  const currentPrices = catalogue
    ? derivePriceSnapshot(catalogue.products) : [];
  return {
    ...base,
    values,
    valueMeta: rows.map((r) => ({
      key: r.key as SetupKey, value: r.value,
      updatedBy: r.updated_by,
      updatedAt: new Date(r.updated_at).toISOString(),
    })),
    currentPrices,
    pricesFromDb: Boolean(catalogue?.fromDb && !catalogue.degraded),
    priceConfirmation: priceConfirmation(values, currentPrices),
    demo10: {
      exists: coupons.length > 0,
      active: coupons.some((c) => c.is_active),
    },
    notifications,
  };
}
