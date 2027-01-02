import { query } from "./db";
import { isLowStock } from "@/lib/stock";
import { getReadiness } from "./readiness";
import { funnelSummary } from "@/lib/checkout-events";

/**
 * Admin dashboard stats (zip-core behaviour): today in Nepal time,
 * waiting/open orders, open tickets, last-7-days order value, stock
 * warnings, recent orders, readiness summary. All real DB numbers.
 */
export { NEPAL_OFFSET_MS, startOfNepalDay } from "@/lib/periods";
import {
  DAY_MS, NEPAL_OFFSET_MS, periodRange, startOfNepalDay, type PeriodId,
} from "@/lib/periods";

/** Bucket orders into the last 7 Nepal days, oldest first. */
export function last7NepalDays(
  orders: { createdAt: Date; totalPaisa: number }[],
  now = new Date(),
): { label: string; date: string; orders: number; valuePaisa: number }[] {
  const dayStart = startOfNepalDay(now);
  return Array.from({ length: 7 }, (_, i) => {
    const start = new Date(dayStart.getTime() - (6 - i) * DAY_MS);
    const end = new Date(start.getTime() + DAY_MS);
    const inDay = orders.filter((o) => o.createdAt >= start && o.createdAt < end);
    const nepalDate = new Date(start.getTime() + NEPAL_OFFSET_MS);
    return {
      label: nepalDate.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }),
      date: nepalDate.toISOString().slice(0, 10),
      orders: inDay.length,
      valuePaisa: inDay.reduce((s, o) => s + o.totalPaisa, 0),
    };
  });
}

const OPEN_STATUSES = ["pending", "confirmed", "processing", "packed",
  "shipped", "out_for_delivery"];

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function getDashboardStats(period: PeriodId = "today") {
  const dayStart = startOfNepalDay();
  const weekStart = new Date(dayStart.getTime() - 6 * DAY_MS);
  const range = periodRange(period);
  const [today, periodStats, counts, week, recent, products, readiness, funnelRows] = await Promise.all([
    query(
      `SELECT COUNT(*)::int AS orders,
              COALESCE(SUM(total_paisa),0)::bigint AS value_paisa
         FROM orders WHERE created_at >= $1 AND status <> 'cancelled'`,
      [dayStart.toISOString()]),
    query(
      `SELECT COUNT(*)::int AS orders,
              COALESCE(SUM(total_paisa),0)::bigint AS value_paisa
         FROM orders WHERE status <> 'cancelled'
           AND ($1::timestamptz IS NULL OR created_at >= $1)
           AND ($2::timestamptz IS NULL OR created_at < $2)`,
      [range.from?.toISOString() ?? null, range.to?.toISOString() ?? null]),
    query(
      `SELECT COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
              COUNT(*) FILTER (WHERE status = ANY($1))::int AS open_orders,
              (SELECT COUNT(*)::int FROM support_tickets
                WHERE status NOT IN ('resolved','closed')) AS open_tickets
         FROM orders`, [OPEN_STATUSES]),
    query(
      `SELECT created_at, total_paisa FROM orders
        WHERE created_at >= $1 AND status <> 'cancelled'`,
      [weekStart.toISOString()]),
    query(
      `SELECT id, customer_name, district, total_paisa, status,
              payment_status, created_at
         FROM orders ORDER BY created_at DESC LIMIT 8`),
    query(
      `SELECT slug, name, weight_grams, stock, low_stock_threshold
         FROM products WHERE is_active ORDER BY weight_grams`),
    getReadiness().catch(() => null),
    query(
      `SELECT event, COUNT(DISTINCT attempt_id)::int AS attempts,
              COALESCE(AVG(subtotal_paisa),0)::bigint AS avg_subtotal
         FROM checkout_events WHERE created_at >= now() - interval '7 days'
         GROUP BY event`).catch(() => []),
  ]);
  return {
    today: {
      orders: today[0].orders,
      valuePaisa: Number(today[0].value_paisa),
    },
    period: {
      id: period,
      orders: periodStats[0].orders,
      valuePaisa: Number(periodStats[0].value_paisa),
    },
    pending: counts[0].pending,
    openOrders: counts[0].open_orders,
    openTickets: counts[0].open_tickets,
    week: last7NepalDays(week.map((r: any) => ({
      createdAt: new Date(r.created_at), totalPaisa: Number(r.total_paisa),
    }))),
    recentOrders: recent.map((r: any) => ({
      id: r.id, customerName: r.customer_name, district: r.district,
      totalPaisa: Number(r.total_paisa), status: r.status,
      paymentStatus: r.payment_status,
      createdAt: new Date(r.created_at).toISOString(),
    })),
    // Per-product threshold (Prompt 6); NULL stock never counts as low.
    lowStock: products
      .filter((p: any) => isLowStock(p.stock, p.low_stock_threshold ?? 10))
      .map((p: any) => ({ slug: p.slug, name: p.name,
        weightGrams: p.weight_grams, stock: p.stock,
        threshold: p.low_stock_threshold ?? 10 })),
    lowStockCount: products
      .filter((p: any) => isLowStock(p.stock, p.low_stock_threshold ?? 10))
      .length,
    untrackedStock: products
      .filter((p: any) => p.stock === null)
      .map((p: any) => ({ slug: p.slug, name: p.name, weightGrams: p.weight_grams })),
    checkoutFunnel: funnelSummary(funnelRows.map((r: any) => ({
      event: r.event, attempts: r.attempts, avgSubtotalPaisa: Number(r.avg_subtotal),
    }))),
    readiness: readiness
      ? { counts: readiness.counts,
          open: readiness.items.filter((i) => i.done === false)
            .slice(0, 3).map((i) => i.label) }
      : null,
  };
}
