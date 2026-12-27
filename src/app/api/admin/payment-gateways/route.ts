import { z } from "zod";
import { requireAdmin } from "@/lib/server/auth";
import { auditLog } from "@/lib/server/audit";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
import { getGatewayStatus, setGatewayToggle } from "@/lib/server/gateway-settings";
export const dynamic = "force-dynamic";
export async function GET() {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  try { return json({ gateways: await getGatewayStatus() }); }
  catch (err) { return serverError(err); }
}
const schema = z.object({
  gateway: z.enum(["esewa", "khalti", "fonepay"]), enabled: z.boolean(),
});
export async function PATCH(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid gateway toggle" }, 400);
  try {
    const before = (await getGatewayStatus()).find((s) => s.gateway === parsed.data.gateway);
    const result = await setGatewayToggle(parsed.data.gateway, parsed.data.enabled);
    if (!result.ok) return json({ error: result.error }, 400);
    await auditLog(gate.user.email ?? gate.user.userId, "payment-gateway.toggle",
      `${parsed.data.gateway} ${parsed.data.enabled ? "on" : "off"}`,
      { entity: "settings", entityId: parsed.data.gateway,
        before: { enabled: before?.enabled ?? false },
        after: { enabled: parsed.data.enabled } });
    return json({ gateways: result.status });
  } catch (err) { return serverError(err); }
}
