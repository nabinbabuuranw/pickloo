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

/**
 * Map a typed client-visible error (AdminResourceError,
 * ImageProcessingError: Error + 4xx status, optional code) or a zod
 * validation failure to its response; null = not client-visible,
 * caller falls back to serverError (no internals leaked).
 */
export function clientErrorResponse(err: unknown): NextResponse | null {
  if (!(err instanceof Error)) return null;
  const status = (err as { status?: unknown }).status;
  if (typeof status === "number" && status >= 400 && status < 500) {
    const code = (err as { code?: unknown }).code;
    return json(
      { error: err.message, ...(typeof code === "string" ? { code } : {}) },
      status,
    );
  }
  if (err.name === "ZodError") {
    const issues = (err as { issues?: { path?: unknown[]; message?: string }[] }).issues;
    const first = issues?.[0];
    const where = first?.path?.length ? `${first.path.join(".")}: ` : "";
    return json({ error: `${where}${first?.message ?? "Invalid input."}` }, 400);
  }
  return null;
}
