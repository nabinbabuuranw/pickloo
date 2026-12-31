import type { Metadata } from "next";
import Link from "next/link";
import { clerkConfigured } from "@/lib/clerk";
import { ClerkAuthGate } from "@/components/clerk-auth-gate";
import { LogoMark } from "@/components/brand";

export const metadata: Metadata = {
  title: "Admin Sign In",
  description: "Pickloo staff sign-in.",
  robots: { index: false, follow: false },
};

/**
 * Admin-branded Clerk sign-in. Access itself is enforced server-side:
 * ADMIN_EMAILS super-admin bootstrap or a staff_roles row (RBAC).
 * A normal customer session gets 403 from admin/department APIs.
 */
export default function AdminLoginPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col items-center px-4 py-12 sm:px-6">
      <LogoMark className="h-16 w-16" />
      <h1 className="mt-4 text-2xl font-extrabold text-charcoal">
        PICKLOO Admin
      </h1>
      <p className="mt-1 text-center text-sm text-charcoal/65">
        Staff only. Sign in with the email the owner assigned your role to.
      </p>
      <div className="mt-6 w-full">
        {clerkConfigured ? (
          <ClerkAuthGate
            mode="sign-in"
            path="/admin/login"
            continueHref="/admin"
            continueLabel="Continue to Admin Panel"
          />
        ) : (
          <p className="rounded-2xl border border-line bg-white p-5 text-sm text-charcoal/70">
            Sign-in is not configured yet (Clerk keys pending). The storefront
            stays up; admin APIs fail closed until keys are set.
          </p>
        )}
      </div>
      <p className="mt-5 text-sm text-charcoal/65">
        Customer?{" "}
        <Link href="/login" className="font-semibold text-primary-dark hover:underline">
          Sign in here
        </Link>
      </p>
    </main>
  );
}
