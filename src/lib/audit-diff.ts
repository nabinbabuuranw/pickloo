/**
 * Audit before/after diffing (pure, unit-tested). Only changed fields are
 * recorded, volatile timestamps are dropped, and values are JSON-safe
 * (Dates -> ISO strings, long strings truncated) so the audit row stays
 * small and never stores secrets-shaped blobs verbatim.
 */
const VOLATILE = new Set(["updated_at", "created_at", "updatedAt", "createdAt"]);

function jsonSafe(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string")
    return value.length > 500 ? `${value.slice(0, 500)}…` : value;
  if (value === null || value === undefined) return null;
  if (typeof value === "number" || typeof value === "boolean") return value;
  try {
    const text = JSON.stringify(value);
    return text.length > 1000 ? `${text.slice(0, 1000)}…` : JSON.parse(text);
  } catch {
    return String(value);
  }
}

export interface AuditDiff {
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  changedFields: string[];
}

/**
 * Diff two records. `before` null = creation (after = full record minus
 * volatile fields); `after` null = removal/archive snapshot.
 */
export function diffRecords(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
): AuditDiff {
  const clean = (record: Record<string, unknown> | null | undefined) => {
    if (!record) return null;
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(record)) {
      if (VOLATILE.has(key)) continue;
      out[key] = jsonSafe(value);
    }
    return out;
  };
  const b = clean(before);
  const a = clean(after);
  if (!b || !a) {
    // Creation/removal: ids only, never the whole (customer) row.
    const ids = (r: Record<string, unknown> | null) => r
      ? Object.fromEntries(Object.entries(r).filter(([k]) => ["id","slug","code","key","status"].includes(k)))
      : null;
    return { before: ids(b), after: ids(a), changedFields: Object.keys(ids(a ?? b) ?? {}) };
  }
  const changedFields = [...new Set([...Object.keys(b), ...Object.keys(a)])]
    .filter((key) => JSON.stringify(b[key] ?? null) !== JSON.stringify(a[key] ?? null));
  const pick = (record: Record<string, unknown>) =>
    Object.fromEntries(changedFields.map((key) => [key, record[key] ?? null]));
  return {
    before: changedFields.length ? pick(b) : null,
    after: changedFields.length ? pick(a) : null,
    changedFields,
  };
}
