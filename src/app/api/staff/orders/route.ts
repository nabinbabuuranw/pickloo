import { z } from "zod";
import { query } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { updateOrderStatus } from "@/lib/server/orders";
import { auditLog } from "@/lib/server/audit";
import { ORDER_STATUSES } from "@/lib/order-status";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { STAFF_OPEN_STATUSES, staffCanTransition, type StaffOrder } from "@/lib/staff-types";
export const dynamic = "force-dynamic";

/** Staff queue, SQL-filtered: own + unassigned only, narrow shape. */
export async function GET(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("staff");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const me = gate.actor.user.email.toLowerCase();
  const url = new URL(req.url);
  const search = (url.searchParams.get("q") ?? "").trim().slice(0, 60);
  const sort = url.searchParams.get("sort") === "oldest" ? "ASC" : "DESC";
  const idsParam = (url.searchParams.get("ids") ?? "").split(",")
    .map((s) => s.trim()).filter(Boolean).slice(0, 50);
  try {
    const orders = await query(
      `SELECT id, status, payment_status, payment_method, customer_name, phone,
              address, locality, municipality, district, ward, province,
              delivery_area_name, delivery_paisa, delivery_fee_status, total_paisa,
              instructions, created_at, assigned_staff_email
         FROM orders
        WHERE status = ANY($1::text[])
          AND (lower(assigned_staff_email) = $2 OR assigned_staff_email = '')
          AND ($3 = '' OR id ILIKE $4 OR phone ILIKE $4 OR customer_name ILIKE $4)
          AND ($5::text[] IS NULL OR id = ANY($5::text[]))
        ORDER BY created_at ${sort} LIMIT 200`,
      [[...STAFF_OPEN_STATUSES], me, search, `%${search}%`,
       idsParam.length ? idsParam : null]);
    const ids = orders.map((o: any) => o.id);
    const [items, packing] = ids.length === 0 ? [[], []] : await Promise.all([
      query(`SELECT id, order_id, product_name, weight_grams, quantity
               FROM order_items WHERE order_id = ANY($1) ORDER BY id`, [ids]),
      query(`SELECT order_id, claimed_by, packed_by, packed_at, checked_lines
               FROM order_packing WHERE order_id = ANY($1)`, [ids]),
    ]);
    const byOrder = new Map<string, any[]>();
    for (const it of items as any[]) {
      const list = byOrder.get(it.order_id) ?? [];
      list.push(it); byOrder.set(it.order_id, list);
    }
    const packByOrder = new Map<string, any>((packing as any[]).map((p) => [p.order_id, p]));
    const shaped: StaffOrder[] = (orders as any[]).map((o) => {
      const p = packByOrder.get(o.id);
      return {
        id: o.id, status: o.status, paymentStatus: o.payment_status,
        paymentMethod: o.payment_method, customerName: o.customer_name,
        phone: o.phone, address: o.address, locality: o.locality,
        municipality: o.municipality, district: o.district, ward: o.ward,
        province: o.province, areaName: o.delivery_area_name ?? "",
        deliveryPaisa: o.delivery_paisa, deliveryFeeStatus: o.delivery_fee_status,
        totalPaisa: o.total_paisa, instructions: o.instructions ?? "",
        createdAt: o.created_at,
        items: (byOrder.get(o.id) ?? []).map((i) => ({
          lineKey: String(i.id), name: i.product_name,
          weightGrams: i.weight_grams, quantity: i.quantity,
        })),
        packing: {
          claimedBy: p?.claimed_by ?? "", packedBy: p?.packed_by ?? "",
          packedAt: p?.packed_at ?? null,
          checked: Array.isArray(p?.checked_lines) ? p.checked_lines.map(String) : [],
        },
      };
    });
    const byStatus: Record<string, number> = {};
    for (const o of shaped) byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
    return json({
      orders: shaped,
      counts: {
        unassigned: shaped.filter((o) => !o.packing.claimedBy).length,
        mine: shaped.length, byStatus,
      },
      me: { email: me, role: gate.actor.role ?? "" },
    });
  } catch (err) { return serverError(err); }
}

const schema = z.object({
  orderIds: z.array(z.string().min(3).max(64)).min(1).max(50),
  status: z.enum(ORDER_STATUSES as [string, ...string[]]),
  note: z.string().max(500).optional(),
});

/** Batch status: per-order ok/failed. Staff own orders + fulfilment only. */
export async function PATCH(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("staff");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid request" }, 400);
  const me = gate.actor.user.email.toLowerCase();
  const isOwner = gate.actor.role === "super_admin";
  const target = parsed.data.status;
  const ok: string[] = [];
  const failed: { id: string; error: string }[] = [];
  try {
    for (const orderId of parsed.data.orderIds) {
      try {
        const [row] = await query(
          "SELECT status, assigned_staff_email FROM orders WHERE id = $1", [orderId]);
        if (!row) { failed.push({ id: orderId, error: "Order not found" }); continue; }
        if (!isOwner && row.assigned_staff_email.toLowerCase() !== me) {
          failed.push({ id: orderId, error: "Claim this order first" }); continue;
        }
        if (!isOwner && !staffCanTransition(row.status, target)) {
          failed.push({ id: orderId, error: `Cannot go from ${row.status} to ${target}` });
          continue;
        }
        await updateOrderStatus(orderId, target as never, me, parsed.data.note ?? "");
        await auditLog(me, "order.status", `${orderId} -> ${target}`);
        ok.push(orderId);
      } catch (err) {
        failed.push({ id: orderId, error: err instanceof Error ? err.message : "Failed" });
      }
    }
    return json({ ok, failed });
  } catch (err) { return serverError(err); }
}
