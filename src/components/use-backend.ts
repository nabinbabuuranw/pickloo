"use client";

import { useCallback, useEffect, useState } from "react";
import {
  backendRetryDelayMs,
  parseBackendHealth,
  shouldCacheBackend,
  UNKNOWN_BACKEND,
  type BackendInfo,
  type BackendStatus,
} from "@/lib/backend-state";

export interface BackendState extends BackendInfo {
  loading: boolean;
  /** Re-check /api/health now (bypasses the session cache). */
  refresh: () => void;
}

export type { BackendStatus };

/** Only definitive answers (ready / not-configured) are cached. */
let cached: BackendInfo | null = null;
const listeners = new Set<(info: BackendInfo) => void>();

function publish(info: BackendInfo) {
  if (shouldCacheBackend(info)) cached = info;
  listeners.forEach((fn) => fn(info));
}

async function fetchBackend(): Promise<BackendInfo> {
  try {
    const res = await fetch("/api/health", { cache: "no-store" });
    if (!res.ok) return UNKNOWN_BACKEND;
    return parseBackendHealth(await res.json().catch(() => null));
  } catch {
    // A failed health fetch is UNKNOWN — never "not configured".
    // (That misread used to flip live checkout into demo mode.)
    return UNKNOWN_BACKEND;
  }
}

/**
 * Asks /api/health whether the real backend is provisioned, so pages
 * show real flows when it is and the clearly-labelled demo fallback
 * only when the server definitively reports no database.
 * Unknown/warming/down retry with backoff and are never cached;
 * `refresh()` forces a re-check (checkout retry button).
 */
export function useBackend(): BackendState {
  const [info, setInfo] = useState<BackendInfo>(cached ?? UNKNOWN_BACKEND);
  const [loading, setLoading] = useState(!cached);
  const [nonce, setNonce] = useState(0);

  const refresh = useCallback(() => {
    cached = null;
    setNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    const onPublish = (next: BackendInfo) => {
      setInfo(next);
      setLoading(false);
    };
    listeners.add(onPublish);
    return () => {
      listeners.delete(onPublish);
    };
  }, []);

  useEffect(() => {
    if (cached && nonce === 0) {
      setInfo(cached);
      setLoading(false);
      return;
    }
    let cancelled = false;
    let timer: number | null = null;
    setLoading(true);
    const attempt = async (n: number) => {
      const next = await fetchBackend();
      if (cancelled) return;
      publish(next);
      setInfo(next);
      const delay = backendRetryDelayMs(next.status, n);
      if (delay === null) {
        setLoading(false);
        return;
      }
      // Stay "loading" while unknown retries are pending so pages
      // never flash demo mode; warming/down are already actionable
      // (warming can order, down shows the unavailable banner), so
      // they settle immediately and re-check in the background.
      setLoading(next.status === "unknown");
      timer = window.setTimeout(() => {
        if (!cancelled) void attempt(n + 1);
      }, delay);
    };
    void attempt(0);
    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [nonce]);

  return { ...info, loading, refresh };
}
