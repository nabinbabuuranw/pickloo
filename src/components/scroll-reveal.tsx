"use client";
import { motion, useReducedMotion } from "motion/react";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { EASE, MOTION, VIEWPORT } from "@/lib/motion";

/** useLayoutEffect on the client, useEffect on the server: no SSR warning. */
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * True when this element is already on screen at mount, which means the customer
 * is looking at it and an entrance would be a replay, not an arrival (filter/sort
 * remount, back navigation, StrictMode double-mount). Checked before paint, so
 * there is no frame at the start opacity. No storage, no id, no call-site prop.
 */
function useMountedInView(): [RefObject<HTMLDivElement | null>, boolean] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    // Same bottom-margin idea as VIEWPORT: count it as "on screen" slightly
    // before it is fully visible, so a remount just below the fold is quiet too.
    setInView(r.top < window.innerHeight * 1.15 && r.bottom > 0);
  }, []);
  return [ref, inView];
}

/** Parent stagger mounted already on screen: items land instantly, no replay. */
const AlreadySeen = createContext(false);

/**
 * The reveal may only ever end at opacity 1. No exit variant anywhere:
 * an exit animation is what blanked on-screen sections. `once: true`
 * in VIEWPORT makes this hold on the way back up. Motion adds to
 * content, never gates it; reduced motion renders children unwrapped.
 * When mounted already in view, `animate` + zero duration renders the
 * final state before paint (`initial` alone is only read on mount, and
 * remounting would reset interactive children).
 */
const REVEALED = { opacity: 1, y: 0 } as const;

export function ScrollReveal({ children, index = 0, className = "", distance = MOTION.revealRisePx }: {
  children: ReactNode; index?: number; className?: string; distance?: number;
}) {
  const reduced = useReducedMotion();
  const [ref, alreadyInView] = useMountedInView();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div ref={ref} data-motion="" className={className}
      initial={{ opacity: MOTION.revealFromOpacity, y: distance }}
      animate={alreadyInView ? REVEALED : undefined}
      whileInView={REVEALED} viewport={VIEWPORT}
      transition={alreadyInView
        ? { duration: 0, delay: 0 }
        : { duration: MOTION.revealDurationS, ease: EASE.out,
            delay: Math.min(index * MOTION.staggerStepS, MOTION.staggerMaxDelayS) }}>
      {children}
    </motion.div>
  );
}
export function ScrollStagger({ children, className = "" }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  const [ref, alreadyInView] = useMountedInView();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <AlreadySeen.Provider value={alreadyInView}>
      <motion.div ref={ref} data-motion="" className={className}
        initial="hidden"
        animate={alreadyInView ? "show" : undefined}
        whileInView="show"
        viewport={VIEWPORT}
        variants={{ hidden: {}, show: { transition: { staggerChildren: alreadyInView ? 0 : MOTION.staggerStepS } } }}>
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
      variants={{ hidden: { opacity: MOTION.revealFromOpacity, y: MOTION.revealRisePx },
        show: { ...REVEALED, transition: { duration: alreadySeen ? 0 : MOTION.revealDurationS, ease: EASE.out } } }}>
      {children}
    </motion.div>
  );
}
