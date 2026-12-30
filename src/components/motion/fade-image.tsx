"use client";

import Image, { type ImageProps } from "next/image";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { useReducedMotion } from "motion/react";
import { MOTION } from "@/lib/motion";
import { BLUR_DATA } from "@/lib/blur-map";

type Phase = "loading" | "loaded" | "error";

/**
 * Every image goes through this (2026-12-28): skeleton shimmer or blur-up
 * placeholder inside the caller's already-sized box (no CLS), real image
 * fading in, branded PICKLOO tile on error.
 * - Cached images never show a skeleton: the ref callback marks a complete
 *   image loaded during commit, before paint.
 * - priority (LCP hero/gallery, tiny brand marks): no skeleton, no fade.
 * - Skeleton only when no blur placeholder exists (never both).
 * - Reduced motion: flat tint, instant swap.
 */
export function FadeImage({
  className = "",
  style,
  onLoad,
  onError,
  priority,
  alt,
  ...props
}: ImageProps) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("loading");
  // Keep the skeleton layer for the 200ms crossfade out, then drop it.
  const [skeletonGone, setSkeletonGone] = useState(false);
  useEffect(() => {
    if (phase !== "loaded") return;
    if (reduced) { setSkeletonGone(true); return; }
    const id = window.setTimeout(() => setSkeletonGone(true), 220);
    return () => window.clearTimeout(id);
  }, [phase, reduced]);

  const setRef = useCallback((node: HTMLImageElement | null) => {
    if (node?.complete && node.naturalWidth > 0) setPhase("loaded");
  }, []);

  const src = typeof props.src === "string" ? props.src : "";
  const blur = src ? BLUR_DATA[src] : undefined;
  const loaded = phase === "loaded";
  const failed = phase === "error";
  const defer = !priority;
  const hidden = defer && !loaded;

  return (
    <>
      {defer && !failed && !blur && !skeletonGone && (
        <span
          className="skeleton shimmer"
          aria-hidden="true"
          style={{
            "--shimmer-duration": `${MOTION.skeletonShimmerDurationS}s`,
            opacity: loaded ? 0 : 1,
            transition: reduced ? undefined : `opacity ${MOTION.imageFadeDurationS * 1000}ms ease-out`,
          } as CSSProperties}
        />
      )}

      {blur && !failed && (
        // eslint-disable-next-line @next/next/no-img-element -- inline blur placeholder layer
        <img
          src={blur}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover blur-xl"
          style={{
            opacity: loaded && !reduced ? 0 : 1,
            transition: reduced
              ? undefined
              : `opacity ${MOTION.imageFadeDurationS * 1000}ms ease-out`,
          }}
        />
      )}

      <Image
        {...props}
        ref={setRef}
        alt={alt}
        priority={priority}
        className={className}
        onLoad={(e) => {
          setPhase("loaded");
          onLoad?.(e);
        }}
        onError={(e) => {
          setPhase("error");
          onError?.(e);
        }}
        style={{
          ...style,
          opacity: failed ? 0 : hidden && !reduced ? 0 : 1,
          transition: reduced
            ? undefined
            : // transform stays so card hover-scale still eases.
              `opacity ${MOTION.imageFadeDurationS * 1000}ms ease-out, transform 300ms ease-out`,
        }}
      />

      {failed && (
        <span
          role="img"
          aria-label={alt || "Image unavailable"}
          className="absolute inset-0 grid place-items-center bg-warm-deep text-[11px] font-bold uppercase tracking-[0.2em] text-charcoal/45"
        >
          PICKLOO
        </span>
      )}
    </>
  );
}
