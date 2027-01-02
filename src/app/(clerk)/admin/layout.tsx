import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { adminGuardDecision } from "@/lib/admin-guard";
import { clerkServerConfigured } from "@/lib/server/auth";
import { getActor } from "@/lib/server/rbac";
import { dbConfigured } from "@/lib/server/db";
import { ordersNeedingAction } from "@/lib/server/orders";
import { ownerEmailConfigured } from "@/lib/server/notifications";
import { loadRecipientsSafe } from "@/lib/server/recipients";

/**
 * Server-side admin guard (defence in depth with proxy.ts, which
 * requires sign-in, and the /api/admin/* routes, which self-guard with
 * 401/403). /admin/login itself stays reachable; without Clerk keys
 * the labelled demo admin renders as before. A signed-in non-admin
 * sees an access-denied panel instead of a login redirect loop.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = (await headers()).get("x-pathname");
  const actor = clerkServerConfigured ? await getActor() : null;
  const decision = adminGuardDecision({
    pathname,
    clerkConfigured: clerkServerConfigured,
    hasActor: actor !== null,
    role: actor?.role ?? null,
  });
  if (decision === "redirect-login") redirect("/admin/login");
  if (decision === "denied") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-[2rem] border border-line bg-white p-8 shadow-card">
          <h1 className="text-2xl font-extrabold">Admin access needed</h1>
          <p className="mt-3 text-charcoal/65">
            You are signed in, but this account does not have the admin
            role. Ask the owner to add your email in Admin → Staff, or
            sign in with the owner account.
          </p>
          <p className="mt-5 flex flex-wrap gap-3">
            <a href="/admin/login" className="font-semibold text-primary-dark underline">
              Switch account
            </a>
            <a href="/" className="font-semibold text-primary-dark underline">
              Back to storefront
            </a>
          </p>
        </div>
      </main>
    );
  }
  const waiting = dbConfigured ? await ordersNeedingAction() : 0;
  const emailOn = ownerEmailConfigured(process.env, dbConfigured ? (await loadRecipientsSafe()).some((r) => r.channel === "email" && r.enabled) : false);
  return (
    <>
      {waiting > 0 && (
        <div role="status" className="border-b border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="mx-auto max-w-7xl font-semibold">
            {waiting} order{waiting === 1 ? "" : "s"} waiting to be confirmed.{" "}
            <a href="/admin/orders" className="underline">Open orders</a>
          </p>
          {!emailOn && (
            <p className="mx-auto mt-1 max-w-7xl text-xs">
              Email alerts are off, so this banner is the alert. It clears when an order leaves pending and confirmed.
            </p>
          )}
        </div>
      )}
      {children}
    </>
  );
}
