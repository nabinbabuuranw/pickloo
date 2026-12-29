"use client";

import Link from "next/link";
import { containerClass } from "@/lib/layout";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className={containerClass("py-16")}>
      <div className="mx-auto max-w-xl text-center rounded-[2rem] border border-line bg-white px-6 py-16 shadow-card">
        <span aria-hidden="true" className="mx-auto mb-5 block h-1.5 w-14 rounded-full bg-primary" />
        <h1 className="text-3xl font-bold text-charcoal">Something went wrong</h1>
        <p className="mt-3 text-charcoal/65">
          This page hit a problem. Nothing was ordered or charged — please try again.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-full bg-primary-dark px-6 py-3 font-semibold text-white hover:bg-primary-darker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="rounded-full border border-secondary-dark px-6 py-3 font-semibold text-secondary-dark hover:bg-secondary-dark hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-dark"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}
