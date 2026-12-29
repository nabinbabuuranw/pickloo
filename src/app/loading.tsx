import { Skeleton, SkeletonProductGrid, SkeletonText } from "@/components/skeleton";
import { containerClass } from "@/lib/layout";

/** Neutral root fallback: title + text + card grid, no brand/product claim. */
export default function Loading() {
  return (
    <main className={containerClass("py-16")} aria-busy="true">
      <Skeleton className="h-12 w-2/3 max-w-xl rounded-2xl" />
      <SkeletonText lines={2} className="mt-5 max-w-2xl" />
      <div className="mt-10">
        <SkeletonProductGrid />
      </div>
      <p className="sr-only" role="status">Loading…</p>
    </main>
  );
}
