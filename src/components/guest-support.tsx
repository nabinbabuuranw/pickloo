"use client";

import { useState, type FormEvent } from "react";
import { Field, inputClass } from "./ui";
import { btnPrimary } from "./dashboard";

/** Guest support ticket: open without an account, check with ID + email/phone. */
export function GuestSupport() {
  const [msg, setMsg] = useState("");
  const [ticketId, setTicketId] = useState("");
  const [check, setCheck] = useState<{ id: string; contact: string }>({ id: "", contact: "" });
  const [found, setFound] = useState<{
    id: string; subject: string; status: string;
    messages: { author: string; body: string; createdAt: string }[];
  } | null>(null);
  const [checkMsg, setCheckMsg] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setMsg("");
    try {
      const res = await fetch("/api/support/guest", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"), email: form.get("email"),
          phone: form.get("phone"), subject: form.get("subject"),
          category: form.get("category"), orderId: form.get("orderId"),
          body: form.get("body"),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not open the ticket.");
      setTicketId(data.ticket.id);
      setMsg(`Ticket opened — your ticket ID is ${data.ticket.id}. Keep it with your email/phone to check replies below.`);
      e.currentTarget.reset();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not open the ticket.");
    }
  }

  async function lookup(e: FormEvent) {
    e.preventDefault();
    setCheckMsg(""); setFound(null);
    try {
      const res = await fetch(
        `/api/support/guest?id=${encodeURIComponent(check.id)}&contact=${encodeURIComponent(check.contact)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Ticket not found.");
      setFound(data.ticket);
    } catch (err) {
      setCheckMsg(err instanceof Error ? err.message : "Ticket not found.");
    }
  }

  return (
    <section className="mt-10 grid gap-6 lg:grid-cols-2 items-start" aria-labelledby="guest-support-heading">
      <div className="bg-white rounded-[2rem] border border-line shadow-card p-6 sm:p-8">
        <h2 id="guest-support-heading" className="text-xl font-extrabold text-charcoal">
          Open a support ticket
        </h2>
        <p className="mt-1 text-sm text-charcoal/65">
          No account needed. You get a ticket ID and can check our reply here.
        </p>
        <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Your name" htmlFor="gs-name">
            <input id="gs-name" name="name" required className={inputClass} autoComplete="name" />
          </Field>
          <Field label="Email" htmlFor="gs-email">
            <input id="gs-email" name="email" type="email" required className={inputClass} autoComplete="email" />
          </Field>
          <Field label="Phone (optional)" htmlFor="gs-phone">
            <input id="gs-phone" name="phone" type="tel" className={inputClass} autoComplete="tel" />
          </Field>
          <Field label="Order ID (optional)" htmlFor="gs-order">
            <input id="gs-order" name="orderId" className={inputClass} placeholder="PKL-123456" />
          </Field>
          <Field label="Category" htmlFor="gs-category">
            <select id="gs-category" name="category" className={inputClass} defaultValue="Order question">
              {["Order question", "Delivery", "Return / refund request",
                "Product question", "Complaint", "Other"].map((c) =>
                <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Subject" htmlFor="gs-subject">
            <input id="gs-subject" name="subject" required className={inputClass} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Message" htmlFor="gs-body">
              <textarea id="gs-body" name="body" required rows={4} className={inputClass} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <button type="submit" className={btnPrimary}>Open ticket</button>
            {msg && <p role="status" className="mt-3 text-sm font-semibold text-primary-dark">{msg}</p>}
            {ticketId && <p className="mt-1 text-sm">Ticket ID: <strong>{ticketId}</strong></p>}
          </div>
        </form>
      </div>
      <div className="bg-white rounded-[2rem] border border-line shadow-card p-6 sm:p-8">
        <h2 className="text-xl font-extrabold text-charcoal">Check your ticket</h2>
        <form onSubmit={lookup} className="mt-5 grid gap-4" noValidate>
          <Field label="Ticket ID" htmlFor="gs-check-id">
            <input id="gs-check-id" className={inputClass} value={check.id}
              onChange={(e) => setCheck({ ...check, id: e.target.value })}
              placeholder="TKT-123456" />
          </Field>
          <Field label="Email or phone used" htmlFor="gs-check-contact">
            <input id="gs-check-contact" className={inputClass} value={check.contact}
              onChange={(e) => setCheck({ ...check, contact: e.target.value })} />
          </Field>
          <div><button type="submit" className={btnPrimary}>Check ticket</button></div>
          {checkMsg && <p role="alert" className="text-sm font-semibold text-primary-dark">{checkMsg}</p>}
        </form>
        {found && (
          <div className="mt-5">
            <p className="font-bold">{found.id} — {found.subject}</p>
            <p className="text-sm text-charcoal/65">Status: {found.status.replace(/_/g, " ")}</p>
            <div className="mt-3 space-y-3">
              {found.messages.map((m, i) => (
                <article key={i} className="rounded-2xl border border-line bg-warm/60 p-4">
                  <p className="text-sm font-bold">{m.author}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{m.body}</p>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
