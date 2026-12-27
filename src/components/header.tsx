"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { useStore } from "./store-provider";
import { SITE } from "@/lib/site";
import { PRODUCTS } from "@/lib/products";
import { formatNpr } from "@/lib/money";
import { Wordmark } from "./brand";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "motion/react";
import { MOTION, motionTransition } from "@/lib/motion";
import { CartDrawer } from "./cart-drawer";

// Lazy-load Clerk UI out of the storefront initial bundle.
const HeaderAuth = dynamic(() => import("./header-auth"), { ssr: false });
import { clerkConfigured } from "@/lib/clerk";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/categories", label: "Categories" },
  { href: "/best-sellers", label: "Best Sellers" },
  { href: "/new-arrivals", label: "New Arrivals" },
  { href: "/offers", label: "Offers" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
];

function SearchBox({ id, onNavigate }: { id: string; onNavigate?: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return PRODUCTS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        `${p.weightGrams}g`.includes(q) ||
        "chicken pickle".includes(q),
    ).slice(0, 5);
  }, [query]);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    setOpen(false);
    onNavigate?.();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  }

  return (
    <form onSubmit={onSearch} role="search" className="relative w-full">
      <label htmlFor={id} className="sr-only">Search products</label>
      <input
        id={id}
        type="search"
        value={query}
        autoComplete="off"
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
        placeholder="Search chicken pickle, 250g, 500g…"
        className="w-full rounded-full border border-charcoal/20 bg-white px-4 py-2.5 pr-11 text-sm focus:outline-2 focus:outline-primary-dark"
        aria-expanded={open && suggestions.length > 0}
      />
      <button
        type="submit"
        aria-label="Search"
        className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-charcoal text-primary-light hover:bg-primary-dark hover:text-white focus-visible:outline-2 focus-visible:outline-primary-dark"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="mx-auto h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      </button>
      {open && suggestions.length > 0 && (
        <ul
          aria-label="Product suggestions"
          className="absolute left-0 right-0 top-full mt-2 z-50 bg-white border border-line rounded-2xl shadow-lg overflow-hidden"
        >
          {suggestions.map((p) => (
            <li key={p.id}>
              <Link
                href={`/products/${p.slug}`}
                onClick={() => {
                  setOpen(false);
                  onNavigate?.();
                }}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-warm focus-visible:outline-2 focus-visible:outline-primary-dark"
              >
                <span>
                  <span className="font-semibold text-charcoal">{p.name}</span>
                  <span className="block text-xs text-charcoal/60">{p.weightGrams}g · Chicken Pickle</span>
                </span>
                <span className="font-bold text-primary-dark">{formatNpr(p.pricePaisa)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

export function Header() {
  const reduced = useReducedMotion();
  const { itemCount, wishlist, hydrated } = useStore();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-line shadow-[0_1px_0_rgb(37_37_37/0.04)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-center gap-3 sm:gap-6 py-3">
          <Link href="/" className="shrink-0 leading-none" aria-label="PICKLOO home">
<Wordmark />
            <span className="mt-0.5 hidden text-[11px] text-charcoal/70 sm:block">{SITE.tagline}</span>
          </Link>

          <div className="hidden md:block flex-1 max-w-xl ml-auto">
            <SearchBox id="site-search" />
          </div>

          <div className="flex items-center gap-1 sm:gap-2 ml-auto md:ml-0">
            <Link href="/track-order" className="hidden xl:inline px-2 py-2 text-sm font-medium hover:text-primary-dark">
              Track Order
            </Link>
            <Link href="/account" className="hidden px-2 py-2 text-sm font-medium hover:text-primary-dark min-[420px]:inline" aria-label="Customer dashboard">
              Account
            </Link>
            {clerkConfigured && <HeaderAuth />}
            <Link
              href="/shop?wishlist=1"
              className="relative px-2 py-2 text-sm font-medium hover:text-primary-dark"
              aria-label={`Wishlist, ${hydrated ? wishlist.length : 0} item${hydrated && wishlist.length === 1 ? "" : "s"}`}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 20.5C7 16.5 3.5 13.2 3.5 9.3A4.6 4.6 0 0 1 12 6a4.6 4.6 0 0 1 8.5 3.3c0 3.9-3.5 7.2-8.5 11.2Z" /></svg>
              {hydrated && wishlist.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-primary-dark text-white text-[10px] rounded-full px-1.5 py-0.5">
                  {wishlist.length}
                </span>
              )}
            </Link>
            <Link
              href="/cart"
              className="relative px-2 py-2 text-sm font-medium hover:text-primary-dark"
              aria-label={`Cart, ${hydrated ? itemCount : 0} item${hydrated && itemCount === 1 ? "" : "s"}`}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h2l2.4 12.2a1.5 1.5 0 0 0 1.5 1.2h8.9a1.5 1.5 0 0 0 1.5-1.2L21 8H6" /><circle cx="10" cy="21" r="1" fill="currentColor" /><circle cx="18" cy="21" r="1" fill="currentColor" /></svg>
              {hydrated && itemCount > 0 && (
                <motion.span
                  key={itemCount}
                  initial={{ scale: 1 }}
                  animate={{ scale: reduced ? 1 : [...MOTION.badgePopKeyframes] }}
                  transition={motionTransition(MOTION.badgePopDurationS, reduced)}
                  className="absolute -top-0.5 -right-0.5 bg-primary-dark text-white text-[10px] rounded-full px-1.5 py-0.5"
                >
                  {itemCount}
                </motion.span>
              )}
            </Link>
            <button
              type="button"
              className="lg:hidden px-2 py-2 text-xl"
              aria-expanded={menuOpen}
              aria-label="Toggle navigation menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h10" /></svg>
            </button>
          </div>
        </div>

        <nav aria-label="Primary" className="hidden lg:flex items-center gap-1 border-t border-charcoal/5">
          {NAV.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`px-3.5 py-3 text-[13px] font-semibold uppercase tracking-[0.08em] border-b-2 focus-visible:outline-2 focus-visible:outline-primary-dark ${
                  active
                    ? "border-primary-dark text-primary-dark"
                    : "border-transparent text-charcoal hover:text-primary-dark"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {menuOpen && (
          <div className="lg:hidden pb-4">
            <div className="md:hidden mb-3">
              <SearchBox id="site-search-mobile" onNavigate={() => setMenuOpen(false)} />
            </div>
            <nav aria-label="Mobile" className="grid gap-1">
              {[...NAV, { href: "/track-order", label: "Track Order" }, { href: "/faq", label: "FAQ" }].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="px-3 py-2 rounded-lg text-sm font-medium hover:bg-warm hover:text-primary-dark"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        )}
      </div>
      <nav aria-label="Mobile quick navigation" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-white lg:hidden">
        {[{href:"/",label:"Home"},{href:"/shop",label:"Shop"},{href:"/cart",label:"Cart"},{href:"/account",label:"Account"}].map((item)=>{
          const active = item.href==="/" ? pathname==="/" : pathname.startsWith(item.href);
          return <Link key={item.href} href={item.href} aria-current={active?"page":undefined} className={`py-3 text-center text-xs font-bold uppercase tracking-wide ${active?"text-primary-dark":"text-charcoal/60"}`}><motion.span className="inline-block" animate={{ scale: active && !reduced ? MOTION.bottomNavActiveScale : 1 }} transition={motionTransition(MOTION.bottomNavDurationS, reduced)}>{item.label}{item.href==="/cart"&&hydrated&&itemCount>0?` (${itemCount})`:""}</motion.span></Link>;
        })}
      </nav>
      <CartDrawer />
    </header>
  );
}
