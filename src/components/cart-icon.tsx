/** Shopping-cart trolley icon (owner reference): basket with vertical
 * slats, push handle and two wheels. Decorative; label carries name. */
export function CartIcon({ className = "h-6 w-6", active = false }: {
  className?: string; active?: boolean;
}) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className={className}
      fill={active ? "currentColor" : "none"} fillOpacity={active ? 0.18 : undefined}
      stroke="currentColor" strokeWidth={active ? 2.5 : 1.8}
      strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 3.5h2.2l1.1 3" />
      <path d="M5.8 6.5h15.7l-1.6 8.2a2 2 0 0 1-2 1.6H8.6a2 2 0 0 1-2-1.6L5.8 6.5Z" />
      <path d="M9.5 6.5l.7 9.8M13.5 6.5v9.8M17.5 6.5l-.7 9.8" />
      <circle cx="9" cy="20.3" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="17.5" cy="20.3" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}
