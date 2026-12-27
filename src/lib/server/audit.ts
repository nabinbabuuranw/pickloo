import { query } from "./db";
import { diffRecords } from "@/lib/audit-diff";

export interface AuditOptions {
  /** Entity kind, e.g. "product" | "coupon" | "order" | "settings". */
  entity?: string;
  entityId?: string;
  actorRole?: string;
  /** Records before/after the change; only changed fields are stored. */
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
}

/**
 * Record an admin mutation. Best-effort: never blocks the action.
 * Optional before/after records are diffed (changed fields only) into
 * the additive before_json/after_json columns; if those columns are
 * somehow unavailable the legacy insert still records the action.
 */
export async function auditLog(
  actor: string,
  action: string,
  detail = "",
  options: AuditOptions = {},
) {
  const diff =
    options.before !== undefined || options.after !== undefined
      ? diffRecords(options.before ?? null, options.after ?? null)
      : null;
  try {
    await query(
      `INSERT INTO audit_logs
         (actor, action, detail, entity, entity_id, actor_role, before_json, after_json)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb)`,
      [
        actor,
        action,
        detail.slice(0, 500),
        options.entity ?? "",
        options.entityId ?? "",
        options.actorRole ?? "",
        diff?.before ? JSON.stringify(diff.before) : null,
        diff?.after ? JSON.stringify(diff.after) : null,
      ],
    );
  } catch {
    try {
      await query(
        "INSERT INTO audit_logs (actor, action, detail) VALUES ($1,$2,$3)",
        [actor, action, detail.slice(0, 500)],
      );
    } catch {
      // audit failure must not break commerce
    }
  }
}
