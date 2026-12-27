"use client";
import Link from "next/link";

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <div className="rounded-3xl border border-line bg-white p-8 text-center shadow-card sm:p-10" role="alert">
        <span aria-hidden="true" className="mx-auto mb-5 block h-1.5 w-14 rounded-full bg-primary" />
        <h1 className="text-3xl font-bold text-charcoal">Admin page could not load</h1>
        <p className="mx-auto mt-3 max-w-xl text-charcoal/65">
          Something went wrong in this demo admin view. No real order, payment or
          customer data was changed — this area still runs on local demo data.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={reset}
            className="inline-flex min-h-11 items-center rounded-full bg-primary-dark px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary-darker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark">
            Try again
          </button>
          <Link href="/admin"
            className="inline-flex min-h-11 items-center rounded-full border border-secondary-dark px-6 py-2.5 text-sm font-semibold text-secondary-dark hover:bg-secondary-dark hover:text-white focus-visible:outline-2 focus-visible:outline-secondary-dark">
            Back to admin overview
          </Link>
        </div>
      </div>
    </main>
  );
}
