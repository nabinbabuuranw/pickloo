"use client";

import { useEffect, useState } from "react";

export interface BackendState {
  loading: boolean;
  /** True once DATABASE_URL is provisioned — real orders/data. */
  dbConfigured: boolean;
  clerkConfigured: boolean;
  /** DB configured but health ping failed — refuse orders, no demo. */
  dbDegraded: boolean;
}

let cached: Omit<BackendState, "loading"> | null = null;

/**
 * Asks /api/health whether the real backend is provisioned, so pages show
 * real flows when it is and the clearly-labelled demo fallback when not.
 */
export function useBackend(): BackendState {
  const [state, setState] = useState<BackendState>(
    cached
      ? { loading: false, ...cached }
      : { loading: true, dbConfigured: false, clerkConfigured: false, dbDegraded: false },
  );
  useEffect(() => {
    if (cached) return;
    let cancelled = false;
    fetch("/api/health")
      .then((r) => r.json())
      .then((data) => {
        cached = {
          dbConfigured: Boolean(data.dbConfigured),
          clerkConfigured: Boolean(data.clerkConfigured),
          dbDegraded: Boolean(data.dbConfigured && (data.degraded || data.dbHealthy === false)),
        };
        if (!cancelled) setState({ loading: false, ...cached });
      })
      .catch(() => {
        cached = { dbConfigured: false, clerkConfigured: false, dbDegraded: false };
        if (!cancelled) setState({ loading: false, ...cached });
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}
