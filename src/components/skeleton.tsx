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

/**
 * Exact ProductCard geometry (grid layout): same outer radius/padding,
 * 4:3 image box (rounded-2xl, wishlist + weight circles, stock pill),
 * then eyebrow/title/subtitle/price rows at the real line heights and
 * both 44px button rows — so swapping skeleton -> card shifts nothing.
 */
export function SkeletonProductCard() {
  return (
    <div aria-hidden="true" data-skeleton-product-card className="flex h-full flex-col rounded-[1.75rem] border border-line bg-white p-4 shadow-card">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-warm-deep">
        <Skeleton className="absolute inset-0 rounded-2xl" />
        <Skeleton className="absolute left-3 top-3 h-11 w-11 rounded-full" />
        <Skeleton className="absolute right-3 top-3 h-11 w-11 rounded-full" />
        <Skeleton className="absolute bottom-3 left-3 h-6 w-28 rounded-full" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="mt-5 flex h-4 items-center"><Skeleton className="h-3 w-1/3 rounded-full" /></div>
        <div className="mt-1 flex h-7 items-center"><Skeleton className="h-5 w-2/3 rounded-full" /></div>
        <div className="flex h-5 items-center"><Skeleton className="h-3.5 w-1/2 rounded-full" /></div>
        <div className="mt-2 flex h-7 items-center gap-2">
          <Skeleton className="h-5 w-24 rounded-full" />
          <Skeleton className="h-3 w-28 rounded-full" />
        </div>
        <div className="mt-4 flex items-center gap-2">
          <Skeleton className="h-11 w-[7.5rem] shrink-0 rounded-full" />
          <Skeleton className="h-11 flex-1 rounded-full" />
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Skeleton className="h-11 rounded-full" />
          <Skeleton className="h-11 rounded-full" />
        </div>
      </div>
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
