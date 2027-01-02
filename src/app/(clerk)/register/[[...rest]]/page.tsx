import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth-forms";
import { clerkConfigured } from "@/lib/clerk";
import { ClerkAuthGate } from "@/components/clerk-auth-gate";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create a Pickloo account.",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.redirect_url === "string" ? sp.redirect_url : typeof sp.next === "string" ? sp.next : null);
  if (!clerkConfigured) {
    return <RegisterForm />;
  }
  return (
    <main className="mx-auto flex max-w-md flex-col items-center px-4 py-12 sm:px-6">
      <ClerkAuthGate
        mode="sign-up"
        path="/register"
        continueHref={next}
        continueLabel={next.startsWith("/checkout") ? "Continue to checkout" : "Continue to My Account"}
      />
    </main>
  );
}
