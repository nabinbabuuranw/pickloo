"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, Card, DashboardShell } from "@/components/dashboard";
import { DELIVERY_CONFIG, deliveryConfigured } from "@/lib/delivery";
import { formatNpr } from "@/lib/money";

/**
 * Launch readiness: every to-be-confirmed field in one place, with
 * done/not-done state from real DB/config where checkable. Items that
 * need owner confirmation say so — nothing here invents business data.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
interface Item {
  label: string;
  done: boolean | null; // null = cannot verify here, owner to confirm
  detail: string;
  href?: string;
  action?: string;
}

export default function LaunchPage() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const [health, products, coupons, orders] = await Promise.all([
          fetch("/api/health").then((r) => r.json()).catch(() => ({})),
          fetch("/api/admin/products").then(async (r) => (r.ok ? r.json() : Promise.reject(new Error("admin")))),
          fetch("/api/admin/coupons").then((r) => (r.ok ? r.json() : [])),
          fetch("/api/admin/orders").then((r) => (r.ok ? r.json() : { orders: [] })),
        ]);
        const list: any[] = Array.isArray(products) ? products : products.products ?? [];
        const active = list.filter((p) => p.is_active);
        const couponList: any[] = Array.isArray(coupons) ? coupons : coupons.coupons ?? [];
        const demo10 = couponList.find((c) => c.code === "DEMO10" && c.is_active);
        const testOrder = (orders.orders ?? []).find((o: any) => o.id === "PKL-123386");
        const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
        const foodMissing = active.filter(
          (p) => !p.ingredients?.trim() || !p.allergens?.trim() || !p.food_licence?.trim(),
        );
        setItems([
          {
            label: "Delivery zones, fees, free threshold, dispatch days",
            done: deliveryConfigured(),
            detail: deliveryConfigured()
              ? DELIVERY_CONFIG.zones.map((z) => `${z.district} ${formatNpr(z.feePaisa)}`).join(", ")
              : "No zones configured — checkout honestly says delivery charge is confirmed by phone. Owner to give districts/fees; then fill src/lib/delivery.ts.",
            href: "/admin/delivery", action: "Delivery settings",
          },
          {
            label: "Final prices confirmed by owner",
            done: null,
            detail: `Current: ${active.map((p) => `${p.weight_grams}g ${formatNpr(p.price_paisa)}`).join(" · ")}. Owner must confirm these are final (was-prices are no longer shown to shoppers).`,
            href: "/admin/products", action: "Edit prices",
          },
          {
            label: "Stock counts entered",
            done: active.length > 0 && active.every((p) => p.stock !== null),
            detail: active.map((p) => `${p.weight_grams}g: ${p.stock === null ? "unknown" : p.stock}`).join(" · ") +
              ". Stock 0 blocks ordering; unknown stock never claims availability.",
            href: "/admin/products", action: "Enter stock",
          },
          {
            label: "Ingredients / allergens / shelf life / storage / food licence",
            done: active.length > 0 && foodMissing.length === 0,
            detail: foodMissing.length
              ? `Missing on: ${foodMissing.map((p) => `${p.name} ${p.weight_grams}g`).join(", ")}. Empty fields are hidden on product pages.`
              : "Filled for all active products.",
            href: "/admin/products", action: "Fill food info",
          },
          {
            label: "DEMO10 placeholder coupon deactivated",
            done: !demo10,
            detail: demo10
              ? "DEMO10 is still ACTIVE in the database. Seed removed in code, but the live row must be deactivated here unless owner confirms keeping it."
              : "No active DEMO10 coupon.",
            href: "/admin/coupons", action: "Coupons",
          },
          {
            label: "Test order PKL-123386 cancelled",
            done: !testOrder || testOrder.status === "cancelled",
            detail: testOrder
              ? `Still exists with status ${testOrder.status} — cancel it so stats/finance stay clean.`
              : "Not present in orders.",
            href: "/admin/orders", action: "Orders",
          },
          {
            label: "Support hours confirmed",
            done: null,
            detail: "Not published anywhere yet (removed from storefront). Owner to confirm hours before we show them.",
            href: "/admin/settings", action: "Settings",
          },
          {
            label: "Policy pages approved by owner",
            done: null,
            detail: "Shipping/returns/privacy/terms now state only verified facts (COD, phone-confirmed delivery, real contact). Owner to approve wording; return eligibility/refund terms still need owner decisions.",
            href: "/shipping", action: "View shipping page",
          },
          {
            label: "Clerk production keys + signed-in verification",
            done: clerkKey.startsWith("pk_live_"),
            detail: clerkKey.startsWith("pk_live_")
              ? "Live publishable key detected. Still verify a real signed-in customer/admin/staff session."
              : "Development keys (or none) in use. Create Clerk production instance, swap keys in Vercel env, verify signed-in flows.",
          },
          {
            label: "Owner new-order email notification",
            done: Boolean(health.ownerEmailConfigured),
            detail: health.ownerEmailConfigured
              ? "Resend env configured — email sends on new orders (in-app notification always on)."
              : "In-app notification to ADMIN_EMAILS is on. Email pending Resend env (RESEND_API_KEY, ORDER_NOTIFICATION_EMAIL, ORDER_NOTIFICATION_FROM). WhatsApp pending provider choice.",
          },
          {
            label: "Site URL / SEO canonical",
            done: Boolean(health.siteUrl) && !String(health.siteUrl).includes("localhost"),
            detail: `Canonical base: ${health.siteUrl ?? "unknown"}. Set NEXT_PUBLIC_SITE_URL when a custom domain exists.`,
          },
          {
            label: "Database backup / restore drill",
            done: null,
            detail: "Runbook in docs/BACKUP_RESTORE.md. Drill pending prod access (Neon branch restore test).",
          },
          {
            label: "Online payments (eSewa/Khalti/Fonepay)",
            done: false,
            detail: "COD only. Gateways need owner merchant credentials + sandbox verification — never simulated.",
          },
        ]);
      } catch {
        setError("Admin access needed — sign in at /admin/login with an ADMIN_EMAILS account, then reload.");
      }
    })();
  }, []);

  const doneCount = items?.filter((i) => i.done).length ?? 0;
  return (
    <DashboardShell kind="admin" title="Launch Readiness" real>
      {error ? (
        <Card><p className="font-bold">{error}</p></Card>
      ) : items === null ? (
        <Card><p className="text-charcoal/65">Loading…</p></Card>
      ) : (
        <div className="space-y-4">
          <Card title={`Launch checklist — ${doneCount}/${items.length} done`}>
            <p className="text-sm text-charcoal/65">
              Everything the owner still has to confirm or fill, in one place.
              “Owner to confirm” items cannot be verified from data alone.
            </p>
          </Card>
          {items.map((item) => (
            <Card key={item.label}>
              <div className="flex flex-wrap items-start gap-3">
                <Badge tone={item.done ? "green" : item.done === null ? "amber" : "red"}>
                  {item.done ? "Done" : item.done === null ? "Owner to confirm" : "Not done"}
                </Badge>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-charcoal">{item.label}</p>
                  <p className="mt-1 text-sm text-charcoal/65">{item.detail}</p>
                </div>
                {item.href && (
                  <Link href={item.href} className="shrink-0 rounded-full border border-primary-dark px-4 py-2 text-sm font-semibold text-primary-dark hover:bg-primary-dark hover:text-white">
                    {item.action ?? "Open"}
                  </Link>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}
