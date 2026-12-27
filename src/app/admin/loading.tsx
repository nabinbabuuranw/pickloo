export default function AdminLoading() {
  return (
    <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 sm:py-10" role="status" aria-label="Loading admin">
      <div className="animate-pulse">
        <div className="h-3 w-40 rounded bg-charcoal/10" />
        <div className="mt-3 h-9 w-72 max-w-full rounded bg-charcoal/10" />
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[248px_minmax(0,1fr)]">
          <div className="hidden h-[420px] rounded-3xl bg-charcoal/90 lg:block" />
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="rounded-3xl border border-line bg-white p-5">
                  <div className="h-3 w-1/2 rounded bg-charcoal/10" />
                  <div className="mt-3 h-7 w-2/3 rounded bg-charcoal/10" />
                </div>
              ))}
            </div>
            <div className="space-y-3 rounded-3xl border border-line bg-white p-6">
              <div className="h-5 w-1/3 rounded bg-charcoal/10" />
              <div className="h-4 w-full rounded bg-charcoal/10" />
              <div className="h-4 w-5/6 rounded bg-charcoal/10" />
              <div className="h-4 w-2/3 rounded bg-charcoal/10" />
            </div>
          </div>
        </div>
      </div>
      <span className="sr-only">Loading PICKLOO admin (demo)…</span>
    </main>
  );
}
