import { Skeleton } from "@/components/skeleton";
import { containerClass } from "@/lib/layout";

export default function CategoriesLoading() {
  return (
    <main className={containerClass("py-12")} aria-busy="true">
      <Skeleton className="h-11 w-56 max-w-full rounded-2xl" />
      <Skeleton className="mt-4 h-5 w-full max-w-xl rounded-full" />
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading categories">
        {[0, 1, 2].map((i) => (
          <div key={i} aria-hidden="true" className="rounded-[2rem] border border-line bg-white p-6 shadow-card">
            <Skeleton className="aspect-[16/9] w-full rounded-2xl" />
            <Skeleton className="mt-4 h-6 w-2/3 rounded-full" />
            <Skeleton className="mt-2 h-4 w-full rounded-full" />
            <Skeleton className="mt-3 h-4 w-1/3 rounded-full" />
          </div>
        ))}
      </div>
      <p className="sr-only" role="status">Loading categories…</p>
    </main>
  );
}
