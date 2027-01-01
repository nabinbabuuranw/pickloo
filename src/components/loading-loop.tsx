/**
 * Pickloo loading loop — one indicator for every async action.
 * A small gold crown with three dots orbiting it (checkout, search,
 * coupon check), or the three-dot bounce alone (support typing).
 * Fixed box, transform/opacity only, so nothing around it shifts.
 * Reduced motion: fully static (globals.css), label still announced.
 */
export function LoadingLoop({
  size = 24,
  label = "Loading",
  className = "",
}: {
  size?: number;
  label?: string;
  className?: string;
}) {
  return (
    <span
      role="status"
      aria-label={label}
      data-loading-loop=""
      className={`relative inline-block shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="absolute inset-0 h-full w-full">
        <g className="pk-loop-orbit" style={{ transformOrigin: "12px 12px" }}>
          {[0, 120, 240].map((deg, i) => (
            <circle
              key={deg}
              cx="12"
              cy="2.6"
              r={i === 0 ? 1.9 : 1.35}
              fill="currentColor"
              opacity={i === 0 ? 1 : 0.45}
              transform={`rotate(${deg} 12 12)`}
            />
          ))}
        </g>
        <path
          className="pk-loop-crown"
          style={{ transformOrigin: "12px 13px" }}
          d="M6.5 16.5 5.2 9.8l4 3.1L12 7.6l2.8 5.3 4-3.1-1.3 6.7Z"
          fill="#C9A227"
        />
        <rect x="6.5" y="17.6" width="11" height="1.6" rx="0.8" fill="#C9A227" />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Three bouncing dots, same rhythm everywhere (support typing). */
export function LoadingDots({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" data-loading-dots="" className={`inline-flex items-center gap-1 ${className}`}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="typing-dot inline-block h-1.5 w-1.5 rounded-full bg-current opacity-60"
          style={{ animationDelay: `${i * 160}ms` }}
        />
      ))}
    </span>
  );
}
