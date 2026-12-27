import { z } from "zod";

/**
 * Nepal mobile numbers: 10 digits starting with 97 or 98,
 * optionally prefixed with +977 or 977.
 */
const NEPAL_MOBILE_RE = /^(?:\+?977)?(9[78]\d{8})$/;

export function isValidNepalMobile(value: string): boolean {
  return NEPAL_MOBILE_RE.test(value.replace(/[\s-]/g, ""));
}

/** Normalise to +977XXXXXXXXXX, or return null if invalid. */
export function normaliseNepalMobile(value: string): string | null {
  const match = value.replace(/[\s-]/g, "").match(NEPAL_MOBILE_RE);
  return match ? `+977${match[1]}` : null;
}

export const nepalMobileSchema = z
  .string()
  .trim()
  .min(1, "Mobile number is required")
  .refine(isValidNepalMobile, "Enter a valid Nepal mobile number (e.g. 98XXXXXXXX)");

export const emailSchema = z.string().trim().email("Enter a valid email address");

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 15;
export const PASSWORD_HINT = "Password must be 8-15 characters";

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, PASSWORD_HINT)
  .max(PASSWORD_MAX_LENGTH, PASSWORD_HINT);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().optional(),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name").max(100),
    email: emailSchema,
    phone: nepalMobileSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const NEPAL_PROVINCES = [
  "Koshi",
  "Madhesh",
  "Bagmati",
  "Gandaki",
  "Lumbini",
  "Karnali",
  "Sudurpashchim",
] as const;

/**
 * Live audit (2026-12-26): the current store is Cash on Delivery ONLY.
 * eSewa/Khalti/Fonepay are planned, not live — shown as "coming soon /
 * setup pending" and not selectable until merchant setup + sandbox
 * verification are done (Phase 6).
 */
export const PAYMENT_METHODS = [
  { id: "cod", label: "Cash on Delivery", available: true },
  { id: "esewa", label: "eSewa", available: false },
  { id: "khalti", label: "Khalti", available: false },
  { id: "fonepay", label: "Fonepay", available: false },
] as const;

export type PaymentMethodId = (typeof PAYMENT_METHODS)[number]["id"];

export const checkoutSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  phone: nepalMobileSchema,
  email: z.union([z.literal(""), emailSchema]).optional(),
  province: z.enum(NEPAL_PROVINCES, { message: "Select your province" }),
  district: z.string().trim().min(2, "Enter your district").max(80),
  municipality: z.string().trim().min(2, "Enter your municipality").max(80),
  ward: z.string().trim().max(10, "Ward number is too long").optional(),
  city: z.string().trim().max(80).optional(),
  locality: z.string().trim().min(2, "Enter your locality / tole").max(120),
  address: z.string().trim().min(5, "Enter your full address").max(300),
  deliveryInstructions: z.string().trim().max(500).optional(),
  // Gateways are offered only when their env pair is configured
  // (server re-checks; an unconfigured gateway order is refused).
  paymentMethod: z.enum(["cod", "esewa", "khalti", "fonepay"], {
    message: "Select a payment method",
  }),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const trackOrderSchema = z.object({
  orderReference: z.string().trim().min(3, "Enter your order reference").max(64),
  phone: nepalMobileSchema,
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(100),
  email: emailSchema,
  phone: z.union([z.literal(""), nepalMobileSchema]).optional(),
  subject: z.string().trim().min(3, "Enter a subject").max(150),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(2000),
});

export const newsletterSchema = z.object({ email: emailSchema });

/** Flatten Zod issues into { fieldName: firstMessage }. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}
