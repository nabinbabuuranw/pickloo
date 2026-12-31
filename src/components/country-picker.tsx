"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { COUNTRIES, flagOf, type Country } from "@/lib/countries";

export function CountryPicker({
  value, onChange, id,
}: { value: string; onChange: (iso2: string) => void; id?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const current = COUNTRIES.find((c) => c.iso2 === value) ?? COUNTRIES[0];

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    searchRef.current?.focus();
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  function close() {
    setOpen(false);
    setQ("");
    triggerRef.current?.focus();
  }

  const { popular, rest } = useMemo(() => {
    const needle = q.trim().toLowerCase().replace(/^\+/, "");
    const match = (c: Country) =>
      !needle ||
      c.name.toLowerCase().includes(needle) ||
      c.iso2.toLowerCase() === needle ||
      c.dial.startsWith(needle);
    const all = COUNTRIES.filter(match);
    return {
      popular: all.filter((c) => c.popular),
      rest: all.filter((c) => !c.popular).sort((a, b) => a.name.localeCompare(b.name)),
    };
  }, [q]);

  function pick(c: Country) {
    onChange(c.iso2);
    close();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab" || !panelRef.current) return;
    const f = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>("button, input, [href]"),
    ).filter((el) => !el.hasAttribute("disabled"));
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  const row = (c: Country) => (
    <li key={c.iso2}>
      <button
        type="button"
        onClick={() => pick(c)}
        className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left ${
          c.iso2 === current.iso2 ? "bg-primary-soft font-semibold" : "hover:bg-warm"
        }`}
      >
        <span aria-hidden="true" className="text-xl leading-none">{flagOf(c.iso2)}</span>
        <span className="min-w-0 flex-1 truncate text-sm">{c.name}</span>
        <span className="shrink-0 text-sm text-charcoal/60">+{c.dial}</span>
      </button>
    </li>
  );

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Country code: ${current.name} +${current.dial}. Change country`}
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-charcoal/20 bg-white px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-charcoal/60"
      >
        <span aria-hidden="true">{flagOf(current.iso2)}</span>
        <span>+{current.dial}</span>
        <span aria-hidden="true" className="text-charcoal/50">▾</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-[70]" onKeyDown={onKeyDown}>
          <button type="button" aria-label="Close country list"
            className="absolute inset-0 bg-charcoal-deep/40" onClick={close} />
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Choose country"
            className="absolute inset-x-0 bottom-0 flex max-h-[75dvh] flex-col rounded-t-[1.75rem] border border-line bg-white shadow-dialog"
          >
            <div className="flex items-center justify-between px-4 pt-3">
              <p className="font-bold text-charcoal">Country</p>
              <button type="button" onClick={close}
                className="min-h-11 px-2 text-sm font-semibold text-charcoal/70">Close</button>
            </div>
            <div className="px-4 pb-2">
              <input
                ref={searchRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                type="search"
                inputMode="search"
                autoComplete="off"
                placeholder="Search country or +code"
                aria-label="Search country or dial code"
                className="w-full min-h-11 rounded-xl border border-charcoal/20 bg-white px-4 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-charcoal/60"
              />
            </div>
            <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              {popular.length > 0 && (
                <li className="px-3 pt-2 pb-1 text-xs font-bold uppercase tracking-wide text-charcoal/50">Common</li>
              )}
              {popular.map(row)}
              {rest.length > 0 && (
                <li className="px-3 pt-4 pb-1 text-xs font-bold uppercase tracking-wide text-charcoal/50">All countries</li>
              )}
              {rest.map(row)}
              {!popular.length && !rest.length && (
                <li className="px-3 py-6 text-sm text-charcoal/60">No country matches that.</li>
              )}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
