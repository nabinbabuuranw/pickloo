"use client";

import { ClerkProvider, SignIn } from "@clerk/nextjs";
import { clerkAppearance, clerkConfigured } from "@/lib/clerk";
import { SITE } from "@/lib/site";

/**
 * Clerk on /checkout, loaded via next/dynamic only when the auth step
 * opens — storefront visitors never download Clerk JS. One card handles
 * sign-in AND sign-up (withSignUp, hash routing: /checkout has no
 * catch-all segment). Both flows return to /checkout?resume=1.
 */
export default function CheckoutAuthClerk() {
  if (!clerkConfigured) {
    return (
      <div role="alert" className="rounded-2xl border border-line bg-warm p-5 text-sm">
        <p className="font-semibold">Sign-in is not available right now.</p>
        <p className="mt-1 text-charcoal/70">
          Please order on WhatsApp{" "}
          <a className="font-semibold underline" href={SITE.whatsappHref} target="_blank" rel="noreferrer">{SITE.phoneDisplay}</a>{" "}
          and we will save your order for you.
        </p>
      </div>
    );
  }
  return (
    <div className="checkout-auth-clerk w-full max-w-full overflow-hidden [&_input]:text-base">
      <ClerkProvider appearance={clerkAppearance}>
        <SignIn
          withSignUp
          routing="hash"
          appearance={clerkAppearance}
          fallbackRedirectUrl="/checkout?resume=1"
          signUpFallbackRedirectUrl="/checkout?resume=1"
        />
      </ClerkProvider>
      <p className="mt-3 text-center text-xs text-charcoal/65">Password must be 8-15 characters</p>
    </div>
  );
}
