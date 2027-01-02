import { SITE } from "./site";

/**
 * Owner setup, two tracks (pure definitions, unit-tested):
 *
 * Track A — environment variables. This module only ever reports
 * whether a name is present (configured/missing). Values, prefixes
 * and lengths never leave the server. Credentials are owner-only:
 * the owner obtains them from each provider and sets them in Vercel
 * (or .env.local); there is deliberately no input for them anywhere
 * in admin, and they must never be pasted into chat or the database.
 *
 * Track B — owner business facts in the setup_values table, edited
 * in /admin/setup. Empty means "not confirmed yet": the storefront
 * hides the line instead of inventing a fact.
 */

/* ---------------- Track A: env status (booleans only) ---------------- */

export type EnvRequirement = "required" | "optional" | "defaulted" | "legacy";

export interface EnvVarDef {
  name: string;
  group: string;
  /** What it switches on, in plain words. */
  purpose: string;
  /** Where the owner obtains the value (setting it is always Vercel env). */
  obtainFrom: string;
  requirement: EnvRequirement;
  /** Secret credential: owner-only, never shown, never stored in DB. */
  secret: boolean;
}

const VERCEL = "Set in Vercel → pickloo project → Settings → Environment Variables (Production), then redeploy. Local: .env.local.";

export const ENV_VAR_DEFS: EnvVarDef[] = [
  // Core
  { name: "DATABASE_URL", group: "Core", purpose: "Postgres (Neon) — real orders, catalogue, admin, setup values.", obtainFrom: "Neon / Vercel Storage → Postgres connection string.", requirement: "required", secret: true },
  { name: "ADMIN_EMAILS", group: "Core", purpose: "Comma-separated owner emails allowed into /admin (also sign in via Clerk). Unset = admin API closed.", obtainFrom: "Owner's own email address(es).", requirement: "required", secret: false },
  { name: "NEXT_PUBLIC_SITE_URL", group: "Core", purpose: "Canonical site URL for SEO/sitemap/OG. Production falls back to https://pickloo.vercel.app when unset.", obtainFrom: "Custom domain, when one exists.", requirement: "optional", secret: false },
  { name: "MIN_ORDER_TOTAL", group: "Core", purpose: "Minimum order subtotal in rupees. Unset/0 = no minimum order.", obtainFrom: "Owner decision (a number of rupees, e.g. 500).", requirement: "optional", secret: false },
  { name: "ALLOW_GUEST_CHECKOUT", group: "Core", purpose: "Emergency only: \"true\" restores guest checkout. Unset = sign-in required after order details.", obtainFrom: "Emergency rollback only; leave unset normally.", requirement: "optional", secret: false },
  // Auth
  { name: "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", group: "Sign-in (Clerk)", purpose: "Clerk publishable key — customer/admin sign-in UI. Use the production instance key (pk_live_…) for launch.", obtainFrom: "Clerk dashboard → Pickloo app → API Keys (production instance).", requirement: "required", secret: false },
  { name: "CLERK_SECRET_KEY", group: "Sign-in (Clerk)", purpose: "Clerk secret key — server-side session verification.", obtainFrom: "Clerk dashboard → Pickloo app → API Keys (production instance).", requirement: "required", secret: true },
  // Notifications
  { name: "RESEND_API_KEY", group: "Order notifications", purpose: "Resend API key for owner/customer order emails.", obtainFrom: "Resend dashboard → API Keys (owner account).", requirement: "optional", secret: true },
  { name: "ORDER_NOTIFICATION_TO", group: "Order notifications", purpose: "Owner email that receives new-order alerts (fallback when no DB recipient rows are enabled).", obtainFrom: "Owner's email address.", requirement: "optional", secret: false },
  { name: "ORDER_NOTIFICATION_EMAIL", group: "Order notifications", purpose: "Legacy fallback name for ORDER_NOTIFICATION_TO (the newer name wins).", obtainFrom: "Owner's email address; prefer ORDER_NOTIFICATION_TO.", requirement: "legacy", secret: false },
  { name: "ORDER_NOTIFICATION_FROM", group: "Order notifications", purpose: "Verified sender, e.g. Pickloo <hello@mail.pickloo.com.np>. Sender must be on the Resend-verified domain — a Gmail address cannot be the sender.", obtainFrom: "Resend → Domains (verified sending domain/address).", requirement: "optional", secret: false },
  { name: "ORDER_NOTIFICATION_REPLY_TO", group: "Order notifications", purpose: "Where customer replies go (owner inbox, e.g. iconiquepickloo@gmail.com).", obtainFrom: "Owner's own email address.", requirement: "optional", secret: false },
  { name: "TELEGRAM_BOT_TOKEN", group: "Order notifications", purpose: "Telegram bot token for owner new-order alerts.", obtainFrom: "Telegram @BotFather → create bot (owner account).", requirement: "optional", secret: true },
  { name: "TELEGRAM_CHAT_ID", group: "Order notifications", purpose: "Telegram chat that receives owner alerts.", obtainFrom: "Message the bot, then read the chat id from getUpdates.", requirement: "optional", secret: false },
  { name: "WHATSAPP_TOKEN", group: "Order notifications", purpose: "Meta WhatsApp Cloud API token for owner alerts (System User token; dashboard tokens expire in 24h).", obtainFrom: "Meta Business → WhatsApp → System User token (needs business verification).", requirement: "optional", secret: true },
  { name: "WHATSAPP_PHONE_NUMBER_ID", group: "Order notifications", purpose: "Meta WhatsApp sender phone-number id.", obtainFrom: "Meta Business → WhatsApp → API setup.", requirement: "optional", secret: false },
  { name: "WHATSAPP_OWNER_NUMBER", group: "Order notifications", purpose: "Owner WhatsApp number for alerts, digits with country code (fallback when no DB recipient rows are enabled).", obtainFrom: "Owner's WhatsApp number.", requirement: "optional", secret: false },
  { name: "WHATSAPP_EXTRA_NUMBERS", group: "Order notifications", purpose: "Extra WhatsApp alert numbers, comma-separated (fallback only; DB recipients win).", obtainFrom: "Owner-chosen numbers.", requirement: "optional", secret: false },
  // Payments
  { name: "ESEWA_MERCHANT_CODE", group: "Payments (merchant credentials)", purpose: "eSewa merchant/product code. Gateway stays hidden at checkout until the pair is set.", obtainFrom: "eSewa merchant onboarding (owner business).", requirement: "optional", secret: false },
  { name: "ESEWA_SECRET", group: "Payments (merchant credentials)", purpose: "eSewa signing secret.", obtainFrom: "eSewa merchant onboarding (owner business).", requirement: "optional", secret: true },
  { name: "ESEWA_ENV", group: "Payments (merchant credentials)", purpose: "sandbox (default) or production. Keep sandbox until verified end to end.", obtainFrom: "Owner decision after sandbox verification.", requirement: "defaulted", secret: false },
  { name: "KHALTI_PUBLIC_KEY", group: "Payments (merchant credentials)", purpose: "Khalti public key. Gateway stays hidden until the pair is set.", obtainFrom: "Khalti merchant onboarding (owner business).", requirement: "optional", secret: false },
  { name: "KHALTI_SECRET_KEY", group: "Payments (merchant credentials)", purpose: "Khalti secret key (server verification).", obtainFrom: "Khalti merchant onboarding (owner business).", requirement: "optional", secret: true },
  { name: "KHALTI_ENV", group: "Payments (merchant credentials)", purpose: "sandbox (default) or production.", obtainFrom: "Owner decision after sandbox verification.", requirement: "defaulted", secret: false },
  { name: "FONEPAY_MERCHANT_CODE", group: "Payments (merchant credentials)", purpose: "Fonepay merchant code. Gateway stays hidden until the pair is set.", obtainFrom: "Fonepay merchant onboarding (owner business).", requirement: "optional", secret: false },
  { name: "FONEPAY_SECRET", group: "Payments (merchant credentials)", purpose: "Fonepay signing secret.", obtainFrom: "Fonepay merchant onboarding (owner business).", requirement: "optional", secret: true },
  { name: "FONEPAY_ENV", group: "Payments (merchant credentials)", purpose: "sandbox (default) or production.", obtainFrom: "Owner decision after sandbox verification.", requirement: "defaulted", secret: false },
  { name: "FONEPAY_USERNAME", group: "Payments (merchant credentials)", purpose: "Fonepay merchant-panel username (Dynamic QR / status verification).", obtainFrom: "Fonepay merchant onboarding (owner business).", requirement: "optional", secret: false },
  { name: "FONEPAY_PASSWORD", group: "Payments (merchant credentials)", purpose: "Fonepay merchant-panel password.", obtainFrom: "Fonepay merchant onboarding (owner business).", requirement: "optional", secret: true },
  // Image storage
  { name: "BLOB_READ_WRITE_TOKEN", group: "Product image storage", purpose: "Vercel Blob token for admin product-image uploads (one storage option).", obtainFrom: "Vercel → Storage → Blob store → connect to project.", requirement: "optional", secret: true },
  { name: "IMAGE_STORAGE_ENDPOINT", group: "Product image storage", purpose: "S3-compatible endpoint (alternative to Vercel Blob, e.g. Cloudflare R2).", obtainFrom: "Storage provider dashboard (owner account).", requirement: "optional", secret: false },
  { name: "IMAGE_STORAGE_BUCKET", group: "Product image storage", purpose: "S3-compatible bucket name.", obtainFrom: "Storage provider dashboard (owner account).", requirement: "optional", secret: false },
  { name: "IMAGE_STORAGE_ACCESS_KEY", group: "Product image storage", purpose: "S3-compatible access key.", obtainFrom: "Storage provider dashboard (owner account).", requirement: "optional", secret: true },
  { name: "IMAGE_STORAGE_SECRET_KEY", group: "Product image storage", purpose: "S3-compatible secret key.", obtainFrom: "Storage provider dashboard (owner account).", requirement: "optional", secret: true },
  { name: "IMAGE_STORAGE_PUBLIC_URL", group: "Product image storage", purpose: "Public base URL the uploaded images are served from.", obtainFrom: "Storage provider dashboard (owner account).", requirement: "optional", secret: false },
  { name: "IMAGE_STORAGE_REGION", group: "Product image storage", purpose: "S3 region; defaults to \"auto\".", obtainFrom: "Storage provider dashboard.", requirement: "defaulted", secret: false },
  // Support AI
  { name: "SUPPORT_AI_API_KEY", group: "Support assistant", purpose: "Support-chat AI provider key. Unset = widget stays off. Server-only, never NEXT_PUBLIC_.", obtainFrom: "AI provider dashboard (owner account). Rotate any key ever pasted in chat.", requirement: "optional", secret: true },
  { name: "SUPPORT_AI_PROVIDER", group: "Support assistant", purpose: "AI provider name; defaults to gemini.", obtainFrom: "Owner decision.", requirement: "defaulted", secret: false },
  { name: "SUPPORT_AI_MODEL", group: "Support assistant", purpose: "AI model id; defaults to gemini-3.5-flash-lite.", obtainFrom: "Provider's model list.", requirement: "defaulted", secret: false },
  { name: "SUPPORT_AI_DAILY_REQUESTS", group: "Support assistant", purpose: "Daily support-chat request cap; defaults to 300.", obtainFrom: "Owner decision.", requirement: "defaulted", secret: false },
];

export interface EnvVarStatus extends EnvVarDef {
  /** Present and non-blank. The ONLY fact reported about the value. */
  configured: boolean;
  /** Where the owner sets it (never the value itself). */
  setWhere: string;
}

/** Booleans only — the returned objects contain no env values. */
export function envStatus(
  env: Record<string, string | undefined> = process.env,
): EnvVarStatus[] {
  return ENV_VAR_DEFS.map((def) => ({
    ...def,
    configured: Boolean(env[def.name]?.trim()),
    setWhere: VERCEL,
  }));
}

export function envStatusSummary(status: EnvVarStatus[]) {
  const required = status.filter((s) => s.requirement === "required");
  return {
    configured: status.filter((s) => s.configured).length,
    missing: status.filter((s) => !s.configured).length,
    total: status.length,
    requiredMissing: required.filter((s) => !s.configured).map((s) => s.name),
  };
}

/* ---------------- Track B: setup_values fields ---------------- */

export type SetupKey =
  | "support_hours"
  | "food_licence_no"
  | "return_window_hours"
  | "refund_working_days"
  | "prices_snapshot"
  | "prices_confirmed_at"
  | "policies_approved_at";

export interface SetupFieldDef {
  key: SetupKey;
  label: string;
  kind: "text" | "integer" | "system";
  help: string;
  placeholder?: string;
  maxLength?: number;
  min?: number;
  max?: number;
  /** Where the value renders once set; empty hides it there. */
  rendersAt: string;
}

/** Owner-editable fields (system keys are written by admin actions). */
export const SETUP_FIELDS: SetupFieldDef[] = [
  {
    key: "support_hours", label: "Support hours", kind: "text",
    help: "Owner-confirmed hours in your own words, e.g. \"Sun–Fri, 9 AM – 6 PM\". Leave empty until confirmed — nothing is shown.",
    placeholder: "Sun–Fri, 9 AM – 6 PM", maxLength: 120,
    rendersAt: "Footer, Contact page, policy pages, product page",
  },
  {
    key: "food_licence_no", label: "Food licence no.", kind: "text",
    help: "DFTQC/food licence or registration number exactly as issued. A per-product licence in Products wins over this. Leave empty until issued — nothing is shown.",
    placeholder: "Licence number as issued", maxLength: 80,
    rendersAt: "Bill/invoice, product food info, footer, Contact page",
  },
  {
    key: "return_window_hours", label: "Return report window (hours)", kind: "integer",
    help: "Hours after delivery within which a damaged/wrong jar must be reported. Empty = the returns page states no number.",
    placeholder: "e.g. 48", min: 1, max: 8760,
    rendersAt: "Returns & Refunds page, support assistant",
  },
  {
    key: "refund_working_days", label: "Replacement/refund completion (working days)", kind: "integer",
    help: "Working days from the confirmation call to a completed replacement or refund. Empty = the returns page states no number.",
    placeholder: "e.g. 5", min: 1, max: 365,
    rendersAt: "Returns & Refunds page, support assistant",
  },
];

export const SETUP_SYSTEM_KEYS: SetupKey[] = [
  "prices_snapshot", "prices_confirmed_at", "policies_approved_at",
];

export const isSetupKey = (v: unknown): v is SetupKey =>
  typeof v === "string" &&
  [...SETUP_FIELDS.map((f) => f.key), ...SETUP_SYSTEM_KEYS].includes(v as SetupKey);

export const isEditableSetupKey = (v: unknown): v is SetupKey =>
  typeof v === "string" && SETUP_FIELDS.some((f) => f.key === v);

/** Typed view of setup_values; null/"" = not confirmed yet. */
export interface SetupValues {
  supportHours: string;
  foodLicenceNo: string;
  returnWindowHours: number | null;
  refundWorkingDays: number | null;
  pricesSnapshot: PriceSnapshotEntry[] | null;
  pricesConfirmedAt: string | null;
  policiesApprovedAt: string | null;
}

export const EMPTY_SETUP_VALUES: SetupValues = {
  supportHours: "", foodLicenceNo: "",
  returnWindowHours: null, refundWorkingDays: null,
  pricesSnapshot: null, pricesConfirmedAt: null, policiesApprovedAt: null,
};

const intOrNull = (raw: string | undefined, min: number, max: number) => {
  const n = Number(raw);
  return raw?.trim() && Number.isInteger(n) && n >= min && n <= max ? n : null;
};

/** Raw key→value rows to the typed view. Unknown/invalid = empty. */
export function parseSetupValues(
  rows: Record<string, string | undefined>,
): SetupValues {
  let snapshot: PriceSnapshotEntry[] | null = null;
  try {
    const parsed = rows.prices_snapshot ? JSON.parse(rows.prices_snapshot) : null;
    if (Array.isArray(parsed) && parsed.every((e) =>
      e && typeof e.slug === "string" && Number.isInteger(e.pricePaisa)))
      snapshot = parsed.map((e) => ({
        slug: e.slug, name: String(e.name ?? ""), weightGrams: Number(e.weightGrams) || 0,
        pricePaisa: e.pricePaisa,
      }));
  } catch { snapshot = null; }
  return {
    supportHours: (rows.support_hours ?? "").trim(),
    foodLicenceNo: (rows.food_licence_no ?? "").trim(),
    returnWindowHours: intOrNull(rows.return_window_hours, 1, 8760),
    refundWorkingDays: intOrNull(rows.refund_working_days, 1, 365),
    pricesSnapshot: snapshot,
    pricesConfirmedAt: rows.prices_confirmed_at?.trim() || null,
    policiesApprovedAt: rows.policies_approved_at?.trim() || null,
  };
}

/**
 * Validate one owner-entered value. Returns the normalised string to
 * store, "" to clear, or an error message. Never invents a value.
 */
export function validateSetupValue(
  key: SetupKey, value: unknown,
): { ok: true; value: string } | { ok: false; error: string } {
  const field = SETUP_FIELDS.find((f) => f.key === key);
  if (!field) return { ok: false, error: "That setup field is not editable here." };
  if (value === null || value === undefined) return { ok: true, value: "" };
  const raw = String(value).trim();
  if (!raw) return { ok: true, value: "" };
  if (field.kind === "integer") {
    const n = Number(raw);
    if (!Number.isInteger(n) || n < (field.min ?? 1) || n > (field.max ?? 365))
      return { ok: false, error: `${field.label} must be a whole number between ${field.min} and ${field.max}.` };
    return { ok: true, value: String(n) };
  }
  if (raw.length > (field.maxLength ?? 200))
    return { ok: false, error: `${field.label} is too long (max ${field.maxLength} characters).` };
  if (/[\u0000-\u001f\u007f]/.test(raw))
    return { ok: false, error: `${field.label} contains invalid characters.` };
  return { ok: true, value: raw };
}

/** SITE with owner setup applied; empty setup keeps SITE as-is. */
export function siteWithSetup(values: SetupValues) {
  return {
    ...SITE,
    foodLicenceNo: values.foodLicenceNo || SITE.foodLicenceNo,
    supportHours: values.supportHours,
  };
}

/* ---------------- Prices snapshot (derived, never typed) ---------------- */

export interface PriceSnapshotEntry {
  slug: string; name: string; weightGrams: number; pricePaisa: number;
}

/** Snapshot derived from the live catalogue — the owner confirms it,
 *  nobody types prices into setup (edit prices in Products). */
export function derivePriceSnapshot(
  products: { slug: string; name: string; weightGrams: number; pricePaisa: number }[],
): PriceSnapshotEntry[] {
  return [...products]
    .sort((a, b) => a.weightGrams - b.weightGrams || a.slug.localeCompare(b.slug))
    .map((p) => ({
      slug: p.slug, name: p.name, weightGrams: p.weightGrams, pricePaisa: p.pricePaisa,
    }));
}

export type PriceConfirmation =
  | { state: "unconfirmed" }
  | { state: "confirmed"; confirmedAt: string }
  | { state: "stale"; confirmedAt: string; changed: string[] };

/** Confirmed only while the live catalogue still matches the snapshot. */
export function priceConfirmation(
  values: SetupValues, current: PriceSnapshotEntry[],
): PriceConfirmation {
  if (!values.pricesSnapshot || !values.pricesConfirmedAt)
    return { state: "unconfirmed" };
  const before = new Map(values.pricesSnapshot.map((e) => [e.slug, e.pricePaisa]));
  const now = new Map(current.map((e) => [e.slug, e.pricePaisa]));
  const changed = [...new Set([...before.keys(), ...now.keys()])]
    .filter((slug) => before.get(slug) !== now.get(slug));
  return changed.length
    ? { state: "stale", confirmedAt: values.pricesConfirmedAt, changed }
    : { state: "confirmed", confirmedAt: values.pricesConfirmedAt };
}

/* ---------------- Notifications recheck summary ---------------- */

export interface NotificationRecheckChannel {
  channel: "email" | "telegram" | "whatsapp";
  /** Provider env present (boolean only). */
  configured: boolean;
  /** Missing env var NAMES (never values). */
  missing: string[];
  /** Enabled DB recipients (email/whatsapp; telegram uses env chat). */
  enabledRecipients: number | null;
  /** Last logged attempt, when any. */
  lastAttempt: { status: string; detail: string; at: string } | null;
}

export interface NotificationRecheck {
  channels: NotificationRecheckChannel[];
  /** Any owner channel can actually send right now. */
  anyConfigured: boolean;
  /** In-app notifications are always written, configured or not. */
  inAppAlwaysOn: true;
  checkedAt: string;
}

export function buildNotificationRecheck(input: {
  configured: { email: boolean; telegram: boolean; whatsapp: boolean };
  missing: Record<"email" | "telegram" | "whatsapp", string[]>;
  enabledRecipients: { email: number; whatsapp: number };
  lastAttempts: { kind: string; status: string; detail: string; createdAt: string }[];
  now?: Date;
}): NotificationRecheck {
  const kindFor = { email: "owner-order", telegram: "owner-telegram", whatsapp: "owner-whatsapp" } as const;
  const channels = (["email", "telegram", "whatsapp"] as const).map((channel) => {
    const last = input.lastAttempts.find((a) => a.kind === kindFor[channel]);
    return {
      channel,
      configured: input.configured[channel],
      missing: input.missing[channel],
      enabledRecipients: channel === "telegram" ? null : input.enabledRecipients[channel],
      lastAttempt: last
        ? { status: last.status, detail: last.detail, at: last.createdAt }
        : null,
    };
  });
  return {
    channels,
    anyConfigured: channels.some((c) => c.configured),
    inAppAlwaysOn: true,
    checkedAt: (input.now ?? new Date()).toISOString(),
  };
}
