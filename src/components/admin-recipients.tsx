"use client";
import { useEffect, useState, type FormEvent } from "react";
import { btnGhost, btnPrimary, Card } from "./dashboard";
import { Field, inputClass } from "./ui";
import { adminSend } from "./admin-real";

type Recipient = { id: number; channel: "email" | "whatsapp"; value: string; label: string; enabled: boolean };

export function NotificationRecipientsCard() {
  const [rows, setRows] = useState<Recipient[] | null>(null);
  const [channel, setChannel] = useState<"email" | "whatsapp">("whatsapp");
  const [value, setValue] = useState("");
  const [label, setLabel] = useState("");
  const [msg, setMsg] = useState("");
  async function load() {
    try { const d = await adminSend("GET", "/api/admin/notification-recipients"); setRows(d.recipients); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Could not load recipients"); setRows([]); }
  }
  useEffect(() => { load(); }, []);
  async function act(fn: () => Promise<{ recipients?: Recipient[]; message?: string; error?: string }>, ok: string) {
    try { const d = await fn(); if (d.recipients) setRows(d.recipients); setMsg(d.message ?? d.error ?? ok); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Failed"); }
  }
  async function add(e: FormEvent) {
    e.preventDefault();
    await act(() => adminSend("POST", "/api/admin/notification-recipients", { channel, value, label }), "Recipient added.");
    setValue(""); setLabel("");
  }
  return (
    <Card title="Order notification recipients">
      <p className="text-sm text-charcoal/70">New-order alerts go to every enabled recipient below. WhatsApp and email sending still need their providers configured — test sends say so honestly until then.</p>
      {rows === null ? <p className="sr-only" role="status">Loading recipients</p> : rows.length === 0 ? (
        <p className="mt-4 text-sm text-charcoal/70">No recipients yet — env fallback is used.</p>
      ) : (
        <ul className="mt-4 divide-y divide-charcoal/10">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold break-all">{r.value}</span>
                <span className="block text-xs text-charcoal/65">{r.channel === "whatsapp" ? "WhatsApp" : "Email"}{r.label ? ` · ${r.label}` : ""}</span>
              </span>
              <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                <input type="checkbox" className="h-5 w-5 accent-primary-dark" checked={r.enabled}
                  aria-label={`Enable ${r.channel} alerts to ${r.value}`}
                  onChange={(e) => act(() => adminSend("PATCH", "/api/admin/notification-recipients", { id: r.id, enabled: e.target.checked }), "Saved.")} />
                On
              </label>
              <button type="button" className={`${btnGhost} min-h-11`} aria-label={`Send test to ${r.value}`}
                onClick={() => act(() => adminSend("POST", "/api/admin/notification-recipients/test", { id: r.id }), "Test sent.")}>Test</button>
              <button type="button" className={`${btnGhost} min-h-11`} aria-label={`Remove ${r.value}`}
                onClick={() => act(() => adminSend("DELETE", `/api/admin/notification-recipients?id=${r.id}`), "Removed.")}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="mt-5 grid gap-4 sm:grid-cols-3" noValidate>
        <Field label="Channel" htmlFor="nr-channel">
          <select id="nr-channel" className={inputClass} value={channel} onChange={(e) => setChannel(e.target.value as "email" | "whatsapp")}>
            <option value="whatsapp">WhatsApp</option>
            <option value="email">Email</option>
          </select>
        </Field>
        <Field label={channel === "whatsapp" ? "Number with country code" : "Email address"} htmlFor="nr-value">
          <input id="nr-value" className={inputClass} value={value} required
            inputMode={channel === "whatsapp" ? "tel" : "email"}
            placeholder={channel === "whatsapp" ? "97798XXXXXXXX" : "name@example.com"}
            onChange={(e) => setValue(e.target.value)} />
        </Field>
        <Field label="Label (optional)" htmlFor="nr-label">
          <input id="nr-label" className={inputClass} value={label} onChange={(e) => setLabel(e.target.value)} />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <button className={`${btnPrimary} min-h-11`} type="submit">Add recipient</button>
          {msg && <p role="status" aria-live="polite" className="text-sm font-semibold text-primary-dark">{msg}</p>}
        </div>
      </form>
    </Card>
  );
}
