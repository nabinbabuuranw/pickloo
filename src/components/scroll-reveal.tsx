"use client";
import { motion, useReducedMotion } from "motion/react";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { EASE, MOTION, VIEWPORT } from "@/lib/motion";

/** useLayoutEffect on the client, useEffect on the server: no SSR warning. */
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Routes whose first visit in this session has already played its entrance.
 * Module scope, so a hard reload starts a new JavaScript context with an empty
 * set and a client-side navigation keeps it. Nothing is written to storage: a
 * new tab, a new browser session or a reload counts as a first visit again.
 */
const seenRoutes = new Set<string>();

/**
 * The route whose mount pass is open right now, and whether that pass is the
 * route's first visit this session. Every reveal on one route shares a single
 * pass, and the pass closes at the end of the task that opened it. That makes
 * React StrictMode's dev-only double mount count as one visit, while a later
 * remount on the same route (filter, sort, back navigation) opens a new pass
 * and renders at rest.
 */
let passPath: string | null = null;
let passIsFirstVisit = false;

function claimRoutePass(pathname: string): boolean {
  if (passPath !== pathname) {
    passPath = pathname;
    passIsFirstVisit = !seenRoutes.has(pathname);
    seenRoutes.add(pathname);
    queueMicrotask(() => {
      if (passPath === pathname) passPath = null;
    });
  }
  return passIsFirstVisit;
}

/**
 * How this element behaves on mount:
 * "rest"   on screen, and this route was already visited: render the final
 *          state, so a remount is not a replay.
 * "enter"  on screen on the route's first visit: animate the entrance on mount,
 *          no scrolling needed. This is the case that was missing.
 * "scroll" off screen: wait for the viewport trigger, the normal scroll reveal.
 * Decided before paint, so there is no frame at the wrong state. No storage,
 * no id, no call-site prop.
 */
type MountMode = "rest" | "enter" | "scroll";

function useMountMode(): [RefObject<HTMLDivElement | null>, MountMode] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<MountMode>("scroll");
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    // Same bottom-margin idea as VIEWPORT: count it as "on screen" slightly
    // before it is fully visible, so a remount just below the fold is quiet too.
    const onScreen = r.top < window.innerHeight * 1.15 && r.bottom > 0;
    if (!onScreen) {
      setMode("scroll");
      return;
    }
    setMode(claimRoutePass(window.location.pathname) ? "enter" : "rest");
  }, []);
  return [ref, mode];
}

/** This route was already visited: stagger items land instantly, no replay. */
const AlreadySeen = createContext(false);

/**
 * The reveal may only ever end at opacity 1. No exit variant anywhere:
 * an exit animation is what blanked on-screen sections. `once: true`
 * in VIEWPORT makes this hold on the way back up. Motion adds to
 * content, never gates it; reduced motion renders children unwrapped.
 * On a return visit, `animate` + zero duration renders the final state
 * before paint (`initial` alone is only read on mount, and remounting
 * would reset interactive children). On a first visit the same `animate`
 * target plays the entrance from `initial` on mount, first screen included,
 * without depending on the viewport trigger.
 */
const REVEALED = { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0, filter: "blur(0px)", clipPath: "inset(0% 0% 0% 0%)" } as const;

/** Cinematic entrance flavours; every one ends at REVEALED (opacity 1). */
export type RevealVariant = "rise" | "left" | "right" | "zoom" | "clip";
function revealInitial(variant: RevealVariant, distance: number) {
  const base = { opacity: MOTION.revealFromOpacity, x: 0, y: distance, scale: MOTION.revealFromScale, rotate: 0, filter: `blur(${MOTION.revealBlurPx}px)`, clipPath: "inset(0% 0% 0% 0%)" };
  if (variant === "left") return { ...base, x: -distance, y: 0 };
  if (variant === "right") return { ...base, x: distance, y: 0 };
  if (variant === "zoom") return { ...base, y: distance / 2, scale: 0.92, rotate: -0.6 };
  if (variant === "clip") return { ...base, y: distance / 2, scale: 1, clipPath: "inset(0% 0% 88% 0%)" };
  return base;
}

export function ScrollReveal({ children, index = 0, className = "", distance = MOTION.revealRisePx, variant = "rise" }: {
  children: ReactNode; index?: number; className?: string; distance?: number; variant?: RevealVariant;
}) {
  const reduced = useReducedMotion();
  const [ref, mode] = useMountMode();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div ref={ref} data-motion="" className={className}
      initial={revealInitial(variant, distance)}
      animate={mode === "scroll" ? undefined : REVEALED}
      whileInView={REVEALED} viewport={VIEWPORT}
      transition={mode === "rest"
        ? { duration: 0, delay: 0 }
        : { duration: MOTION.revealDurationS, ease: EASE.out,
            delay: Math.min(index * MOTION.staggerStepS, MOTION.staggerMaxDelayS) }}>
      {children}
    </motion.div>
  );
}
export function ScrollStagger({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  const [ref, mode] = useMountMode();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <AlreadySeen.Provider value={mode === "rest"}>
      <motion.div ref={ref} data-motion="" className={className}
        initial="hidden"
        animate={mode === "scroll" ? undefined : "show"}
        whileInView="show"
        viewport={VIEWPORT}
        variants={{ hidden: {}, show: { transition: { staggerChildren: mode === "rest" ? 0 : MOTION.staggerStepS } } }}>
        {children}
      </motion.div>
    </AlreadySeen.Provider>
  );
}
export function ScrollStaggerItem({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  const alreadySeen = useContext(AlreadySeen);
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div data-motion="" className={className}
      variants={{ hidden: { opacity: MOTION.revealFromOpacity, x: 0, y: MOTION.revealRisePx, scale: MOTION.revealFromScale, rotate: 0, filter: `blur(${MOTION.revealBlurPx}px)`, clipPath: "inset(0% 0% 0% 0%)" },
        show: { ...REVEALED, transition: { duration: alreadySeen ? 0 : MOTION.revealDurationS, ease: EASE.out } } }}>
      {children}
    </motion.div>
  );
}
