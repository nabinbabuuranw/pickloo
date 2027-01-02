import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import {
  confirmPrices, deactivateDemo10, getSetupState, setPoliciesApproved,
  setSetupValue,
} from "@/lib/server/setup";
import { isEditableSetupKey, validateSetupValue } from "@/lib/setup";

export const dynamic = "force-dynamic";

/**
 * Owner setup (Track A env booleans + Track B setup_values).
 * GET never returns an env value — names + configured/missing only.
 * Writes are super-admin only and audited with before/after.
 * Credentials are owner-only and are never accepted here.
 */
async function gate(write: boolean) {
  const g = await requireAdmin();
  if (!g.ok) return { error: json({ error: g.error }, g.status) };
  if (write) {
    const guard = guardDb();
    if (guard) return { error: guard };
  }
  return { gate: g };
}

const actorOf = (g: { user: { email?: string; userId: string } }) =>
  g.user.email ?? g.user.userId;

export async function GET() {
  const { error } = await gate(false); if (error) return error;
  try {
    return json(await getSetupState());
  } catch (e) { return serverError(e); }
}

/** Upsert one editable field. Empty value clears it (hidden again). */
export async function PUT(req: Request) {
  const { error, gate: g } = await gate(true); if (error) return error;
  const body = await readJson(req);
  if (!isEditableSetupKey(body.key))
    return json({ error: "Unknown setup field.", field: "key" }, 400);
  const checked = validateSetupValue(body.key, body.value);
  if (!checked.ok) return json({ error: checked.error, field: body.key }, 400);
  try {
    await setSetupValue(actorOf(g!), body.key, checked.value);
    return json(await getSetupState());
  } catch (e) { return serverError(e); }
}

export async function DELETE(req: Request) {
  const { error, gate: g } = await gate(true); if (error) return error;
  const key = new URL(req.url).searchParams.get("key");
  if (!isEditableSetupKey(key))
    return json({ error: "Unknown setup field.", field: "key" }, 400);
  try {
    await setSetupValue(actorOf(g!), key, "");
    return json(await getSetupState());
  } catch (e) { return serverError(e); }
}

/** System actions: confirm-prices, policies-approved, deactivate-demo10. */
export async function POST(req: Request) {
  const { error, gate: g } = await gate(true); if (error) return error;
  const body = await readJson(req);
  const actor = actorOf(g!);
  try {
    switch (body.action) {
      case "confirm-prices":
        await confirmPrices(actor);
        break;
      case "policies-approved":
        if (typeof body.approved !== "boolean")
          return json({ error: "approved must be true or false." }, 400);
        await setPoliciesApproved(actor, body.approved);
        break;
      case "deactivate-demo10": {
        const result = await deactivateDemo10(actor);
        return json({ ...(await getSetupState()), demo10Result: result });
      }
      default:
        return json({ error: "Unknown setup action." }, 400);
    }
    return json(await getSetupState());
  } catch (e) {
    const status = (e as { status?: unknown }).status;
    if (typeof status === "number" && status >= 400 && status < 500 || status === 503)
      return json({ error: (e as Error).message }, status as number);
    return serverError(e);
  }
}
