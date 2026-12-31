"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  STAFF_OPEN_STATUSES,
  STAFF_TRANSITIONS,
  type StaffOrder,
  type StaffQueueResponse,
} from "@/lib/staff-types";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/order-status";
import { formatNpr } from "@/lib/money";

interface StockProduct {
  slug: string;
  name: string;
  weightGrams: number;
  stock: number | null;
  low: boolean;
}
interface StockResponse {
  threshold: number;
  products: StockProduct[];
}
interface BatchResult {
  ok: string[];
  failed: { id: string; error: string }[];
}

const btn =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm font-semibold text-charcoal transition hover:border-primary-dark disabled:cursor-not-allowed disabled:opacity-50";
const btnPrimary =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-primary-dark bg-primary-dark px-3.5 py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status}).`);
  return body;
}

function ago(iso: string, now: number): string {
  const mins = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ${mins % 60}m ago`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h ago`;
}

function areaOf(o: StaffOrder): string {
  return (
    o.areaName ||
    [o.locality, o.municipality, o.district].filter(Boolean).join(", ") ||
    "Area not set"
  );
}

function collectLabel(o: StaffOrder): string {
  if (o.paymentStatus === "paid") return "Paid";
  if (o.paymentMethod === "cod") return `Collect ${formatNpr(o.totalPaisa)}`;
  return `${o.paymentMethod.toUpperCase()} · ${formatNpr(o.totalPaisa)}`;
}

export function StaffDesk() {
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [me, setMe] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState("");
  const [stock, setStock] = useState<StockProduct[] | null>(null);
  const [stockError, setStockError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const seq = useRef(0);

  // Debounce search by 300ms before it hits the API.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setLoading(true);
    try {
      const params = new URLSearchParams({ sort });
      if (debouncedSearch) params.set("q", debouncedSearch);
      const data = await api<StaffQueueResponse>(`/api/staff/orders?${params}`);
      if (seq.current !== mine) return;
      setOrders(data.orders ?? []);
      setMe(data.me?.email ?? "");
      setError("");
      // Drop selections that are no longer in the queue.
      const ids = new Set((data.orders ?? []).map((o) => o.id));
      setSelected((prev) => new Set([...prev].filter((id) => ids.has(id))));
    } catch (e) {
      if (seq.current === mine)
        setError(e instanceof Error ? e.message : "Could not load the queue.");
    } finally {
      if (seq.current === mine) setLoading(false);
    }
  }, [debouncedSearch, sort]);

  const loadStock = useCallback(async () => {
    try {
      const data = await api<StockResponse>("/api/staff/stock");
      setStock(data.products ?? []);
      setStockError("");
    } catch (e) {
      setStockError(e instanceof Error ? e.message : "Could not load stock.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    void loadStock();
  }, [loadStock]);

  const groups = useMemo(
    () =>
      STAFF_OPEN_STATUSES.map((status) => ({
        status,
        orders: orders.filter((o) => o.status === status),
      })).filter((g) => g.orders.length > 0),
    [orders],
  );

  const selectedOrders = useMemo(
    () => orders.filter((o) => selected.has(o.id)),
    [orders, selected],
  );
  const allSelected = orders.length > 0 && selectedOrders.length === orders.length;
  // Bulk move is only offered when every selected order shares one next status.
  const bulkNext = useMemo<OrderStatus | null>(() => {
    if (selectedOrders.length === 0) return null;
    const nexts = selectedOrders.map(
      (o) => STAFF_TRANSITIONS[o.status]?.[0] as OrderStatus | undefined,
    );
    return nexts[0] && nexts.every((n) => n === nexts[0]) ? nexts[0] : null;
  }, [selectedOrders]);

  function toggleIn(setter: typeof setSelected, id: string) {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function moveStatus(orderIds: string[], status: OrderStatus) {
    setBusy(`status:${status}:${orderIds.join(",")}`);
    setNotice(null);
    try {
      const result = await api<BatchResult>("/api/staff/orders", {
        method: "PATCH",
        body: JSON.stringify({ orderIds, status }),
      });
      const ok = result.ok ?? [];
      const failed = result.failed ?? [];
      setNotice({
        ok: failed.length === 0,
        text:
          `${ok.length} order(s) moved to ${ORDER_STATUS_LABELS[status]}.` +
          (failed.length
            ? ` ${failed.length} failed: ${failed
                .map((f) => `${f.id} (${f.error})`)
                .join("; ")}`
            : ""),
      });
      if (ok.length)
        setSelected((prev) => new Set([...prev].filter((id) => !ok.includes(id))));
      await load();
    } catch (e) {
      setNotice({
        ok: false,
        text: e instanceof Error ? e.message : "Status update failed.",
      });
    } finally {
      setBusy("");
    }
  }

  async function toggleLine(order: StaffOrder, lineKey: string, checked: boolean) {
    setBusy(`pack:${order.id}:${lineKey}`);
    setNotice(null);
    try {
      const result = await api<{ checked: string[] }>("/api/staff/packing", {
        method: "POST",
        body: JSON.stringify({ orderId: order.id, action: "toggle", lineKey, checked }),
      });
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? {
                ...o,
                packing: {
                  ...o.packing,
                  claimedBy: o.packing.claimedBy || me,
                  checked: result.checked ?? o.packing.checked,
                },
              }
            : o,
        ),
      );
    } catch (e) {
      setNotice({
        ok: false,
        text: e instanceof Error ? e.message : "Packing update failed.",
      });
      void load();
    } finally {
      setBusy("");
    }
  }

  async function packingAction(order: StaffOrder, action: "complete" | "release") {
    setBusy(`pack:${order.id}:${action}`);
    setNotice(null);
    try {
      await api("/api/staff/packing", {
        method: "POST",
        body: JSON.stringify({ orderId: order.id, action }),
      });
      setNotice({
        ok: true,
        text:
          action === "complete"
            ? `${order.id} packed and marked Packed.`
            : `${order.id} released for another staff member.`,
      });
      await load();
    } catch (e) {
      setNotice({
        ok: false,
        text: e instanceof Error ? e.message : "Packing update failed.",
      });
    } finally {
      setBusy("");
    }
  }

  async function delivered(order: StaffOrder) {
    let collectedPaisa: number | undefined;
    if (order.paymentMethod === "cod" && order.paymentStatus !== "paid") {
      const answer = window.prompt(
        `Cash collected from ${order.customerName} (Rs.)?`,
        String(order.totalPaisa / 100),
      );
      if (answer === null) return;
      const rupees = Number(answer.replace(/,/g, "").trim());
      if (!Number.isFinite(rupees) || rupees < 0) {
        setNotice({ ok: false, text: "Enter the cash collected as a number in Rs." });
        return;
      }
      collectedPaisa = Math.round(rupees * 100);
    }
    setBusy(`outcome:${order.id}`);
    setNotice(null);
    try {
      await api("/api/staff/outcome", {
        method: "POST",
        body: JSON.stringify({ orderId: order.id, outcome: "delivered", collectedPaisa }),
      });
      setNotice({
        ok: true,
        text:
          `${order.id} delivered.` +
          (collectedPaisa !== undefined
            ? ` Cash collected: ${formatNpr(collectedPaisa)}.`
            : ""),
      });
      await load();
    } catch (e) {
      setNotice({
        ok: false,
        text: e instanceof Error ? e.message : "Could not record delivery.",
      });
    } finally {
      setBusy("");
    }
  }

  async function refused(order: StaffOrder) {
    const reason = window.prompt(`Why was ${order.id} refused at the door?`);
    if (reason === null) return;
    if (!reason.trim()) {
      setNotice({ ok: false, text: "Say why it was refused." });
      return;
    }
    setBusy(`outcome:${order.id}`);
    setNotice(null);
    try {
      await api("/api/staff/outcome", {
        method: "POST",
        body: JSON.stringify({ orderId: order.id, outcome: "refused", reason: reason.trim() }),
      });
      setNotice({
        ok: true,
        text: `${order.id} recorded as refused. Status is unchanged — the owner decides next.`,
      });
      await load();
    } catch (e) {
      setNotice({
        ok: false,
        text: e instanceof Error ? e.message : "Could not record the refusal.",
      });
    } finally {
      setBusy("");
    }
  }

  const slipHref = (ids: string[], type: "packing" | "rider") =>
    `/staff/slips?ids=${encodeURIComponent(ids.join(","))}&type=${type}`;

  return (
    <div className="pb-4">
      {/* Search / sort / select all */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="staff-search">
          Search by phone or order ID
        </label>
        <input
          id="staff-search"
          type="search"
          inputMode="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search phone or order ID"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-charcoal outline-none focus:border-primary-dark"
        />
        <label className="sr-only" htmlFor="staff-sort">
          Sort orders
        </label>
        <select
          id="staff-sort"
          value={sort}
          onChange={(e) => setSort(e.target.value as "newest" | "oldest")}
          className="min-h-11 rounded-xl border border-line bg-white px-3 py-2.5 text-sm font-semibold text-charcoal outline-none focus:border-primary-dark"
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
        <button
          type="button"
          className={btn}
          onClick={() => {
            void load();
            void loadStock();
          }}
          disabled={loading}
        >
          {loading ? "Loading" : "Refresh"}
        </button>
      </div>

      <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2.5 py-2.5 text-sm font-semibold text-charcoal">
        <input
          type="checkbox"
          checked={allSelected}
          disabled={orders.length === 0}
          onChange={(e) =>
            setSelected(e.target.checked ? new Set(orders.map((o) => o.id)) : new Set())
          }
          className="h-5 w-5 accent-primary-dark"
        />
        Select all ({orders.length})
        {me ? <span className="font-normal text-charcoal/65">· {me}</span> : null}
      </label>

      {notice ? (
        <div
          role={notice.ok ? "status" : "alert"}
          className={`mb-3 flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium text-charcoal ${
            notice.ok ? "border-line bg-warm" : "border-primary-dark/40 bg-primary-dark/5"
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => setNotice(null)}
            className="min-h-11 shrink-0 px-2 py-2.5 font-bold text-primary-dark"
          >
            ×
          </button>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-2xl border border-line bg-warm px-4 py-6 text-center">
          <p className="font-semibold text-charcoal">{error}</p>
          <button type="button" className={`${btnPrimary} mt-3`} onClick={() => void load()}>
            Try again
          </button>
        </div>
      ) : loading && orders.length === 0 ? (
        <p className="py-10 text-center text-sm text-charcoal/65">One moment</p>
      ) : orders.length === 0 ? (
        <p className="rounded-2xl border border-line bg-warm px-4 py-10 text-center text-sm text-charcoal/65">
          {debouncedSearch
            ? `No open orders match “${debouncedSearch}”.`
            : "No open orders. The queue is clear."}
        </p>
      ) : (
        groups.map((group) => (
          <section key={group.status} className="mt-5">
            <h2 className="flex items-baseline gap-2 text-sm font-extrabold uppercase tracking-wide text-charcoal">
              {ORDER_STATUS_LABELS[group.status]}
              <span className="rounded-full bg-warm px-2 py-0.5 text-xs font-bold text-primary-dark">
                {group.orders.length}
              </span>
            </h2>
            <ul className="mt-2.5 space-y-3">
              {group.orders.map((order) => {
                const jars = order.items.reduce((sum, i) => sum + i.quantity, 0);
                const checkedCount = order.items.filter((i) =>
                  order.packing.checked.includes(i.lineKey),
                ).length;
                const allChecked =
                  order.items.length > 0 && checkedCount === order.items.length;
                const claimedByOther =
                  Boolean(order.packing.claimedBy) && order.packing.claimedBy !== me;
                const isExpanded = expanded.has(order.id);
                const next = STAFF_TRANSITIONS[order.status]?.[0] as
                  | OrderStatus
                  | undefined;
                const orderBusy = busy.includes(order.id);
                return (
                  <li
                    key={order.id}
                    className="rounded-2xl border border-line bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start gap-3">
                      <label className="flex min-h-11 cursor-pointer items-center py-2.5">
                        <span className="sr-only">Select order {order.id}</span>
                        <input
                          type="checkbox"
                          checked={selected.has(order.id)}
                          onChange={() => toggleIn(setSelected, order.id)}
                          className="h-5 w-5 accent-primary-dark"
                        />
                      </label>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-baseline gap-x-2">
                          <span className="text-base font-extrabold text-charcoal">
                            {order.customerName}
                          </span>
                          <span className="text-xs font-medium text-charcoal/65">
                            {ago(order.createdAt, now)}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-charcoal/65">
                          {order.id} · {areaOf(order)}
                        </p>
                        {order.address ? (
                          <p className="mt-0.5 text-sm text-charcoal/70">{order.address}</p>
                        ) : null}
                        <p className="mt-1.5 text-sm text-charcoal">
                          <span className="font-bold">
                            {jars} jar{jars === 1 ? "" : "s"}
                          </span>
                          {order.items.length
                            ? ` — ${order.items
                                .map((i) => `${i.quantity} × ${i.name} ${i.weightGrams} gm`)
                                .join(", ")}`
                            : ""}
                        </p>
                        <p className="mt-1 text-sm font-extrabold text-primary-dark">
                          {collectLabel(order)}
                        </p>
                        {order.instructions ? (
                          <p className="mt-1.5 rounded-xl bg-warm px-3 py-2 text-sm text-charcoal">
                            <span className="font-bold">Note: </span>
                            {order.instructions}
                          </p>
                        ) : null}
                        <p className="mt-1.5 text-xs font-semibold text-charcoal/65">
                          {order.packing.packedBy
                            ? `Packed by ${order.packing.packedBy === me ? "you" : order.packing.packedBy}`
                            : order.packing.claimedBy
                              ? claimedByOther
                                ? `Being packed by ${order.packing.claimedBy}`
                                : "Packing: claimed by you"
                              : "Packing: unclaimed"}
                          {order.items.length
                            ? ` · ${checkedCount}/${order.items.length} checked`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <a href={`tel:${order.phone}`} className={btn}>
                        Call {order.phone}
                      </a>
                      <button
                        type="button"
                        className={btn}
                        aria-expanded={isExpanded}
                        onClick={() => toggleIn(setExpanded, order.id)}
                      >
                        {isExpanded ? "Hide packing" : "Pack"}
                      </button>
                      <Link
                        href={slipHref([order.id], "packing")}
                        target="_blank"
                        className={btn}
                      >
                        Packing slip
                      </Link>
                      <Link
                        href={slipHref([order.id], "rider")}
                        target="_blank"
                        className={btn}
                      >
                        Rider slip
                      </Link>
                      {order.status === "out_for_delivery" ? (
                        <>
                          <button
                            type="button"
                            className={btnPrimary}
                            disabled={orderBusy}
                            onClick={() => void delivered(order)}
                          >
                            {order.paymentMethod === "cod" &&
                            order.paymentStatus !== "paid"
                              ? "Delivered + cash"
                              : "Delivered"}
                          </button>
                          <button
                            type="button"
                            className={btn}
                            disabled={orderBusy}
                            onClick={() => void refused(order)}
                          >
                            Refused
                          </button>
                        </>
                      ) : next ? (
                        <button
                          type="button"
                          className={btnPrimary}
                          disabled={orderBusy}
                          onClick={() => void moveStatus([order.id], next)}
                        >
                          Mark {ORDER_STATUS_LABELS[next]}
                        </button>
                      ) : null}
                    </div>

                    {isExpanded ? (
                      <div className="mt-3 rounded-2xl border border-line bg-warm p-3">
                        {claimedByOther ? (
                          <p className="px-1 py-2 text-sm font-medium text-charcoal">
                            Being packed by {order.packing.claimedBy}. Ask them to
                            release it before you tick anything.
                          </p>
                        ) : null}
                        {order.items.length === 0 ? (
                          <p className="px-1 py-2 text-sm text-charcoal/65">
                            No items on this order.
                          </p>
                        ) : (
                          <ul>
                            {order.items.map((item) => {
                              const checked = order.packing.checked.includes(item.lineKey);
                              return (
                                <li key={item.lineKey}>
                                  <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 text-sm text-charcoal hover:bg-white">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      disabled={claimedByOther || orderBusy}
                                      onChange={(e) =>
                                        void toggleLine(order, item.lineKey, e.target.checked)
                                      }
                                      className="h-5 w-5 shrink-0 accent-primary-dark"
                                    />
                                    <span className={checked ? "line-through opacity-60" : ""}>
                                      <span className="font-bold">{item.quantity} ×</span>{" "}
                                      {item.name} · {item.weightGrams} gm
                                    </span>
                                  </label>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            className={btnPrimary}
                            disabled={claimedByOther || orderBusy || !allChecked}
                            onClick={() => void packingAction(order, "complete")}
                          >
                            All packed
                          </button>
                          {order.packing.claimedBy === me && !order.packing.packedBy ? (
                            <button
                              type="button"
                              className={btn}
                              disabled={orderBusy}
                              onClick={() => void packingAction(order, "release")}
                            >
                              Release claim
                            </button>
                          ) : null}
                          {!allChecked && order.items.length > 0 && !claimedByOther ? (
                            <span className="flex min-h-11 items-center py-2.5 text-xs font-medium text-charcoal/65">
                              Tick every jar to finish packing.
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      {/* Read-only stock */}
      <section className="mt-6 rounded-2xl border border-line bg-warm p-4">
        <h2 className="text-sm font-extrabold uppercase tracking-wide text-charcoal">
          Stock <span className="font-semibold normal-case text-charcoal/65">(read-only)</span>
        </h2>
        {stockError ? (
          <p className="mt-2 text-sm text-charcoal/65">{stockError}</p>
        ) : stock === null ? (
          <p className="mt-2 text-sm text-charcoal/65">One moment</p>
        ) : stock.length === 0 ? (
          <p className="mt-2 text-sm text-charcoal/65">No active products.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {stock.map((p) => (
              <li
                key={`${p.slug}-${p.weightGrams}`}
                className="flex min-h-11 items-center justify-between gap-3 py-2.5 text-sm text-charcoal"
              >
                <span>
                  {p.name} · {p.weightGrams} gm
                </span>
                <span className="flex items-center gap-2 font-bold">
                  {p.stock === null ? "Not tracked" : `${p.stock} in stock`}
                  {p.low ? (
                    <span className="rounded-full bg-primary-dark px-2 py-0.5 text-xs font-bold text-white">
                      Low
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Sticky bulk bar */}
      {selectedOrders.length > 0 ? (
        <div className="sticky bottom-3 z-20 mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-charcoal p-3 shadow-lg">
          <span className="px-1 text-sm font-extrabold text-white">
            {selectedOrders.length} selected
          </span>
          {bulkNext && bulkNext !== "delivered" ? (
            <button
              type="button"
              className={btnPrimary}
              disabled={Boolean(busy)}
              onClick={() =>
                void moveStatus(
                  selectedOrders.map((o) => o.id),
                  bulkNext,
                )
              }
            >
              Mark {ORDER_STATUS_LABELS[bulkNext]}
            </button>
          ) : (
            <span className="flex min-h-11 items-center py-2.5 text-xs font-medium text-white/75">
              {selectedOrders.every((o) => o.status === "out_for_delivery")
                ? "Use Delivered + cash on each card so cash is recorded."
                : "Select orders in the same status to move them together."}
            </span>
          )}
          <Link
            href={slipHref(
              selectedOrders.map((o) => o.id),
              "packing",
            )}
            target="_blank"
            className={btn}
          >
            Packing slips
          </Link>
          <Link
            href={slipHref(
              selectedOrders.map((o) => o.id),
              "rider",
            )}
            target="_blank"
            className={btn}
          >
            Rider slips
          </Link>
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white underline underline-offset-2"
            onClick={() => setSelected(new Set())}
          >
            Clear
          </button>
        </div>
      ) : null}
    </div>
  );
}
