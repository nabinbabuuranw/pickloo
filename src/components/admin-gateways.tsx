"use client";
import { useEffect, useState } from "react";
import { Badge, btnGhost, Card } from "./dashboard";
import { adminSend } from "./admin-real";

/** Payment Gateways card: owner on/off toggles. Visible at checkout only
 * when env-configured AND toggled on. Shows missing env NAMES only. */
export function PaymentGatewaysCard() {
  const [gateways, setGateways] = useState<any[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [copied, setCopied] = useState("");
  async function load() {
    const res = await fetch("/api/admin/payment-gateways");
    const body = await res.json().catch(() => ({}));
    if (res.ok) setGateways(body.gateways ?? []);
    else setError(body.error ?? "Could not load gateways.");
  }
  useEffect(() => { load(); }, []);
  async function toggle(g: any) {
    setBusy(g.gateway); setError("");
    try {
      const data = await adminSend("PATCH", "/api/admin/payment-gateways",
        { gateway: g.gateway, enabled: !g.enabled });
      setGateways(data.gateways ?? []);
    } catch (e) { setError(e instanceof Error ? e.message : "Toggle failed"); }
    setBusy("");
  }
  async function copySetup(g: any) {
    const text = g.envNames.map((n: string) =>
      n.endsWith("_ENV") ? `${n}=sandbox` : `${n}=`).join("\n");
    try { await navigator.clipboard.writeText(text); setCopied(g.gateway); }
    catch { setError("Copy failed — names are listed on the card."); }
  }
  return (
    <Card title="Payment Gateways">
      <p className="text-sm text-charcoal/70">
        A gateway appears at checkout only when its merchant keys are set in
        Vercel <strong>and</strong> you turn it on here. Default is off.
        Payments are always verified server-to-server before an order is
        marked paid.
      </p>
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-primary-dark">{error}</p>}
      {gateways === null ? <p className="mt-3 text-sm text-charcoal/65">Loading gateways…</p> : (
        <ul className="mt-4 space-y-4">
          {gateways.map((g) => (
            <li key={g.gateway} className="rounded-2xl border border-line p-4">
              <div className="flex flex-wrap items-center gap-2">
                <strong>{g.label}</strong>
                <Badge tone={g.configured ? "green" : "amber"}>{g.configured ? "Ready" : "Not configured"}</Badge>
                <Badge tone={g.environment === "production" ? "green" : "amber"}>{g.environment === "production" ? "Production" : "Sandbox"}</Badge>
                <Badge tone={g.visible ? "green" : "neutral"}>{g.visible ? "Visible at checkout" : "Hidden — Coming soon"}</Badge>
                <span className="ml-auto flex gap-2">
                  <button type="button" className={btnGhost} onClick={() => copySetup(g)}>
                    {copied === g.gateway ? "Copied" : "Copy setup names"}
                  </button>
                  <button type="button" className={btnGhost}
                    disabled={!g.configured || busy === g.gateway}
                    title={g.configured ? "" : "Set merchant keys in Vercel first"}
                    onClick={() => toggle(g)}>
                    {busy === g.gateway ? "Saving…" : g.enabled ? "Turn off" : "Turn on"}
                  </button>
                </span>
              </div>
              {g.missingEnvNames.length > 0 && (
                <p className="mt-2 text-sm text-charcoal/65">
                  Missing in Vercel: <code>{g.missingEnvNames.join(", ")}</code>
                </p>
              )}
              {g.warnings.map((w: string) => (
                <p key={w} className="mt-1 text-sm text-warning">{w}</p>
              ))}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
