import { clerkConfigured, isPlausibleClerkSecretKey } from "@/lib/clerk";

/**
 * Server auth helpers. Clerk is active only when both keys are set
 * (publishable key gates the UI; secret key gates server verification).
 * Without keys, user-scoped APIs return 401/403 and pages keep the
 * labelled demo fallback — never fake a signed-in user.
 */
export const clerkServerConfigured = Boolean(
  clerkConfigured && isPlausibleClerkSecretKey(process.env.CLERK_SECRET_KEY),
);

export interface SessionUser {
  userId: string;
  email: string;
  name: string;
  emailVerified?: boolean;
  phone?: string;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  if (!clerkServerConfigured) return null;
  try {
    const { auth, currentUser } = await import("@clerk/nextjs/server");
    const { userId } = await auth();
    if (!userId) return null;
    const user = await currentUser();
    const email =
      user?.primaryEmailAddress?.emailAddress ??
      user?.emailAddresses?.[0]?.emailAddress ??
      "";
    const name =
      [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
      user?.username ||
      "";
    const emailVerified = user?.primaryEmailAddress?.verification?.status === "verified";
    const verifiedPhone = user?.phoneNumbers?.find(
      (p: { verification?: { status?: string } | null }) => p.verification?.status === "verified",
    ) as { phoneNumber?: string } | undefined;
    return { userId, email, name, emailVerified, phone: verifiedPhone?.phoneNumber ?? "" };
  } catch {
    return null;
  }
}

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Admin gate for API routes: super_admin via ADMIN_EMAILS bootstrap or a
 * staff_roles super_admin row. Fails closed. (RBAC in ./rbac.)
 */
export async function requireAdmin(): Promise<
  | { ok: true; user: SessionUser; role: import("@/lib/roles").StaffRole }
  | { ok: false; status: number; error: string }
> {
  const { requireSuperAdmin } = await import("./rbac");
  const gate = await requireSuperAdmin();
  if (!gate.ok) return gate;
  // requireModule("admin") only passes for super_admin; surface the
  // role so price/archive gates in admin-resources see the real actor
  // instead of assuming it.
  return { ok: true, user: gate.actor.user, role: gate.actor.role ?? "super_admin" };
}
