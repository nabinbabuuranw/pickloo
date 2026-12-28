"use client";
import { useEffect, useRef, useState } from "react";

/** Poll while tab visible; also refresh on focus. Returns last update time. */
export function useLivePoll(load: () => void, intervalMs = 7000) {
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    let alive = true;
    const tick = () => {
      if (!alive || document.visibilityState === "hidden") return;
      loadRef.current();
      setLastUpdated(new Date());
    };
    const id = window.setInterval(tick, intervalMs);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      alive = false;
      window.clearInterval(id);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [intervalMs]);
  return lastUpdated;
}

export function LiveBadge({ lastUpdated }: { lastUpdated: Date | null }) {
  return (
    <p className="text-xs font-semibold text-charcoal/55" role="status">
      <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-secondary align-middle" aria-hidden="true" />
      Live stock — auto-refreshes
      {lastUpdated ? ` · updated ${lastUpdated.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", second: "2-digit" })}` : ""}
    </p>
  );
}

/* Shared storefront stock cache: one /api/products fetch for all cards. */
export type StockInfo = {
  stock: number | null;
  lowStockThreshold?: number;
  allowPreorder?: boolean;
  preorderDispatchDate?: string | null;
};
let cache: Map<string, StockInfo> | null = null;
let cacheAt = 0;
let inflight: Promise<Map<string, StockInfo>> | null = null;
const listeners = new Set<() => void>();

async function fetchStock(): Promise<Map<string, StockInfo>> {
  if (cache && Date.now() - cacheAt < 10000) return cache;
  if (inflight) return inflight;
  inflight = fetch("/api/products", { cache: "no-store" })
    .then((r) => r.json())
    .then((d) => {
      const map = new Map<string, StockInfo>();
      for (const p of d.products ?? [])
        map.set(p.slug, {
          stock: p.stock ?? null,
          lowStockThreshold: p.lowStockThreshold,
          allowPreorder: Boolean(p.allowPreorder),
          preorderDispatchDate: p.preorderDispatchDate ?? null,
        });
      cache = map; cacheAt = Date.now();
      listeners.forEach((fn) => fn());
      return map;
    })
    .catch(() => cache ?? new Map())
    .finally(() => { inflight = null; });
  return inflight;
}

export function useLiveStock(slug: string, initial: StockInfo): StockInfo {
  const [info, setInfo] = useState<StockInfo>(initial);
  useEffect(() => {
    let alive = true;
    const apply = () => {
      const hit = cache?.get(slug);
      if (alive && hit) setInfo(hit);
    };
    listeners.add(apply);
    const tick = () => { if (document.visibilityState !== "hidden") void fetchStock(); };
    tick();
    const id = window.setInterval(tick, 15000);
    window.addEventListener("focus", tick);
    return () => {
      alive = false;
      listeners.delete(apply);
      window.clearInterval(id);
      window.removeEventListener("focus", tick);
    };
  }, [slug]);
  return info;
}
