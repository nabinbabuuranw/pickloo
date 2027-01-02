"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { SITE } from "@/lib/site";
import type { CheckoutDraft } from "@/lib/checkout-draft";

const CheckoutAuthClerk = dynamic(() => import("@/components/checkout-auth-clerk"), {
  ssr: false,
  loading: () => (
    <div role="status" className="rounded-2xl border border-line bg-white p-6 text-center text-sm text-charcoal/70">
      Loading sign-in…
    </div>
  ),
});

/**
 * Inline auth step after order details, before order creation (owner
 * rule). Not a modal, not a route change: summary + Deliver-to stay
 * visible, details stay in memory/localStorage, Edit returns to form.
 */
export function CheckoutAuthStep({
  draft, summaryLine, expired, onEdit,
}: {
  draft: CheckoutDraft;
  summaryLine: string;
  expired: boolean;
  onEdit: () => void;
}) {
  const [timedOut, setTimedOut] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  useEffect(() => {
    setTimedOut(false);
    const t = setTimeout(() => setTimedOut(true), 8000);
    return () => clearTimeout(t);
  }, [retryKey]);

  return (
    <div className="min-w-0 space-y-5">
      <p className="sticky top-16 z-10 break-words rounded-3xl border border-line bg-warm px-4 py-2 text-center text-sm font-semibold">
        {summaryLine}
      </p>
      <div>
        <h2 className="text-lg font-extrabold text-charcoal">
          One last step: save this order to your account
        </h2>
        <p className="mt-1 text-sm text-charcoal/70">
          {expired
            ? "Your sign-in expired. Sign in again to finish. Nothing you typed was lost."
            : "Your order ID lives in your account, so it is never lost with your phone. You can track it any time."}
        </p>
      </div>
      <div className="rounded-2xl border border-line bg-warm p-4 text-sm">
        <p className="font-bold">Deliver to</p>
        <p className="mt-1 truncate">{draft.fullName} · {draft.phone}</p>
        <p className="truncate text-charcoal/70" title={`${draft.address}, ${draft.locality}, ${draft.municipality}${draft.ward ? ` Ward ${draft.ward}` : ""}, ${draft.district}`}>
          {draft.address}, {draft.locality}, {draft.municipality}{draft.ward ? ` Ward ${draft.ward}` : ""}, {draft.district}
        </p>
        <button type="button" onClick={onEdit}
          className="mt-2 min-h-11 font-semibold text-primary-dark underline">
          Edit details
        </button>
      </div>
      {timedOut ? (
        <div role="alert" className="rounded-2xl border border-line bg-white p-5 text-sm">
          <p className="font-semibold">Sign-in did not load.</p>
          <p className="mt-1 text-charcoal/70">
            Check your connection and try again, or order on WhatsApp{" "}
            <a className="font-semibold underline" href={SITE.whatsappHref} target="_blank" rel="noreferrer">{SITE.phoneDisplay}</a>.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={() => setRetryKey((k) => k + 1)}
              className="min-h-11 rounded-full bg-primary-dark px-5 font-semibold text-white">Retry</button>
            <Link href="/login?next=/checkout%3Fresume%3D1"
              className="inline-flex min-h-11 items-center rounded-full border border-line px-5 font-semibold">
              Sign in on the login page
            </Link>
          </div>
          {/* Clerk may still arrive late; keep it mounted under the fallback. */}
          <div className="mt-4"><CheckoutAuthClerk key={retryKey} /></div>
        </div>
      ) : (
        <CheckoutAuthClerk key={retryKey} />
      )}
      <p className="text-center text-xs text-charcoal/65">
        Your cart and details stay saved here. Nothing is reserved until your order is placed.
      </p>
    </div>
  );
}
