import { adminCreate, adminList } from "@/lib/server/admin-resources";
import { requireAdmin } from "@/lib/server/auth";
import { clientErrorResponse, guardDb, json, readJson, serverError } from "@/lib/server/http";

export const dynamic = "force-dynamic";

const READABLE = ["products","categories","coupons","delivery","reviews",
  "contact","newsletter","tickets","audit","customers","stats",
  "offers","gallery","brands","collections","content","returns",
  "payments","refunds","notifications","settings","content-history"];
const CREATABLE = ["products","categories","coupons","offers","gallery",
  "brands","collections","content","returns","refunds"];

export async function GET(
  req: Request, { params }: { params: Promise<{ resource: string }> },
) {
  const guard = guardDb();
  if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  const { resource } = await params;
  if (!READABLE.includes(resource)) return json({ error: "Unknown resource" }, 404);
  try {
    return json({ data: await adminList(resource, admin.user.email, new URL(req.url).searchParams) });
  } catch (err) {
    return serverError(err);
  }
}

export async function POST(
  req: Request, { params }: { params: Promise<{ resource: string }> },
) {
  const guard = guardDb();
  if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  const { resource } = await params;
  if (!CREATABLE.includes(resource))
    return json({ error: "Create not supported for this resource" }, 404);
  try {
    const created = await adminCreate(resource, await readJson(req), admin.user.email, admin.role);
    return json({ data: created }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/duplicate key|unique/i.test(message))
      return json({ error: "That slug/code already exists." }, 409);
    return clientErrorResponse(err) ?? serverError(err);
  }
}
