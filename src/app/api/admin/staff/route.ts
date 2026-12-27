import { z } from "zod";
import { query } from "@/lib/server/db";
import { requireSuperAdmin } from "@/lib/server/rbac";
import { auditLog } from "@/lib/server/audit";
import { notify } from "@/lib/server/notifications";
import { STAFF_ROLES } from "@/lib/roles";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
export async function GET() {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireSuperAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  try {
    const staff = await query("SELECT * FROM staff_roles ORDER BY created_at DESC");
    return json({ staff });
  } catch (err) { return serverError(err); }
}
const schema = z.object({
  email: z.string().trim().email().max(200),
  role: z.enum(STAFF_ROLES),
  department: z.string().trim().max(80).optional(),
});
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireSuperAdmin();
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Enter a valid email and role." }, 400);
  const email = parsed.data.email.toLowerCase();
  try {
    const rows = await query(
      `INSERT INTO staff_roles (email, role, department, is_active, created_by)
       VALUES ($1,$2,$3,true,$4)
       ON CONFLICT (email) DO UPDATE SET role = $2, department = $3,
         is_active = true, updated_at = now() RETURNING *`,
      [email, parsed.data.role, parsed.data.department ?? "", gate.actor.user.email],
    );
    await auditLog(gate.actor.user.email, "staff.assign", `${email} -> ${parsed.data.role}`);
    await notify({ email, title: "Pickloo staff access granted",
      body: `You were assigned the ${parsed.data.role} role. Sign in with this email to open your dashboard.` });
    return json({ staff: rows[0] }, 201);
  } catch (err) { return serverError(err); }
}
