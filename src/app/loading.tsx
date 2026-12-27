import { LogoMark } from "@/components/brand";

export default function Loading() {
  return (
    <main className="mx-auto max-w-7xl px-4 sm:px-6 py-16" aria-busy="true" aria-label="Loading">
      <LogoMark className="h-12 w-12 animate-pulse" />
      <div className="mt-4 h-12 w-2/3 max-w-xl rounded-2xl bg-warm-deep animate-pulse" />
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-[1.75rem] border border-line bg-white p-4 shadow-card">
            <div className="h-48 rounded-3xl bg-warm-deep animate-pulse" />
            <div className="mt-5 h-4 w-1/3 rounded-full bg-primary-soft animate-pulse" />
            <div className="mt-3 h-6 w-2/3 rounded-full bg-warm-deep animate-pulse" />
            <div className="mt-4 h-11 rounded-full bg-warm-deep animate-pulse" />
          </div>
        ))}
      </div>
      <p className="sr-only" role="status">Loading Pickloo…</p>
    </main>
  );
}
