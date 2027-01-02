"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Card, DashboardShell, btnGhost, btnPrimary } from "@/components/dashboard";
import { PanelSkeleton } from "@/components/delayed-skeleton";
import { formatNpr } from "@/lib/money";

/**
 * Owner setup, two tracks:
 *  A — environment variables: names + configured/missing only.
 *      Values are never shown and credentials are owner-only
 *      (obtained from each provider, set in Vercel, never pasted here).
 *  B — owner-confirmed facts in setup_values. Empty = not confirmed
 *      = hidden on the storefront; nothing is invented.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */

const inputClass =
  "min-h-11 w-full rounded-xl border border-charcoal/25 bg-white px-3.5 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-primary-dark";

export default function AdminSetupPage() {
  const [state, setState] = useState<any>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const apply = (body: any) => {
    setState(body);
    setDrafts({
      support_hours: body.values?.supportHours ?? "",
      food_licence_no: body.values?.foodLicenceNo ?? "",
      return_window_hours: body.values?.returnWindowHours ?? "",
      refund_working_days: body.values?.refundWorkingDays ?? "",
    });
  };
  const load = () =>
    fetch("/api/admin/setup")
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.error ?? "admin");
        apply(body); setError("");
      })
      .catch(() => setError(
        "Admin access needed — sign in at /admin/login with an ADMIN_EMAILS account, then reload."));
  useEffect(() => { load(); }, []);

  const call = async (label: string, init: RequestInit, done: string,
    url = "/api/admin/setup") => {
    setBusy(label); setNotice(""); setError("");
    try {
      const r = await fetch(url, {
        headers: { "Content-Type": "application/json" }, ...init,
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error ?? "Something went wrong.");
      apply(body); setNotice(done);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally { setBusy(""); }
  };

  if (!state && !error)
    return <DashboardShell kind="admin" title="Owner Setup" real><Card><PanelSkeleton /></Card></DashboardShell>;

  const envGroups: string[] = state
    ? [...new Set(state.env.map((e: any) => e.group))] as string[] : [];
  const metaFor = (key: string) =>
    state?.valueMeta?.find((m: any) => m.key === key);

  return (
    <DashboardShell kind="admin" title="Owner Setup" real>
      <div className="space-y-4">
        {error && <Card><p role="alert" className="font-bold text-primary-dark">{error}</p></Card>}
        {notice && <Card><p role="status" className="font-bold text-success">{notice}</p></Card>}
        {!state ? null : (<>
          <Card title="Two tracks — credentials vs confirmed facts">
            <p className="text-sm text-charcoal/70">
              <strong>Track A (environment):</strong> names and configured/missing only —
              values are never shown here. Credentials are owner-only: get each one from
              its provider and set it in Vercel → pickloo project → Settings →
              Environment Variables, then redeploy. Never paste a credential into this
              page or chat.
            </p>
            <p className="mt-2 text-sm text-charcoal/70">
              <strong>Track B (facts below):</strong> business facts only you can confirm.
              Empty means not confirmed, and the storefront hides that line instead of
              inventing it. Every change is audited.{" "}
              <Link href="/admin/launch" className="font-semibold text-primary-dark underline">
                Launch readiness
              </Link>{" · "}
              <Link href="/admin/audit-logs" className="font-semibold text-primary-dark underline">
                Audit log
              </Link>
            </p>
            {!state.dbConfigured && (
              <p role="alert" className="mt-2 text-sm font-bold text-primary-dark">
                DATABASE_URL is not configured, so Track B cannot be saved yet.
              </p>
            )}
          </Card>

          <Card title="Track B — confirmed facts">
            <div className="space-y-5">
              {state.fields.map((f: any) => {
                const meta = metaFor(f.key);
                return (
                  <div key={f.key}>
                    <label htmlFor={`setup-${f.key}`} className="text-sm font-bold text-charcoal">
                      {f.label}{" "}
                      <Badge tone={drafts[f.key] ? "green" : "amber"}>
                        {drafts[f.key] ? "Set" : "Not confirmed"}
                      </Badge>
                    </label>
                    <p className="mt-1 text-sm text-charcoal/65">{f.help}</p>
                    <p className="text-xs text-charcoal/55">
                      Shows at: {f.rendersAt} (hidden while empty)
                      {meta && <> · last set by {meta.updatedBy} on{" "}
                        {new Date(meta.updatedAt).toLocaleString("en-GB")}</>}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <input id={`setup-${f.key}`} className={`${inputClass} max-w-md`}
                        inputMode={f.kind === "integer" ? "numeric" : undefined}
                        placeholder={f.placeholder ?? ""}
                        value={drafts[f.key] ?? ""}
                        onChange={(e) => setDrafts({ ...drafts, [f.key]: e.target.value })} />
                      <button type="button" className={btnPrimary}
                        disabled={busy !== "" || !state.dbConfigured}
                        onClick={() => call(f.key, {
                          method: "PUT",
                          body: JSON.stringify({ key: f.key, value: drafts[f.key] ?? "" }),
                        }, `${f.label} saved.`)}>
                        {busy === f.key ? "Saving…" : "Save"}
                      </button>
                      {meta && (
                        <button type="button" className={btnGhost}
                          disabled={busy !== "" || !state.dbConfigured}
                          onClick={() => {
                            if (window.confirm(`Clear ${f.label}? It will be hidden on the storefront again.`))
                              call(`clear-${f.key}`, { method: "DELETE" },
                                `${f.label} cleared.`,
                                `/api/admin/setup?key=${f.key}`);
                          }}>
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card title="Prices snapshot — derived from the live catalogue">
            {state.currentPrices.length ? (
              <ul className="text-sm text-charcoal/75">
                {state.currentPrices.map((p: any) => (
                  <li key={p.slug}>
                    {p.name} {p.weightGrams} gm — <strong>{formatNpr(p.pricePaisa)}</strong>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-charcoal/65">No catalogue prices loaded.</p>}
            <p className="mt-2 text-sm text-charcoal/65">
              Prices are edited in{" "}
              <Link href="/admin/products" className="font-semibold text-primary-dark underline">Products</Link>,
              never typed here. Confirming stores this exact snapshot; any later price
              change makes the confirmation stale until you re-confirm.
            </p>
            <p className="mt-2">
              <Badge tone={state.priceConfirmation.state === "confirmed" ? "green"
                : state.priceConfirmation.state === "stale" ? "red" : "amber"}>
                {state.priceConfirmation.state === "confirmed"
                  ? `Confirmed ${state.priceConfirmation.confirmedAt.slice(0, 10)}`
                  : state.priceConfirmation.state === "stale"
                    ? `Stale — changed: ${state.priceConfirmation.changed.join(", ")}`
                    : "Not confirmed yet"}
              </Badge>
            </p>
            <button type="button" className={`${btnPrimary} mt-3`}
              disabled={busy !== "" || !state.pricesFromDb}
              onClick={() => call("confirm-prices", {
                method: "POST", body: JSON.stringify({ action: "confirm-prices" }),
              }, "Prices confirmed against the current catalogue.")}>
              {busy === "confirm-prices" ? "Confirming…" : "Confirm these prices are final"}
            </button>
            {!state.pricesFromDb && (
              <p className="mt-2 text-xs text-charcoal/55">
                Available only when the database catalogue is live.
              </p>
            )}
          </Card>

          <Card title="Policy wording approval">
            <p className="text-sm text-charcoal/70">
              Read{" "}
              {["/shipping", "/returns", "/privacy", "/terms"].map((href) => (
                <span key={href}>
                  <Link href={href} className="font-semibold text-primary-dark underline">{href}</Link>{" "}
                </span>
              ))}
              then approve. Return/refund numbers come from the fields above and stay
              hidden until set.
            </p>
            <p className="mt-2">
              <Badge tone={state.values.policiesApprovedAt ? "green" : "amber"}>
                {state.values.policiesApprovedAt
                  ? `Approved ${state.values.policiesApprovedAt.slice(0, 10)}`
                  : "Not approved yet"}
              </Badge>
            </p>
            <button type="button" className={`${btnPrimary} mt-3`}
              disabled={busy !== "" || !state.dbConfigured}
              onClick={() => call("policies", {
                method: "POST",
                body: JSON.stringify({
                  action: "policies-approved",
                  approved: !state.values.policiesApprovedAt,
                }),
              }, state.values.policiesApprovedAt
                ? "Policy approval withdrawn." : "Policy wording approved.")}>
              {state.values.policiesApprovedAt ? "Withdraw approval" : "Approve policy wording"}
            </button>
          </Card>

          <Card title="DEMO10 placeholder coupon">
            <p className="text-sm text-charcoal/70">
              {!state.demo10.exists
                ? "No DEMO10 coupon exists in the database. Nothing to do."
                : state.demo10.active
                  ? "DEMO10 is still ACTIVE in the database and can discount real orders. Deactivate it unless you deliberately want to keep it. The row is kept for history, never deleted."
                  : "DEMO10 exists but is inactive. Nothing to do."}
            </p>
            {state.demo10.active && (
              <button type="button" className={`${btnPrimary} mt-3`}
                disabled={busy !== ""}
                onClick={() => {
                  if (window.confirm("Deactivate DEMO10 now? It will stop discounting orders immediately."))
                    call("demo10", {
                      method: "POST",
                      body: JSON.stringify({ action: "deactivate-demo10" }),
                    }, "DEMO10 deactivated.");
                }}>
                {busy === "demo10" ? "Deactivating…" : "Deactivate DEMO10"}
              </button>
            )}
          </Card>

          {state.notifications && (
            <Card title="Notifications recheck">
              <p className="text-sm text-charcoal/65">
                Checked {new Date(state.notifications.checkedAt).toLocaleString("en-GB")}.
                Rechecking sends nothing; in-app notifications are always written.
                Recipients are managed in{" "}
                <Link href="/admin/settings" className="font-semibold text-primary-dark underline">Settings</Link>.
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {state.notifications.channels.map((c: any) => (
                  <li key={c.channel} className="flex flex-wrap items-center gap-2">
                    <strong className="capitalize">{c.channel}</strong>
                    <Badge tone={c.configured ? "green" : "amber"}>
                      {c.configured ? "Configured" : `Missing ${c.missing.join(", ")}`}
                    </Badge>
                    {c.enabledRecipients !== null &&
                      <span className="text-charcoal/65">{c.enabledRecipients} enabled recipient(s)</span>}
                    <span className="text-charcoal/65">
                      {c.lastAttempt
                        ? `last: ${c.lastAttempt.status} ${new Date(c.lastAttempt.at).toLocaleString("en-GB")}`
                        : "no attempt logged yet"}
                    </span>
                  </li>
                ))}
              </ul>
              <button type="button" className={`${btnGhost} mt-3`}
                disabled={busy !== ""}
                onClick={() => { setBusy("recheck"); load().finally(() => setBusy("")); }}>
                {busy === "recheck" ? "Rechecking…" : "Recheck now"}
              </button>
            </Card>
          )}

          <Card title={`Track A — environment variables (${state.envSummary.configured}/${state.envSummary.total} configured)`}>
            {state.envSummary.requiredMissing.length > 0 && (
              <p role="alert" className="mb-3 text-sm font-bold text-primary-dark">
                Required but missing: {state.envSummary.requiredMissing.join(", ")}
              </p>
            )}
            <p className="mb-4 text-sm text-charcoal/65">
              Booleans only — no value, prefix or length is ever shown. “Defaulted”
              variables have a safe code default, so missing is fine. After changing
              a variable in Vercel, redeploy, then recheck here.
            </p>
            {envGroups.map((group) => (
              <div key={group} className="mb-5">
                <h3 className="text-sm font-extrabold uppercase tracking-wide text-charcoal/70">{group}</h3>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-charcoal/15 text-charcoal/60">
                        <th className="py-2 pr-3">Variable</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 pr-3">What it does</th>
                        <th className="py-2">Owner obtains it from</th>
                      </tr>
                    </thead>
                    <tbody>
                      {state.env.filter((e: any) => e.group === group).map((e: any) => (
                        <tr key={e.name} className="border-b border-charcoal/10 align-top">
                          <td className="py-2.5 pr-3">
                            <code className="font-semibold">{e.name}</code>
                            <span className="block text-xs text-charcoal/55">
                              {e.requirement}{e.secret ? " · secret, owner-only" : ""}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3">
                            <Badge tone={e.configured ? "green"
                              : e.requirement === "required" ? "red" : "amber"}>
                              {e.configured ? "Configured" : "Missing"}
                            </Badge>
                          </td>
                          <td className="py-2.5 pr-3 text-charcoal/70">{e.purpose}</td>
                          <td className="py-2.5 text-charcoal/70">
                            {e.obtainFrom}
                            <span className="block text-xs text-charcoal/55">{e.setWhere}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </Card>
        </>)}
      </div>
    </DashboardShell>
  );
}
