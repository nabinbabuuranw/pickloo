import { pageMetadata } from "@/lib/seo";
import { FadeImage } from "@/components/motion/fade-image";
import Link from "next/link";
import { getCatalogue } from "@/lib/server/catalogue";
import {
  getActiveCollections, getGalleryImages, getPinnedOffers, getPublishedContent,
} from "@/lib/server/storefront-content";
import { SITE } from "@/lib/site";
import { buildFaqs } from "@/lib/faqs";
import { formatNpr } from "@/lib/money";
import { ProductCard } from "@/components/product-card";
import { MorphLink } from "@/components/motion/morph-link";
import { MorphPhoto } from "@/components/motion/morph-photo";
import { NewsletterForm } from "@/components/newsletter-form";
import { PromoBanner } from "@/components/promo-banner";
import { GalleryStrip } from "@/components/gallery-strip";
import { Eyebrow, LogoMark, TerraceMotif } from "@/components/brand";
import { ScrollReveal, ScrollStagger, ScrollStaggerItem } from "@/components/scroll-reveal";
import { ScrollParallax } from "@/components/scroll-parallax";
import { RitualRow } from "@/components/ritual-row";
import { Marquee } from "@/components/marquee";
import { AutoRow } from "@/components/auto-row";
import { HeroIntro } from "@/components/motion/hero-intro";
import { containerClass } from "@/lib/layout";
import { NEW_YEAR, newYearPhase } from "@/lib/new-year";

function SectionHeading({
  id,
  eyebrow,
  title,
  note,
  href,
  linkLabel = "View All →",
}: {
  id: string;
  eyebrow: string;
  title: string;
  note?: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <ScrollReveal variant="clip"><div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="pk-label">{eyebrow}</p>
        <h2 id={id} className="mt-2 text-3xl sm:text-4xl font-bold text-charcoal">
          {title}
        </h2>
        <span aria-hidden="true" className="cine-heading-line" />
        {note && <p className="mt-3 text-sm text-charcoal/65 max-w-2xl">{note}</p>}
      </div>
      {href && (
        <Link href={href} className="shrink-0 text-sm font-semibold text-primary-dark hover:underline">
          {linkLabel}
        </Link>
      )}
    </div></ScrollReveal>
  );
}

const sectionClass = containerClass("pk-section mt-20 sm:mt-28");
const primaryButton =
  "cine-btn rounded-full bg-primary-dark text-white font-semibold hover:bg-primary-darker transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark";
const outlineButton =
  "cine-btn rounded-full border border-secondary-dark text-secondary-dark font-semibold hover:bg-secondary-dark hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-dark";

// Description derives from the live catalogue (sizes on sale right
// now) so archiving/adding a jar cannot leave stale size claims.
export async function generateMetadata() {
  const { products } = await getCatalogue();
  const sizes = products.map((p) => `${p.weightGrams} gm`).join(", ");
  return pageMetadata({
    title: "Chicken Pickle from Inaruwa, Nepal",
    description: sizes
      ? `Pickloo makes small-batch chicken pickle, spicy, masala-daar achar in ${sizes} jars. Cash on delivery across Nepal.`
      : "Pickloo makes small-batch chicken pickle, spicy, masala-daar achar in Inaruwa, Nepal. Cash on delivery across Nepal.",
    path: "/",
    image: "/images/pickloo/hero-three-jars.jpg",
  });
}

const COUNT_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six"];
function countWord(n: number): string {
  return COUNT_WORDS[n] ?? String(n);
}

export default async function HomePage() {
  const nyPhase = newYearPhase();
  const { products: PRODUCTS, categories: CATEGORIES } = await getCatalogue();
  // Featured = middle jar of the live range; FAQ copy derives from the
  // same catalogue, so sizes/prices/stock claims never go stale.
  const featured = PRODUCTS[Math.floor(PRODUCTS.length / 2)] ?? PRODUCTS[0];
  const faqs = buildFaqs(PRODUCTS);
  const sizeList = PRODUCTS.map((p) => `${p.weightGrams} gm`).join(", ");
  // Owner-published admin content; null/[] keeps current verified copy.
  const [heroContent, pinnedOffers, collections, galleryImages] = await Promise.all([
    getPublishedContent("hero"), getPinnedOffers(), getActiveCollections(),
    getGalleryImages(),
  ]);

  return (
    <main className="overflow-x-clip pb-4">
      {/* Hero — asymmetric editorial: oversized type, offset arch jar,
          vertical label, terraced-arc motif (original identity). */}
      <section className="pk-hero relative overflow-hidden text-white">
        <TerraceMotif className="pointer-events-none absolute -bottom-24 left-1/2 w-[115%] max-w-none -translate-x-1/2 text-primary/10" />
        <p aria-hidden="true" className="vertical-label absolute right-4 top-24 hidden text-[11px] font-bold uppercase text-white/40 lg:block">Inaruwa · Sunsari · Nepal</p>
        <div className={containerClass("relative grid gap-10 pb-20 pt-14 lg:grid-cols-12 lg:pb-28 lg:pt-20")}>
          <div className="min-w-0 lg:col-span-6">
            <Eyebrow light>
              {nyPhase === "off" ? <>Made in Nepal · {SITE.location}</> : <>New Year {NEW_YEAR.label} · Made in Nepal</>}
            </Eyebrow>
            <HeroIntro>
            <h1 className="mt-6 text-[clamp(2.6rem,13.5vw,4.5rem)] font-bold leading-[0.95] tracking-tight [overflow-wrap:anywhere] sm:text-7xl lg:text-8xl">
              One jar,<br /><span className="pk-underline italic text-brand-yellow">told well.</span>
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-white/75 sm:text-lg">
              {heroContent ? heroContent.body : <>
                Signature chicken pickle — spicy, masala-daar, made for dal-bhat,
                noodles and snacks. {SITE.tagline}
              </>}
            </p>
            <p className="mt-4 max-w-2xl text-white/85">
              Pickloo is a small-batch chicken pickle from Inaruwa, Sunsari. In Nepali it is{" "}
              <span lang="ne">चिकन अचार</span>, or <em>mangsher achar</em>.{" "}
              {PRODUCTS.length > 0
                ? `${countWord(PRODUCTS.length)} jar size${PRODUCTS.length === 1 ? "" : "s"} (${sizeList}), cash on delivery across Nepal.`
                : "Cash on delivery across Nepal."}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {featured && <Link href={`/products/${featured.slug}`} className={`${primaryButton} px-7 py-3`}>Buy the {featured.weightGrams} gm jar · {formatNpr(featured.pricePaisa)}</Link>}
              <Link href="/about" className="rounded-full border border-white/40 px-7 py-3 font-semibold text-white transition-colors hover:border-secondary-light hover:text-secondary-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-light">Our Story</Link>
            </div>
            <ul className="pk-trust mt-8 max-w-lg" aria-label="Pickloo facts">
              <li><b>{PRODUCTS.length} jar{PRODUCTS.length === 1 ? "" : "s"}</b><span>{sizeList || "See the shop"}</span></li>
              <li><b>COD</b><span>Cash on delivery, Nepal</span></li>
              <li><b>Inaruwa</b><span>Made in Sunsari, Nepal</span></li>
            </ul>
            </HeroIntro>
          </div>
          <div className="relative w-full min-w-0 lg:col-span-6 lg:self-center">
            <ScrollReveal variant="zoom"><div className={`pk-frame cine-float relative aspect-[4/3] w-full overflow-hidden rounded-[1.75rem] sm:aspect-[16/10] lg:aspect-[4/3] bg-label-black ${nyPhase === "off" ? "ring-1 ring-gold/40" : "ring-2 ring-brand-yellow"}`}>
              <ScrollParallax className="h-full w-full"><FadeImage
                src="/images/pickloo/hero-three-jars.jpg"
                alt="Three Pickloo chicken pickle jars with maroon cloth covers and wooden spoons on a wooden board"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 640px"
                className="object-cover object-center"
              /></ScrollParallax>
              <LogoMark className="absolute left-3 top-3 h-10 w-10 ring-2 ring-gold/70 sm:h-12 sm:w-12" />
              <span className="pk-badge-float absolute right-3 top-3 rotate-3 rounded-full bg-maroon/95 px-2.5 py-1 text-[10px] shadow-lg sm:right-4 sm:top-4 sm:text-[11px] font-extrabold uppercase tracking-wider text-white">Chicken Pickle</span>
            </div></ScrollReveal>
            <div className="mt-4 grid w-full grid-cols-3 gap-2 text-sm sm:gap-3">
              {PRODUCTS.map((p) => (
                <Link key={p.id} href={`/products/${p.slug}`} className="pk-chip min-h-12 rounded-2xl border border-white/25 bg-white/[0.04] px-2 py-2.5 text-center font-bold leading-tight">{p.weightGrams} gm <span className="block text-[11px] font-semibold opacity-80">{formatNpr(p.pricePaisa)}</span></Link>
              ))}
            </div>
          </div>
        </div>
        <div className="pk-band border-y border-gold/40 py-3.5 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]">
          <Marquee
            speed={54}
            gapRem={2.25}
            className="text-base font-black uppercase tracking-[0.18em] sm:text-lg"
            items={[
              ...(nyPhase === "off" ? [] : [`New Year ${NEW_YEAR.label}`]),
              "Made in Nepal",
              "Small batch",
              "Cash on delivery",
              "Inaruwa-1, Sunsari",
            ]}
          />
        </div>
      </section>

      {/* Trust strip — only verified facts */}
      <ScrollReveal variant="zoom"><section aria-label="About Pickloo" className={containerClass("mt-8")}>
        <div className="pk-product bg-white rounded-[2rem] border border-line grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-charcoal/10">
          {[
            { title: "Signature Chicken Pickle", text: "Spicy, masala-daar flavour" },
            { title: "Made in Inaruwa", text: SITE.location },
            { title: "Cash on Delivery", text: "Current payment method" },
          ].map((item) => (
            <div key={item.title} className="px-6 py-5 text-center">
              <p className="font-bold text-charcoal">{item.title}</p>
              <p className="text-sm text-charcoal/65 mt-0.5">{item.text}</p>
            </div>
          ))}
        </div>
      </section></ScrollReveal>



      {/* B · One jar, told well — verified facts only */}
      <section className={containerClass("pk-story mt-14 sm:mt-20")} aria-labelledby="story-heading">
        <p className="pk-label">One jar, told well</p>
        <h2 id="story-heading" className="mt-3 max-w-2xl text-4xl font-bold leading-tight text-charcoal sm:text-5xl">Chicken pickle from Inaruwa, for the meals you already love.</h2>
        <div className="mt-8 grid gap-8 text-base leading-relaxed text-charcoal/80 sm:grid-cols-3">
          <p><strong className="text-charcoal">From Inaruwa.</strong> Pickloo is made in Inaruwa-1, Sunsari, Nepal. One signature chicken pickle — <span lang="ne">चिकन अचार</span> — spicy and masala-daar.</p>
          <p><strong className="text-charcoal">{countWord(PRODUCTS.length)} jar size{PRODUCTS.length === 1 ? "" : "s"}.</strong> {PRODUCTS.length > 0 ? <>Choose {sizeList}. The same flavour, sized for a first taste, the family table, or full chatkara.</> : "Jar sizes are confirmed on the shop page and by phone."}</p>
          <p><strong className="text-charcoal">Cash on delivery.</strong> Order online and pay in cash when your jar arrives, with delivery areas and the charge shown at checkout — and where your area is not listed, we confirm by phone before dispatch.</p>
        </div>
        {featured && <Link href={`/products/${featured.slug}`} className={`${primaryButton} mt-8 inline-block px-7 py-3`}>Start with the {featured.weightGrams} gm jar · {formatNpr(featured.pricePaisa)}</Link>}
      </section>

      {/* Pinned offers — only owner-created, pinned + active offers */}
      {pinnedOffers.length > 0 && (
        <section className={sectionClass} aria-labelledby="pinned-offers-heading">
          <SectionHeading id="pinned-offers-heading" eyebrow="Offers"
            title="Pinned Offers" href="/offers" />
          <ScrollStagger className="mt-6 grid gap-5 md:grid-cols-3">
            {pinnedOffers.map((offer) => (
              <ScrollStaggerItem key={offer.id} className="h-full">
              <div
                className="cine-card h-full bg-white rounded-[2rem] border border-line shadow-card p-6">
                <h3 className="font-extrabold text-charcoal">{offer.title}</h3>
                {offer.body && (
                  <p className="mt-2 text-sm text-charcoal/70">{offer.body}</p>)}
                {offer.productSlug && (
                  <Link href={`/products/${offer.productSlug}`}
                    className={`${primaryButton} inline-block mt-4 px-5 py-2 text-sm`}>
                    View product →
                  </Link>)}
              </div></ScrollStaggerItem>
            ))}
          </ScrollStagger>
        </section>
      )}

      {/* Collections — only active collections with active products */}
      {collections.map((collection) => {
        const items = collection.productSlugs
          .map((slug) => PRODUCTS.find((p) => p.slug === slug))
          .filter((p): p is NonNullable<typeof p> => Boolean(p));
        if (items.length === 0) return null;
        return (
          <section key={collection.slug} className={sectionClass}
            aria-labelledby={`collection-${collection.slug}`}>
            <SectionHeading id={`collection-${collection.slug}`}
              eyebrow="Collection" title={collection.name}
              note={collection.description || undefined} href="/shop" />
            <ScrollStagger className="skeleton-crossfade mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((product) => (
                <ScrollStaggerItem key={product.id}><ProductCard product={product} /></ScrollStaggerItem>
              ))}
            </ScrollStagger>
          </section>
        );
      })}

      {/* Shop by Category — one verified category today */}
      <section className={sectionClass} aria-labelledby="category-heading">
        <SectionHeading
          id="category-heading"
          eyebrow="Browse"
          title="Shop by Category"
          note="Signature chicken pickle, made in Inaruwa."
          href="/categories"
        />
        <ScrollStagger className="mt-6 grid gap-5 md:grid-cols-2">
          {CATEGORIES.map((category) => (
            <ScrollStaggerItem key={category.slug} className="h-full">
            <div
              className="cine-card h-full bg-white rounded-[2rem] border border-line shadow-card hover:border-primary-dark/50 p-6 sm:p-8 flex flex-col gap-5 sm:flex-row sm:items-center"
            >
              <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-2xl bg-warm sm:aspect-auto sm:h-36 sm:w-48">
                <FadeImage src="/images/pickloo/size-lineup.jpg" alt="Pickloo chicken pickle jars in a size lineup" fill sizes="192px" className="object-cover" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xl font-extrabold text-charcoal">{category.name}</h3>
                <p className="mt-1.5 text-sm text-charcoal/65">{category.description}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {PRODUCTS.map((p) => (
                    <Link
                      key={p.id}
                      href={`/products/${p.slug}`}
                      className="rounded-full border border-primary-dark/50 text-primary-dark text-xs font-bold px-3 py-1.5 hover:bg-primary-dark hover:text-white transition-colors"
                    >
                      {p.weightGrams} gm
                    </Link>
                  ))}
                </div>
                <Link href="/shop" className="inline-block mt-4 text-sm font-semibold text-primary-dark hover:underline">
                  Shop the category →
                </Link>
              </div>
            </div>
            </ScrollStaggerItem>
          ))}
          <div className="rounded-3xl border border-dashed border-charcoal/25 p-6 sm:p-8 flex flex-col justify-center text-charcoal/65">
            <p className="font-bold text-charcoal">More categories coming</p>
            <p className="mt-1.5 text-sm">
              New Pickloo products will appear here once the owner confirms them — nothing
              invented, nothing listed early.
            </p>
          </div>
        </ScrollStagger>
      </section>

      {/* Size ritual — the live jars as a journey, not cards */}
      <ScrollReveal variant="left"><section className={sectionClass} aria-labelledby="ritual-heading">
        <Eyebrow>Choose your jar</Eyebrow>
        <h2 id="ritual-heading" className="mt-2 text-3xl font-bold text-charcoal sm:text-4xl">One flavour. {countWord(PRODUCTS.length)} ritual{PRODUCTS.length === 1 ? "" : "s"}.</h2>
        <RitualRow
          items={PRODUCTS.map((p, i) => (
            <MorphLink key={p.id} slug={p.slug} href={`/products/${p.slug}`} data-morph-root className={`group relative block text-center ${i === 1 ? "sm:-translate-y-6" : ""}`}>
              <MorphPhoto slug={p.slug} className="relative mx-auto block aspect-[4/3] w-full max-w-xs overflow-hidden rounded-2xl bg-white transition-transform duration-300 group-hover:-translate-y-1.5">
                <FadeImage src={p.image} alt={p.imageAlt} fill sizes="(max-width: 640px) 90vw, 320px" className="object-contain" />
                <span className="absolute right-3 top-3 grid h-12 w-12 rotate-[-8deg] place-items-center rounded-full bg-charcoal text-[11px] font-extrabold leading-tight text-white ring-2 ring-secondary">{p.weightGrams}<span className="-mt-1">g</span></span>
              </MorphPhoto>
              <span className="mt-4 block text-xs font-bold uppercase tracking-[0.2em] text-secondary-dark">{["First taste", "The family jar", "Full chatkara"][i] ?? `${p.weightGrams} gm jar`}</span>
              <span className="mt-1 block text-lg font-extrabold text-charcoal group-hover:text-primary-dark">{p.name}</span>
              <span className="mt-1 block"><span className="font-extrabold">{formatNpr(p.pricePaisa)}</span></span>
            </MorphLink>
          ))}
        />
      </section></ScrollReveal>

      {/* Pairing — verified serving copy only */}
      <ScrollReveal variant="clip"><section className="mt-16 bg-secondary-dark text-white sm:mt-24" aria-labelledby="pairing-heading">
        <div className={containerClass("grid gap-8 py-14 lg:grid-cols-12 lg:py-20")}>
          <div className="lg:col-span-5">
            <Eyebrow light>On the plate</Eyebrow>
            <h2 id="pairing-heading" className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">Made for the meals<br /><span className="italic text-primary-light">you already love.</span></h2>
            <p className="mt-4 max-w-sm text-white/80">Pickloo exists to add flavour, fun and chatkara to everyday food. {SITE.tagline}</p>
            <ScrollParallax travel={20} className="relative mt-6 aspect-[4/3] max-w-md overflow-hidden rounded-3xl">
              <FadeImage src="/images/pickloo/dal-bhat-pairing.jpg" alt="Pickloo chicken pickle jar beside a dal-bhat thali on a wooden table" fill sizes="(max-width: 1024px) 92vw, 512px" className="object-cover" />
            </ScrollParallax>
          </div>
          <ul className="grid gap-px overflow-hidden rounded-3xl bg-white/20 lg:col-span-7 sm:grid-cols-3">
            {[["Dal-Bhat", "A spoon of heat beside the everyday plate."], ["Noodles", "Masala-daar depth, stirred through."], ["Snacks", "The chatkara finish, straight from the jar."]].map(([title, text], i) => (
              <li key={title} className={`bg-secondary-dark p-7 ${i === 1 ? "sm:translate-y-0" : ""}`}>
                <p aria-hidden="true" className="font-display text-5xl italic text-white/25">0{i + 1}</p>
                <p className="mt-6 text-xl font-extrabold">{title}</p>
                <p className="mt-2 text-sm leading-relaxed text-white/75">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section></ScrollReveal>

      {/* Best Selling Products — honest label, no invented rankings */}
      <section className={sectionClass} aria-labelledby="best-heading">
        <SectionHeading
          id="best-heading"
          eyebrow="Shop the range"
          title="The Pickloo Family"
          note={`The full Pickloo Family range — ${PRODUCTS.length} jar size${PRODUCTS.length === 1 ? "" : "s"}, one signature flavour.`}
          href="/best-sellers"
          linkLabel="View the full range →"
        />
        <AutoRow label="The Pickloo Family" className="skeleton-crossfade mt-6">
          {PRODUCTS.map((product) => <ProductCard key={product.id} product={product} />)}
        </AutoRow>
      </section>

      {/* Promotional banner — active demo banner, verified-facts fallback */}
      <PromoBanner />

      {/* Editorial story split */}
      <ScrollReveal variant="right"><section className={`${sectionClass} relative overflow-hidden rounded-[2rem] bg-charcoal-deep text-white`}>
        <TerraceMotif className="pointer-events-none absolute -bottom-4 right-0 w-2/3 text-secondary/40" />
        <div className="relative grid gap-10 p-8 sm:p-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Eyebrow light>From Inaruwa</Eyebrow>
            <h2 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">A small jar with<br />a <span className="italic text-primary-light">big Nepali heart.</span></h2>
            <p className="mt-5 max-w-lg leading-relaxed text-white/75">
              Pickloo is a growing Nepali food brand from {SITE.location}. Our signature chicken
              pickle is made to add flavour, fun and chatkara to everyday meals — dal-bhat,
              noodles, snacks and more. Made with love in Nepal.
            </p>
            <Link href="/about" className={`${primaryButton} mt-7 inline-block px-6 py-2.5 text-sm`}>Know More →</Link>
          </div>
          <div className="self-center lg:col-span-5">
            <figure className="mb-6">
              <div className="relative aspect-[16/9] overflow-hidden rounded-3xl">
                <FadeImage src="/images/pickloo/founders-friends.jpg" alt="Three friends smiling together" fill sizes="(max-width: 1024px) 90vw, 480px" className="object-cover" />
              </div>
              <figcaption className="mt-2 text-sm text-white/70">The faces behind Pickloo — made with love in Inaruwa.</figcaption>
            </figure>
          <ul className="space-y-4">
            {[`Made in ${SITE.location}`, "Bold flavour — spicy and masala-daar", "Cash on Delivery available", `Direct support: ${SITE.phoneDisplay}`].map((point) => (
              <li key={point} className="flex items-center gap-3 border-b border-white/15 pb-4 font-semibold">
                <LogoMark className="h-7 w-7 shrink-0" />{point}
              </li>
            ))}
          </ul>
          </div>
        </div>
      </section></ScrollReveal>


      {/* Gallery strip — active admin gallery images in sort order;
          code-seed fallback when DB absent, hidden when none active */}
      <GalleryStrip images={galleryImages} />

      {/* FAQ accordion — verified content */}
      <section className={sectionClass} aria-labelledby="faq-heading">
        <SectionHeading
          id="faq-heading"
          eyebrow="Good to know"
          title="Frequently Asked Questions"
          href="/faq"
          linkLabel="All Questions →"
        />
        <ScrollStagger className="mt-6 grid gap-3 lg:grid-cols-2 items-start">
          {faqs.slice(0, 6).map((faq) => (
            <ScrollStaggerItem key={faq.question}><details className="cine-card bg-white rounded-2xl border border-line px-6 py-4 group">
              <summary className="font-bold text-charcoal cursor-pointer list-none flex justify-between gap-4">
                {faq.question}
                <span aria-hidden="true" className="text-primary-dark group-open:rotate-45 transition-transform">+</span>
              </summary>
              <div className="faq-answer"><div><p className="mt-3 text-sm text-charcoal/70 leading-relaxed">{faq.answer}</p></div></div>
            </details></ScrollStaggerItem>
          ))}
        </ScrollStagger>
      </section>

      {/* Newsletter + support */}
      <section className={`${sectionClass} grid gap-5 lg:grid-cols-2`}>
        <ScrollReveal variant="left" className="min-w-0"><div className="cine-card h-full bg-charcoal-deep text-white rounded-3xl p-8">
          <h2 className="text-2xl font-extrabold">Join Our Newsletter</h2>
          <p className="mt-2 text-white/80 text-sm">
Get updates on new products and store news from Pickloo.
          </p>
          <div className="mt-5">
            <NewsletterForm />
          </div>
        </div></ScrollReveal>
        <ScrollReveal variant="right" index={1} className="min-w-0"><div className="cine-card h-full bg-white rounded-[2rem] border border-line shadow-card p-8">
          <h2 className="text-2xl font-extrabold text-charcoal">Customer Support</h2>
          <p className="mt-2 text-charcoal/70 text-sm">
            Questions about Pickloo or an order? Call us at{" "}
            <a href={SITE.phoneHref} className="font-semibold text-primary-dark hover:underline">
              {SITE.phoneDisplay}
            </a>{" "}
or send a message through the contact page.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/contact" className={`${primaryButton} px-6 py-2.5 text-sm`}>
              Contact Us
            </Link>
            <Link href="/faq" className={`${outlineButton} px-6 py-2.5 text-sm`}>
              Read the FAQ
            </Link>
          </div>
        </div></ScrollReveal>
      </section>
    </main>
  );
}
