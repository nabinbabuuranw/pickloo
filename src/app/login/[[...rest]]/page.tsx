import type { Metadata } from "next";
import { LoginForm } from "@/components/auth-forms";
import { clerkConfigured } from "@/lib/clerk";
import { ClerkAuthGate } from "@/components/clerk-auth-gate";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your Pickloo account.",
  robots: { index: false, follow: false },
};

export default function Page() {
  if (!clerkConfigured) {
    return <LoginForm />;
  }
  return (
    <main className="mx-auto flex max-w-md flex-col items-center px-4 py-12 sm:px-6">
      <ClerkAuthGate
        mode="sign-in"
        path="/login"
        continueHref="/account"
        continueLabel="Continue to My Account"
      />
    </main>
  );
}
