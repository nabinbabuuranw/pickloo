import { containerClass, PAGE_SHELL_PADDING } from "@/lib/layout";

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

/** Policy / FAQ / about / contact: PageShell header, then policy cards. */
export function SkeletonPolicyPage({ cards = 3 }: { cards?: number }) {
  return (
    <main className={containerClass(PAGE_SHELL_PADDING)} aria-busy="true">
      <Skeleton className="h-3 w-40 rounded-full" />
      <div className="mt-3 flex h-12 items-center sm:h-14">
        <Skeleton className="h-9 w-2/3 max-w-md rounded-2xl sm:h-11" />
      </div>
      <div className="mt-3 flex h-6 items-center">
        <Skeleton className="h-4 w-full max-w-3xl rounded-full" />
      </div>
      <div className="mt-8 max-w-3xl space-y-6">
        {Array.from({ length: cards }, (_, c) => (
          <div key={c} aria-hidden="true" className="bg-white rounded-[2rem] border border-line shadow-card p-8">
            <div className="flex h-7 items-center"><Skeleton className="h-5 w-1/3 rounded-full" /></div>
            {[0, 1, 2].map((r) => (
              <div key={r} className="mt-3 flex h-5 items-center">
                <Skeleton className={`h-3.5 rounded-full ${r === 2 ? "w-2/3" : "w-full"}`} />
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="sr-only" role="status">Loading…</p>
    </main>
  );
}

/** Collection and search routes: same shape as shop/loading.tsx. */
export function SkeletonCollectionPage({ cards = 6 }: { cards?: number }) {
  return (
    <main className={containerClass("py-12")} aria-busy="true">
      <Skeleton className="h-11 w-64 max-w-full rounded-2xl" />
      <Skeleton className="mt-4 h-5 w-full max-w-xl rounded-full" />
      <div className="mt-8 flex flex-wrap gap-3">
        <Skeleton className="h-11 w-56 rounded-full" />
        <Skeleton className="h-11 w-40 rounded-full" />
        <Skeleton className="h-11 w-40 rounded-full" />
      </div>
      <div className="mt-8"><SkeletonProductGrid count={cards} /></div>
      <p className="sr-only" role="status">Loading products…</p>
    </main>
  );
}

/** Delivery areas: 3 zone cards, then 2 district tables. */
export function SkeletonDeliveryPage() {
  return (
    <main className={containerClass(PAGE_SHELL_PADDING)} aria-busy="true">
      <Skeleton className="h-3 w-40 rounded-full" />
      <div className="mt-3 flex h-12 items-center sm:h-14">
        <Skeleton className="h-9 w-2/3 max-w-md rounded-2xl sm:h-11" />
      </div>
      <div className="mt-3 flex h-6 items-center">
        <Skeleton className="h-4 w-full max-w-3xl rounded-full" />
      </div>
      <div className="mt-8 mb-8 grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} aria-hidden="true" className="rounded-2xl border border-line bg-white p-4">
            <div className="flex h-5 items-center"><Skeleton className="h-4 w-24 rounded-full" /></div>
            <div className="mt-1 flex h-5 items-center"><Skeleton className="h-4 w-32 rounded-full" /></div>
            <div className="mt-1 flex h-4 items-center"><Skeleton className="h-3 w-20 rounded-full" /></div>
          </div>
        ))}
      </div>
      <div className="space-y-8">
        {[0, 1].map((s) => (
          <div key={s}>
            <div className="flex h-7 items-center"><Skeleton className="h-5 w-40 rounded-full" /></div>
            <div className="mt-3 rounded-[2rem] border border-line bg-white p-5 shadow-card">
              <div className="space-y-3">
                {[0, 1, 2, 3].map((r) => (
                  <div key={r} className="flex h-6 items-center"><Skeleton className="h-4 w-full rounded-full" /></div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="sr-only" role="status">Loading delivery areas…</p>
    </main>
  );
}

/** One cart line: same p-5, gap-5, h-20 w-28 image, 3 rows and 44px controls. */
export function SkeletonCartLine() {
  return (
    <div aria-hidden="true" className="bg-white rounded-[1.75rem] border border-line shadow-card p-5 flex gap-5 items-center">
      <Skeleton className="h-20 w-28 shrink-0 rounded-2xl" />
      <div className="flex-1 min-w-0">
        <div className="flex h-6 items-center"><Skeleton className="h-4 w-2/3 rounded-full" /></div>
        <div className="flex h-5 items-center"><Skeleton className="h-3.5 w-1/2 rounded-full" /></div>
        <div className="mt-3 flex items-center gap-3">
          <Skeleton className="h-11 w-[7.5rem] rounded-full" />
          <Skeleton className="h-4 w-16 rounded-full" />
        </div>
      </div>
      <div className="flex h-5 w-16 shrink-0 items-center"><Skeleton className="h-4 w-full rounded-full" /></div>
    </div>
  );
}

/** Cart page: same grid and summary column as the real page. */
export function SkeletonCart({ lines = 3 }: { lines?: number }) {
  return (
    <div className="grid gap-6 lg:grid-cols-3" role="status" aria-label="Loading your cart">
      <div className="lg:col-span-2 space-y-4">
        {Array.from({ length: lines }, (_, i) => <SkeletonCartLine key={i} />)}
      </div>
      <div aria-hidden="true" className="bg-white rounded-[1.75rem] border border-line shadow-card p-6 h-fit">
        <div className="flex h-7 items-center"><Skeleton className="h-5 w-40 rounded-full" /></div>
        <div className="mt-4 space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex h-5 items-center justify-between">
              <Skeleton className="h-3.5 w-24 rounded-full" />
              <Skeleton className="h-3.5 w-16 rounded-full" />
            </div>
          ))}
        </div>
        <div className="mt-3 flex h-6 items-center justify-between border-t border-line pt-3">
          <Skeleton className="h-4 w-28 rounded-full" />
          <Skeleton className="h-4 w-20 rounded-full" />
        </div>
      </div>
      <span className="sr-only">Loading your cart…</span>
    </div>
  );
}

/** One order row: same wrapper, same left block, same badge cluster. */
export function SkeletonOrderRow() {
  return (
    <div aria-hidden="true" className="flex flex-wrap gap-3 items-center justify-between border border-line rounded-2xl px-5 py-4">
      <div>
        <div className="flex h-6 items-center"><Skeleton className="h-4 w-40 rounded-full" /></div>
        <div className="flex h-5 items-center"><Skeleton className="h-3.5 w-56 max-w-full rounded-full" /></div>
      </div>
      <div className="flex items-center gap-3">
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-24 rounded-full" />
        <div className="flex h-6 w-20 items-center"><Skeleton className="h-4 w-full rounded-full" /></div>
      </div>
    </div>
  );
}

export function SkeletonOrderList({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading orders">
      {Array.from({ length: rows }, (_, i) => <SkeletonOrderRow key={i} />)}
      <span className="sr-only">Loading orders…</span>
    </div>
  );
}

/**
 * Checkout while ordering status is unknown: same grid, delivery-details
 * panel (label + 44px input rows) and order-summary aside as the real
 * form, so the form swapping in shifts nothing.
 */
export function SkeletonCheckout() {
  return (
    <div className="grid gap-6 lg:grid-cols-3" role="status" aria-label="Checking whether ordering is available" data-skeleton-checkout>
      <div aria-hidden="true" className="lg:col-span-2 bg-white rounded-[2rem] border border-line shadow-card p-6 sm:p-8 space-y-5">
        <div className="flex h-7 items-center"><Skeleton className="h-5 w-44 rounded-full" /></div>
        <div className="grid gap-5 sm:grid-cols-2">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i}>
              <div className="mb-1.5 flex h-5 items-center"><Skeleton className="h-3.5 w-28 rounded-full" /></div>
              <Skeleton className="h-11 w-full rounded-xl" />
            </div>
          ))}
        </div>
        <div>
          <div className="mb-1.5 flex h-5 items-center"><Skeleton className="h-3.5 w-28 rounded-full" /></div>
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
        </div>
      </div>
      <div aria-hidden="true" className="bg-white rounded-[1.75rem] border border-line shadow-card p-6 h-fit">
        <div className="flex h-7 items-center"><Skeleton className="h-5 w-40 rounded-full" /></div>
        <div className="mt-4 space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex h-5 items-center justify-between">
              <Skeleton className="h-3.5 w-32 rounded-full" />
              <Skeleton className="h-3.5 w-16 rounded-full" />
            </div>
          ))}
        </div>
        <div className="mt-4 flex gap-2">
          <Skeleton className="h-10 flex-1 rounded-xl" />
          <Skeleton className="h-10 w-20 rounded-full" />
        </div>
        <Skeleton className="mt-5 h-12 w-full rounded-full" />
      </div>
      <span className="sr-only">Checking whether ordering is available…</span>
    </div>
  );
}
