import { query } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { financeTotals, toCsv } from "@/lib/roles";
import { guardDb, json, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("finance");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  try {
    const type = new URL(req.url).searchParams.get("export");
    if (type === "orders" || type === "expenses") {
      const rows = type === "orders"
        ? await query("SELECT id, customer_name, phone, total_paisa, payment_status, status, created_at FROM orders ORDER BY created_at DESC")
        : await query("SELECT id, title, category, amount_paisa, spent_on, note FROM expenses ORDER BY spent_on DESC");
      const csv = type === "orders"
        ? toCsv(["order_id","customer","phone","total_npr","payment_status","status","created_at"],
            rows.map((r: any) => [r.id, r.customer_name, r.phone,
              (r.total_paisa / 100).toFixed(2), r.payment_status, r.status,
              new Date(r.created_at).toISOString()]))
        : toCsv(["id","title","category","amount_npr","spent_on","note"],
            rows.map((r: any) => [r.id, r.title, r.category,
              (r.amount_paisa / 100).toFixed(2),
              new Date(r.spent_on).toISOString().slice(0, 10), r.note]));
      return new Response(csv, { headers: { "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename=pickloo-${type}.csv` } });
    }
    const [agg] = await query(
      `SELECT COALESCE((SELECT SUM(amount_paisa) FROM payments WHERE status='collected'),0)::bigint AS collected,
              COALESCE((SELECT SUM(amount_paisa) FROM refunds),0)::bigint AS refunded,
              COALESCE((SELECT SUM(amount_paisa) FROM expenses),0)::bigint AS expenses,
              COALESCE((SELECT SUM(total_paisa) FROM orders WHERE payment_status='pending' AND status <> 'cancelled'),0)::bigint AS pending_cod`);
    const orders = await query(
      "SELECT id, customer_name, phone, total_paisa, payment_method, payment_status, status, created_at FROM orders ORDER BY created_at DESC LIMIT 200");
    const payments = await query("SELECT * FROM payments ORDER BY created_at DESC LIMIT 200");
    const refunds = await query("SELECT * FROM refunds ORDER BY created_at DESC LIMIT 200");
    const expenses = await query("SELECT * FROM expenses ORDER BY spent_on DESC, id DESC LIMIT 200");
    return json({
      summary: financeTotals({
        collectedPaisa: Number(agg.collected), refundedPaisa: Number(agg.refunded),
        expensesPaisa: Number(agg.expenses), pendingCodPaisa: Number(agg.pending_cod),
      }),
      orders, payments, refunds, expenses,
    });
  } catch (err) { return serverError(err); }
}
