import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";
import { PageShell, PendingNotice } from "@/components/ui";
import { FAQS } from "@/lib/faqs";
import { getPublishedContent } from "@/lib/server/storefront-content";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Frequently asked questions about Pickloo chicken pickle, ordering and payment.",
};


export default async function FaqPage() {
  const published = await getPublishedContent("faq");
  return (
    <PageShell title="Frequently Asked Questions">
      {published && (
        <p className="mb-6 max-w-3xl text-charcoal/75">{published.body}</p>
      )}
      <div className="space-y-3 max-w-3xl">
        {FAQS.map((faq) => (
          <details key={faq.question} className="bg-white rounded-2xl border border-line px-6 py-4 group">
            <summary className="font-bold text-charcoal cursor-pointer list-none flex justify-between gap-4">
              {faq.question}
              <span aria-hidden="true" className="text-primary-dark group-open:rotate-45 transition-transform">+</span>
            </summary>
            <p className="mt-3 text-sm text-charcoal/70 leading-relaxed">{faq.answer}</p>
          </details>
        ))}
      </div>
      <div className="mt-8 max-w-3xl">
        <PendingNotice>
          Still have a question?{" "}
          <Link href="/contact" className="font-semibold underline">Contact us</Link> or call{" "}
          <a href={SITE.phoneHref} className="font-semibold underline">{SITE.phoneDisplay}</a>.
        </PendingNotice>
      </div>
    </PageShell>
  );
}
