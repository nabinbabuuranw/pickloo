"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SignIn, SignOutButton, SignUp, useAuth, useUser } from "@clerk/nextjs";
import { clerkAppearance } from "@/lib/clerk";

/**
 * Never-blank auth gate (fix 2026-12-27).
 *
 * Clerk's <SignIn>/<SignUp> render NOTHING when a session already exists
 * (they wait to redirect), and also stay blank while Clerk JS loads or
 * if session verification fails (e.g. mismatched secret key). On
 * /admin/login that left a heading over an empty page for the signed-in
 * owner. This gate always shows something:
 *  - loading          -> "Loading sign-in…" fallback
 *  - load timeout     -> error fallback with retry + customer login link
 *  - signed in        -> "You're signed in" + Continue + Sign out
 *  - signed out       -> the Clerk form
 */
export function ClerkAuthGate({
  mode,
  path,
  continueHref,
  continueLabel,
}: {
  mode: "sign-in" | "sign-up";
  path: string;
  continueHref: string;
  continueLabel: string;
}) {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (isLoaded) return;
    const t = setTimeout(() => setTimedOut(true), 8000);
    return () => clearTimeout(t);
  }, [isLoaded]);

  if (!isLoaded) {
    return (
      <div
        role="status"
        className="w-full rounded-2xl border border-line bg-white p-6 text-center text-sm text-charcoal/70"
      >
        {timedOut ? (
          <>
            <p className="font-semibold text-charcoal">
              Sign-in is taking too long to load.
            </p>
            <p className="mt-1">
              Check your connection, then try again. If it keeps failing, the
              sign-in service may be misconfigured — contact the store owner.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-full bg-primary px-5 py-2 font-semibold text-white hover:bg-primary-dark"
              >
                Retry
              </button>
              <Link
                href="/login"
                className="rounded-full border border-line px-5 py-2 font-semibold text-charcoal hover:bg-primary-soft"
              >
                Customer sign in
              </Link>
            </div>
          </>
        ) : (
          <p>Loading sign-in…</p>
        )}
      </div>
    );
  }

  if (isSignedIn) {
    const email = user?.primaryEmailAddress?.emailAddress;
    return (
      <div className="motion-fade-rise w-full rounded-2xl border border-line bg-white p-6 text-center">
        <p className="text-lg font-extrabold text-charcoal">
          You&apos;re signed in
        </p>
        {email ? (
          <p className="mt-1 text-sm text-charcoal/60">{email}</p>
        ) : null}
        <Link
          href={continueHref}
          className="mt-5 block rounded-full bg-primary px-5 py-3 font-semibold text-white hover:bg-primary-dark"
        >
          {continueLabel}
        </Link>
        <SignOutButton redirectUrl={path}>
          <button
            type="button"
            className="mt-3 rounded-full border border-line px-5 py-2 text-sm font-semibold text-charcoal hover:bg-primary-soft"
          >
            Sign out
          </button>
        </SignOutButton>
      </div>
    );
  }

  return (
    <div className="w-full">
      {mode === "sign-in" ? (
    <SignIn
      routing="path"
      path={path}
      signUpUrl="/register"
      fallbackRedirectUrl={continueHref}
      appearance={clerkAppearance}
    />
      ) : (
    <SignUp
      routing="path"
      path={path}
      signInUrl="/login"
      fallbackRedirectUrl={continueHref}
      appearance={clerkAppearance}
    />
      )}
      <p className="mt-3 text-center text-xs text-charcoal/60">
        Password must be 8-15 characters
      </p>
    </div>
  );
}
