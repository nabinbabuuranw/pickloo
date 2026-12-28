/**
 * The plane. Deliberately a silhouette, not a cartoon: no eyes, no windows, no
 * cartoon exhaust. On a premium food brand a detailed plane reads as cheap, and
 * at 24px the detail is lost anyway. Brand colour via currentColor.
 */
/** The path is exported so the DOM-built copy in fly-to-cart.tsx cannot drift. */
export const PLANE_PATH =
  "M2.2 13.4 21 4.6c.6-.3 1.2.3.9.9l-4.4 9.1c-.2.4-.6.6-1 .6l-3.4-.3-2.1 3.6c-.3.5-1 .4-1.2-.1l-1.1-3.2-4.4-1c-.6-.1-.7-.9-.1-1.1Z";

export function Plane({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path fill="currentColor" d={PLANE_PATH} />
    </svg>
  );
}
