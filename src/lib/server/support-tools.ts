import { getOrderByIdAndPhone } from "./orders";
import { listDeliveryAreas } from "./delivery-areas";
import { getCatalogue } from "./catalogue";
import { formatNpr } from "@/lib/money";

export interface OrderFacts {
  found: true;
  id: string;
  status: string;
  paymentStatus: string;
  placedAt: string;
  items: { name: string; weightGrams: number; quantity: number }[];
  totalPaisa: number;
  areaName: string;
  deliveryPaisa: number;
  deliveryFeeStatus: string;
}

/**
 * Order status, only when BOTH the order number and the phone match the record.
 * Returns null otherwise, and never distinguishes "wrong phone" from "no such
 * order", so the assistant cannot be used to fish for valid order numbers.
 * Never returns email, address, Clerk id or internal notes.
 */
export async function lookupOrder(orderNumber: string, phone: string): Promise<OrderFacts | null> {
  const order = await getOrderByIdAndPhone(orderNumber.trim(), phone.trim()).catch(() => null);
  if (!order) return null;
  return {
    found: true,
    id: order.id,
    status: order.status,
    paymentStatus: order.paymentStatus,
    placedAt: order.createdAt,
    items: order.items.map((i) => ({ name: i.name, weightGrams: i.weightGrams, quantity: i.quantity })),
    totalPaisa: order.totalPaisa,
    areaName: order.deliveryAreaName ?? "",
    deliveryPaisa: order.deliveryPaisa ?? 0,
    deliveryFeeStatus: order.deliveryFeeStatus ?? "phone",
  };
}

export interface DeliveryFacts {
  served: boolean;
  district: string;
  areaName?: string;
  feePaisa?: number;
  freeAbovePaisa?: number | null;
  etaDays?: number | null;
  minOrderPaisa?: number | null;
  codAllowed?: boolean;
  otherAreasInDistrict?: string[];
  districtsWeServe: string[];
}

/** Live fee for a district (and area when given). Never guesses a fee. */
export async function deliveryFeeFor(district: string, area?: string): Promise<DeliveryFacts> {
  const areas = await listDeliveryAreas(true).catch(() => []);
  const d = district.trim().toLowerCase();
  const a = (area ?? "").trim().toLowerCase();
  const inDistrict = areas.filter((x) => x.district.toLowerCase() === d);
  const districtsWeServe = [...new Set(areas.map((x) => x.district))].sort();
  if (inDistrict.length === 0) return { served: false, district, districtsWeServe };
  // Area names (e.g. Inaruwa) are often what the customer typed; match those too.
  const hit = a
    ? inDistrict.find((x) => x.areaName.toLowerCase() === a)
    : inDistrict.find((x) => x.areaName.toLowerCase() === d) ?? inDistrict[0];
  if (!hit) {
    return { served: false, district, otherAreasInDistrict: inDistrict.map((x) => x.areaName), districtsWeServe };
  }
  return {
    served: true,
    district: hit.district,
    areaName: hit.areaName,
    feePaisa: hit.feePaisa,
    freeAbovePaisa: hit.freeAbovePaisa,
    etaDays: hit.etaDays,
    minOrderPaisa: hit.minOrderPaisa,
    codAllowed: hit.codAllowed,
    districtsWeServe,
  };
}

export interface ProductFacts {
  found: boolean;
  name?: string;
  weightGrams?: number;
  pricePaisa?: number;
  /** null means we genuinely do not know. Never turn this into "in stock". */
  stock?: number | null;
}

function normalise(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Find a product by name, slug or size. Ambiguous matches return every candidate. */
export async function findProducts(queryText: string): Promise<ProductFacts[]> {
  const { products } = await getCatalogue();
  const q = normalise(queryText);
  if (!q) return [];
  const sizeWords = q.split(" ").filter((w) => /^\d+$/.test(w));
  const hits = products.filter((p) => {
    const hay = normalise(`${p.name} ${p.slug} ${p.weightGrams}`);
    if (sizeWords.length > 0) return sizeWords.every((w) => hay.split(" ").includes(w));
    return q.split(" ").every((word) => hay.includes(word));
  });
  return hits.map((p) => ({
    found: true,
    name: p.name,
    weightGrams: p.weightGrams,
    pricePaisa: p.pricePaisa,
    stock: p.stock ?? null,
  }));
}

export function describeDelivery(f: DeliveryFacts): string {
  if (!f.served && f.otherAreasInDistrict?.length)
    return `We serve ${f.district} but need the area. Areas there: ${f.otherAreasInDistrict.join(", ")}.`;
  if (!f.served) return `We do not have a delivery area for ${f.district} yet.`;
  const bits = [`${f.areaName}, ${f.district}`, `delivery ${formatNpr(f.feePaisa ?? 0)}`];
  if (f.freeAbovePaisa) bits.push(`free above ${formatNpr(f.freeAbovePaisa)}`);
  if (f.etaDays) bits.push(`${f.etaDays} day(s)`);
  if (f.minOrderPaisa) bits.push(`minimum order ${formatNpr(f.minOrderPaisa)}`);
  bits.push(f.codAllowed ? "cash on delivery allowed" : "cash on delivery not allowed");
  return bits.join(", ");
}

export function describeStock(p: ProductFacts): string {
  if (p.stock === null || p.stock === undefined)
    return `${p.name} ${p.weightGrams} gm: stock unknown, so we cannot promise availability`;
  if (p.stock <= 0) return `${p.name} ${p.weightGrams} gm: out of stock`;
  return `${p.name} ${p.weightGrams} gm: ${p.stock} in stock, ${formatNpr(p.pricePaisa ?? 0)}`;
}
