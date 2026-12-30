"use client";

import { useState, type FormEvent } from "react";
import { SITE } from "@/lib/site";
import { contactSchema, fieldErrors } from "@/lib/validation";
import { Field, inputClass } from "./ui";

export function ContactForm() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const [stored, setStored] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const result = contactSchema.safeParse({
      name: String(form.get("name") ?? ""),
      email: String(form.get("email") ?? ""),
      phone: String(form.get("phone") ?? ""),
      subject: String(form.get("subject") ?? ""),
      message: String(form.get("message") ?? ""),
    });
    if (!result.success) {
      setErrors(fieldErrors(result.error));
      return;
    }
    setErrors({});
    try {
      const res = await fetch("/api/contact", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.data) });
      setStored(res.ok);
    } catch {
      setStored(false);
    }
    setDone(true);
  }

  if (done) {
    return (
      <div className="bg-white rounded-[2rem] border border-line shadow-card p-8" role="status">
        <p className="font-bold text-charcoal">{stored ? "Message received — dhanyabad!" : "Your message passed validation."}</p>
        <p className="mt-2 text-sm text-charcoal/70">
          {stored
            ? "We have saved your message and will reply by email or phone. For anything urgent, reach us directly at "
            : "The support inbox is not connected yet (database setup pending), so this message has not been sent or stored. For now, please reach us directly at "}
          <a href={`mailto:${SITE.email}`} className="font-semibold text-primary-dark hover:underline">{SITE.email}</a>{" "}
          or{" "}
          <a href={SITE.phoneHref} className="font-semibold text-primary-dark hover:underline">{SITE.phoneDisplay}</a>.
        </p>
        <button
          type="button"
          onClick={() => setDone(false)}
          className="mt-5 rounded-full border border-charcoal/25 font-semibold px-6 py-2.5 text-sm hover:border-primary-dark hover:text-primary-dark"
        >
          Write Another Message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="bg-white rounded-[2rem] border border-line shadow-card p-6 sm:p-8 space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Your name" htmlFor="name" error={errors.name}>
          <input id="name" name="name" autoComplete="name" className={inputClass}
            aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "name-error" : undefined} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <input id="email" name="email" type="email" autoComplete="email" className={inputClass}
            aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} />
        </Field>
        <Field label="Mobile number (optional)" htmlFor="phone" error={errors.phone}>
          <input id="phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" className={inputClass}
            aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "phone-error" : undefined} />
        </Field>
        <Field label="Subject" htmlFor="subject" error={errors.subject}>
          <input id="subject" name="subject" className={inputClass}
            aria-invalid={Boolean(errors.subject)} aria-describedby={errors.subject ? "subject-error" : undefined} />
        </Field>
      </div>
      <Field label="Message" htmlFor="message" error={errors.message}>
        <textarea id="message" name="message" rows={5} className={inputClass}
          aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? "message-error" : undefined} />
      </Field>
      <button
        type="submit"
        className="rounded-full bg-primary-dark text-white font-semibold px-7 py-3 hover:bg-primary-darker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
      >
        Send Message
      </button>
      <p className="text-xs text-charcoal/65">
        For a faster reply, use the email or phone shown on this page to reach us directly.
      </p>
    </form>
  );
}
