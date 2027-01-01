import { ORDER_STATUSES, type OrderStatus } from "./order-status";
import { parsePeriod, periodRange, type PeriodId } from "./periods";

/**
 * Admin order triage query parsing + SQL fragment building (pure,
 * unit-tested). The API route binds the returned values as parameters —
 * user input never reaches SQL text.
 */
export interface OrdersQuery {
  statuses: OrderStatus[];
  period: PeriodId;
  from: Date | null;
  to: Date | null;
  search: string;
  page: number;
  pageSize: number;
  /** Triage default: oldest waiting order first. */
  sort: "oldest" | "newest";
  includeArchived: boolean;
}

function parseDate(value: string | null, endOfDay: boolean): Date | null {
  if (!value) return null;
  // Date-only values (YYYY-MM-DD) are Nepal calendar days.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const start = new Date(`${value}T00:00:00+05:45`);
    if (Number.isNaN(start.getTime())) return null;
    return endOfDay ? new Date(start.getTime() + 86_400_000) : start;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function parseOrdersQuery(params: URLSearchParams): OrdersQuery {
  const rawStatuses = [
    ...params.getAll("status"),
    ...(params.get("statuses")?.split(",") ?? []),
  ]
    .flatMap((s) => s.split(","))
    .map((s) => s.trim())
    .filter(Boolean);
  const statuses = [...new Set(rawStatuses)].filter((s): s is OrderStatus =>
    (ORDER_STATUSES as string[]).includes(s),
  );
  const period = parsePeriod(params.get("period"), "all");
  const range = periodRange(period);
  // Explicit from/to override the period range when supplied.
  const from = parseDate(params.get("from"), false) ?? range.from;
  const to = parseDate(params.get("to"), true) ?? range.to;
  const page = Math.max(1, Math.floor(Number(params.get("page")) || 1));
  const pageSize = Math.min(
    100,
    Math.max(1, Math.floor(Number(params.get("pageSize")) || 20)),
  );
  return {
    statuses,
    period,
    from,
    to,
    search: (params.get("search") ?? params.get("q") ?? "").trim().slice(0, 100),
    page,
    pageSize,
    sort: params.get("sort") === "newest" ? "newest" : "oldest",
    includeArchived: params.get("archived") === "1",
  };
}

/** WHERE fragment (without the keyword) + bound values, $1-based. */
export function buildOrdersWhere(query: OrdersQuery): {
  where: string;
  values: unknown[];
} {
  const clauses: string[] = [];
  const values: unknown[] = [];
  const bind = (value: unknown) => {
    values.push(value);
    return `$${values.length}`;
  };
  if (query.statuses.length > 0)
    clauses.push(`status = ANY(${bind(query.statuses)}::text[])`);
  // Cancelled orders stay out of the default/all admin list (owner rule);
  // they remain in the database and appear when status=cancelled is
  // explicitly selected, so records/audit/finance are intact.
  if (!query.statuses.includes("cancelled") && !query.includeArchived)
    clauses.push("status <> 'cancelled'");
  // Archived orders leave the working list but never leave the database:
  // aggregates/reports do not use this fragment and keep seeing the row.
  if (!query.includeArchived)
    clauses.push("archived_at IS NULL");
  if (query.from) clauses.push(`created_at >= ${bind(query.from.toISOString())}`);
  if (query.to) clauses.push(`created_at < ${bind(query.to.toISOString())}`);
  if (query.search) {
    const like = bind(`%${query.search.replace(/[%_\\]/g, "\\$&")}%`);
    clauses.push(
      `(id ILIKE ${like} OR customer_name ILIKE ${like} OR phone ILIKE ${like} OR email ILIKE ${like} OR clerk_user_id ILIKE ${like})`,
    );
  }
  return { where: clauses.length ? clauses.join(" AND ") : "true", values };
}

/** Human age for triage ("just now", "25m old", "3h 20m old", "2d 4h old"). */
export function formatOrderAge(createdAt: string, now = new Date()): string {
  const ms = now.getTime() - new Date(createdAt).getTime();
  if (!Number.isFinite(ms) || ms < 60_000) return "just now";
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `${minutes}m old`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m old`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h old`;
}
