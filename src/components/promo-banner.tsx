"use client";
import Link from "next/link";
import { useDemo } from "./demo-provider";
import { useBackend } from "./use-backend";
import { activeBanner } from "@/lib/demo-db";
import { SITE } from "@/lib/site";
import { containerClass } from "@/lib/layout";

const primaryButton =
  "rounded-full bg-primary-dark text-white font-semibold hover:bg-primary-darker transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark";

/** Homepage promo banner: active demo banner (Admin → Banners) with the
 * verified-facts fallback. Real publishing arrives with the backend. */
export function PromoBanner() {
  const { db } = useDemo();
  const backend = useBackend();
  // Real backend (or still checking): verified-facts fallback only —
  // a visitor's local demo banner must never show on the live homepage.
  const banner = backend.dbConfigured || backend.loading
    ? undefined
    : activeBanner(db, "promo");
  const title = banner?.title ?? "Everyday food, made exciting.";
  const subtitle = banner?.subtitle ??
    `Signature chicken pickle from ${SITE.location}. Questions? Call ${SITE.phoneDisplay}.`;
  return (
    <section className={containerClass("mt-16 sm:mt-24")} aria-label="Pickloo announcement">
      <div className="bg-charcoal-deep text-white rounded-[2rem] px-6 py-10 sm:py-12 sm:px-12 grid gap-6 md:grid-cols-[1fr_auto] items-center">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-light">
            Made in Inaruwa · Cash on Delivery
          </p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold">{title}</h2>
          <p className="mt-2 text-white/75 text-sm max-w-xl">{subtitle}</p>
        </div>
        {banner?.ctaText && banner.ctaLink.startsWith("/") ? (
          <Link href={banner.ctaLink} className={`${primaryButton} px-7 py-3 text-center`}>
            {banner.ctaText}
          </Link>
        ) : (
          <Link href="/shop" className={`${primaryButton} px-7 py-3 text-center`}>
            Shop the Range
          </Link>
        )}
      </div>
    </section>
  );
}
