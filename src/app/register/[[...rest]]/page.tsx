import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth-forms";
import { clerkConfigured } from "@/lib/clerk";
import { ClerkAuthGate } from "@/components/clerk-auth-gate";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create a Pickloo account.",
  robots: { index: false, follow: false },
};

export default function Page() {
  if (!clerkConfigured) {
    return <RegisterForm />;
  }
  return (
    <main className="mx-auto flex max-w-md flex-col items-center px-4 py-12 sm:px-6">
      <ClerkAuthGate
        mode="sign-up"
        path="/register"
        continueHref="/account"
        continueLabel="Continue to My Account"
      />
    </main>
  );
}
