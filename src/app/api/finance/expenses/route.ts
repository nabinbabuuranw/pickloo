import { z } from "zod";
import { query } from "@/lib/server/db";
import { requireModule } from "@/lib/server/rbac";
import { auditLog } from "@/lib/server/audit";
import { guardDb, json, readJson, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";
const schema = z.object({
  title: z.string().trim().min(2).max(160),
  category: z.string().trim().max(80).optional(),
  amountPaisa: z.number().int().min(0),
  spentOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  note: z.string().max(1000).optional(),
});
export async function POST(req: Request) {
  const guard = guardDb(); if (guard) return guard;
  const gate = await requireModule("finance");
  if (!gate.ok) return json({ error: gate.error }, gate.status);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return json({ error: "Invalid expense" }, 400);
  try {
    const rows = await query(
      `INSERT INTO expenses (title, category, amount_paisa, spent_on, note, actor)
       VALUES ($1,$2,$3,COALESCE($4::date, CURRENT_DATE),$5,$6) RETURNING *`,
      [parsed.data.title, parsed.data.category ?? "General", parsed.data.amountPaisa,
       parsed.data.spentOn ?? null, parsed.data.note ?? "", gate.actor.user.email]);
    await auditLog(gate.actor.user.email, "expense.create", parsed.data.title);
    return json({ expense: rows[0] }, 201);
  } catch (err) { return serverError(err); }
}
