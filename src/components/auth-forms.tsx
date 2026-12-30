"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import type { z } from "zod";
import {
  fieldErrors,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/validation";
import { Field, PendingNotice, inputClass } from "./ui";
import { TerraceMotif, Wordmark } from "./brand";

const NOT_CONNECTED =
  "Supabase Auth is not yet connected, so no account was created, no email was sent and you are not signed in. Account features arrive in Phase 3 once the database is set up.";

function AuthShell({
  title,
  intro,
  children,
  footer,
}: {
  title: string;
  intro: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-md px-4 sm:px-6 py-12">
      <div className="mb-6 text-center"><Wordmark className="text-2xl" /><TerraceMotif className="mx-auto mt-2 w-44 text-primary/60" /></div>
      <h1 className="text-3xl font-extrabold text-charcoal text-center">{title}</h1>
      <p className="mt-2 text-sm text-charcoal/65 text-center">{intro}</p>
      <div className="mt-6">
        <PendingNotice>
          Account sign-in is unavailable right now. These forms validate
          your input only; nothing is stored.
        </PendingNotice>
      </div>
      <div className="mt-6 bg-white rounded-[2rem] border border-line shadow-card p-6 sm:p-8">
        {children}
      </div>
      <div className="mt-5 text-center text-sm text-charcoal/70">{footer}</div>
    </main>
  );
}

function PasswordInput({
  id,
  name,
  autoComplete,
  error,
  minLength,
  maxLength,
}: {
  id: string;
  name: string;
  autoComplete: string;
  error?: string;
  minLength?: number;
  maxLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        minLength={minLength}
        maxLength={maxLength}
        className={`${inputClass} pr-16`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-pressed={visible}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-charcoal/65 hover:text-primary-dark px-2 py-1"
      >
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}

function useAuthSubmit(schema: z.ZodType, read: (form: FormData) => Record<string, unknown>) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const result = schema.safeParse(read(new FormData(e.currentTarget)));
    if (!result.success) {
      setErrors(fieldErrors(result.error as z.ZodError));
      setDone(false);
      return;
    }
    setErrors({});
    setDone(true);
  }
  return { errors, done, onSubmit };
}

function DoneNotice() {
  return (
    <p role="status" className="rounded-2xl bg-warm border border-line px-4 py-3 text-sm text-charcoal/80">
      Your details passed validation. {NOT_CONNECTED}
    </p>
  );
}

const submitClass =
  "w-full rounded-full bg-primary-dark text-white font-semibold py-3 hover:bg-primary-darker focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark";

export function LoginForm() {
  const { errors, done, onSubmit } = useAuthSubmit(loginSchema, (form) => ({
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
    rememberMe: form.get("rememberMe") === "on",
  }));
  return (
    <AuthShell
      title="Welcome Back"
      intro="Sign in to your Pickloo account."
      footer={
        <>
          New to Pickloo?{" "}
          <Link href="/register" className="font-semibold text-primary-dark hover:underline">Create an account</Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <Field label="Email" htmlFor="email" error={errors.email}>
          <input id="email" name="email" type="email" autoComplete="email" className={inputClass}
            aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <PasswordInput id="password" name="password" autoComplete="current-password" error={errors.password} />
        </Field>
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="rememberMe" className="w-4 h-4 accent-primary-dark" />
            Remember me
          </label>
          <Link href="/forgot-password" className="font-medium text-primary-dark hover:underline">
            Forgot password?
          </Link>
        </div>
        {done && <DoneNotice />}
        <button type="submit" className={submitClass}>Sign In</button>
        <p className="text-xs text-center text-charcoal/65">
          Google sign-in is unavailable right now.
        </p>
      </form>
    </AuthShell>
  );
}

export function RegisterForm() {
  const { errors, done, onSubmit } = useAuthSubmit(registerSchema, (form) => ({
    fullName: String(form.get("fullName") ?? ""),
    email: String(form.get("email") ?? ""),
    phone: String(form.get("phone") ?? ""),
    password: String(form.get("password") ?? ""),
    confirmPassword: String(form.get("confirmPassword") ?? ""),
  }));
  return (
    <AuthShell
      title="Create Account"
      intro="Join Pickloo for faster checkout and order tracking."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-primary-dark hover:underline">Sign in</Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <Field label="Full name" htmlFor="fullName" error={errors.fullName}>
          <input id="fullName" name="fullName" autoComplete="name" className={inputClass}
            aria-invalid={Boolean(errors.fullName)} aria-describedby={errors.fullName ? "fullName-error" : undefined} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <input id="email" name="email" type="email" autoComplete="email" className={inputClass}
            aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} />
        </Field>
        <Field label="Mobile number" htmlFor="phone" error={errors.phone} hint="Nepal mobile, e.g. 98XXXXXXXX">
          <input id="phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" className={inputClass}
            aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "phone-error" : undefined} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password} hint="Password must be 8-15 characters">
          <PasswordInput id="password" name="password" autoComplete="new-password" error={errors.password} minLength={8} maxLength={15} />
        </Field>
        <Field label="Confirm password" htmlFor="confirmPassword" error={errors.confirmPassword}>
          <PasswordInput id="confirmPassword" name="confirmPassword" autoComplete="new-password" error={errors.confirmPassword} />
        </Field>
        {done && <DoneNotice />}
        <button type="submit" className={submitClass}>Create Account</button>
        <p className="text-xs text-center text-charcoal/65">
          Public registration can
          never create an admin account.
        </p>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordForm() {
  const { errors, done, onSubmit } = useAuthSubmit(forgotPasswordSchema, (form) => ({
    email: String(form.get("email") ?? ""),
  }));
  return (
    <AuthShell
      title="Forgot Password"
      intro="Enter your account email and we'll send a reset link (once accounts are live)."
      footer={
        <Link href="/login" className="font-semibold text-primary-dark hover:underline">← Back to sign in</Link>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <Field label="Email" htmlFor="email" error={errors.email}>
          <input id="email" name="email" type="email" autoComplete="email" className={inputClass}
            aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} />
        </Field>
        {done && <DoneNotice />}
        <button type="submit" className={submitClass}>Send Reset Link</button>
      </form>
    </AuthShell>
  );
}

export function ResetPasswordForm() {
  const { errors, done, onSubmit } = useAuthSubmit(resetPasswordSchema, (form) => ({
    password: String(form.get("password") ?? ""),
    confirmPassword: String(form.get("confirmPassword") ?? ""),
  }));
  return (
    <AuthShell
      title="Reset Password"
      intro="Choose a new password for your Pickloo account."
      footer={
        <Link href="/login" className="font-semibold text-primary-dark hover:underline">← Back to sign in</Link>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <Field label="New password" htmlFor="password" error={errors.password} hint="Password must be 8-15 characters">
          <PasswordInput id="password" name="password" autoComplete="new-password" error={errors.password} minLength={8} maxLength={15} />
        </Field>
        <Field label="Confirm new password" htmlFor="confirmPassword" error={errors.confirmPassword}>
          <PasswordInput id="confirmPassword" name="confirmPassword" autoComplete="new-password" error={errors.confirmPassword} />
        </Field>
        {done && <DoneNotice />}
        <button type="submit" className={submitClass}>Reset Password</button>
      </form>
    </AuthShell>
  );
}

export function VerifyEmailNotice() {
  return (
    <AuthShell
      title="Verify Your Email"
      intro="Verify your email to finish signing up."
      footer={
        <Link href="/login" className="font-semibold text-primary-dark hover:underline">← Back to sign in</Link>
      }
    >
      <div className="space-y-4 text-sm text-charcoal/75">
        <p>
          Once Supabase Auth is connected, new accounts will receive a verification email and
          this page will confirm the link. No verification emails are being sent yet, and no
          account exists to verify.
        </p>
        <p>
          If you were expecting a verification email from Pickloo, please contact us instead —
          it did not come from Pickloo.
        </p>
      </div>
    </AuthShell>
  );
}
