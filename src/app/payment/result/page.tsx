"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { PageShell } from "@/components/ui";
import { SITE } from "@/lib/site";

/**
 * Payment result. The state here was decided server-side by the
 * provider status/lookup call — never by redirect parameters.
 * Failed/pending customers get a clear retry (order id + phone).
 */
function Result() {
  const params = useSearchParams();
  const state = params.get("state") ?? "pending";
  const order = params.get("order") ?? "";
  const [phone, setPhone] = useState("");
  const [gateway, setGateway] = useState("esewa");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function retry() {
    setBusy(true); setMsg("");
    try {
      const res = await fetch("/api/payments/retry", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order, phone, gateway }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not restart payment.");
      const pay = data.payment;
      if (pay.type === "redirect" && pay.url) { window.location.href = pay.url; return; }
      if (pay.type === "form" && pay.action) {
        const form = document.createElement("form");
        form.method = "POST"; form.action = pay.action;
        for (const [k, v] of Object.entries(pay.fields ?? {})) {
          const input = document.createElement("input");
          input.type = "hidden"; input.name = k; input.value = String(v);
          form.appendChild(input);
        }
        document.body.appendChild(form); form.submit(); return;
      }
      setMsg("A Fonepay QR was created — please place the order again from checkout to scan it, or call us.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Could not restart payment.");
    } finally { setBusy(false); }
  }
  return (
    <PageShell title="Payment">
      <div className="max-w-xl bg-white rounded-[2rem] border border-line shadow-card p-8 text-center">
        <p className="text-4xl" aria-hidden="true">{state === "paid" ? "✓" : state === "pending" ? "…" : "✕"}</p>
        <h2 className="mt-3 text-xl font-extrabold text-charcoal">
          {state === "paid" ? "Payment verified — dhanyabad!"
            : state === "pending" ? "Payment is being verified"
            : "Payment not completed"}
        </h2>
        <p className="mt-2 text-sm text-charcoal/70">
          {state === "paid"
            ? <>We confirmed your payment with the provider.{order && <> Order <strong>{order}</strong>.</>} We will call you to confirm delivery.</>
            : state === "pending"
            ? "We have not received a final confirmation from the provider yet. If you paid, wait a minute and check Track Order — do not pay twice."
            : "No verified payment was received, so this order is not paid. You can retry below, or choose Cash on Delivery on a new order."}
        </p>
        {state !== "paid" && order && (
          <div className="mt-6 text-left space-y-3">
            <label className="block text-sm font-semibold">Retry payment for order {order}
              <input value={phone} onChange={(e) => setPhone(e.target.value)}
                placeholder="Your mobile number" inputMode="tel"
                className="mt-1.5 w-full rounded-xl border border-charcoal/20 px-3 py-2.5 text-sm" />
            </label>
            <label className="block text-sm font-semibold">Payment method
              <select value={gateway} onChange={(e) => setGateway(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-charcoal/20 px-3 py-2.5 text-sm">
                <option value="esewa">eSewa</option>
                <option value="khalti">Khalti</option>
                <option value="fonepay">Fonepay</option>
              </select>
            </label>
            {msg && <p role="alert" className="text-sm text-primary-dark">{msg}</p>}
            <button type="button" disabled={busy || phone.trim().length < 7} onClick={retry}
              className="w-full rounded-full bg-primary-dark text-white font-semibold py-3 disabled:opacity-60">
              {busy ? "Starting…" : "Retry payment"}
            </button>
          </div>
        )}
        <p className="mt-4 text-sm text-charcoal/70">
          Need help? Call <a href={SITE.phoneHref} className="font-semibold text-primary-dark hover:underline">{SITE.phoneDisplay}</a>.
        </p>
        <div className="mt-6 flex justify-center gap-3 flex-wrap">
          <Link href="/track-order" className="rounded-full bg-primary-dark text-white font-semibold px-6 py-2.5 text-sm">Track Order</Link>
          <Link href="/shop" className="rounded-full border border-charcoal/25 font-semibold px-6 py-2.5 text-sm">Continue Shopping</Link>
        </div>
      </div>
    </PageShell>
  );
}
export default function PaymentResultPage() {
  return <Suspense><Result /></Suspense>;
}
