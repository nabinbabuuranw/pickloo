"use client";

import { useEffect, useState, type FormEvent } from "react";
import { fieldErrors, normaliseNepalMobile, trackOrderSchema } from "@/lib/validation";
import { Field, PageShell, inputClass } from "@/components/ui";
import { useDemo } from "@/components/demo-provider";
import { Badge, Card } from "@/components/dashboard";
import { OrderTimeline, statusTone } from "@/components/order-ui";
import { formatNpr } from "@/lib/money";
import { ORDER_STATUS_LABELS } from "@/lib/order-status";
import type { DemoOrder } from "@/lib/demo-db";
import { useBackend } from "@/components/use-backend";
import { LoadingLoop } from "@/components/loading-loop";
import type { RealOrder } from "@/lib/orders-shared";

export default function TrackOrderPage() {
  const { db } = useDemo();
  const backend = useBackend();
  const real = backend.dbConfigured;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<DemoOrder | RealOrder | null>(null);
  const [searching, setSearching] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [prefill, setPrefill] = useState({ order: "", phone: "" });
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    // Prefill only — never auto-submit, never render order data from URL.
    setPrefill({ order: q.get("order") ?? "", phone: q.get("phone") ?? "" });
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const parsed = trackOrderSchema.safeParse({
      orderReference: String(form.get("orderReference") ?? ""),
      phone: String(form.get("phone") ?? ""),
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      setResult(null); setNotFound(false);
      return;
    }
    setErrors({});
    if (real) {
      setSearching(true);
      try {
        const res = await fetch("/api/orders/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
        });
        const data = await res.json().catch(() => ({}));
        setResult(res.ok ? (data.order as RealOrder) : null);
        setNotFound(!res.ok);
      } catch {
        setResult(null);
        setNotFound(true);
      } finally {
        setSearching(false);
      }
      return;
    }
    const ref = parsed.data.orderReference.trim().toUpperCase();
    const phone = normaliseNepalMobile(parsed.data.phone);
    const order = db.orders.find((o) =>
      o.id.toUpperCase() === ref &&
      (normaliseNepalMobile(o.phone) === phone || o.phone === parsed.data.phone.trim()));
    setResult(order ?? null);
    setNotFound(!order);
  }

  return (
    <PageShell
      title="Track Your Order"
      intro={real
        ? "Enter your order ID and the mobile number used for the order."
        : "Enter your order ID and the mobile number used for the order."}
    >
      <div className="max-w-xl space-y-6">
        <form onSubmit={onSubmit} noValidate className="bg-white rounded-[2rem] border border-line shadow-card p-6 sm:p-8 space-y-5">
          <Field label="Order ID" htmlFor="orderReference" error={errors.orderReference}>
            <input id="orderReference" name="orderReference" className={inputClass} placeholder="e.g. PKL-123456" defaultValue={prefill.order} key={`o-${prefill.order}`}
              aria-invalid={Boolean(errors.orderReference)} aria-describedby={errors.orderReference ? "orderReference-error" : undefined} />
          </Field>
          <Field label="Mobile number used for the order" htmlFor="phone" error={errors.phone}>
            <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" className={inputClass} defaultValue={prefill.phone} key={`p-${prefill.phone}`}
              aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "phone-error" : undefined} />
          </Field>
          <button type="submit"
            aria-busy={searching} className="rounded-full bg-primary-dark text-white font-semibold px-7 py-3 min-w-44 hover:bg-primary-darker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark">
            {searching ? <span className="inline-flex items-center gap-2"><LoadingLoop size={20} label="Searching for your order" />Searching…</span> : "Track Order"}
          </button>
          {notFound && (
            <p role="alert" className="text-sm text-primary-dark">
No order matches that ID and phone number. Check the order ID from your confirmation, or call us for help.
            </p>
          )}
        </form>
        {result && (
          <Card title={`${result.id} — order status`}>
            <div className="flex flex-wrap gap-2 mb-4">
              <Badge tone={statusTone(result.status)}>{ORDER_STATUS_LABELS[result.status]}</Badge>
              <Badge tone={statusTone(result.paymentStatus)}>COD {result.paymentStatus}</Badge>
              <Badge>{formatNpr(result.totalPaisa)} (total, before delivery)</Badge>
            </div>
            <OrderTimeline order={result} />
          </Card>
        )}
      </div>
    </PageShell>
  );
}
