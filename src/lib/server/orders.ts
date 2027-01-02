import { query, withTransaction } from "./db";
import { couponLimitError, generateOrderId, priceOrderWithDelivery } from "./pricing";
import { getCatalogue, getDbCoupons } from "./catalogue";
import {
  canTransitionOrder,
  ORDER_STATUS_LABELS,
  type OrderStatus,
} from "@/lib/order-status";
import { normaliseNepalMobile, type CheckoutInput } from "@/lib/validation";
import type { RealOrder } from "@/lib/orders-shared";
import { notify, notifyCustomerOrderConfirmation } from "./notifications";
import { issueClaimCodeTx } from "./order-claim";
import { notifyNewOrder } from "./notify-order";
import { after } from "next/server";
import { deliveryStatusForOrder } from "@/lib/roles";
import { minOrderError } from "@/lib/delivery";
import {
  formatPreorderDate, normaliseDispatchDate, preorderCodError, purchaseState,
} from "@/lib/preorder";
import { buildOrdersWhere, type OrdersQuery } from "@/lib/orders-query";
import { listDeliveryAreas } from "./delivery-areas";
import { SITE } from "@/lib/site";
import { guestCheckoutAllowed } from "@/lib/checkout-gate";
import {
  notifyLowStockAlerts, recordSaleDeduction, restoreOrderStock, StockLimitError,
  type LowStockAlert,
} from "./stock";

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
      stockUnknown: Boolean(i.stock_unknown),
      stockDeducted: Boolean(i.stock_deducted),
      stockRestored: Boolean(i.stock_restored),
      isPreorder: Boolean(i.is_preorder),
      preorderDispatchDate: normaliseDispatchDate(i.preorder_dispatch_date),
      preorderAllocated: Boolean(i.preorder_allocated),
    })),
    hasPreorder: items.some((i) => Boolean(i.is_preorder)),
    subtotalPaisa: row.subtotal_paisa,
    discountPaisa: row.discount_paisa,
    couponCode: row.coupon_code,
    deliveryPaisa: row.delivery_paisa,
    deliveryFeeStatus: row.delivery_fee_status ?? "phone",
    deliveryZoneName: row.delivery_zone_name ?? "",
    deliveryAreaId: row.delivery_area_id === null || row.delivery_area_id === undefined
      ? null : Number(row.delivery_area_id),
    deliveryAreaName: row.delivery_area_name ?? "",
    totalPaisa: row.total_paisa,
    status: row.status as OrderStatus,
    paymentMethod: row.payment_method ?? "cod",
    paymentStatus: row.payment_status,
    notes: row.notes,
    history: history.map((h) => ({
      status: h.status as OrderStatus,
      at: new Date(h.created_at).toISOString(),
      note: h.note,
    })),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    archivedAt: row.archived_at ? new Date(row.archived_at).toISOString() : null,
    archivedBy: row.archived_by ?? null,
    claimedAt: row.claimed_at ? new Date(row.claimed_at).toISOString() : null,
    claimedVia: row.claimed_via ?? null,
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
  clerkUserId: string,
  idempotencyKey?: string,
  paymentMethod: "cod" | "esewa" | "khalti" | "fonepay" = "cod",
  deliveryAreaId?: number | null,
): Promise<{ order: RealOrder; claimCode?: string }> {
  // Account required (empty id only in emergency guest mode).
  if (!clerkUserId && !guestCheckoutAllowed()) throw new Error("An order needs an account.");
  const ownerId: string | null = clerkUserId || null;
  if (!normaliseNepalMobile(customer.phone))
    throw new Error("Enter a valid Nepal mobile number (e.g. 98XXXXXXXX)");
  // Idempotent retry: same key returns the original order, never a duplicate.
  if (idempotencyKey) {
    const existing = await query(
      "SELECT id FROM orders WHERE idempotency_key = $1", [idempotencyKey]);
    if (existing.length > 0) {
      const order = await getOrderById(existing[0].id);
      if (order) return { order }; // idempotent retry: code was shown once, never re-issued here
    }
  }
  const { products } = await getCatalogue({ bypassCache: true });
  // Hard stock cap pre-check (all lines at once for checkout marking);
  // the locked deduction inside the transaction remains authoritative.
  // Out-of-stock + owner-enabled pre-order lines are purchasable
  // (cap 10, COD only); the client flag never decides this.
  const purchaseOf = (item: { productId: string }) => {
    const product = products.find((p) => p.slug === item.productId || p.id === item.productId);
    return product ? { product, state: purchaseState({ stock: product.stock ?? null, lowStockThreshold: product.lowStockThreshold, allowPreorder: product.allowPreorder, preorderDispatchDate: product.preorderDispatchDate }) } : null;
  };
  const limitLines = requested.flatMap((item) => {
    const found = purchaseOf(item);
    if (!found) return [];
    const { product, state } = found;
    if (state.purchasable && item.quantity <= state.maxQuantity) return [];
    return [{
      productId: item.productId, name: product.name,
      requested: item.quantity, available: product.stock ?? null,
      cap: state.maxQuantity,
      message: state.kind === "out"
        ? `${product.name} is out of stock.`
        : state.isPreorder
          ? `Only ${state.maxQuantity} × ${product.name} per pre-order. Please reduce the quantity or call us for a larger order.`
          : product.stock === null || product.stock === undefined
            ? `Only ${state.maxQuantity} × ${product.name} per order while availability is being confirmed. Please reduce the quantity or call us for a larger order.`
            : `Only ${state.maxQuantity} × ${product.name} left in stock.`,
    }];
  });
  if (limitLines.length) throw new StockLimitError(limitLines);
  const codError = preorderCodError(
    requested.some((item) => purchaseOf(item)?.state.isPreorder),
    paymentMethod,
  );
  if (codError) throw new Error(codError);
  const coupons = await getDbCoupons().catch(() => undefined);
  // Per-location delivery (Prompt 15): area rows are the only pricing
  // source; the client sends an area id, never a fee. While no area is
  // active anywhere this keeps the legacy phone-confirmed flow; once
  // configured, unserved/invalid areas are refused inside pricing.
  const areas = await listDeliveryAreas();
  const priced = priceOrderWithDelivery(
    requested, couponCode, new Date(),
    products.map((p) => ({ slug: p.slug, name: p.name,
      weightGrams: p.weightGrams, pricePaisa: p.pricePaisa })),
    coupons,
    { district: customer.district, areaId: deliveryAreaId ?? null,
      paymentMethod, areas, supportPhone: SITE.phoneDisplay },
  );
  if (couponCode.trim() && priced.couponError) throw new Error(priced.couponError);
  const minError = minOrderError(priced.subtotalPaisa);
  if (minError) throw new Error(minError);
  const deliveryPaisa = priced.deliveryPaisa;
  const totalPaisa = priced.totalPaisa;
  const phone = normaliseNepalMobile(customer.phone) ?? customer.phone;

  for (let attempt = 0; attempt < 5; attempt++) {
    const id = generateOrderId();
    const stockAlerts: LowStockAlert[] = [];
    let claimCode: string | undefined;
    try {
      stockAlerts.length = 0; // a rolled-back attempt must not alert
      await withTransaction(async (client) => {
        const deducted = new Map<string, boolean>();
        const unknownStock = new Map<string, boolean>();
        const preorderLines = new Map<string, string | null>();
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
            [priced.couponCode, ownerId, phone, email]);
          const limitError = couponLimitError({
            usageLimit: couponRow.rows[0].usage_limit,
            perCustomerLimit: couponRow.rows[0].per_customer_limit,
            totalUsed: Number(counts.rows[0].total_used),
            customerUsed: Number(counts.rows[0].customer_used),
          });
          if (limitError) throw new Error(limitError);
        }
        // Stock (Prompt 6, ledger-first via server/stock): counted
        // stock is validated + deducted with a 'sale' movement; NULL
        // (unknown, never fabricated) proceeds and the item is marked
        // stock_unknown. Counted stock below quantity rejects.
        for (const item of priced.items) {
          const sale = await recordSaleDeduction(client, {
            slug: item.slug, quantity: item.quantity, orderId: id,
          });
          deducted.set(item.slug, sale.deducted);
          unknownStock.set(item.slug, sale.unknown);
          if (sale.isPreorder) preorderLines.set(item.slug, sale.preorderDispatchDate);
          if (sale.alert) stockAlerts.push(sale.alert);
        }
        // Authoritative COD-only gate: the locked rows decided
        // pre-order status above; an online-payment pre-order rolls
        // the whole transaction back, never a partial order.
        const txnCodError = preorderCodError(preorderLines.size > 0, paymentMethod);
        if (txnCodError) throw new Error(txnCodError);
        await client.query(
          `INSERT INTO orders (id, clerk_user_id, customer_name, phone, email, province,
             district, municipality, ward, city, locality, address, instructions,
             subtotal_paisa, discount_paisa, coupon_code, delivery_paisa, total_paisa,
             payment_method, payment_status, status, notes, idempotency_key,
             delivery_zone_id, delivery_zone_name, delivery_fee_status,
             delivery_area_id, delivery_area_name)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$24,$25,'pending',$19,$20,$21,$22,$23,$26,$27)`,
          [
            id, ownerId, customer.fullName, phone, customer.email ?? "",
            customer.province, customer.district, customer.municipality,
            customer.ward ?? "", customer.city ?? customer.municipality,
            customer.locality, customer.address, customer.deliveryInstructions ?? "",
            priced.subtotalPaisa, priced.discountPaisa, priced.couponCode,
            deliveryPaisa, totalPaisa,
            priced.deliveryFeeStatus === "phone"
              ? "Delivery charge confirmed by phone"
              : priced.deliveryFeeStatus === "free"
                ? `Free delivery (${priced.deliveryAreaName || "area"})`
                : `Delivery fee included (${priced.deliveryAreaName || "area"})`,
            idempotencyKey ?? null,
            priced.deliveryZoneId, priced.deliveryZoneName,
            priced.deliveryFeeStatus, paymentMethod,
            paymentMethod === "cod" ? "pending" : "payment_pending",
            priced.deliveryAreaId, priced.deliveryAreaName,
          ],
        );
        for (const item of priced.items) {
          await client.query(
            `INSERT INTO order_items (order_id, product_slug, product_name, weight_grams, quantity, unit_price_paisa, stock_deducted, stock_unknown, is_preorder, preorder_dispatch_date)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
            [id, item.slug, item.name, item.weightGrams, item.quantity, item.unitPricePaisa,
             deducted.get(item.slug) ?? false, unknownStock.get(item.slug) ?? false,
             preorderLines.has(item.slug), preorderLines.get(item.slug) ?? null],
          );
        }
        await client.query(
          "INSERT INTO order_status_history (order_id, status, note) VALUES ($1,'pending',$2)",
          [id, preorderLines.size > 0
            ? "Pre-order placed — Cash on Delivery, dispatch when batch is ready"
            : paymentMethod === "cod" ? "Order placed — Cash on Delivery" : `Order placed — awaiting ${paymentMethod} payment verification`],
        );
        // Claim code in the same transaction: a guest order can later be
        // added to an account (order ID + phone + code). Hash only stored.
        if (!ownerId) claimCode = await issueClaimCodeTx(client, id); // account orders need no claim code
        if (priced.couponCode)
          await client.query(
            `INSERT INTO coupon_usage (coupon_code, order_id, clerk_user_id, phone, email, discount_paisa)
             VALUES ($1,$2,$3,$4,$5,$6)`,
            [priced.couponCode, id, ownerId, phone,
             (customer.email ?? "").trim().toLowerCase(), priced.discountPaisa],
          );
      });
      // Low-stock owner alerts only after the order committed.
      await notifyLowStockAlerts(stockAlerts).catch(() => undefined);
      const order = await getOrderById(id);
      if (!order) throw new Error("Order was created but could not be loaded");
      // Notifications run after the response: checkout never waits on
      // Resend/Telegram/Meta, and a channel failure cannot fail the order.
      const notice = {
        id: order.id, customerName: order.customerName,
        phone: order.phone, totalPaisa: order.totalPaisa,
        district: order.district,
        deliveryLabel: order.deliveryFeeStatus === "charged"
          ? `Rs. ${(order.deliveryPaisa / 100).toLocaleString("en-IN")} included (${order.deliveryAreaName || order.deliveryZoneName})`
          : order.deliveryFeeStatus === "free"
            ? `Free (${order.deliveryAreaName || order.deliveryZoneName})`
            : "Confirmed by phone",
        itemsLabel: order.items
          .map((i) => `${i.quantity} × ${i.name} ${i.weightGrams} gm${i.isPreorder ? ` (PRE-ORDER${formatPreorderDate(i.preorderDispatchDate) ? `, dispatch by ${formatPreorderDate(i.preorderDispatchDate)}` : ""})` : ""}`).join(", "),
        hasPreorder: order.hasPreorder,
      };
      const notifyAll = async () => {
        await notifyNewOrder(notice).catch(() => undefined);
        await notifyCustomerOrderConfirmation({
          id: order.id, customerName: order.customerName, email: order.email,
          totalPaisa: order.totalPaisa, paymentMethod,
          itemsLabel: order.items.map((i) => `${i.quantity} × ${i.name} ${i.weightGrams} gm${i.isPreorder ? " (pre-order)" : ""}`).join(", "),
          hasPreorder: order.hasPreorder, claimCode,
        }).catch(() => undefined);
      };
      try { after(notifyAll); } catch { void notifyAll(); }
      return { order, claimCode };
    } catch (err: any) {
      if (err?.code === "23505" && idempotencyKey) {
        const existing = await query(
          "SELECT id FROM orders WHERE idempotency_key = $1", [idempotencyKey]);
        if (existing.length > 0) {
          const order = await getOrderById(existing[0].id);
          if (order) return { order };
        }
      }
      if (err?.code === "23505" && err?.constraint === "orders_pkey" && attempt < 4) continue; // id collision only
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
  // Cancelled orders disappear from customer history (owner rule). The
  // row stays in the database for admin/audit/finance, and track-by-id
  // still shows the cancelled status honestly.
  const rows = await query(
    "SELECT * FROM orders WHERE clerk_user_id = $1 AND status <> 'cancelled' ORDER BY created_at DESC LIMIT 100",
    [clerkUserId],
  );
  return hydrate(rows);
}

/** Delivery board: status-filtered in SQL, no arbitrary cap. */
export async function listDeliveryBoardOrders(): Promise<RealOrder[]> {
  const rows = await query(
    "SELECT * FROM orders WHERE status NOT IN ('cancelled','refunded') ORDER BY created_at DESC");
  return hydrate(rows);
}

export async function listAllOrders(limit = 200): Promise<RealOrder[]> {
  const rows = await query(
    "SELECT * FROM orders ORDER BY created_at DESC LIMIT $1",
    [limit],
  );
  return hydrate(rows);
}

/** Admin triage list: filtered, paginated, oldest-first by default. */
export async function listOrdersPage(queryParams: OrdersQuery): Promise<{
  orders: RealOrder[];
  total: number;
  page: number;
  pageSize: number;
}> {
  const { where, values } = buildOrdersWhere(queryParams);
  // Count + page in one transaction so total and rows agree.
  const { count, rows } = await withTransaction(async (client) => {
    const c = await client.query(`SELECT COUNT(*)::int AS total FROM orders WHERE ${where}`, values);
    const r = await client.query(
      `SELECT * FROM orders WHERE ${where}
        ORDER BY created_at ${queryParams.sort === "newest" ? "DESC" : "ASC"}, id
        LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, queryParams.pageSize, (queryParams.page - 1) * queryParams.pageSize]);
    return { count: c.rows[0], rows: r.rows };
  });
  return {
    orders: await hydrate(rows),
    total: count.total,
    page: queryParams.page,
    pageSize: queryParams.pageSize,
  };
}

/** Enforced-transition status update; COD collected on delivery, refunded on refund. */
export async function updateOrderStatus(
  id: string,
  to: OrderStatus,
  actor: string,
  note = "",
): Promise<RealOrder> {
  const stockAlerts: LowStockAlert[] = [];
  await withTransaction(async (client) => {
    const { rows } = await client.query(
      "SELECT status, payment_status, payment_method FROM orders WHERE id = $1 FOR UPDATE",
      [id],
    );
    if (rows.length === 0) throw new Error("Order not found");
    const from = rows[0].status as OrderStatus;
    if (!canTransitionOrder(from, to))
      throw new Error(
        `Invalid order transition: ${ORDER_STATUS_LABELS[from]} -> ${ORDER_STATUS_LABELS[to]}`,
      );
    if (to === "refunded") {
      const refund = await client.query("SELECT id FROM refunds WHERE order_id = $1 LIMIT 1", [id]);
      if (refund.rows.length === 0) throw new Error("Invalid order transition: record a refund before marking refunded");
    }
    let paymentStatus = rows[0].payment_status as string;
    if (to === "delivered" && paymentStatus === "pending" && rows[0].payment_method === "cod") paymentStatus = "collected";
    if (to === "refunded") paymentStatus = "refunded";
    await client.query(
      "UPDATE orders SET status = $2, payment_status = $3, updated_at = now() WHERE id = $1",
      [id, to, paymentStatus],
    );
    await client.query(
      "INSERT INTO order_status_history (order_id, status, note) VALUES ($1,$2,$3)",
      [id, to, note || `Status set to ${ORDER_STATUS_LABELS[to]} by ${actor}`],
    );
    // Stock restoration on cancellation/return, exactly once per item
    // (ledger 'cancel'/'return' movements via server/stock).
    if (to === "cancelled" || to === "returned")
      stockAlerts.push(...await restoreOrderStock(client,
        { orderId: id, to, actor }));
    // Delivery record stays in sync with order fulfilment status.
    const deliveryStatus = deliveryStatusForOrder(to);
    if (deliveryStatus) {
      await client.query(
        `INSERT INTO deliveries (order_id, status) VALUES ($1,$2)
         ON CONFLICT (order_id) DO UPDATE SET status = $2, updated_at = now()`,
        [id, deliveryStatus]);
    }
    // COD collected on delivery -> payment record (finance reconciliation).
    if (to === "delivered" && rows[0].payment_method === "cod") {
      const ord = await client.query("SELECT total_paisa FROM orders WHERE id = $1", [id]);
      const existing = await client.query(
        "SELECT id FROM payments WHERE order_id = $1 AND method = 'cod' AND status = 'collected'", [id]);
      if (existing.rows.length === 0)
        await client.query(
          "INSERT INTO payments (order_id, method, amount_paisa, status, actor) VALUES ($1,'cod',$2,'collected',$3)",
          [id, ord.rows[0].total_paisa, actor]);
    }
  });
  await notifyLowStockAlerts(stockAlerts).catch(() => undefined);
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

/** Orders a customer is waiting on: same set /admin/orders triage opens
 *  (pending + confirmed). Fails to 0, never throws. */
export async function ordersNeedingAction(): Promise<number> {
  try {
    const rows = await query(
      "SELECT count(*)::int AS n FROM orders WHERE status IN ('pending','confirmed')",
    );
    return Number(rows[0]?.n ?? 0);
  } catch { return 0; }
}
