import Link from "next/link";
import { SITE } from "@/lib/site";
import { TerraceMotif, Wordmark } from "./brand";
import { ScrollReveal } from "./scroll-reveal";
import {
  getPublishedContent, getStoreSettings,
} from "@/lib/server/storefront-content";
import { containerClass } from "@/lib/layout";
import { getSetupValues } from "@/lib/server/setup";

const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Shop",
    links: [
      { href: "/shop", label: "All Products" },
      { href: "/categories", label: "Categories" },
      { href: "/best-sellers", label: "Full Range" },
      { href: "/new-arrivals", label: "Current Range" },
      { href: "/offers", label: "Offers" },
      { href: "/search", label: "Search" },
      { href: "/cart", label: "Cart" },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/faq", label: "FAQ" },
      { href: "/track-order", label: "Track Order" },
      { href: "/shipping", label: "Shipping" },
      { href: "/delivery", label: "Delivery Areas & Fees" },
      { href: "/returns", label: "Returns" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About Pickloo" },
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];

export async function Footer() {
  const [settings, footerContent, setup] = await Promise.all([
    getStoreSettings(), getPublishedContent("footer"), getSetupValues(),
  ]);
  const location = settings?.address || SITE.location;
  // Public contact is the Nepal shop number only. A foreign number in
  // store settings (e.g. an order-alert recipient) must never leak into
  // the footer; alert recipients live in notification_recipients.
  const settingsPhone = settings?.phone?.trim();
  const phone = settingsPhone?.startsWith("+977") ? settingsPhone : SITE.phoneDisplay;
  const email = settings?.email || SITE.email;
  return (
    <footer className="pk-footer pb-[calc(5.5rem+env(safe-area-inset-bottom))] text-white lg:pb-24">
      <div className={containerClass("py-14 sm:py-16 grid gap-10 sm:grid-cols-2 lg:grid-cols-5")}>
        <div className="lg:col-span-2">
          <Wordmark tone="light" className="text-3xl" />
          <p className="mt-1 text-white/80 text-sm">{SITE.tagline}</p>
          <p className="mt-4 text-sm text-white/80">
            {location}
            <br />
            <a href={`tel:${phone.replace(/[^+0-9]/g, "")}`} className="underline underline-offset-2 hover:text-white">
              {phone}
            </a>
            <br />
            <a href={`mailto:${email}`} className="underline underline-offset-2 hover:text-white">
              {email}
            </a>
          </p>
          {(setup.supportHours || setup.foodLicenceNo) && (
            <p className="mt-3 text-sm text-white/80">
              {setup.supportHours && <>Support hours: {setup.supportHours}<br /></>}
              {setup.foodLicenceNo && <>Food licence no. {setup.foodLicenceNo}</>}
            </p>
          )}
          <p className="mt-3 text-sm text-white/80 flex gap-4">
            <a href={SITE.instagram} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-white">
              Instagram
            </a>
            <a href={SITE.tiktok} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-white">
              TikTok
            </a>
          </p>
          <p className="mt-4 text-xs text-white/60">
            {footerContent ? footerContent.body
              : "We make everyday food exciting. Made in Inaruwa-1, Sunsari, Nepal."}
          </p>
        </div>
        {COLUMNS.map((col, i) => (
          <ScrollReveal key={col.title} index={i} variant={i % 2 ? "right" : "left"}><nav aria-label={col.title}>
            <h2 className="font-sans text-xs font-bold uppercase tracking-[0.22em] mb-4 text-primary-light">{col.title}</h2>
            <ul className="space-y-2 text-sm text-white/80">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} prefetch={false} className="cine-link inline-block py-1 hover:text-primary-light underline-offset-2 hover:underline">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav></ScrollReveal>
        ))}
      </div>
      <div aria-hidden="true" className="overflow-hidden px-4 select-none">
        <TerraceMotif className="mx-auto w-full max-w-3xl text-primary/50" />
        <p className="text-center font-extrabold leading-none tracking-tight text-white/10 text-[18vw] lg:text-[11rem]">PICKLOO</p>
      </div>
      <div className="border-t border-white/15">
        <p className={containerClass("py-4 text-xs text-white/60")}>
          © 2026 PICKLOO, Inaruwa-1, Sunsari, Nepal. Made with love in Nepal.
          Website Developer:{" "}
          <a href="https://nabinbabuuranw.com.np" target="_blank" rel="noopener noreferrer"
            className="font-semibold text-white/80 underline underline-offset-2 hover:text-white">
            Nabin Uranw
          </a>
        </p>
      </div>
    </footer>
  );
}
