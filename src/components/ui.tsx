import Link from "next/link";
import type { ReactNode } from "react";
import { Eyebrow, LogoMark } from "./brand";
import { ScrollReveal } from "./scroll-reveal";
import { MOTION } from "@/lib/motion";
import { containerClass, PAGE_SHELL_PADDING } from "@/lib/layout";

export function PageShell({
  title,
  intro,
  children,
  revealHeader = true,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
  /** Checkout opts out: no entrance animation while paying. */
  revealHeader?: boolean;
}) {
  const header = (
    <>
      <Eyebrow>PICKLOO — Taste of Nepal</Eyebrow>
      <h1 className="mt-3 text-4xl sm:text-5xl font-bold text-charcoal">{title}</h1>
      {intro && <p className="mt-3 text-charcoal/70 max-w-3xl">{intro}</p>}
    </>
  );
  return (
    <main className={containerClass(PAGE_SHELL_PADDING)}>
      {revealHeader
        ? <ScrollReveal variant="clip" distance={MOTION.pageRisePx}>{header}</ScrollReveal>
        : header}
      <div className="mt-8">{children}</div>
    </main>
  );
}

export function PendingNotice({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-warning-border bg-warning-soft text-warning px-5 py-4 text-sm" role="note">
      {children}
    </div>
  );
}

export function EmptyState({
  title,
  message,
  actionHref,
  actionLabel,
  icon,
}: {
  title: string;
  message: string;
  actionHref?: string;
  actionLabel?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="text-center py-16 sm:py-20 bg-white rounded-[1.75rem] border border-line px-6 shadow-card">
      {icon ?? <LogoMark className="mx-auto mb-5 h-14 w-14" />}
      <p className="text-2xl font-bold text-charcoal font-display">{title}</p>
      <p className="mt-2 text-charcoal/65">{message}</p>
      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="inline-block mt-5 rounded-full bg-primary-dark text-white font-semibold px-6 py-3 hover:bg-primary-darker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}

export const inputClass =
  "w-full min-h-11 rounded-xl border border-charcoal/20 bg-white px-4 py-2.5 text-sm transition-colors hover:border-charcoal/40 focus:outline-2 focus:outline-primary-dark aria-[invalid=true]:border-primary-dark";

export function Field({
  label,
  htmlFor,
  error,
  children,
  hint,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-charcoal mb-1.5">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-charcoal/65">{hint}</p>}
      {error && (
        <p id={`${htmlFor}-error`} role="alert" className="mt-1 text-xs font-medium text-primary-dark">
          {error}
        </p>
      )}
    </div>
  );
}
