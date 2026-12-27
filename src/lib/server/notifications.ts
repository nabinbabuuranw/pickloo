import { query } from "./db";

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
  } catch {
    // notifications must never break commerce
  }
}

/** Owner new-order email via Resend — env-gated, honest pending state. */
export function ownerEmailConfigured(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return Boolean(
    env.RESEND_API_KEY && env.ORDER_NOTIFICATION_EMAIL && env.ORDER_NOTIFICATION_FROM,
  );
}

/**
 * Notify owner of a new order. In-app notification to each ADMIN_EMAILS
 * address always; email only when Resend env is fully configured.
 * Never throws, never claims an email was sent when it was not.
 * WhatsApp: no provider configured — pending owner choice (see /admin/launch).
 */
export async function notifyOwnerNewOrder(order: {
  id: string; customerName: string; phone: string; totalPaisa: number;
}): Promise<{ inApp: boolean; email: "sent" | "not-configured" | "failed" }> {
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  for (const email of admins)
    await notify({
      email,
      title: `New order ${order.id}`,
      body: `${order.customerName} (${order.phone}) — COD Rs. ${(order.totalPaisa / 100).toLocaleString("en-IN")}. Open /admin/orders.`,
    });
  if (!ownerEmailConfigured()) {
    // Honest log: no email was sent. In-app notification above is the
    // only owner alert until Resend env is set (see /admin/launch).
    console.info(
      `[pickloo] owner email not sent for order ${order.id}: Resend env not configured (in-app only)`,
    );
    return { inApp: admins.length > 0, email: "not-configured" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.ORDER_NOTIFICATION_FROM,
        to: [process.env.ORDER_NOTIFICATION_EMAIL],
        subject: `PICKLOO new order ${order.id}`,
        text: `New COD order ${order.id}\nCustomer: ${order.customerName} (${order.phone})\nTotal: Rs. ${(order.totalPaisa / 100).toLocaleString("en-IN")}\nManage: /admin/orders`,
      }),
    });
    if (!res.ok)
      console.warn(
        `[pickloo] owner email failed for order ${order.id}: Resend responded ${res.status}`,
      );
    return { inApp: admins.length > 0, email: res.ok ? "sent" : "failed" };
  } catch {
    console.warn(`[pickloo] owner email failed for order ${order.id}: network error`);
    return { inApp: admins.length > 0, email: "failed" };
  }
}

export async function listNotifications(user: { userId: string; email: string }) {
  return query(
    `SELECT id, title, body, is_read, created_at FROM notifications
      WHERE clerk_user_id = $1 OR (email <> '' AND lower(email) = lower($2))
      ORDER BY created_at DESC LIMIT 100`,
    [user.userId, user.email],
  );
}

export async function markNotificationsRead(
  user: { userId: string; email: string }, id?: number,
) {
  if (id) {
    await query(
      `UPDATE notifications SET is_read = true WHERE id = $1
        AND (clerk_user_id = $2 OR lower(email) = lower($3))`,
      [id, user.userId, user.email],
    );
  } else {
    await query(
      `UPDATE notifications SET is_read = true
        WHERE clerk_user_id = $1 OR (email <> '' AND lower(email) = lower($2))`,
      [user.userId, user.email],
    );
  }
}
