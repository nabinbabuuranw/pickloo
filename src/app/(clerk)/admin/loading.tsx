import { Skeleton, SkeletonStats, SkeletonTable } from "@/components/skeleton";

export default function AdminLoading() {
  return (
    <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 sm:py-10" role="status" aria-label="Loading admin">
      <Skeleton className="h-3 w-40 rounded-full" />
      <Skeleton className="mt-3 h-9 w-72 max-w-full rounded-2xl" />
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[248px_minmax(0,1fr)]">
        <div aria-hidden="true" className="hidden h-[420px] rounded-3xl bg-charcoal/90 lg:block" />
        <div className="space-y-4">
          <SkeletonStats />
          <div className="rounded-3xl border border-line bg-white p-6">
            <SkeletonTable rows={4} />
          </div>
        </div>
      </div>
      <span className="sr-only">Loading…</span>
    </main>
  );
}
