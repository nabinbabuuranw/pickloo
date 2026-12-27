import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import { PageShell } from "@/components/ui";

export const metadata: Metadata = {
  title: "Payment Failed",
  robots: { index: false, follow: false },
};

export default function PaymentFailedPage() {
  return (
    <PageShell title="Payment">
      <div className="max-w-xl bg-white rounded-[2rem] border border-line shadow-card p-8 text-center">
        <p className="text-4xl text-primary-dark" aria-hidden="true">✕</p>
        <h2 className="mt-3 text-xl font-extrabold text-charcoal">Payment not completed</h2>
        <p className="mt-2 text-sm text-charcoal/70">
          Online payments are not live yet, so no payment could have been taken through this
          website. Cash on Delivery is the current payment method; eSewa / Khalti /
          Fonepay setup is pending.
        </p>
        <p className="mt-3 text-sm text-charcoal/70">
          Need help? Call{" "}
          <a href={SITE.phoneHref} className="font-semibold text-primary-dark hover:underline">{SITE.phoneDisplay}</a>.
        </p>
        <div className="mt-6 flex justify-center gap-3 flex-wrap">
          <Link href="/cart" className="rounded-full bg-primary-dark text-white font-semibold px-6 py-2.5 text-sm hover:bg-primary-darker">
            Back to Cart
          </Link>
          <Link href="/shop" className="rounded-full border border-charcoal/25 font-semibold px-6 py-2.5 text-sm hover:border-charcoal-deep hover:text-charcoal-deep">
            Continue Shopping
          </Link>
        </div>
      </div>
    </PageShell>
  );
}
