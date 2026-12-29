import { Skeleton, SkeletonProductGrid } from "@/components/skeleton";
import { containerClass } from "@/lib/layout";

export default function ShopLoading() {
  return (
    <main className={containerClass("py-12")} aria-busy="true">
      <Skeleton className="h-11 w-64 max-w-full rounded-2xl" />
      <Skeleton className="mt-4 h-5 w-full max-w-xl rounded-full" />
      <div className="mt-8 flex flex-wrap gap-3">
        <Skeleton className="h-11 w-56 rounded-full" />
        <Skeleton className="h-11 w-40 rounded-full" />
        <Skeleton className="h-11 w-40 rounded-full" />
      </div>
      <div className="mt-8">
        <SkeletonProductGrid count={6} />
      </div>
      <p className="sr-only" role="status">Loading shop…</p>
    </main>
  );
}
