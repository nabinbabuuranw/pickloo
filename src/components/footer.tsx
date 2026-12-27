import Link from "next/link";
import { SITE } from "@/lib/site";
import { TerraceMotif, Wordmark } from "./brand";

const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Shop",
    links: [
      { href: "/shop", label: "All Products" },
      { href: "/categories", label: "Categories" },
      { href: "/best-sellers", label: "Best Sellers" },
      { href: "/new-arrivals", label: "New Arrivals" },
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

export function Footer() {
  return (
    <footer className="bg-charcoal-deep text-white mt-20 border-t-4 border-primary">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-14 sm:py-16 grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Wordmark tone="light" className="text-3xl" />
          <p className="mt-1 text-white/80 text-sm">{SITE.tagline}</p>
          <p className="mt-4 text-sm text-white/80">
            {SITE.location}
            <br />
            <a href={SITE.phoneHref} className="underline underline-offset-2 hover:text-white">
              {SITE.phoneDisplay}
            </a>
            <br />
            <a href={`mailto:${SITE.email}`} className="underline underline-offset-2 hover:text-white">
              {SITE.email}
            </a>
          </p>
          <p className="mt-3 text-sm text-white/80 flex gap-4">
            <a href={SITE.instagram} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-white">
              Instagram
            </a>
            <a href={SITE.tiktok} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-white">
              TikTok
            </a>
          </p>
          <p className="mt-4 text-xs text-white/60">
            We make everyday food exciting. Made in Inaruwa-1, Sunsari, Nepal.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="font-sans text-xs font-bold uppercase tracking-[0.22em] mb-4 text-primary-light">{col.title}</h2>
            <ul className="space-y-2 text-sm text-white/80">
              {col.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="hover:text-primary-light underline-offset-2 hover:underline">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div aria-hidden="true" className="overflow-hidden px-4 select-none">
        <TerraceMotif className="mx-auto w-full max-w-3xl text-primary/50" />
        <p className="text-center font-extrabold leading-none tracking-tight text-white/10 text-[18vw] lg:text-[11rem] -mb-[0.22em]">PICKLOO</p>
      </div>
      <div className="border-t border-white/15">
        <p className="mx-auto max-w-7xl px-4 sm:px-6 py-4 text-xs text-white/60">
          © {new Date().getFullYear()} PICKLOO, {SITE.location}. Made with love in Nepal.
        </p>
      </div>
    </footer>
  );
}
