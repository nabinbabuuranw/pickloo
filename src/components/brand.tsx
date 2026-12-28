import { FadeImage } from "./motion/fade-image";

/**
 * PICKLOO real brand identity — owner-supplied assets (2026-12-27),
 * superseding the earlier invented "Loop Flame" logo concept.
 * Yellow brush-script "Pickloo" wordmark on black, gold crown mark,
 * ICONIQUE / CHICKEN / "WE MAKE EVERYDAY FOOD EXCITING" black labels,
 * maroon cloth jar covers with twine + wooden spoon.
 * See docs/BRAND_IDENTITY.md.
 */
export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <span className={`relative inline-block shrink-0 overflow-hidden rounded-full bg-label-black ${className}`}>
      <FadeImage
        src="/images/pickloo/crown.jpg"
        alt=""
        aria-hidden="true"
        fill
        priority
        sizes="64px"
        className="object-cover"
      />
    </span>
  );
}

export function Wordmark({
  className = "text-2xl sm:text-3xl",
}: {
  className?: string;
  tone?: "dark" | "light";
}) {
  return (
    <span className={`inline-flex items-center ${className}`}>
      <span className="sr-only">Pickloo</span>
      <span
        aria-hidden="true"
        className="relative block h-[1.7em] w-[4.4em] max-w-[52vw] overflow-hidden rounded-xl bg-label-black"
      >
        <FadeImage
          src="/images/pickloo/logo-pickloo.jpg"
          alt=""
          fill
          priority
          sizes="220px"
          className="object-cover object-center"
        />
      </span>
    </span>
  );
}

/** Terraced-arc motif: concentric jar-rim / hillside terrace lines. */
export function TerraceMotif({ className = "", stroke = "currentColor" }: { className?: string; stroke?: string }) {
  return (
    <svg viewBox="0 0 320 120" aria-hidden="true" className={className} fill="none" stroke={stroke} strokeWidth="2">
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={`M${-20 + i * 6} ${118 - i * 4} Q 160 ${-30 - i * 16} ${340 - i * 6} ${118 - i * 4}`} opacity={1 - i * 0.16} />
      ))}
    </svg>
  );
}

export function Eyebrow({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return (
    <p className={`flex items-center gap-3 text-xs font-bold uppercase tracking-[0.24em] ${light ? "text-brand-yellow" : "text-secondary-dark"}`}>
      <svg viewBox="0 0 28 10" aria-hidden="true" className="h-2.5 w-7 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M1 9 Q14 -3 27 9" /><path d="M6 9 Q14 1 22 9" opacity="0.55" />
      </svg>
      {children}
    </p>
  );
}
