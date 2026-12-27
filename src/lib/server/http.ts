import { NextResponse } from "next/server";
import { dbConfigured } from "./db";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

/** 503 when the database is not provisioned yet — clients fall back to demo. */
export function dbNotConfigured() {
  return json(
    { error: "Database not configured", code: "DB_NOT_CONFIGURED" },
    503,
  );
}

export function guardDb(): NextResponse | null {
  return dbConfigured ? null : dbNotConfigured();
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? body : {};
  } catch {
    return {};
  }
}

export function serverError(err: unknown) {
  const message = err instanceof Error ? err.message : "Unexpected server error";
  return json({ error: message }, 500);
}
