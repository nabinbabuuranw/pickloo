import { paymentGatewayNames } from "./payments";
import { query } from "./db";
import { missingNotificationVars, notificationChannels } from "./notify-order";
import { minOrderTotalPaisa } from "@/lib/delivery";
import { listDeliveryAreas } from "./delivery-areas";
import { SITE } from "@/lib/site";
import { getSetupValues, notificationRecheck } from "./setup";
import {
  derivePriceSnapshot, priceConfirmation, type NotificationRecheck,
} from "@/lib/setup";

/**
 * Launch readiness from real DB/env state (zip-core behaviour on the
 * existing pg layer). done=true verified, false not done, null =
 * owner must confirm (cannot be verified from data). Nothing invented.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Kind split: where the fix happens.
 * env = owner sets a variable in Vercel (Track A, credentials owner-only)
 * setup = owner confirms a fact in /admin/setup (Track B)
 * data = owner edits store data (products/shipping/coupons/orders)
 * owner = decision/drill only the owner can make, nothing to enter here
 */
export type ReadinessKind = "env" | "setup" | "data" | "owner";

export interface ReadinessItem {
  label: string;
  kind: ReadinessKind;
  done: boolean | null;
  detail: string;
  href?: string;
  action?: string;
}

export const READINESS_KINDS: { kind: ReadinessKind; label: string }[] = [
  { kind: "setup", label: "Owner setup facts (Admin → Setup)" },
  { kind: "env", label: "Environment variables (owner sets in Vercel)" },
  { kind: "data", label: "Store data (products, shipping, coupons, orders)" },
  { kind: "owner", label: "Owner decision / drill" },
];

export async function getReadiness(): Promise<{
  items: ReadinessItem[];
  counts: { done: number; notDone: number; ownerConfirm: number; total: number };
  byKind: Record<ReadinessKind,
    { done: number; notDone: number; ownerConfirm: number; total: number }>;
  notifications: NotificationRecheck | null;
}> {
  const lastAttempts = await query(
    `SELECT DISTINCT ON (kind) kind, status, detail, created_at FROM email_attempts
     WHERE kind IN ('owner-order','owner-telegram','owner-whatsapp') ORDER BY kind, created_at DESC`,
  ).catch(() => []);
  const [products, coupons, orders, areas, staff] = await Promise.all([
    query("SELECT * FROM products WHERE is_active ORDER BY weight_grams"),
    query("SELECT code, is_active FROM coupons"),
    query("SELECT id, status FROM orders WHERE id = 'PKL-123386'"),
    listDeliveryAreas().catch(() => []),
    query("SELECT COUNT(*)::int AS n FROM staff_roles WHERE is_active")
      .catch(() => [{ n: 0 }]),
  ]);
  const [setup, notifications] = await Promise.all([
    getSetupValues(),
    notificationRecheck().catch(() => null),
  ]);
  const activeAreas = areas.filter((a) => a.active);
  const covered = new Set(activeAreas.map((a) => a.district));
  const foodMissing = products.filter((p: any) =>
    !p.ingredients?.trim() || !p.allergens?.trim() || !p.net_weight?.trim() ||
    !p.shelf_life?.trim() || !p.storage_instructions?.trim() ||
    (!p.food_licence?.trim() && !setup.foodLicenceNo));
  const demo10 = coupons.find((c: any) => c.code === "DEMO10" && c.is_active);
  const testOrder = orders[0];
  const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
  const minOrder = minOrderTotalPaisa();
  const adminCount = (process.env.ADMIN_EMAILS ?? "")
    .split(",").map((e) => e.trim()).filter(Boolean).length;

  const priceState = priceConfirmation(setup, derivePriceSnapshot(
    products.map((p: any) => ({
      slug: p.slug, name: p.name, weightGrams: p.weight_grams,
      pricePaisa: p.price_paisa,
    }))));
  const items: ReadinessItem[] = [
    {
      label: "Delivery areas (districts served)", kind: "data",
      done: activeAreas.length > 0,
      detail: activeAreas.length > 0
        ? `${activeAreas.length} active area(s) covering ${covered.size} district(s): ${[...covered].join(", ")}. Checkout requires an area; other districts are refused.`
        : "No active delivery area — checkout accepts any district and confirms the charge by phone (legacy flow). Add areas in Shipping to charge per location; once any area is active, unserved districts are refused.",
      href: "/admin/shipping", action: "Delivery areas",
    },
    {
      label: "Delivery fees / free-delivery threshold", kind: "data",
      done: activeAreas.length > 0,
      detail: activeAreas.length === 0
        ? "Set per-area fees in Shipping (district, area, fee, free-over, minimum, ETA, COD)."
        : activeAreas.slice(0, 8).map((a) =>
            `${a.district}/${a.areaName}: Rs. ${(a.feePaisa / 100).toLocaleString("en-IN")}` +
            (a.freeAbovePaisa !== null
              ? `, free over Rs. ${(a.freeAbovePaisa / 100).toLocaleString("en-IN")}` : ""),
          ).join(" · ") + (activeAreas.length > 8 ? ` · +${activeAreas.length - 8} more` : ""),
      href: "/admin/shipping", action: "Set fees",
    },
    {
      label: "Minimum order", kind: "env",
      done: minOrder > 0 ? true : null,
      detail: minOrder > 0
        ? `MIN_ORDER_TOTAL is Rs. ${(minOrder / 100).toLocaleString("en-IN")} (subtotal).`
        : "No minimum order. Set MIN_ORDER_TOTAL (rupees) in Vercel env if wanted — status shown in Setup (Track A).",
      href: "/admin/setup", action: "Env status",
    },
    {
      label: "Final prices confirmed by owner", kind: "setup",
      done: priceState.state === "confirmed",
      detail: `Current catalogue: ${products.map((p: any) =>
        `${p.weight_grams} gm Rs. ${(p.price_paisa / 100).toLocaleString("en-IN")}`).join(" · ")}. ` +
        (priceState.state === "confirmed"
          ? `Confirmed by owner ${priceState.confirmedAt.slice(0, 10)} against this exact snapshot.`
          : priceState.state === "stale"
            ? `Prices changed since the ${priceState.confirmedAt.slice(0, 10)} confirmation (${priceState.changed.join(", ")}) — re-confirm in Setup.`
            : "Not confirmed yet — confirm this snapshot in Setup (edit prices themselves in Products)."),
      href: "/admin/setup", action: "Confirm prices",
    },
    {
      label: "Stock counts entered", kind: "data",
      done: products.length > 0 && products.every((p: any) => p.stock !== null),
      detail: products.map((p: any) =>
        `${p.weight_grams} gm: ${p.stock === null ? "unknown" : p.stock}`).join(" · ") +
        ". Stock 0 blocks ordering; unknown never claims availability.",
      href: "/admin/products", action: "Enter stock",
    },
    {
      label: "Ingredients / allergens / net weight / shelf life / storage / food licence", kind: "data",
      done: products.length > 0 && foodMissing.length === 0,
      detail: foodMissing.length
        ? `Missing fields on: ${foodMissing.map((p: any) => `${p.name} ${p.weight_grams} gm`).join(", ")}. Empty fields are hidden on product pages.`
        : "Filled for all active products.",
      href: "/admin/products", action: "Fill food info",
    },
    {
      label: "DEMO10 placeholder coupon deactivated", kind: "data",
      done: !demo10,
      detail: demo10
        ? "DEMO10 is still ACTIVE in the database — deactivate unless owner confirms keeping it."
        : "No active DEMO10 coupon.",
      href: "/admin/setup", action: "Deactivate in Setup",
    },
    {
      label: "Test order PKL-123386 cancelled", kind: "data",
      done: !testOrder || testOrder.status === "cancelled",
      detail: testOrder
        ? `Still exists with status ${testOrder.status} — cancel it so stats stay clean.`
        : "Not present in orders.",
      href: "/admin/orders", action: "Orders",
    },
    {
      label: "Admin access (ADMIN_EMAILS / staff roles)", kind: "env",
      done: adminCount > 0,
      detail: `${adminCount} ADMIN_EMAILS address(es), ${staff[0]?.n ?? 0} active staff role(s). Staff are assigned in Admin → Staff.`,
      href: "/admin/staff", action: "Staff",
    },
    {
      label: "Support hours confirmed", kind: "setup",
      done: Boolean(setup.supportHours),
      detail: setup.supportHours
        ? `Published: ${setup.supportHours} (footer, contact, policy and product pages).`
        : "Not set — hidden everywhere. Owner enters confirmed hours in Setup; nothing is invented.",
      href: "/admin/setup", action: "Setup",
    },
    {
      label: "Policy pages approved by owner", kind: "setup",
      done: Boolean(setup.policiesApprovedAt) &&
        setup.returnWindowHours !== null && setup.refundWorkingDays !== null,
      detail: [
        setup.returnWindowHours !== null
          ? `Return window: ${setup.returnWindowHours} hours.`
          : "Return window not set — returns page states no number.",
        setup.refundWorkingDays !== null
          ? `Replacement/refund: ${setup.refundWorkingDays} working days.`
          : "Refund completion days not set — returns page states no number.",
        setup.policiesApprovedAt
          ? `Wording approved by owner ${setup.policiesApprovedAt.slice(0, 10)}.`
          : "Wording not approved yet — approve in Setup after reading the pages.",
      ].join(" "),
      href: "/admin/setup", action: "Setup",
    },
    {
      label: "Clerk production keys + signed-in verification", kind: "env",
      done: clerkKey.startsWith("pk_live_"),
      detail: clerkKey.startsWith("pk_live_")
        ? "Live publishable key detected. Still verify a real signed-in customer/admin/staff session."
        : "Development keys (or none) in use. Create Clerk production instance, swap keys in Vercel env, verify signed-in flows.",
    },
    {
      label: "Owner new-order email notification (+ Telegram / WhatsApp)", kind: "env",
      done: (() => { const c = notificationChannels(); return c.email || c.telegram || c.whatsapp; })(),
      detail: (["email","telegram","whatsapp"] as const).map((ch) => {
        const missing = ch === "email" && !(notifications?.channels.find((c) => c.channel === "email")?.enabledRecipients) && !process.env.ORDER_NOTIFICATION_TO?.trim() ? [...missingNotificationVars(ch), "ORDER_NOTIFICATION_TO (or an enabled DB email recipient)"] : missingNotificationVars(ch);
        const kind = ch === "email" ? "owner-order" : `owner-${ch}`;
        const last: any = lastAttempts.find((a: any) => a.kind === kind);
        const lastTxt = last ? `last: ${last.status}${last.detail ? ` (${last.detail})` : ""} ${new Date(last.created_at).toISOString().slice(0,16).replace("T"," ")}` : "no attempt logged yet";
        return `${ch}: ${missing.length ? `missing ${missing.join(", ")}` : "configured"}; ${lastTxt}`;
      }).join(" · ") + " (in-app always on)",
      href: "/admin/setup", action: "Recheck in Setup",
    },
    {
      label: "Site URL / SEO canonical", kind: "env",
      done: !SITE.url.includes("localhost"),
      detail: `Canonical base: ${SITE.url}. Set NEXT_PUBLIC_SITE_URL when a custom domain exists.`,
    },
    {
      label: "Database backup / restore drill", kind: "owner",
      done: null,
      detail: "Runbook in docs/BACKUP_RESTORE.md. Drill pending prod access (Neon branch restore test).",
    },
    {
      label: "Online payments (eSewa/Khalti/Fonepay)", kind: "env",
      // COD-only is a legitimate launch state, not a blocker: null =
      // owner decision, until merchant credentials exist.
      done: paymentGatewayNames().length > 0 ? true : null,
      detail: paymentGatewayNames().length > 0
        ? `Configured: ${paymentGatewayNames().join(", ")} (server-verified). Verify a sandbox payment before taking real money.`
        : "COD only (valid launch state). Online gateways need owner merchant credentials + sandbox verification — never simulated.",
    },
  ];
  const count = (list: ReadinessItem[]) => ({
    done: list.filter((i) => i.done === true).length,
    notDone: list.filter((i) => i.done === false).length,
    ownerConfirm: list.filter((i) => i.done === null).length,
    total: list.length,
  });
  return {
    items,
    counts: count(items),
    byKind: {
      env: count(items.filter((i) => i.kind === "env")),
      setup: count(items.filter((i) => i.kind === "setup")),
      data: count(items.filter((i) => i.kind === "data")),
      owner: count(items.filter((i) => i.kind === "owner")),
    },
    notifications,
  };
}
