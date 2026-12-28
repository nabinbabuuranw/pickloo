/**
 * Page/panel skeleton primitives (2026-12-28). Shaped like the content
 * they replace, shimmer sweep via .shimmer in globals.css (flat tint
 * under reduced motion), aria-hidden with one sr-only status per region.
 * No spinners anywhere.
 */
export function Skeleton({ className = "h-4 w-full rounded-full" }: { className?: string }) {
  return <div aria-hidden="true" className={`shimmer ${className}`} />;
}

export function SkeletonText({ lines = 3, className = "" }: { lines?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={`space-y-2.5 ${className}`}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={`h-4 rounded-full ${i === lines - 1 ? "w-2/3" : "w-full"}`} />
      ))}
    </div>
  );
}

/** Product-card shape: 4:3 image, title, price, CTA. */
export function SkeletonProductCard() {
  return (
    <div aria-hidden="true" className="rounded-[1.75rem] border border-line bg-white p-4 shadow-card">
      <Skeleton className="aspect-[4/3] w-full rounded-3xl" />
      <Skeleton className="mt-5 h-4 w-1/3 rounded-full" />
      <Skeleton className="mt-3 h-6 w-2/3 rounded-full" />
      <Skeleton className="mt-4 h-11 w-full rounded-full" />
    </div>
  );
}

export function SkeletonProductGrid({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading products">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonProductCard key={i} />
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}

/** Admin/account stat cards row. */
export function SkeletonStats({ count = 4 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-3xl border border-line bg-white p-5 shadow-card">
          <Skeleton className="h-3 w-1/2 rounded-full" />
          <Skeleton className="mt-3 h-7 w-2/3 rounded-full" />
          <Skeleton className="mt-2 h-3 w-3/4 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Table/list rows shape for admin + account panels. */
export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-hidden="true" className="space-y-3">
      <Skeleton className="h-5 w-1/3 rounded-full" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
          <Skeleton className="h-4 flex-1 rounded-full" />
          <Skeleton className="hidden h-4 w-24 rounded-full sm:block" />
          <Skeleton className="h-8 w-20 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}
