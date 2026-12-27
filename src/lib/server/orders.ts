import { query, withTransaction } from "./db";
import { couponLimitError, generateOrderId, priceOrder } from "./pricing";
import { getCatalogue, getDbCoupons } from "./catalogue";
import {
  canTransitionOrder,
  ORDER_STATUS_LABELS,
  type OrderStatus,
} from "@/lib/order-status";
import { normaliseNepalMobile, type CheckoutInput } from "@/lib/validation";
import type { RealOrder } from "@/lib/orders-shared";
import { notify, notifyOwnerNewOrder } from "./notifications";
import { deliveryStatusForOrder } from "@/lib/roles";

/* eslint-disable @typescript-eslint/no-explicit-any */
function rowToOrder(row: any, items: any[], history: any[]): RealOrder {
  return {
    id: row.id,
    clerkUserId: row.clerk_user_id,
    customerName: row.customer_name,
    phone: row.phone,
    email: row.email,
    province: row.province,
    district: row.district,
    municipality: row.municipality,
    ward: row.ward,
    city: row.city,
    locality: row.locality,
    address: row.address,
    instructions: row.instructions,
    items: items.map((i) => ({
      productId: i.product_slug,
      slug: i.product_slug,
      name: i.product_name,
      weightGrams: i.weight_grams,
      unitPricePaisa: i.unit_price_paisa,
      quantity: i.quantity,
    })),
    subtotalPaisa: row.subtotal_paisa,
    discountPaisa: row.discount_paisa,
    couponCode: row.coupon_code,
    deliveryPaisa: row.delivery_paisa,
    totalPaisa: row.total_paisa,
    status: row.status as OrderStatus,
    paymentMethod: "cod",
    paymentStatus: row.payment_status,
    notes: row.notes,
    history: history.map((h) => ({
      status: h.status as OrderStatus,
      at: new Date(h.created_at).toISOString(),
      note: h.note,
    })),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

async function hydrate(rows: any[]): Promise<RealOrder[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const items = await query(
    "SELECT * FROM order_items WHERE order_id = ANY($1) ORDER BY id",
    [ids],
  );
  const history = await query(
    "SELECT * FROM order_status_history WHERE order_id = ANY($1) ORDER BY id",
    [ids],
  );
  return rows.map((row) =>
    rowToOrder(
      row,
      items.filter((i: any) => i.order_id === row.id),
      history.filter((h: any) => h.order_id === row.id),
    ),
  );
}

export async function createOrder(
  customer: CheckoutInput,
  requested: { productId: string; quantity: number }[],
  couponCode: string,
  clerkUserId: string | null,
  idempotencyKey?: string,
): Promise<RealOrder> {
  // Idempotent retry: same key returns the original order, never a duplicate.
  if (idempotencyKey) {
    const existing = await query(
      "SELECT id FROM orders WHERE idempotency_key = $1", [idempotencyKey]);
    if (existing.length > 0) {
      const order = await getOrderById(existing[0].id);
      if (order) return order;
    }
  }
  const { products } = await getCatalogue();
  const coupons = await getDbCoupons().catch(() => undefined);
  const priced = priceOrder(
    requested, couponCode, new Date(),
    products.map((p) => ({ slug: p.slug, name: p.name,
      weightGrams: p.weightGrams, pricePaisa: p.pricePaisa })),
    coupons,
  );
  if (couponCode.trim() && priced.couponError) throw new Error(priced.couponError);
  const phone = normaliseNepalMobile(customer.phone) ?? customer.phone;

  for (let attempt = 0; attempt < 5; attempt++) {
    const id = generateOrderId();
    try {
      await withTransaction(async (client) => {
        // Coupon usage limits: lock the coupon row so concurrent checkouts
        // serialize, count real redemptions (incl. legacy orders placed
        // before coupon_usage existed, excluding cancelled/refunded),
        // enforce total + per-customer limits atomically.
        if (priced.couponCode) {
          const couponRow = await client.query(
            "SELECT usage_limit, per_customer_limit, is_active FROM coupons WHERE code = $1 FOR UPDATE",
            [priced.couponCode]);
          if (couponRow.rows.length === 0 || !couponRow.rows[0].is_active)
            throw new Error("Coupon code not found.");
          const email = (customer.email ?? "").trim().toLowerCase();
          const counts = await client.query(
            `SELECT
               (SELECT COUNT(*) FROM orders o
                 WHERE o.coupon_code = $1
                   AND o.status NOT IN ('cancelled','refunded')) AS total_used,
               (SELECT COUNT(*) FROM orders o
                 WHERE o.coupon_code = $1
                   AND o.status NOT IN ('cancelled','refunded')
                   AND (($2::text IS NOT NULL AND o.clerk_user_id = $2)
                     OR o.phone = $3
                     OR ($4 <> '' AND lower(o.email) = $4))) AS customer_used`,
            [priced.couponCode, clerkUserId, phone, email]);
          const limitError = couponLimitError({
            usageLimit: couponRow.rows[0].usage_limit,
            perCustomerLimit: couponRow.rows[0].per_customer_limit,
            totalUsed: Number(counts.rows[0].total_used),
            customerUsed: Number(counts.rows[0].customer_used),
          });
          if (limitError) throw new Error(limitError);
        }
        // Stock: validate + decrement atomically ONLY when stock is set
        // (NULL = unknown, never fabricated, checkout proceeds).
        const deducted = new Map<string, boolean>();
        for (const item of priced.items) {
          const { rows } = await client.query(
            "SELECT stock, is_active FROM products WHERE slug = $1 FOR UPDATE",
            [item.slug]);
          if (rows.length === 0 || !rows[0].is_active)
            throw new Error(`Product unavailable: ${item.name}`);
          if (rows[0].stock !== null && rows[0].stock < item.quantity)
            throw new Error(
              rows[0].stock <= 0
                ? `${item.name} is out of stock.`
                : `Only ${rows[0].stock} × ${item.name} left in stock.`);
          deducted.set(item.slug, rows[0].stock !== null);
          if (rows[0].stock !== null) {
            await client.query(
              "UPDATE products SET stock = stock - $2, updated_at = now() WHERE slug = $1",
              [item.slug, item.quantity]);
            await client.query(
              "INSERT INTO stock_movements (product_slug, delta, stock_after, reason, actor) VALUES ($1,$2,$3,$4,'order')",
              [item.slug, -item.quantity, rows[0].stock - item.quantity, `Order ${id}`]);
          }
        }
        await client.query(
          `INSERT INTO orders (id, clerk_user_id, customer_name, phone, email, province,
             district, municipality, ward, city, locality, address, instructions,
             subtotal_paisa, discount_paisa, coupon_code, delivery_paisa, total_paisa,
             payment_method, payment_status, status, notes, idempotency_key)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,'cod','pending','pending',$19,$20)`,
          [
            id, clerkUserId, customer.fullName, phone, customer.email ?? "",
            customer.province, customer.district, customer.municipality,
            customer.ward ?? "", customer.city ?? customer.municipality,
            customer.locality, customer.address, customer.deliveryInstructions ?? "",
            priced.subtotalPaisa, priced.discountPaisa, priced.couponCode,
            priced.deliveryPaisa, priced.totalPaisa,
            "Delivery charge confirmed by phone", idempotencyKey ?? null,
          ],
        );
        for (const item of priced.items) {
          await client.query(
            `INSERT INTO order_items (order_id, product_slug, product_name, weight_grams, quantity, unit_price_paisa, stock_deducted)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [id, item.slug, item.name, item.weightGrams, item.quantity, item.unitPricePaisa,
             deducted.get(item.slug) ?? false],
          );
        }
        await client.query(
          "INSERT INTO order_status_history (order_id, status, note) VALUES ($1,'pending',$2)",
          [id, "Order placed — Cash on Delivery"],
        );
        if (priced.couponCode)
          await client.query(
            `INSERT INTO coupon_usage (coupon_code, order_id, clerk_user_id, phone, email, discount_paisa)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [priced.couponCode, id, clerkUserId, phone,
             (customer.email ?? "").trim().toLowerCase(), priced.discountPaisa],
          );
      });
      const order = await getOrderById(id);
      if (!order) throw new Error("Order was created but could not be loaded");
      // Owner alert (in-app always; email only if Resend configured).
      await notifyOwnerNewOrder({
        id: order.id, customerName: order.customerName,
        phone: order.phone, totalPaisa: order.totalPaisa,
      }).catch(() => undefined);
      return order;
    } catch (err: any) {
      if (err?.code === "23505" && idempotencyKey) {
        const existing = await query(
          "SELECT id FROM orders WHERE idempotency_key = $1", [idempotencyKey]);
        if (existing.length > 0) {
          const order = await getOrderById(existing[0].id);
          if (order) return order;
        }
      }
      if (err?.code === "23505" && attempt < 4) continue; // id collision, retry
      throw err;
    }
  }
  throw new Error("Could not generate a unique order id");
}

export async function getOrderById(id: string): Promise<RealOrder | null> {
  const rows = await query("SELECT * FROM orders WHERE id = $1", [id]);
  const [order] = await hydrate(rows);
  return order ?? null;
}

export async function getOrderByIdAndPhone(
  id: string,
  phone: string,
): Promise<RealOrder | null> {
  const normalised = normaliseNepalMobile(phone) ?? phone;
  const rows = await query(
    "SELECT * FROM orders WHERE UPPER(id) = UPPER($1) AND phone = $2",
    [id.trim(), normalised],
  );
  const [order] = await hydrate(rows);
  return order ?? null;
}

export async function listUserOrders(clerkUserId: string): Promise<RealOrder[]> {
  const rows = await query(
    "SELECT * FROM orders WHERE clerk_user_id = $1 ORDER BY created_at DESC LIMIT 100",
    [clerkUserId],
  );
  return hydrate(rows);
}

export async function listAllOrders(limit = 200): Promise<RealOrder[]> {
  const rows = await query(
    "SELECT * FROM orders ORDER BY created_at DESC LIMIT $1",
    [limit],
  );
  return hydrate(rows);
}

/** Enforced-transition status update; COD collected on delivery, refunded on refund. */
export async function updateOrderStatus(
  id: string,
  to: OrderStatus,
  actor: string,
  note = "",
): Promise<RealOrder> {
  await withTransaction(async (client) => {
    const { rows } = await client.query(
      "SELECT status, payment_status FROM orders WHERE id = $1 FOR UPDATE",
      [id],
    );
    if (rows.length === 0) throw new Error("Order not found");
    const from = rows[0].status as OrderStatus;
    if (!canTransitionOrder(from, to))
      throw new Error(
        `Invalid order transition: ${ORDER_STATUS_LABELS[from]} -> ${ORDER_STATUS_LABELS[to]}`,
      );
    let paymentStatus = rows[0].payment_status as string;
    if (to === "delivered" && paymentStatus === "pending") paymentStatus = "collected";
    if (to === "refunded") paymentStatus = "refunded";
    await client.query(
      "UPDATE orders SET status = $2, payment_status = $3, updated_at = now() WHERE id = $1",
      [id, to, paymentStatus],
    );
    await client.query(
      "INSERT INTO order_status_history (order_id, status, note) VALUES ($1,$2,$3)",
      [id, to, note || `Status set to ${ORDER_STATUS_LABELS[to]} by ${actor}`],
    );
    // Stock restoration on eligible cancellation/return (only what was deducted).
    if (to === "cancelled" || to === "returned") {
      const items = await client.query(
        "SELECT id, product_slug, quantity FROM order_items WHERE order_id = $1 AND stock_deducted AND NOT stock_restored",
        [id]);
      for (const item of items.rows) {
        const upd = await client.query(
          "UPDATE products SET stock = COALESCE(stock,0) + $2, updated_at = now() WHERE slug = $1 RETURNING stock",
          [item.product_slug, item.quantity]);
        await client.query(
          "INSERT INTO stock_movements (product_slug, delta, stock_after, reason, actor) VALUES ($1,$2,$3,$4,$5)",
          [item.product_slug, item.quantity, upd.rows[0]?.stock ?? null,
           `Stock restored — order ${id} ${to}`, actor]);
        await client.query(
          "UPDATE order_items SET stock_restored = true WHERE id = $1", [item.id]);
      }
    }
    // Delivery record stays in sync with order fulfilment status.
    const deliveryStatus = deliveryStatusForOrder(to);
    if (deliveryStatus) {
      await client.query(
        `INSERT INTO deliveries (order_id, status) VALUES ($1,$2)
         ON CONFLICT (order_id) DO UPDATE SET status = $2, updated_at = now()`,
        [id, deliveryStatus]);
    }
    // COD collected on delivery -> payment record (finance reconciliation).
    if (to === "delivered") {
      const ord = await client.query("SELECT total_paisa FROM orders WHERE id = $1", [id]);
      const existing = await client.query(
        "SELECT id FROM payments WHERE order_id = $1 AND method = 'cod' AND status = 'collected'", [id]);
      if (existing.rows.length === 0)
        await client.query(
          "INSERT INTO payments (order_id, method, amount_paisa, status, actor) VALUES ($1,'cod',$2,'collected',$3)",
          [id, ord.rows[0].total_paisa, actor]);
    }
  });
  // In-app customer notification (email/SMS pending provider).
  const [cust] = await query(
    "SELECT clerk_user_id, email FROM orders WHERE id = $1", [id]).catch(() => [null]);
  if (cust)
    await notify({
      clerkUserId: cust.clerk_user_id, email: cust.email,
      title: `Order ${id}: ${ORDER_STATUS_LABELS[to]}`,
      body: note || `Your Pickloo order is now ${ORDER_STATUS_LABELS[to]}.`,
    });
  const order = await getOrderById(id);
  if (!order) throw new Error("Order not found");
  return order;
}
