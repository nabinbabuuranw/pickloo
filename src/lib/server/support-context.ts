import { getCatalogue } from "./catalogue";
import { listDeliveryAreas } from "./delivery-areas";
import { buildPolicies } from "@/lib/policies";
import { getSetupValues } from "./setup";
import { FAQS } from "@/lib/faqs";
import { SITE } from "@/lib/site";
import { formatNpr } from "@/lib/money";
import { deliveryFeeFor, describeDelivery, findProducts, describeStock, lookupOrder } from "./support-tools";

/**
 * GROUNDING RULE: the assistant answers prices, stock, delivery fees,
 * delivery times and order status ONLY from the fact sheet built here, in
 * the same request. Never from model memory, FAQ text, or a previous turn.
 * If a fact is not in the sheet, it says it does not know and hands off.
 * This sheet is built fresh on every request and never cached — prices,
 * stock and fees change, and a cached sheet is a wrong FAQ with confidence.
 */

/** Rough token guard: the fact sheet must stay small enough to send on every message. */
const MAX_FACTS_CHARS = 6000;

export interface SupportFacts {
  text: string;
  /** Set when the customer's message proved ownership of an order. */
  order: Awaited<ReturnType<typeof lookupOrder>>;
  /** True when a lookup was attempted and refused, so the reply must not invent a status. */
  orderRefused: boolean;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function buildSupportFacts(message: string): Promise<SupportFacts> {
  const { products } = await getCatalogue().catch(() => ({ products: [] as never[] }));
  const areas = await listDeliveryAreas(true).catch(() => []);
  const districts = [...new Set(areas.map((a) => a.district))].sort();

  const catalogue = products.map((p) =>
    `- ${p.name} ${p.weightGrams} gm: ${formatNpr(p.pricePaisa)}` +
    (p.stock === null || p.stock === undefined ? ", stock unknown" : p.stock <= 0 ? ", out of stock" : `, ${p.stock} in stock`) +
    (p.food?.ingredients ? `, ingredients: ${p.food.ingredients}` : "") +
    (p.food?.allergens ? `, allergens: ${p.food.allergens}` : "") +
    (p.food?.shelfLife ? `, shelf life: ${p.food.shelfLife}` : "")
  ).join("\n");

  // Order lookup: needs an order number AND a phone in the same message.
  const orderMatch = message.match(/\bPKL-?\s?(\d{6})\b/i);
  const phoneMatch = message.replace(/[^0-9]/g, " ").match(/\b(97|98)\d{8}\b/) ?? message.match(/\b\d{10}\b/);
  let order = null as Awaited<ReturnType<typeof lookupOrder>>;
  let orderRefused = false;
  if (orderMatch) {
    if (phoneMatch) order = await lookupOrder(`PKL-${orderMatch[1]}`, phoneMatch[0]);
    if (!order) orderRefused = true;
  }

  // District AND area mentions (customers say "Inaruwa", an area in Sunsari),
  // so the reply can quote a real fee. Exact word match on live rows only.
  const mentionedDistricts = districts.filter((d) =>
    new RegExp(`\\b${escapeRegExp(d)}\\b`, "i").test(message));
  const mentionedAreas = areas.filter((a) =>
    a.areaName && !/^other areas$/i.test(a.areaName) &&
    new RegExp(`\\b${escapeRegExp(a.areaName)}\\b`, "i").test(message));
  const deliveryLines: string[] = [];
  for (const a of mentionedAreas.slice(0, 2)) {
    deliveryLines.push(describeDelivery(await deliveryFeeFor(a.district, a.areaName)));
  }
  for (const d of mentionedDistricts.slice(0, 2)) {
    if (mentionedAreas.some((a) => a.district === d)) continue;
    deliveryLines.push(describeDelivery(await deliveryFeeFor(d)));
  }
  const productLines = (await findProducts(message).catch(() => [])).slice(0, 4).map(describeStock);

  const setup = await getSetupValues();
  const policies = Object.values(buildPolicies(setup))
    .map((doc) => `## ${doc.title}\n${doc.sections.map((s) => `${s.heading}: ${s.body.join(" ")}`).join("\n")}`)
    .join("\n\n");

  const faq = FAQS.map((f) => `Q: ${f.question}\nA: ${f.answer}`).join("\n");

  const text = [
    `SHOP: ${SITE.name}, ${SITE.location}. Phone ${SITE.phoneDisplay}, email ${SITE.email}, WhatsApp ${SITE.whatsappHref}.`,
    ...(setup.supportHours ? [`SUPPORT HOURS: ${setup.supportHours}`] : []),
    ...(setup.foodLicenceNo ? [`FOOD LICENCE NO.: ${setup.foodLicenceNo}`] : []),
    `PAYMENT: Cash on Delivery only. No online payment.`,
    ``,
    `CATALOGUE (live, built for this message):`,
    catalogue || "- no products returned",
    ``,
    `DELIVERY: ${areas.length} active areas in ${districts.length} districts. Every area has its own fee; some have free delivery above a threshold.`,
    `Districts served: ${districts.join(", ")}.`,
    `DELIVERY TIME: ${areas.some((a) => a.etaDays !== null && a.etaDays !== undefined)
      ? "quoted only from a DELIVERY MATCHED line that includes days."
      : "not set for any area yet. Say the owner confirms the delivery time by phone. Do not quote a delivery time from the policy text."}`,
    ...(deliveryLines.length ? ["", "DELIVERY MATCHED FROM THIS MESSAGE:", ...deliveryLines.map((l) => `- ${l}`)] : []),
    ...(productLines.length ? ["", "PRODUCTS MATCHED FROM THIS MESSAGE:", ...productLines.map((l) => `- ${l}`)] : []),
    ...(order ? ["", "ORDER MATCHED FROM THIS MESSAGE (the customer gave both the order number and the phone, so they own it):",
      `- ${order.id}, status ${order.status}, payment ${order.paymentStatus}, placed ${order.placedAt}`,
      `- items: ${order.items.map((i) => `${i.quantity} x ${i.name} ${i.weightGrams} gm`).join(", ")}`,
      `- total ${formatNpr(order.totalPaisa)}, delivery ${formatNpr(order.deliveryPaisa)}${order.areaName ? ` to ${order.areaName}` : ""}`,
    ] : []),
    ...(orderRefused ? ["", "ORDER LOOKUP: the customer mentioned an order number but the number and phone did not match any order. Say you cannot find it and point them to the Track Order page or the phone number. Do not guess a status."] : []),
    ``,
    `POLICIES (wording only. Never quote a fee, price or delivery time from this section):`,
    policies,
    ``,
    `FAQ (general questions only. Never quote a price, stock level or delivery fee from this section):`,
    faq,
  ].join("\n");

  return { text: text.slice(0, MAX_FACTS_CHARS), order, orderRefused };
}
