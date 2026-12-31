import { pageMetadata } from "@/lib/seo";
import { FadeImage } from "@/components/motion/fade-image";
import Link from "next/link";
import { SITE } from "@/lib/site";
import { PageShell } from "@/components/ui";
import { ScrollReveal } from "@/components/scroll-reveal";
import {
  contentParagraphs, getPublishedContent,
} from "@/lib/server/storefront-content";

export const metadata = pageMetadata({
  title: "Our Story, Pickloo, Inaruwa",
  description:
    "Pickloo is a small Nepali food brand from Inaruwa-1, Sunsari, making handcrafted chicken pickle in small batches.",
  path: "/about",
  image: "/images/pickloo/founders-friends.jpg",
});

export default async function AboutPage() {
  const published = await getPublishedContent("about");
  return (
    <PageShell title="About Pickloo">
      <div className="grid gap-8 lg:grid-cols-2 items-start">
        <ScrollReveal variant="left"><div className="cine-card bg-white rounded-[2rem] border border-line shadow-card p-8 space-y-4 text-charcoal/75 leading-relaxed">
          {published ? (
            contentParagraphs(published.body).map((paragraph, i) => (
              <p key={i} className={i === 0
                ? "text-lg font-semibold text-charcoal" : undefined}>
                {paragraph}
              </p>
            ))
          ) : (<>
          <p className="text-lg font-semibold text-charcoal">
            Chicken pickle, done right.
          </p>
          <p>
            Pickloo is a growing Nepali food brand from {SITE.location}. Our signature
            product is a small-batch, handcrafted chicken pickle — spicy and masala-daar,
            made to lift everyday meals like dal-bhat, noodles and snacks.
          </p>
          <p>
            {SITE.tagline} That&apos;s the idea behind every jar: bold flavour, made with
            love in Nepal.
          </p>
          <p>
            Our chicken pickle comes in 250 gm, 500 gm and 1000 gm jars — pick the size that
            fits your table.
          </p>
          </>)}
          <div className="pt-2 flex flex-wrap gap-3">
            <Link href="/shop" className="rounded-full bg-primary-dark text-white font-semibold px-6 py-2.5 text-sm hover:bg-primary-darker">
              Shop Pickloo
            </Link>
            <Link href="/contact" className="rounded-full border border-charcoal/25 font-semibold px-6 py-2.5 text-sm hover:border-charcoal-deep hover:text-charcoal-deep">
              Contact Us
            </Link>
          </div>
        </div></ScrollReveal>
        <ScrollReveal index={1} variant="right"><div className="space-y-5">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] border border-line shadow-card">
            <FadeImage src="/images/pickloo/four-jars-dark.jpg" alt="Pickloo chicken pickle jars with maroon cloth covers on a wooden table" fill sizes="(max-width: 1024px) 90vw, 600px" className="object-cover" />
          </div>
          <figure>
            <div className="relative aspect-[16/9] overflow-hidden rounded-[2rem] border border-line shadow-card">
              <FadeImage src="/images/pickloo/founders-friends.jpg" alt="Three friends smiling together" fill sizes="(max-width: 1024px) 90vw, 600px" className="object-cover" />
            </div>
            <figcaption className="mt-2 text-sm text-charcoal/65">The faces behind Pickloo — made with love in Inaruwa.</figcaption>
          </figure>
        </div></ScrollReveal>
      </div>
    </PageShell>
  );
}
