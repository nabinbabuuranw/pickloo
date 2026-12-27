import { query } from "./db";

/** Record an admin mutation. Best-effort: never blocks the action. */
export async function auditLog(actor: string, action: string, detail = "") {
  try {
    await query(
      "INSERT INTO audit_logs (actor, action, detail) VALUES ($1,$2,$3)",
      [actor, action, detail.slice(0, 500)],
    );
  } catch {
    // audit failure must not break commerce
  }
}
