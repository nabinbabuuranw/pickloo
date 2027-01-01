"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { btnGhost, btnPrimary, Card } from "./dashboard";
import { Field, inputClass } from "./ui";
import { adminSend } from "./admin-real";
import { CountryPicker } from "./country-picker";
import { byIso2, countryOf, formatE164, parseE164, toE164 } from "@/lib/countries";

type Recipient = { id: number; channel: "email" | "whatsapp"; value: string; label: string; enabled: boolean };
type Channels = { email: boolean; whatsapp: boolean };
type Status = { tone: "ok" | "error"; text: string } | null;

function StatusLine({ status }: { status: Status }) {
  if (!status) return null;
  return (
    <p role="status" aria-live="polite"
      className={`text-sm font-semibold ${status.tone === "ok" ? "text-success" : "text-error"}`}>
      {status.text}
    </p>
  );
}

export function NotificationRecipientsCard() {
  const [rows, setRows] = useState<Recipient[] | null>(null);
  const [channels, setChannels] = useState<Channels | null>(null);
  const [loadError, setLoadError] = useState("");
  const [channel, setChannel] = useState<"email" | "whatsapp">("whatsapp");
  const [iso2, setIso2] = useState("NP");
  const [national, setNational] = useState("");
  const [email, setEmail] = useState("");
  const [label, setLabel] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [formStatus, setFormStatus] = useState<Status>(null);
  const [listStatus, setListStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Recipient | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const d = await adminSend("GET", "/api/admin/notification-recipients");
      setRows(Array.isArray(d.recipients) ? d.recipients : []);
      setChannels(d.channels ?? null);
    } catch (e) {
      setRows(null);
      setLoadError(e instanceof Error ? e.message : "Could not load recipients");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onNationalChange = (raw: string) => {
    setFieldError("");
    // Paste or autofill of a full international number: split it.
    if (raw.startsWith("+") || raw.startsWith("00") || raw.replace(/\D/g, "").length > 13) {
      const parsed = parseE164(raw);
      if (parsed) { setIso2(parsed.iso2); setNational(parsed.national); return; }
    }
    setNational(raw.replace(/[^\d]/g, "").slice(0, 15));
  };

  function resetForm() {
    setEditing(null); setNational(""); setEmail(""); setLabel(""); setFieldError("");
  }

  function startEdit(r: Recipient) {
    const c = r.channel === "whatsapp" ? countryOf(r.value) : null;
    setEditing(r);
    setChannel(r.channel);
    setIso2(c?.iso2 ?? "NP");
    setNational(c ? r.value.slice(c.dial.length) : r.value);
    setEmail(r.channel === "email" ? r.value : "");
    setLabel(r.label);
    setFieldError("");
    setFormStatus(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const value = channel === "whatsapp" ? toE164(iso2, national) : email.trim().toLowerCase();
    if (!value || (channel === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
      const c = byIso2(iso2);
      setFieldError(channel === "whatsapp"
        ? iso2 === "NP"
          ? "Enter the 10-digit Nepal mobile number after +977, starting 98 or 97."
          : `Enter the local number for ${c?.name ?? "that country"} (+${c?.dial ?? ""}), without the country code or a leading 0.`
        : "Enter a valid email address.");
      return;
    }
    setFieldError("");
    setBusy(true);
    try {
      const body = editing ? { id: editing.id, channel, value, label } : { channel, value, label };
      const d = editing
        ? await adminSend("PATCH", "/api/admin/notification-recipients", body)
        : await adminSend("POST", "/api/admin/notification-recipients", body);
      if (Array.isArray(d.recipients)) setRows(d.recipients);
      setFormStatus({
        tone: "ok",
        text: editing
          ? `Saved ${channel === "whatsapp" ? formatE164(value) : value}.`
          : `Added ${channel === "whatsapp" ? formatE164(value) : value}.`,
      });
      resetForm();
    } catch (err) {
      // Nothing typed is thrown away: he can fix the field and resubmit.
      setFieldError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(r: Recipient) {
    setListStatus(null);
    try {
      const d = await adminSend("PATCH", "/api/admin/notification-recipients", { id: r.id, enabled: !r.enabled });
      if (Array.isArray(d.recipients)) setRows(d.recipients);
      const shown = r.channel === "whatsapp" ? formatE164(r.value) : r.value;
      setListStatus({ tone: "ok", text: `${!r.enabled ? "Turned on" : "Turned off"} ${shown}.` });
    } catch (err) {
      setListStatus({ tone: "error", text: err instanceof Error ? err.message : "Could not save" });
    }
  }

  async function sendTest(r: Recipient) {
    setListStatus(null);
    try {
      const d = await adminSend("POST", "/api/admin/notification-recipients/test", { id: r.id });
      setListStatus({ tone: "ok", text: `${d.state ?? "sent"}: ${d.message ?? "Test sent."}${d.detail ? ` (${d.detail})` : ""}` });
    } catch (err: any) {
      setListStatus({ tone: "error", text: `${err?.state ?? "failed"}: ${err instanceof Error ? err.message : "Test failed"}${err?.detail ? ` [${err.detail}]` : ""}` });
    }
  }

  async function remove(r: Recipient) {
    setConfirmId(null);
    setListStatus(null);
    try {
      const d = await adminSend("DELETE", `/api/admin/notification-recipients?id=${r.id}`);
      if (Array.isArray(d.recipients)) setRows(d.recipients);
      const shown = r.channel === "whatsapp" ? formatE164(r.value) : r.value;
      setListStatus({ tone: "ok", text: `Removed ${shown}. Alerts will not go there.` });
    } catch (err) {
      setListStatus({ tone: "error", text: err instanceof Error ? err.message : "Could not remove" });
    }
  }

  const allOff = (ch: "email" | "whatsapp") => {
    const rs = (rows ?? []).filter((r) => r.channel === ch);
    return rs.length > 0 && rs.every((r) => !r.enabled);
  };
  const envNote = [allOff("whatsapp") ? "WhatsApp" : "", allOff("email") ? "email" : ""].filter(Boolean);

  return (
    <Card title="Order notification recipients">
      <p className="text-sm text-charcoal/70">New-order alerts go to every enabled recipient below.</p>
      <p className="mt-1 text-sm text-charcoal/60">
        WhatsApp: {channels?.whatsapp ? "configured" : "not configured yet (WHATSAPP_TOKEN / WHATSAPP_PHONE_NUMBER_ID missing)"}
        {" · "}
        Email: {channels?.email ? "configured" : "not configured yet (Resend env missing)"}
      </p>

      {rows === null && !loadError && <p className="mt-4 text-sm text-charcoal/60">Loading recipients…</p>}
      {loadError && (
        <div role="alert" className="mt-4 rounded-xl bg-error-soft px-3 py-2 text-sm font-semibold text-error">
          Could not load recipients: {loadError}{" "}
          <button type="button" className="underline" onClick={load}>Try again</button>
        </div>
      )}
      {rows !== null && rows.length === 0 && (
        <p className="mt-4 text-sm text-charcoal/70">
          No recipients yet. Order alerts fall back to the env numbers
          (WHATSAPP_OWNER_NUMBER / WHATSAPP_EXTRA_NUMBERS, or ORDER_NOTIFICATION_TO for email)
          until you add one here.
        </p>
      )}

      {rows !== null && rows.length > 0 && (
        <ul className="mt-4 divide-y divide-charcoal/10">
          {rows.map((r) => {
            const c = r.channel === "whatsapp" ? countryOf(r.value) : null;
            const shown = r.channel === "whatsapp" ? formatE164(r.value) : r.value;
            return (
              <li key={r.id} className="py-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold break-all">{shown}</span>
                    <span className="block text-xs text-charcoal/65">
                      {r.channel === "whatsapp" ? `WhatsApp${c ? ` · ${c.name}` : ""}` : "Email"}
                      {r.label ? ` · ${r.label}` : ""}
                    </span>
                  </span>
                  <button type="button" aria-pressed={r.enabled}
                    aria-label={`${r.enabled ? "Turn off" : "Turn on"} ${r.channel} alerts to ${shown}`}
                    className={`${btnGhost} min-h-11 ${r.enabled ? "border-success text-success" : "text-charcoal/60"}`}
                    onClick={() => toggle(r)}>{r.enabled ? "On" : "Off"}</button>
                  <button type="button" className={`${btnGhost} min-h-11`} aria-label={`Send test to ${shown}`}
                    onClick={() => sendTest(r)}>Test</button>
                  <button type="button" className={`${btnGhost} min-h-11`} aria-label={`Edit ${shown}`}
                    onClick={() => startEdit(r)}>Edit</button>
                  {confirmId === r.id ? (
                    <>
                      <button type="button" className={`${btnGhost} min-h-11 border-error text-error`}
                        aria-label={`Confirm remove ${shown}`} onClick={() => remove(r)}>Remove it</button>
                      <button type="button" className={`${btnGhost} min-h-11`}
                        onClick={() => setConfirmId(null)}>Cancel</button>
                    </>
                  ) : (
                    <button type="button" className={`${btnGhost} min-h-11`} aria-label={`Remove ${shown}`}
                      onClick={() => setConfirmId(r.id)}>Remove</button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {envNote.length > 0 && (
        <p role="note" className="mt-3 rounded-xl bg-warning-soft px-3 py-2 text-sm font-semibold text-warning">
          All {envNote.join(" and ")} recipients are off — alerts fall back to the env numbers
          (WHATSAPP_OWNER_NUMBER / WHATSAPP_EXTRA_NUMBERS, or ORDER_NOTIFICATION_TO for email).
          Turning everyone off does not stop alerts.
        </p>
      )}
      <div className="mt-3"><StatusLine status={listStatus} /></div>

      <form onSubmit={submit} className="mt-5 grid gap-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Channel" htmlFor="nr-channel">
            <select id="nr-channel" className={`${inputClass} focus:outline-charcoal/60`} value={channel}
              onChange={(e) => { setChannel(e.target.value as "email" | "whatsapp"); setFieldError(""); }}>
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Email</option>
            </select>
          </Field>
          <Field label={channel === "whatsapp" ? "WhatsApp number" : "Email address"} htmlFor="nr-value"
            error={fieldError || undefined}>
            {channel === "whatsapp" ? (
              <div className="flex gap-2">
                <CountryPicker value={iso2} onChange={(v) => { setIso2(v); setFieldError(""); }} />
                <input id="nr-value" className={`${inputClass} focus:outline-charcoal/60`} value={national}
                  inputMode="tel" autoComplete="tel-national" placeholder="9812345678"
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={fieldError ? "nr-value-error" : undefined}
                  onChange={(e) => onNationalChange(e.target.value)} />
              </div>
            ) : (
              <input id="nr-value" className={`${inputClass} focus:outline-charcoal/60`} value={email}
                inputMode="email" autoComplete="email" placeholder="name@example.com"
                aria-invalid={Boolean(fieldError)}
                aria-describedby={fieldError ? "nr-value-error" : undefined}
                onChange={(e) => { setEmail(e.target.value); setFieldError(""); }} />
            )}
          </Field>
          <Field label="Label (optional)" htmlFor="nr-label">
            <input id="nr-label" className={`${inputClass} focus:outline-charcoal/60`} value={label}
              onChange={(e) => setLabel(e.target.value)} />
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button className={`${btnPrimary} min-h-11`} type="submit" disabled={busy}>
            {editing ? "Save changes" : "Add recipient"}
          </button>
          {editing && (
            <button type="button" className={`${btnGhost} min-h-11`}
              onClick={() => { resetForm(); setFormStatus(null); }}>Cancel edit</button>
          )}
          <StatusLine status={formStatus} />
        </div>
      </form>
    </Card>
  );
}
