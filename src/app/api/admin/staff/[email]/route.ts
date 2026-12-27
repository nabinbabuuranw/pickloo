import { z } from "zod";
import { query } from "@/lib/server/db";
import { requireSuperAdmin } from "@/lib/server/rbac";
import { auditLog } from "@/lib/server/audit";
import { STAFF_ROLES } from "@/lib/roles";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
const schema = z.object({
  role: z.enum(STAFF_ROLES).optional(),
  department: z.string().trim().max(80).optional(),
  isActive: z.boolean().optional(),
});
export async function PATCH(req: Request, { params }: { params: Promise<{ email: string }> }) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireSuperAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid update" }, 400);
  const { email } = await params;
  const target = decodeURIComponent(email).toLowerCase();
  if (target === gate.actor.user.email.toLowerCase() && parsed.data.isActive === false)
    return json({ error: "You cannot deactivate your own admin access." }, 409);
  try {
    const rows = await query(
      `UPDATE staff_roles SET role = COALESCE($2, role),
         department = COALESCE($3, department), is_active = COALESCE($4, is_active),
         updated_at = now() WHERE lower(email) = $1 RETURNING *`,
      [target, parsed.data.role ?? null, parsed.data.department ?? null,
       parsed.data.isActive ?? null],
    );
    if (!rows[0]) return json({ error: "Staff member not found." }, 404);
    await auditLog(gate.actor.user.email, "staff.update", target);
    return json({ staff: rows[0] });
  } catch (err) { return serverError(err); }
}
