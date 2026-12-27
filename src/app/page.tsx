import Image from "next/image";
import Link from "next/link";
import { getCatalogue } from "@/lib/server/catalogue";
import { SITE } from "@/lib/site";
import { FAQS } from "@/lib/faqs";
import { formatNpr } from "@/lib/money";
import { ProductCard } from "@/components/product-card";
import { NewsletterForm } from "@/components/newsletter-form";
import { PromoBanner } from "@/components/promo-banner";
import { Eyebrow, LogoMark, TerraceMotif } from "@/components/brand";
import { Reveal } from "@/components/reveal";
import { HeroIntro } from "@/components/motion/hero-intro";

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
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-dark">{eyebrow}</p>
        <h2 id={id} className="mt-2 text-3xl sm:text-4xl font-bold text-charcoal">
          {title}
        </h2>
        {note && <p className="mt-1.5 text-sm text-charcoal/60 max-w-2xl">{note}</p>}
      </div>
      {href && (
        <Link href={href} className="shrink-0 text-sm font-semibold text-primary-dark hover:underline">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}

const sectionClass = "mx-auto max-w-7xl px-4 sm:px-6 mt-16 sm:mt-24";
const primaryButton =
  "rounded-full bg-primary-dark text-white font-semibold hover:bg-primary-darker transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark";
const outlineButton =
  "rounded-full border border-secondary-dark text-secondary-dark font-semibold hover:bg-secondary-dark hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-dark";

export default async function HomePage() {
  const { products: PRODUCTS, categories: CATEGORIES } = await getCatalogue();
  const featured = PRODUCTS[1];
  const others = PRODUCTS.filter((p) => p.id !== featured.id);

  return (
    <main className="overflow-x-clip pb-4">
      {/* Hero — asymmetric editorial: oversized type, offset arch jar,
          vertical label, terraced-arc motif (original identity). */}
      <section className="relative overflow-hidden bg-charcoal-deep text-white">
        <TerraceMotif className="pointer-events-none absolute -bottom-6 left-1/2 w-[140%] max-w-none -translate-x-1/2 text-primary/35" />
        <p aria-hidden="true" className="vertical-label absolute right-4 top-24 hidden text-[11px] font-bold uppercase text-white/40 lg:block">Inaruwa · Sunsari · Nepal</p>
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-12 lg:pb-28 lg:pt-20">
          <div className="min-w-0 lg:col-span-7">
            <Eyebrow light>Made in Nepal · {SITE.location}</Eyebrow>
            <HeroIntro>
            <h1 className="mt-6 text-[clamp(2.6rem,13.5vw,4.5rem)] font-bold leading-[0.95] tracking-tight [overflow-wrap:anywhere] sm:text-7xl lg:text-8xl">
              The Taste<br />of <span className="italic text-brand-yellow">Nepal,</span><br />
              <span className="text-secondary-light">Reimagined.</span>
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-white/75 sm:text-lg">
              Signature chicken pickle — spicy, masala-daar, made for dal-bhat,
              noodles and snacks. {SITE.tagline}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/shop" className={`${primaryButton} px-7 py-3`}>Shop the Jars →</Link>
              <Link href="/about" className="rounded-full border border-white/40 px-7 py-3 font-semibold text-white transition-colors hover:border-secondary-light hover:text-secondary-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-light">Our Story</Link>
            </div>
            </HeroIntro>
          </div>
          <div className="relative lg:col-span-5 lg:-mt-4">
            <div className="relative mx-auto aspect-[4/3] max-w-lg overflow-hidden rounded-[2rem] bg-label-black lg:rotate-2">
              <Image
                src="/images/pickloo/hero-three-jars.jpg"
                alt="Three Pickloo chicken pickle jars with maroon cloth covers, twine and wooden spoons"
                fill
                priority
                sizes="(max-width: 1024px) 90vw, 448px"
                className="object-cover transition-transform duration-300 hover:scale-[1.03]"
              />
              <LogoMark className="absolute left-4 top-4 h-14 w-14 ring-2 ring-gold/70" />
              <span className="absolute right-4 top-5 rotate-6 rounded-full bg-maroon px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">Chicken Pickle</span>
            </div>
            <div className="mx-auto mt-5 flex max-w-sm items-center justify-between gap-3 text-sm">
              {PRODUCTS.map((p) => (
                <Link key={p.id} href={`/products/${p.slug}`} className="rounded-full border border-white/25 px-4 py-2 font-bold transition-colors hover:border-primary-light hover:text-primary-light">{p.weightGrams}g</Link>
              ))}
            </div>
          </div>
        </div>
        <div aria-hidden="true" className="relative overflow-hidden border-t border-white/10 bg-primary-dark py-2.5">
          <div className="marquee-track flex w-max gap-8 whitespace-nowrap text-sm font-extrabold uppercase tracking-[0.2em]">
            {[0,1].map((n) => (<span key={n} className="flex gap-8">{Array.from({length:6}).map((_,i)=>(<span key={i}>Chatkara · Masala-daar · Made in Nepal · PICKLOO ·</span>))}</span>))}
          </div>
        </div>
      </section>

      {/* Trust strip — only verified facts */}
      <section aria-label="About Pickloo" className="mx-auto max-w-7xl px-4 sm:px-6 mt-8">
        <div className="bg-white rounded-[2rem] border border-line shadow-card grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-charcoal/10">
          {[
            { title: "Signature Chicken Pickle", text: "Spicy, masala-daar flavour" },
            { title: "Made in Inaruwa", text: SITE.location },
            { title: "Cash on Delivery", text: "Current payment method" },
          ].map((item) => (
            <div key={item.title} className="px-6 py-5 text-center">
              <p className="font-bold text-charcoal">{item.title}</p>
              <p className="text-sm text-charcoal/60 mt-0.5">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Shop by Category — one verified category today */}
      <section className={sectionClass} aria-labelledby="category-heading">
        <SectionHeading
          id="category-heading"
          eyebrow="Browse"
          title="Shop by Category"
          note="Signature chicken pickle, made in Inaruwa."
          href="/categories"
        />
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {CATEGORIES.map((category) => (
            <div
              key={category.slug}
              className="bg-white rounded-[2rem] border border-line shadow-card hover:border-primary-dark/50 transition-colors p-6 sm:p-8 flex flex-col gap-5 sm:flex-row sm:items-center"
            >
              <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-2xl bg-warm sm:aspect-auto sm:h-36 sm:w-48">
                <Image src="/images/pickloo/size-lineup.jpg" alt="Pickloo chicken pickle jars in a size lineup" fill sizes="192px" className="object-cover" />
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
                      {p.weightGrams}g
                    </Link>
                  ))}
                </div>
                <Link href="/shop" className="inline-block mt-4 text-sm font-semibold text-primary-dark hover:underline">
                  Shop the category →
                </Link>
              </div>
            </div>
          ))}
          <div className="rounded-3xl border border-dashed border-charcoal/25 p-6 sm:p-8 flex flex-col justify-center text-charcoal/60">
            <p className="font-bold text-charcoal">More categories coming</p>
            <p className="mt-1.5 text-sm">
              New Pickloo products will appear here once the owner confirms them — nothing
              invented, nothing listed early.
            </p>
          </div>
        </div>
      </section>

      {/* Size ritual — the three jars as a journey, not cards */}
      <Reveal><section className={sectionClass} aria-labelledby="ritual-heading">
        <Eyebrow>Choose your jar</Eyebrow>
        <h2 id="ritual-heading" className="mt-2 text-3xl font-bold text-charcoal sm:text-4xl">One flavour. Three rituals.</h2>
        <div className="relative mt-10 grid gap-10 sm:grid-cols-3 sm:gap-6">
          <span aria-hidden="true" className="absolute left-0 right-0 top-24 hidden border-t-2 border-dashed border-primary/30 sm:block" />
          {PRODUCTS.map((p, i) => (
            <Link key={p.id} href={`/products/${p.slug}`} className={`group relative text-center ${i === 1 ? "sm:-translate-y-6" : ""}`}>
              <span className="relative mx-auto block aspect-[4/3] w-full max-w-xs overflow-hidden rounded-2xl bg-white transition-transform duration-300 group-hover:-translate-y-1.5">
                <Image src={p.image} alt={p.imageAlt} fill sizes="(max-width: 640px) 90vw, 320px" className="object-contain" />
                <span className="absolute right-3 top-3 grid h-12 w-12 rotate-[-8deg] place-items-center rounded-full bg-charcoal text-[11px] font-extrabold leading-tight text-white ring-2 ring-secondary">{p.weightGrams}<span className="-mt-1">g</span></span>
              </span>
              <span className="mt-4 block text-xs font-bold uppercase tracking-[0.2em] text-secondary-dark">{["First taste", "The family jar", "Full chatkara"][i]}</span>
              <span className="mt-1 block text-lg font-extrabold text-charcoal group-hover:text-primary-dark">{p.name}</span>
              <span className="mt-1 block"><span className="font-extrabold">{formatNpr(p.pricePaisa)}</span></span>
            </Link>
          ))}
        </div>
      </section></Reveal>

      {/* Pairing — verified serving copy only */}
      <Reveal><section className="mt-16 bg-secondary-dark text-white sm:mt-24" aria-labelledby="pairing-heading">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-5">
            <Eyebrow light>On the plate</Eyebrow>
            <h2 id="pairing-heading" className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">Made for the meals<br /><span className="italic text-primary-light">you already love.</span></h2>
            <p className="mt-4 max-w-sm text-white/80">Pickloo exists to add flavour, fun and chatkara to everyday food. {SITE.tagline}</p>
            <div className="relative mt-6 aspect-[4/3] max-w-md overflow-hidden rounded-3xl">
              <Image src="/images/pickloo/dal-bhat-pairing.jpg" alt="Pickloo chicken pickle jar beside a dal-bhat thali on a wooden table" fill sizes="(max-width: 1024px) 90vw, 448px" className="object-cover" />
            </div>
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
      </section></Reveal>

      {/* Best Selling Products — honest label, no invented rankings */}
      <section className={sectionClass} aria-labelledby="best-heading">
        <SectionHeading
          id="best-heading"
          eyebrow="Shop the range"
          title="The Pickloo Family"
          note="The full Pickloo Family range — three jar sizes, one signature flavour."
          href="/best-sellers"
        />
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PRODUCTS.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Promotional banner — active demo banner, verified-facts fallback */}
      <PromoBanner />

      {/* Featured Products — spotlight + rest of range */}
      <section className={sectionClass} aria-labelledby="featured-heading">
        <SectionHeading
          id="featured-heading"
          eyebrow="Spotlight"
          title="Featured Products"
          note="A closer look at the range — three jar sizes, one signature flavour."
          href="/shop"
        />
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <div className="bg-white rounded-3xl border border-primary-dark/40 p-6 sm:p-8 grid sm:grid-cols-2 gap-6 items-center">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-white">
              <Image src={featured.image} alt={featured.imageAlt} fill sizes="(max-width: 1024px) 90vw, 400px" className="object-contain transition-transform duration-300 hover:scale-[1.03]" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-dark">Featured jar</p>
              <h3 className="mt-1 text-2xl font-extrabold text-charcoal">{featured.name}</h3>
              <p className="text-sm text-charcoal/60">{featured.weightGrams}g · Chicken Pickle</p>
              <p className="mt-3 text-sm text-charcoal/70">{featured.description}</p>
              <p className="mt-4">
<span className="text-2xl font-extrabold text-charcoal">{formatNpr(featured.pricePaisa)}</span>
              </p>
              <Link href={`/products/${featured.slug}`} className={`${primaryButton} inline-block mt-5 px-6 py-2.5 text-sm`}>
                View Product →
              </Link>
            </div>
          </div>
          <div className="grid gap-5">
            {others.map((p) => (
              <Link
                key={p.id}
                href={`/products/${p.slug}`}
                className="bg-white rounded-[2rem] border border-line shadow-card hover:border-primary-dark/50 transition-colors p-5 flex items-center gap-5"
              >
                <span className="relative h-24 w-32 shrink-0 overflow-hidden rounded-2xl bg-white">
                  <Image src={p.image} alt={p.imageAlt} fill sizes="96px" className="object-contain" />
                </span>
                <span className="min-w-0">
                  <span className="block font-extrabold text-charcoal">{p.name}</span>
                  <span className="block text-sm text-charcoal/60">{p.weightGrams}g · Chicken Pickle</span>
                  <span className="mt-1 block">
<span className="font-extrabold text-charcoal">{formatNpr(p.pricePaisa)}</span>
                  </span>
                </span>
                <span aria-hidden="true" className="ml-auto text-primary-dark font-bold">→</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* New Arrivals */}
      <section className={sectionClass} aria-labelledby="new-heading">
        <SectionHeading
          id="new-heading"
          eyebrow="Just landed"
          title="New Arrivals"
          note="The current Pickloo Family jars."
          href="/new-arrivals"
        />
        <div className="no-scrollbar -mx-4 mt-6 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
          {[...PRODUCTS].reverse().map((product) => (
            <div key={product.id} className="w-[85vw] max-w-sm shrink-0 snap-start sm:w-[calc(50%-0.625rem)] sm:max-w-none lg:w-[calc(33.333%-0.875rem)]">
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      </section>

      {/* Special Offers — compare-at savings only */}
      <section className={sectionClass} aria-labelledby="offers-heading">
        <SectionHeading
          id="offers-heading"
          eyebrow="Honest pricing"
          title="Jar Prices"
          note="One clear price per jar. Delivery charge is confirmed by phone."
          href="/offers"
        />
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {PRODUCTS.map((p) => (
            <div
              key={p.id}
              className="bg-white rounded-[2rem] border border-line shadow-card hover:border-primary-dark/50 transition-colors p-6 text-center"
            >
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-dark">{p.weightGrams}g jar</p>
              <h3 className="mt-1 font-extrabold text-charcoal">{p.name}</h3>
              <p className="mt-3 text-3xl font-extrabold text-charcoal">{formatNpr(p.pricePaisa)}</p>
              <div>
                <Link href={`/products/${p.slug}`} className={`${primaryButton} inline-block mt-5 px-6 py-2.5 text-sm`}>
                  View Jar
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Editorial story split */}
      <Reveal><section className={`${sectionClass} relative overflow-hidden rounded-[2rem] bg-charcoal-deep text-white`}>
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
                <Image src="/images/pickloo/founders-friends.jpg" alt="Three friends smiling together" fill sizes="(max-width: 1024px) 90vw, 480px" className="object-cover" />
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
      </section></Reveal>


      {/* FAQ accordion — verified content */}
      <section className={sectionClass} aria-labelledby="faq-heading">
        <SectionHeading
          id="faq-heading"
          eyebrow="Good to know"
          title="Frequently Asked Questions"
          href="/faq"
          linkLabel="All Questions →"
        />
        <div className="mt-6 grid gap-3 lg:grid-cols-2 items-start">
          {FAQS.slice(0, 6).map((faq) => (
            <details key={faq.question} className="bg-white rounded-2xl border border-line px-6 py-4 group">
              <summary className="font-bold text-charcoal cursor-pointer list-none flex justify-between gap-4">
                {faq.question}
                <span aria-hidden="true" className="text-primary-dark group-open:rotate-45 transition-transform">+</span>
              </summary>
              <p className="mt-3 text-sm text-charcoal/70 leading-relaxed">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Newsletter + support */}
      <section className={`${sectionClass} grid gap-5 lg:grid-cols-2`}>
        <div className="bg-charcoal-deep text-white rounded-3xl p-8">
          <h2 className="text-2xl font-extrabold">Join Our Newsletter</h2>
          <p className="mt-2 text-white/80 text-sm">
Get updates on new products and store news from Pickloo.
          </p>
          <div className="mt-5">
            <NewsletterForm />
          </div>
        </div>
        <div className="bg-white rounded-[2rem] border border-line shadow-card p-8">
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
        </div>
      </section>
    </main>
  );
}
