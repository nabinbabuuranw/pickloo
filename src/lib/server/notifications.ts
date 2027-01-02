import { query } from "./db";

/** Log every email attempt (kind/ref/status only — never secrets or
 *  recipient addresses) so /admin can audit notification delivery. */
export async function logEmailAttempt(kind: string, reference: string, status: string, detail = "") {
  try {
    await query(
      "INSERT INTO email_attempts (kind, reference, status, detail) VALUES ($1,$2,$3,$4)",
      [kind, reference, status, detail.slice(0, 200)],
    );
  } catch (e) { console.warn("[pickloo] email_attempts log failed", e instanceof Error ? e.message : e); }
}

/** Missing Resend env NAMES. Recipients come from DB rows (preferred)
 *  or ORDER_NOTIFICATION_TO fallback, so TO is only missing when the
 *  caller has no recipient at all. */
export function missingEmailVars(env: Record<string,string|undefined> = process.env, hasRecipients = false): string[] {
  const t = ownerEmailTarget(env);
  return [!t.apiKey && "RESEND_API_KEY", !hasRecipients && !t.to && "ORDER_NOTIFICATION_TO (or an enabled DB email recipient)", !t.from && "ORDER_NOTIFICATION_FROM"].filter(Boolean) as string[];
}
async function resendError(res: Response): Promise<string> {
  let extra=""; try { const b:any=await res.clone().json(); extra=[b?.name,b?.message].filter(Boolean).join(": "); } catch {}
  return `Resend ${res.status}${extra?` ${extra}`:""}`.slice(0,180);
}

/** Owner/admin addresses from ADMIN_EMAILS (comma-separated env). */
export function adminEmailList(
  env: Record<string, string | undefined> = process.env,
): string[] {
  return (env.ADMIN_EMAILS ?? "")
    .split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}

/** In-app notifications. Email/SMS need a provider — not claimed as sent. */
export async function notify(input: {
  clerkUserId?: string | null; email?: string; title: string; body?: string;
}) {
  try {
    await query(
      "INSERT INTO notifications (clerk_user_id, email, title, body) VALUES ($1,$2,$3,$4)",
      [input.clerkUserId ?? null, (input.email ?? "").toLowerCase(),
       input.title, input.body ?? ""],
    );
  } catch (e) {
    console.warn("[pickloo] in-app notification insert failed", e instanceof Error ? e.message : e);
  }
}

/**
 * Owner new-order email via Resend — env-gated, honest pending state.
 * Recipient: ORDER_NOTIFICATION_TO (zip-core name) or the earlier
 * ORDER_NOTIFICATION_EMAIL. Sender: ORDER_NOTIFICATION_FROM.
 */
export function ownerEmailTarget(
  env: Record<string, string | undefined> = process.env,
): { apiKey: string; to: string; from: string; replyTo: string } {
  return {
    apiKey: (env.RESEND_API_KEY ?? "").trim(),
    to: (env.ORDER_NOTIFICATION_TO ?? env.ORDER_NOTIFICATION_EMAIL ?? "").trim(),
    from: (env.ORDER_NOTIFICATION_FROM ?? "").trim(),
    // Customer replies go to the owner's real inbox, not the sending domain.
    replyTo: (env.ORDER_NOTIFICATION_REPLY_TO ?? "").trim(),
  };
}

/** Resend can send at all (key + verified sender). Recipient is
 *  checked per message: DB recipients, env fallback, or the customer. */
export function resendConfigured(env: Record<string,string|undefined> = process.env): boolean {
  const t = ownerEmailTarget(env);
  return Boolean(t.apiKey && t.from);
}

export function ownerEmailConfigured(
  env: Record<string, string | undefined> = process.env,
  hasRecipients = false,
): boolean {
  const t = ownerEmailTarget(env);
  return Boolean(t.apiKey && t.from && (hasRecipients || t.to));
}

/**
 * Notify owner of a new order. In-app notification to each ADMIN_EMAILS
 * address always; email only when Resend env is fully configured.
 * Never throws, never claims an email was sent when it was not.
 * WhatsApp: no provider configured — pending owner choice (see /admin/launch).
 */
export async function notifyOwnerNewOrder(order: {
  id: string; customerName: string; phone: string; totalPaisa: number;
  district?: string; deliveryLabel?: string; itemsLabel?: string;
  hasPreorder?: boolean;
}, emailRecipients?: string[]): Promise<{ inApp: boolean; email: "sent" | "not-configured" | "failed" }> {
  const admins = adminEmailList();
  for (const email of admins)
    await notify({
      email,
      title: `New ${order.hasPreorder ? "PRE-ORDER " : ""}order ${order.id}`,
      body: `${order.customerName} (${order.phone})${order.district ? ` · ${order.district}` : ""} — COD Rs. ${(order.totalPaisa / 100).toLocaleString("en-IN")}. Open /admin/orders.`,
    });
  const target0 = ownerEmailTarget();
  const recipients = emailRecipients?.length ? emailRecipients : target0.to ? [target0.to] : [];
  if (!target0.apiKey || !target0.from || !recipients.length) {
    // Honest log: no email was sent. In-app notification above is the
    // only owner alert until Resend env is set (see /admin/launch).
    console.info(
      `[pickloo] owner email not sent for order ${order.id}: Resend env not configured (need RESEND_API_KEY + ORDER_NOTIFICATION_FROM + a recipient (DB rows or ORDER_NOTIFICATION_TO); in-app only)`,
    );
    await logEmailAttempt("owner-order", order.id, "skipped", `missing ${missingEmailVars(process.env, recipients.length > 0).join(", ") || "recipients"}`);
    return { inApp: admins.length > 0, email: "not-configured" };
  }
  let anySent = false;
  for (const recipient of recipients) {
  try {
    const target = ownerEmailTarget();
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${target.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: target.from,
        to: [recipient],
        subject: `PICKLOO new ${order.hasPreorder ? "PRE-ORDER " : ""}order ${order.id}${order.district ? ` · ${order.district}` : ""}`,
        text: [
          `New COD order ${order.id}`,
          `Customer: ${order.customerName} (${order.phone})`,
          order.district ? `District: ${order.district}` : "",
          order.itemsLabel ? `Items: ${order.itemsLabel}` : "",
          order.deliveryLabel ? `Delivery: ${order.deliveryLabel}` : "",
          `Total: Rs. ${(order.totalPaisa / 100).toLocaleString("en-IN")}`,
          "Manage: /admin/orders",
        ].filter(Boolean).join("\n"),
      }),
    });
    if (!res.ok)
      console.warn(
        `[pickloo] owner email failed for order ${order.id}: Resend responded ${res.status}`,
      );
    if (res.ok) anySent = true;
    await logEmailAttempt("owner-order", order.id, res.ok ? "sent" : "failed", res.ok ? "" : await resendError(res));
  } catch {
    console.warn(`[pickloo] owner email failed for order ${order.id}: network error`);
    await logEmailAttempt("owner-order", order.id, "failed", "network error");
  }
  }
  return { inApp: admins.length > 0, email: anySent ? "sent" : "failed" };
}

export async function listNotifications(user: { userId: string; email: string; emailVerified?: boolean }) {
  return query(
    `SELECT id, title, body, is_read, created_at FROM notifications
      WHERE clerk_user_id = $1 OR ($3 AND email <> '' AND lower(email) = lower($2))
      ORDER BY created_at DESC LIMIT 100`,
    [user.userId, user.email, Boolean(user.emailVerified)],
  );
}

export async function markNotificationsRead(
  user: { userId: string; email: string; emailVerified?: boolean }, id?: number,
) {
  if (id) {
    await query(
      `UPDATE notifications SET is_read = true WHERE id = $1
        AND (clerk_user_id = $2 OR ($4 AND lower(email) = lower($3)))`,
      [id, user.userId, user.email, Boolean(user.emailVerified)],
    );
  } else {
    await query(
      `UPDATE notifications SET is_read = true
        WHERE clerk_user_id = $1 OR ($3 AND email <> '' AND lower(email) = lower($2))`,
      [user.userId, user.email, Boolean(user.emailVerified)],
    );
  }
}

/** Owner alert for a new support ticket: in-app always, Resend if set. */
export async function notifyOwnerNewTicket(ticket: {
  id: string; subject: string; name: string; email: string;
}): Promise<{ inApp: boolean; email: "sent" | "not-configured" | "failed" }> {
  const admins = adminEmailList();
  for (const email of admins)
    await notify({ email, title: `New support ticket ${ticket.id}`,
      body: `${ticket.subject} — ${ticket.name} (${ticket.email}). Open /admin/tickets.` });
  const ticketRecipients = ownerEmailTarget().to ? [ownerEmailTarget().to] : admins;
  if (!resendConfigured() || !ticketRecipients.length) {
    console.info(`[pickloo] owner ticket email not sent for ${ticket.id}: Resend env not configured (in-app only)`);
    await logEmailAttempt("owner-ticket", ticket.id, "skipped", `missing ${missingEmailVars(process.env, ticketRecipients.length > 0).join(", ")}`);
    return { inApp: admins.length > 0, email: "not-configured" };
  }
  try {
    const target = ownerEmailTarget();
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${target.apiKey}`,
        "Content-Type": "application/json" },
      body: JSON.stringify({
        from: target.from, to: ticketRecipients, reply_to: ticket.email || undefined,
        subject: `PICKLOO support ${ticket.id}: ${ticket.subject}`,
        text: `New support ticket ${ticket.id}\n${ticket.subject}\nFrom: ${ticket.name} (${ticket.email})\nReply: /admin/tickets/${ticket.id}`,
      }),
    });
    await logEmailAttempt("owner-ticket", ticket.id, res.ok ? "sent" : "failed", res.ok ? "" : await resendError(res));
    return { inApp: admins.length > 0, email: res.ok ? "sent" : "failed" };
  } catch {
    await logEmailAttempt("owner-ticket", ticket.id, "failed", "network error");
    return { inApp: admins.length > 0, email: "failed" };
  }
}

/** Customer order confirmation email — same Resend gate; needs a
 * customer email on the order. Never claims sent when not configured. */
export async function notifyCustomerOrderConfirmation(order: {
  id: string; customerName: string; email?: string; totalPaisa: number;
  itemsLabel?: string; paymentMethod?: string; hasPreorder?: boolean; claimCode?: string;
}): Promise<"sent" | "not-configured" | "no-email" | "failed"> {
  const online = Boolean(order.paymentMethod && order.paymentMethod !== "cod");
  const methodLabel = !online ? "Cash on Delivery"
    : order.paymentMethod === "esewa" ? "eSewa"
    : order.paymentMethod === "khalti" ? "Khalti" : "Fonepay";
  const to = (order.email ?? "").trim();
  if (!to) { await logEmailAttempt("customer-order", order.id, "no-email"); return "no-email"; }
  if (!resendConfigured()) {
    console.info(`[pickloo] customer confirmation not sent for order ${order.id}: Resend env not configured`);
    await logEmailAttempt("customer-order", order.id, "skipped", `missing ${missingEmailVars(process.env, true).join(", ")}`);
    return "not-configured";
  }
  try {
    const target = ownerEmailTarget();
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${target.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: target.from, to: [to], reply_to: target.replyTo || undefined,
        subject: `PICKLOO ${order.hasPreorder ? "pre-order " : "order "}${order.id} confirmed — ${methodLabel}`,
        text: [
          `Namaste ${order.customerName},`,
          order.hasPreorder
            ? `Your PICKLOO pre-order ${order.id} is confirmed. Pre-order jars dispatch when the next batch is ready — we will call you before dispatch. Nothing to pay until delivery.`
            : `Your PICKLOO order ${order.id} is confirmed.`,
          order.itemsLabel ? `Items: ${order.itemsLabel}` : "",
          `Total (${methodLabel}): Rs. ${(order.totalPaisa / 100).toLocaleString("en-IN")}`,
          order.claimCode ? `Keep your claim code ${order.claimCode}. With your order ID and phone number it lets you put this order in an account later.` : "",
          online ? "Your payment is being verified with the provider; we will call you to confirm delivery. Track with your order ID and phone number on pickloo.vercel.app/track-order." : "We will call you to confirm delivery. Track with your order ID and phone number on pickloo.vercel.app/track-order.",
        ].filter(Boolean).join("\n"),
      }),
    });
    await logEmailAttempt("customer-order", order.id, res.ok ? "sent" : "failed", res.ok ? "" : await resendError(res));
    return res.ok ? "sent" : "failed";
  } catch { await logEmailAttempt("customer-order", order.id, "failed", "network error"); return "failed"; }
}
