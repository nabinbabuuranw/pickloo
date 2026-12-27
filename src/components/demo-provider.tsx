"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { migrateDemoDb, normaliseRole, seedDemoDb, type DemoDb, type Role } from "@/lib/demo-db";

const DB_KEY = "pickloo-demo-db-v1";
const ROLE_KEY = "pickloo-demo-role-v1";

interface DemoContextValue {
  db: DemoDb;
  role: Role;
  hydrated: boolean;
  setRole: (role: Role) => void;
  /** Mutate a cloned DB and persist to localStorage. */
  update: (fn: (db: DemoDb) => DemoDb | void) => void;
  resetDemo: () => void;
}
const Ctx = createContext<DemoContextValue | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DemoDb>(() => seedDemoDb());
  const [role, setRoleState] = useState<Role>("customer");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DemoDb;
        if (parsed && parsed.version === 1) setDb(migrateDemoDb(parsed));
      }
      const savedRole = window.localStorage.getItem(ROLE_KEY) as Role | null;
      if (savedRole) setRoleState(normaliseRole(savedRole));
    } catch { /* corrupted demo storage falls back to seed */ }
    setHydrated(true);
  }, []);

  const persist = useCallback((next: DemoDb) => {
    setDb(next);
    try { window.localStorage.setItem(DB_KEY, JSON.stringify(next)); } catch { /* storage full/blocked */ }
  }, []);

  const update = useCallback((fn: (db: DemoDb) => DemoDb | void) => {
    setDb((current) => {
      const draft = structuredClone(current);
      const result = fn(draft) ?? draft;
      try { window.localStorage.setItem(DB_KEY, JSON.stringify(result)); } catch { /* ignore */ }
      return result;
    });
  }, []);

  const setRole = useCallback((next: Role) => {
    setRoleState(next);
    try { window.localStorage.setItem(ROLE_KEY, next); } catch { /* ignore */ }
  }, []);

  const resetDemo = useCallback(() => persist(seedDemoDb()), [persist]);

  const value = useMemo<DemoContextValue>(
    () => ({ db, role, hydrated, setRole, update, resetDemo }),
    [db, role, hydrated, setRole, update, resetDemo],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemo(): DemoContextValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useDemo must be used inside <DemoProvider>");
  return ctx;
}
