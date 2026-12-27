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

/**
 * 500 without leaking internals: the real error (which can contain SQL,
 * connection strings or stack detail) goes to the server log under a
 * correlation id; the client only sees a generic message + that id.
 */
export function serverError(err: unknown) {
  const correlationId = crypto.randomUUID();
  console.error(`[serverError ${correlationId}]`, err);
  return json(
    { error: "Something went wrong. Please try again.", correlationId },
    500,
  );
}
