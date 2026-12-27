"use client";

import { useState, type FormEvent } from "react";
import { fieldErrors, newsletterSchema } from "@/lib/validation";

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [done, setDone] = useState(false);
  const [stored, setStored] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const result = newsletterSchema.safeParse({ email });
    if (!result.success) {
      setError(fieldErrors(result.error).email);
      return;
    }
    setError(undefined);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: result.data.email }) });
      setStored(res.ok);
    } catch {
      setStored(false);
    }
    setDone(true);
  }

  if (done) {
    return (
      <p className="text-sm text-white/90" role="status">
        {stored
          ? "Thanks for subscribing! We will email you Pickloo news and offers."
          : "Sorry, signup did not go through just now. Please try again in a moment."}
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="flex flex-col sm:flex-row gap-2">
        <label htmlFor="newsletter-email" className="sr-only">Email address</label>
        <input
          id="newsletter-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email address"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "newsletter-email-error" : undefined}
          className="flex-1 rounded-full px-5 py-3 text-sm text-charcoal bg-white focus:outline-2 focus:outline-primary-dark"
        />
        <button
          type="submit"
          className="rounded-full bg-primary-dark text-white font-semibold px-6 py-3 text-sm hover:bg-primary-darker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Subscribe
        </button>
      </div>
      {error && (
        <p id="newsletter-email-error" role="alert" className="mt-2 text-xs font-medium text-error-light">
          {error}
        </p>
      )}
    </form>
  );
}
