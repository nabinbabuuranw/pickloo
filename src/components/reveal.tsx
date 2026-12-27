"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { staggerDelayS } from "@/lib/motion";

/** Subtle scroll reveal; delay via stagger index. No-ops reduced-motion. */
export function Reveal({ children, className = "", index = 0 }: {
  children: ReactNode; className?: string; index?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.classList.add("is-revealed");
      return;
    }
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { el.classList.add("is-revealed"); io.disconnect(); } }),
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${className}`}
      style={{ transitionDelay: `${staggerDelayS(index)}s` }}>
      {children}
    </div>
  );
}
