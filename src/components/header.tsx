"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useStore } from "./store-provider";
import { SITE } from "@/lib/site";
import { searchCatalogue } from "@/lib/cart-logic";
import { formatNpr } from "@/lib/money";
import { Wordmark } from "./brand";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "motion/react";
import { MOTION, motionTransition } from "@/lib/motion";
import { CartIcon } from "./cart-icon";
import { pageContainer } from "@/lib/layout";
import { useScrollFlag } from "./use-scroll-flag";
import { useSlidingPill } from "./motion/sliding-pill";

// Lazy-load Clerk UI out of the storefront initial bundle.
const HeaderAuth = dynamic(() => import("./header-auth"), { ssr: false });
// Provider for the avatar only, also lazy: signed-out visitors load
// neither the avatar nor Clerk itself.
const ClerkScope = dynamic(
  () => import("./clerk-scope").then((m) => m.ClerkScope),
  { ssr: false },
);
import { clerkConfigured, hasClerkSessionCookie } from "@/lib/clerk";

// Primary navigation lives at the bottom (owner request 2026-12-31):
// a full-width bar on phones, a floating pill on desktop. The top bar
// keeps only logo, search, wishlist, cart and account. About/Contact/
// Track Order stay in the footer, so nothing is unreachable.
const BOTTOM_NAV = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/categories", label: "Categories" },
  { href: "/cart", label: "Cart" },
  { href: "/account", label: "Account" },
];
// Desktop pill has room for two more shop links; phones keep five
// equal columns so every tap target stays above 44px at 320px wide.
const BOTTOM_NAV_DESKTOP_EXTRA = [
  { href: "/best-sellers", label: "Full Range" },
  { href: "/offers", label: "Offers" },
];
// Work surfaces keep their own chrome: no floating pill over admin or
// checkout actions on desktop. Phones keep the bar everywhere, as before.
const NO_DESKTOP_PILL = ["/admin", "/staff", "/support", "/inventory", "/delivery-dashboard", "/finance", "/checkout", "/login", "/register"];

function BottomNavIcon({ name, active }: { name: string; active: boolean }) {
  const common = {
    width: 24, height: 24, viewBox: "0 0 24 24", fill: active ? "currentColor" : "none",
    fillOpacity: active ? 0.18 : undefined, stroke: "currentColor",
    strokeWidth: active ? 2.5 : 1.8, strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const, "aria-hidden": true, focusable: false,
  };
  if (name === "Home") return (<svg {...common}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M9.5 21v-6h5v6" /></svg>);
  if (name === "Account") return (<svg {...common}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="10" r="3.2" /><path d="M5.5 19.5c1.6-2.4 4-3.6 6.5-3.6s4.9 1.2 6.5 3.6" /></svg>);
  if (name === "Cart") return <CartIcon active={active} />;
  if (name === "Categories") return (<svg {...common}><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></svg>);
  if (name === "Full Range") return (<svg {...common}><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z" /></svg>);
  if (name === "Offers") return (<svg {...common}><path d="M3.5 12.5v-9h9l8 8-9 9-8-8Z" /><circle cx="8" cy="8" r="1.6" /></svg>);
  // Shop: shopping bag.
  return (<svg {...common}><path d="M5 8h14l-1.2 12.2a1.8 1.8 0 0 1-1.8 1.6H8a1.8 1.8 0 0 1-1.8-1.6L5 8Z" /><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" /></svg>);
}

function SearchBox({ id, onNavigate }: { id: string; onNavigate?: () => void }) {
  const router = useRouter();
  // Live catalogue from the store provider (DB price/name, archived
  // hidden); static fallback until /api/products lands.
  const { catalogue } = useStore();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const suggestions = useMemo(
    () => searchCatalogue(catalogue, query),
    [catalogue, query],
  );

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
        placeholder="Search chicken pickle, 250 gm, 500 gm…"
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
                  <span className="block text-xs text-charcoal/65">{p.weightGrams} gm · Chicken Pickle</span>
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
  const headerRef = useRef<HTMLElement>(null);
  // One boolean for "the page has left the top". setState only runs when the
  // value actually flips, so scrolling does not re-render the header.
  const scrolled = useScrollFlag(useCallback(() => window.scrollY > 8, []));
  // Publish the live header height so the shop's sticky filter bar can sit
  // exactly under it. Measured 68px at 390px wide today; the variable keeps
  // the two in sync if the header ever changes height.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty("--header-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Clerk UI chunk loads only for visitors with a session cookie;
  // signed-out storefront visitors never download it. Re-checked on
  // navigation so the avatar appears right after sign-in.
  const [hasSession, setHasSession] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [hoveredLink, setHoveredLink] = useState<string | null>(null);
  const searchBtnRef = useRef<HTMLButtonElement>(null);
  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    searchBtnRef.current?.focus();
  }, []);
  useEffect(() => {
    setHasSession(hasClerkSessionCookie(document.cookie));
  }, [pathname]);
  useEffect(() => {
    if (searchOpen) document.getElementById("site-search-mobile")?.focus();
  }, [searchOpen]);
  // Bottom-nav sliding indicator (Option B): one maroon pill slides to
  // the active item; hidden-item guard lives in useSlidingPill.
  const navItems = [...BOTTOM_NAV.slice(0, 3), ...BOTTOM_NAV_DESKTOP_EXTRA, ...BOTTOM_NAV.slice(3)];
  const navActiveIndex = navItems.findIndex((item) =>
    item.href === "/" ? pathname === "/"
      : item.href === "/shop" ? pathname.startsWith("/shop") || pathname.startsWith("/products")
      : pathname.startsWith(item.href));
  const navPill = useSlidingPill(navActiveIndex, "bg-maroon shadow-[0_8px_20px_rgb(122_16_38/0.35)]");

  return (
    <>
    <header ref={headerRef} data-scrolled={scrolled ? "true" : undefined} className="pk-header sticky top-0 z-40 pt-2 sm:pt-3">
      {/* Live region present from first render: the real add-to-cart
          confirmation for screen readers, plane or no plane. */}
      <p aria-live="polite" className="sr-only">
        {hydrated && itemCount > 0 ? `${itemCount} jar${itemCount === 1 ? "" : "s"} in your cart` : ""}
      </p>
      <div className={pageContainer}>
       <motion.div
        data-floating-nav
        data-scrolled={scrolled ? "true" : undefined}
        data-search-open={searchOpen ? "true" : undefined}
        initial={reduced ? false : { y: -18, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={motionTransition(0.45, reduced)}
        className="pk-floating-nav relative"
       >
        <div aria-hidden="true" className="pk-progressive-blur"><span /><span /><span /><span /></div>
        <div className={`relative z-[1] flex items-center gap-2 px-3 transition-[padding] duration-300 sm:gap-4 sm:px-5 ${scrolled ? "py-1.5" : "py-2.5"}`}>
          <Link href="/" className="flex min-h-11 shrink-0 flex-col justify-center leading-none" aria-label="PICKLOO home">
<Wordmark />
            <span className="sr-only">{SITE.tagline}</span>
          </Link>

          <nav aria-label="Shop" className="ml-2 hidden items-center gap-1 lg:flex" onMouseLeave={() => setHoveredLink(null)}>
            {BOTTOM_NAV.slice(0, 3).concat(BOTTOM_NAV_DESKTOP_EXTRA[1]).map((item) => {
              const active = item.href === "/" ? pathname === "/" : item.href === "/shop" ? pathname.startsWith("/shop") || pathname.startsWith("/products") : pathname.startsWith(item.href);
              const lit = hoveredLink === item.href || (hoveredLink === null && active);
              return (
                <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
                  onMouseEnter={() => setHoveredLink(item.href)} onFocus={() => setHoveredLink(item.href)}
                  className={`pk-top-link ${lit ? "text-white" : "text-charcoal/75 hover:text-maroon"}`}>
                  {lit && <motion.span layoutId="pk-top-pill" className="pk-top-pill" transition={motionTransition(reduced ? 0 : 0.28, reduced)} />}
                  <span className="relative z-[1]">{item.label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="hidden md:block flex-1 max-w-md ml-auto">
            <SearchBox id="site-search" />
          </div>

          <div className="flex items-center gap-1 sm:gap-2 ml-auto md:ml-0">
            <button ref={searchBtnRef} type="button" onClick={() => setSearchOpen(true)} aria-expanded={searchOpen} aria-label="Search products" className={`grid min-h-11 min-w-11 place-items-center px-2 py-2 hover:text-primary-dark md:hidden ${searchOpen ? "hidden" : ""}`}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            </button>
            <Link href="/account" className="hidden px-2 py-2 text-sm font-medium hover:text-primary-dark min-[420px]:inline" aria-label="Customer dashboard">
              Account
            </Link>
            {clerkConfigured && hasSession && (
              <ClerkScope><HeaderAuth /></ClerkScope>
            )}
            <Link
              href="/shop?wishlist=1"
              className="relative grid min-h-11 min-w-11 place-items-center px-2 py-2 text-sm font-medium hover:text-primary-dark"
              aria-label={`Wishlist, ${hydrated ? wishlist.length : 0} item${hydrated && wishlist.length === 1 ? "" : "s"}`}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 20.5C7 16.5 3.5 13.2 3.5 9.3A4.6 4.6 0 0 1 12 6a4.6 4.6 0 0 1 8.5 3.3c0 3.9-3.5 7.2-8.5 11.2Z" /></svg>
              {hydrated && wishlist.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-primary-dark text-white text-[11px] rounded-full px-1.5 py-0.5">
                  {wishlist.length}
                </span>
              )}
            </Link>
            <Link
              href="/cart"
              data-cart-target="header"
              className="relative grid min-h-11 min-w-11 place-items-center px-2 py-2 text-sm font-medium hover:text-primary-dark"
              aria-label={`Cart, ${hydrated ? itemCount : 0} jar${hydrated && itemCount === 1 ? "" : "s"}`}
            >
              <CartIcon />
              {hydrated && itemCount > 0 && (
                <motion.span
                  key={itemCount}
                  data-cart-badge
                  initial={{ scale: 1 }}
                  animate={{ scale: reduced ? 1 : [...MOTION.badgePopKeyframes] }}
                  transition={motionTransition(MOTION.badgePopDurationS, reduced)}
                  className="absolute -top-0.5 -right-0.5 bg-primary-dark text-white text-[11px] rounded-full px-1.5 py-0.5"
                >
                  {itemCount}
                </motion.span>
              )}
            </Link>
          </div>
        </div>
        {searchOpen && (
          <div className="pk-search-expand relative z-[1] flex items-center gap-2 px-3 pb-3 md:hidden" onKeyDown={(e) => { if (e.key === "Escape") closeSearch(); }}>
            <div className="min-w-0 flex-1"><SearchBox id="site-search-mobile" onNavigate={() => setSearchOpen(false)} /></div>
            <button type="button" onClick={closeSearch} aria-label="Close search" className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-full border border-charcoal/20 bg-white font-bold">×</button>
          </div>
        )}
       </motion.div>
      </div>
    </header>
    {/* Outside <header>: its backdrop-filter would trap this fixed bar
        at the header's bottom edge instead of the viewport's. */}
      <nav
        ref={navPill.containerRef as never}
        aria-label="Primary"
        data-search-expanded={searchOpen ? "true" : undefined} className={`pk-nav fixed inset-x-2 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-40 grid grid-cols-5 rounded-full border border-line p-1.5 shadow-dialog lg:inset-x-auto lg:left-1/2 lg:bottom-5 lg:flex lg:-translate-x-1/2 lg:items-center lg:gap-1 ${NO_DESKTOP_PILL.some((r) => pathname.startsWith(r)) ? "lg:hidden" : ""}`}
      >
        {navPill.pill}
        {navItems.map((item, itemIndex) => {
          const desktopOnly = BOTTOM_NAV_DESKTOP_EXTRA.some((e) => e.href === item.href);
          const active =
            item.href === "/"
              ? pathname === "/"
              : item.href === "/shop"
                ? pathname.startsWith("/shop") || pathname.startsWith("/products")
                : pathname.startsWith(item.href);
          const count = hydrated ? itemCount : 0;
          return (
            <Link
              ref={navPill.setItemRef(itemIndex) as never}
              key={item.href}
              href={item.href}
              prefetch={item.href === "/" || item.href === "/shop" ? undefined : false}
              {...(item.href === "/cart" ? { "data-cart-target": "mobile" } : {})}
              aria-current={active ? "page" : undefined}
              aria-label={item.href === "/cart" ? `Cart, ${count} jar${count === 1 ? "" : "s"}` : item.label}
              className={`relative z-10 ${desktopOnly ? "hidden lg:flex" : "flex"} min-h-12 min-w-11 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] leading-none focus-visible:outline-2 focus-visible:outline-primary-dark lg:min-h-11 lg:flex-row lg:gap-2 lg:rounded-full lg:px-4 lg:text-[13px] font-bold ${active ? "text-white" : "text-charcoal/65 hover:text-primary-dark"}`}
            >
              <motion.span className="relative block h-6 w-6 shrink-0" animate={{ scale: active && !reduced ? MOTION.bottomNavActiveScale : 1 }} transition={motionTransition(MOTION.bottomNavDurationS, reduced)}>
                <BottomNavIcon name={item.label} active={active} />
                {item.href === "/cart" && count > 0 && (
                  <motion.span key={count} aria-hidden="true" data-cart-badge initial={{ scale: 1 }} animate={{ scale: reduced ? 1 : [...MOTION.badgePopKeyframes] }} transition={motionTransition(MOTION.badgePopDurationS, reduced)} className="absolute -right-2.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary-dark px-1 text-[11px] font-extrabold leading-none text-white">
                    {Math.min(count, 99)}
                  </motion.span>
                )}
              </motion.span>
              <span className="whitespace-nowrap">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
