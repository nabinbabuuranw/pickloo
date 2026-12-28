import { Skeleton, SkeletonProductGrid, SkeletonText } from "@/components/skeleton";

/** Neutral root fallback: title + text + card grid, no brand/product claim. */
export default function Loading() {
  return (
    <main className="mx-auto max-w-7xl px-4 sm:px-6 py-16" aria-busy="true">
      <Skeleton className="h-12 w-2/3 max-w-xl rounded-2xl" />
      <SkeletonText lines={2} className="mt-5 max-w-2xl" />
      <div className="mt-10">
        <SkeletonProductGrid />
      </div>
      <p className="sr-only" role="status">Loading…</p>
    </main>
  );
}
