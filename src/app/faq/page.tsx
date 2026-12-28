import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { SITE } from "@/lib/site";
import { PageShell, PendingNotice } from "@/components/ui";
import { FAQS } from "@/lib/faqs";
import { getPublishedContent } from "@/lib/server/storefront-content";
import { ScrollStagger, ScrollStaggerItem } from "@/components/scroll-reveal";

export const metadata = pageMetadata({
  title: "Chicken Pickle Questions",
  description:
    "Delivery, payment, storage and ingredients: the questions Pickloo customers ask most.",
  path: "/faq",
  image: "/images/pickloo/dal-bhat-pairing.jpg",
});


export default async function FaqPage() {
  const published = await getPublishedContent("faq");
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };
  return (
    <PageShell title="Frequently Asked Questions">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      {published && (
        <p className="mb-6 max-w-3xl text-charcoal/75">{published.body}</p>
      )}
      <div className="space-y-3 max-w-3xl">
        {[FAQS.slice(0, 6), FAQS.slice(6)].filter((g) => g.length > 0).map((group, gi) => (
        <ScrollStagger key={gi} className="space-y-3">
        {group.map((faq) => (
          <ScrollStaggerItem key={faq.question}><details className="bg-white rounded-2xl border border-line px-6 py-4 group">
            <summary className="font-bold text-charcoal cursor-pointer list-none flex justify-between gap-4">
              {faq.question}
              <span aria-hidden="true" className="text-primary-dark group-open:rotate-45 transition-transform">+</span>
            </summary>
            <div className="faq-answer"><div><p className="mt-3 text-sm text-charcoal/70 leading-relaxed">{faq.answer}</p></div></div>
          </details></ScrollStaggerItem>
        ))}
        </ScrollStagger>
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
