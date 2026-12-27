import type { Metadata } from "next";
import Link from "next/link";
import { PageShell, PendingNotice } from "@/components/ui";

export const metadata: Metadata = {
  title: "Payment Success",
  robots: { index: false, follow: false },
};

export default function PaymentSuccessPage() {
  return (
    <PageShell title="Payment">
      <div className="max-w-xl space-y-6">
        <div className="bg-white rounded-[2rem] border border-line shadow-card p-8 text-center">
          <p className="text-4xl" aria-hidden="true">✓</p>
          <h2 className="mt-3 text-xl font-extrabold text-charcoal">Payment result page</h2>
          <p className="mt-2 text-sm text-charcoal/70">
            Online payments are not live yet (Cash on Delivery is the current method, and
            eSewa / Khalti / Fonepay setup is pending). When gateways launch, this page will
            only show success after the payment is verified server-side — never from a
            browser redirect alone.
          </p>
          <Link href="/shop" className="inline-block mt-6 rounded-full bg-primary-dark text-white font-semibold px-6 py-2.5 text-sm hover:bg-primary-darker">
            Continue Shopping
          </Link>
        </div>
        <PendingNotice>
          If you reached this page expecting a real payment confirmation, no payment has been
          taken through this website.
        </PendingNotice>
      </div>
    </PageShell>
  );
}
