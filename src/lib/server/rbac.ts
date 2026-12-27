import { query } from "./db";
import { adminEmails, getSessionUser, type SessionUser } from "./auth";
import {
  canAccessModule, isStaffRole, type Module, type StaffRole,
} from "@/lib/roles";

/**
 * RBAC: ADMIN_EMAILS env bootstraps super_admin; staff_roles table grants
 * department roles by email (staff sign in via Clerk with that email — no
 * separate passwords). Customers (no role row) access no department module.
 */
export interface Actor {
  user: SessionUser;
  role: StaffRole | null;
  department: string;
}

export async function getActor(): Promise<Actor | null> {
  const user = await getSessionUser();
  if (!user) return null;
  const email = user.email.toLowerCase();
  if (email && adminEmails().includes(email))
    return { user, role: "super_admin", department: "Owner" };
  if (!email) return { user, role: null, department: "" };
  try {
    const rows = await query(
      "SELECT role, department FROM staff_roles WHERE lower(email) = $1 AND is_active",
      [email],
    );
    if (rows.length > 0 && isStaffRole(rows[0].role)) {
      // Link Clerk id on first sign-in (best-effort).
      query(
        "UPDATE staff_roles SET clerk_user_id = $2 WHERE lower(email) = $1 AND clerk_user_id IS NULL",
        [email, user.userId],
      ).catch(() => {});
      return { user, role: rows[0].role, department: rows[0].department ?? "" };
    }
  } catch {
    // DB not configured: no department access, fail closed.
  }
  return { user, role: null, department: "" };
}

export type GateResult =
  | { ok: true; actor: Actor }
  | { ok: false; status: number; error: string };

/** Server-side gate for department APIs. Fails closed. */
export async function requireModule(module: Module): Promise<GateResult> {
  const actor = await getActor();
  if (!actor)
    return { ok: false, status: 401, error: "Sign in first." };
  if (!canAccessModule(actor.role, module))
    return {
      ok: false, status: 403,
      error: "Your account does not have access to this department. Ask the owner to assign your role in Admin → Staff.",
    };
  return { ok: true, actor };
}

export async function requireSuperAdmin(): Promise<GateResult> {
  return requireModule("admin");
}
