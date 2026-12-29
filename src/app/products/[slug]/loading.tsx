import { Skeleton, SkeletonText } from "@/components/skeleton";
import { containerClass } from "@/lib/layout";

export default function ProductLoading() {
  return (
    <main className={containerClass("py-10")} aria-busy="true">
      <Skeleton className="h-4 w-56 max-w-full rounded-full" />
      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div>
          <Skeleton className="aspect-[4/3] w-full rounded-[2rem]" />
          <div className="mt-4 flex justify-center gap-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-16 w-20 rounded-2xl" />
            ))}
          </div>
        </div>
        <div>
          <Skeleton className="h-4 w-48 rounded-full" />
          <Skeleton className="mt-3 h-10 w-4/5 rounded-2xl" />
          <Skeleton className="mt-3 h-5 w-40 rounded-full" />
          <Skeleton className="mt-5 h-9 w-36 rounded-full" />
          <SkeletonText lines={3} className="mt-6" />
          <div className="mt-8 flex flex-wrap gap-3">
            <Skeleton className="h-12 w-52 rounded-full" />
            <Skeleton className="h-12 w-40 rounded-full" />
          </div>
        </div>
      </div>
      <p className="sr-only" role="status">Loading product…</p>
    </main>
  );
}
