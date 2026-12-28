import { query } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { guardDb, json, serverError } from "@/lib/server/http";
export const dynamic = "force-dynamic";

/** Questions the assistant handed off, newest first. This is the FAQ backlog. */
export async function GET() {
  const guard = guardDb(); if (guard) return guard;
  const admin = await requireAdmin();
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  try {
    const gaps = await query(
      `SELECT question, reason, count(*) OVER (PARTITION BY lower(question)) AS asked,
              max(created_at) AS last_asked
         FROM ai_gaps
        ORDER BY created_at DESC
        LIMIT 100`);
    const usage = await query(
      "SELECT day, requests, input_chars, output_chars FROM ai_usage ORDER BY day DESC LIMIT 14");
    return json({ gaps, usage });
  } catch (err) { return serverError(err); }
}
