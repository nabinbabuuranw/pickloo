import { z } from "zod";
import { query } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { auditLog } from "@/lib/server/audit";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
const schema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  category: z.string().trim().max(80).optional(),
  amountPaisa: z.number().int().min(0).optional(),
  note: z.string().max(1000).optional(),
});
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("finance");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid expense" }, 400);
  const { id } = await params;
  try {
    const rows = await query(
      `UPDATE expenses SET title = COALESCE($2,title), category = COALESCE($3,category),
         amount_paisa = COALESCE($4,amount_paisa), note = COALESCE($5,note),
         updated_at = now() WHERE id = $1 RETURNING *`,
      [Number(id), parsed.data.title ?? null, parsed.data.category ?? null,
       parsed.data.amountPaisa ?? null, parsed.data.note ?? null]);
    if (!rows[0]) return json({ error: "Expense not found." }, 404);
    await auditLog(gate.actor.user.email, "expense.update", id);
    return json({ expense: rows[0] });
  } catch (err) { return serverError(err); }
}
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("finance");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const { id } = await params;
  try {
    const rows = await query("DELETE FROM expenses WHERE id = $1 RETURNING id", [Number(id)]);
    if (!rows[0]) return json({ error: "Expense not found." }, 404);
    await auditLog(gate.actor.user.email, "expense.delete", id);
    return json({ ok: true });
  } catch (err) { return serverError(err); }
}
