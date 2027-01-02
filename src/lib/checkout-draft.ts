import {
  NEPAL_PROVINCES,
  PAYMENT_METHODS,
  checkoutSchema,
  fieldErrors,
} from "@/lib/validation";

/**
 * Checkout draft persisted on this device only, so a refresh / accidental
 * navigation mid-checkout does not lose the delivery details. Restored on
 * mount, saved on every change, and cleared once an order is confirmed
 * (see checkout page). Nothing here is sent anywhere except as part of the
 * order the customer themselves submits.
 */
export const CHECKOUT_DRAFT_KEY = "pickloo-checkout-draft-v1";

export interface CheckoutDraft {
  fullName: string;
  phone: string;
  email: string;
  province: string;
  district: string;
  municipality: string;
  ward: string;
  locality: string;
  address: string;
  deliveryInstructions: string;
  paymentMethod: string;
  deliveryAreaId: number | null;
}

export const EMPTY_CHECKOUT_DRAFT: CheckoutDraft = {
  fullName: "",
  phone: "",
  email: "",
  province: "",
  district: "",
  municipality: "",
  ward: "",
  locality: "",
  address: "",
  deliveryInstructions: "",
  paymentMethod: "cod",
  deliveryAreaId: null,
};

const STRING_FIELDS = [
  "fullName", "phone", "email", "province", "district", "municipality",
  "ward", "locality", "address", "deliveryInstructions", "paymentMethod",
] as const;

export const CHECKOUT_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export function serializeCheckoutDraft(draft: CheckoutDraft, now = Date.now()): string {
  return JSON.stringify({ ...draft, savedAt: now });
}
/** True when localStorage actually persists (private mode/quota => false). */
export function storagePersists(storage: Pick<Storage, "setItem" | "removeItem">): boolean {
  try { storage.setItem("__pickloo_probe__", "1"); storage.removeItem("__pickloo_probe__"); return true; }
  catch { return false; }
}
/** Tolerant parse: corrupt / foreign / >7-day-old storage yields an empty draft. */
export function parseCheckoutDraft(raw: string | null, now = Date.now()): CheckoutDraft {
  if (!raw) return { ...EMPTY_CHECKOUT_DRAFT };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ...EMPTY_CHECKOUT_DRAFT };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    return { ...EMPTY_CHECKOUT_DRAFT };
  const record = parsed as Record<string, unknown>;
  if (typeof record.savedAt === "number" && now - record.savedAt > CHECKOUT_DRAFT_TTL_MS)
    return { ...EMPTY_CHECKOUT_DRAFT };
  const draft = { ...EMPTY_CHECKOUT_DRAFT };
  for (const field of STRING_FIELDS) {
    if (typeof record[field] === "string") draft[field] = record[field];
  }
  // Never restore a value the current form cannot represent.
  if (!(NEPAL_PROVINCES as readonly string[]).includes(draft.province))
    draft.province = "";
  if (!PAYMENT_METHODS.some((m) => m.id === draft.paymentMethod))
    draft.paymentMethod = "cod";
  const areaId = record.deliveryAreaId;
  draft.deliveryAreaId =
    typeof areaId === "number" && Number.isInteger(areaId) && areaId > 0
      ? areaId
      : null;
  return draft;
}

/** Empty = nothing worth keeping (default COD alone does not count). */
export function isEmptyCheckoutDraft(draft: CheckoutDraft): boolean {
  return (
    draft.deliveryAreaId === null &&
    STRING_FIELDS.every(
      (field) => field === "paymentMethod" || draft[field].trim() === "",
    )
  );
}

/**
 * Field errors from the SAME schema the server re-checks on POST
 * /api/orders — client validation never replaces server validation.
 * The delivery area is deliberately NOT part of this: a missing area must
 * keep submit reachable so its error can be shown and focused (see the
 * checkout page), so it is validated separately on submit.
 */
export function checkoutDraftErrors(
  draft: CheckoutDraft,
): Record<string, string> {
  const result = checkoutSchema.safeParse({
    fullName: draft.fullName,
    phone: draft.phone,
    email: draft.email,
    province: draft.province,
    district: draft.district,
    municipality: draft.municipality,
    ward: draft.ward,
    city: draft.municipality,
    locality: draft.locality,
    address: draft.address,
    deliveryInstructions: draft.deliveryInstructions,
    paymentMethod: draft.paymentMethod,
  });
  return result.success ? {} : fieldErrors(result.error);
}

/** Display order + labels for the "Still needed: …" line. */
export const CHECKOUT_FIELD_LABELS: { field: string; label: string }[] = [
  { field: "fullName", label: "Full name" },
  { field: "phone", label: "Mobile number" },
  { field: "email", label: "Email" },
  { field: "province", label: "Province" },
  { field: "district", label: "District" },
  { field: "municipality", label: "Municipality" },
  { field: "ward", label: "Ward" },
  { field: "locality", label: "Locality / Tole" },
  { field: "address", label: "Full address" },
  { field: "deliveryInstructions", label: "Delivery instructions" },
  { field: "paymentMethod", label: "Payment method" },
];

/** Labels of every empty/invalid field, in form order (area excluded). */
export function checkoutMissingLabels(draft: CheckoutDraft): string[] {
  const errors = checkoutDraftErrors(draft);
  return CHECKOUT_FIELD_LABELS
    .filter(({ field }) => errors[field])
    .map(({ label }) => label);
}
