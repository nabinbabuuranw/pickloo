"use client";

/**
 * Per-location delivery areas admin (Prompt 15, /admin/shipping).
 * Districts + areas with inline edit, add area, duplicate rate card,
 * bulk paste/CSV import, search, and coverage warnings. All mutations
 * go through /api/admin/shipping/areas* (requireAdmin + audit log).
 * Nothing is pre-filled — districts/areas/fees are owner-entered.
 */
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Badge, btnGhost, btnPrimary, Card } from "./dashboard";
import { Field, inputClass } from "./ui";
import { formatNpr } from "@/lib/money";
import {
  ALL_NEPAL_DISTRICTS, NEPAL_PROVINCE_DISTRICTS, NEPAL_PROVINCES_LIST,
} from "@/lib/nepal-districts";
import { PanelSkeleton } from "@/components/delayed-skeleton";
import {
  areaCoverageWarnings, type DeliveryArea,
} from "@/lib/delivery";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function fetchJson(url: string) {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Could not load.");
  return body;
}
async function sendJson(method: string, url: string, body?: unknown) {
  const res = await fetch(url, {
    method, headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error ?? "Request failed") as any;
    err.errors = data.errors;
    throw err;
  }
  return data;
}

interface AreaForm {
  district: string; areaName: string; feeNpr: string;
  freeAboveNpr: string; minOrderNpr: string; etaDays: string;
  codAllowed: boolean; active: boolean; sortOrder: string; zoneName: string;
}
const emptyForm: AreaForm = {
  district: "", areaName: "", feeNpr: "", freeAboveNpr: "",
  minOrderNpr: "", etaDays: "", codAllowed: true, active: true,
  sortOrder: "0", zoneName: "",
};
function formFromArea(a: DeliveryArea): AreaForm {
  const npr = (v: number | null) => (v === null ? "" : String(v / 100));
  return {
    district: a.district, areaName: a.areaName, feeNpr: npr(a.feePaisa),
    freeAboveNpr: npr(a.freeAbovePaisa), minOrderNpr: npr(a.minOrderPaisa),
    etaDays: a.etaDays === null ? "" : String(a.etaDays),
    codAllowed: a.codAllowed, active: a.active,
    sortOrder: String(a.sortOrder), zoneName: a.zoneName,
  };
}
function bodyFromForm(f: AreaForm) {
  const paisa = (label: string, v: string) => {
    if (v.trim() === "") return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0)
      throw new Error(`${label} must be 0 or more (NPR).`);
    return Math.round(n * 100);
  };
  if (!f.district) throw new Error("Select a district.");
  if (!f.areaName.trim()) throw new Error("Area name is required.");
  const feePaisa = paisa("Delivery fee", f.feeNpr);
  if (feePaisa === null)
    throw new Error("Delivery fee is required (enter 0 for free delivery).");
  return {
    district: f.district, areaName: f.areaName,
    feePaisa,
    freeAbovePaisa: paisa("Free-delivery threshold", f.freeAboveNpr),
    minOrderPaisa: paisa("Minimum order", f.minOrderNpr),
    etaDays: f.etaDays.trim() === "" ? null : Number(f.etaDays),
    codAllowed: f.codAllowed, active: f.active,
    sortOrder: Number(f.sortOrder || 0), zoneName: f.zoneName,
  };
}

function DistrictSelect({ id, value, onChange, label }: {
  id: string; value: string; onChange: (v: string) => void; label: string;
}) {
  return (
    <select id={id} aria-label={label} className={inputClass} value={value}
      onChange={(e) => onChange(e.target.value)}>
      <option value="" disabled>Select district</option>
      {NEPAL_PROVINCES_LIST.map((province) => (
        <optgroup key={province} label={province}>
          {NEPAL_PROVINCE_DISTRICTS[province].map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

function AreaFields({ form, set, prefix }: {
  form: AreaForm; set: (f: AreaForm) => void; prefix: string;
}) {
  const num = (label: string, key: keyof AreaForm, hint?: string) => (
    <Field label={label} htmlFor={`${prefix}-${key}`} hint={hint}>
      <input id={`${prefix}-${key}`} type="number" min="0" step="any"
        className={inputClass} value={String(form[key])}
        onChange={(e) => set({ ...form, [key]: e.target.value })} />
    </Field>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="District" htmlFor={`${prefix}-district`}>
        <DistrictSelect id={`${prefix}-district`} label="District"
          value={form.district}
          onChange={(v) => set({ ...form, district: v })} />
      </Field>
      <Field label="Area name" htmlFor={`${prefix}-areaName`}>
        <input id={`${prefix}-areaName`} className={inputClass}
          value={form.areaName} placeholder="e.g. Inaruwa Bazaar"
          onChange={(e) => set({ ...form, areaName: e.target.value })} />
      </Field>
      {num("Delivery fee (NPR)", "feeNpr", "0 = free delivery")}
      {num("Free delivery over subtotal (NPR, blank = never)", "freeAboveNpr")}
      {num("Minimum order subtotal (NPR, blank = none)", "minOrderNpr")}
      {num("ETA (days, blank = confirmed by phone)", "etaDays")}
      {num("Sort order (lower shown first)", "sortOrder")}
      <Field label="Zone grouping (optional label)" htmlFor={`${prefix}-zoneName`}>
        <input id={`${prefix}-zoneName`} className={inputClass}
          value={form.zoneName}
          onChange={(e) => set({ ...form, zoneName: e.target.value })} />
      </Field>
      <div className="flex flex-wrap items-center gap-5 self-end pb-2">
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className="h-5 w-5 accent-primary-dark"
            checked={form.codAllowed}
            onChange={(e) => set({ ...form, codAllowed: e.target.checked })} />
          Cash on Delivery allowed
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className="h-5 w-5 accent-primary-dark"
            checked={form.active}
            onChange={(e) => set({ ...form, active: e.target.checked })} />
          Active (accept orders)
        </label>
      </div>
    </div>
  );
}

export function RealDeliveryAreasPage() {
  const [areas, setAreas] = useState<DeliveryArea[] | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [search, setSearch] = useState("");
  const [addForm, setAddForm] = useState<AreaForm>(emptyForm);
  const [drafts, setDrafts] = useState<Record<number, AreaForm>>({});
  const [dupFrom, setDupFrom] = useState("");
  const [dupTo, setDupTo] = useState("");
  const [csv, setCsv] = useState("");
  const [importErrors, setImportErrors] = useState<{ line: number; message: string }[]>([]);

  const load = useCallback(() => {
    fetchJson("/api/admin/shipping/areas")
      .then((b) => { setAreas(b.areas); setDrafts({}); })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const activeCount = (areas ?? []).filter((a) => a.active).length;
  const warnings = useMemo(
    () => areaCoverageWarnings(areas ?? [], ALL_NEPAL_DISTRICTS), [areas]);
  const districtsWithAreas = useMemo(
    () => [...new Set((areas ?? []).map((a) => a.district))].sort(), [areas]);
  const shown = (areas ?? []).filter((a) =>
    `${a.district} ${a.areaName} ${a.zoneName}`.toLowerCase()
      .includes(search.trim().toLowerCase()));
  const grouped = useMemo(() => {
    const map = new Map<string, DeliveryArea[]>();
    for (const a of shown) {
      const list = map.get(a.district) ?? [];
      list.push(a);
      map.set(a.district, list);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [shown]);

  async function run(fn: () => Promise<string>) {
    setMsg("");
    try { setMsg(await fn()); load(); }
    catch (err: any) {
      setMsg(err instanceof Error ? err.message : "Could not save.");
      if (Array.isArray(err?.errors)) setImportErrors(err.errors);
    }
  }

  async function addArea(e: FormEvent) {
    e.preventDefault();
    await run(async () => {
      await sendJson("POST", "/api/admin/shipping/areas", bodyFromForm(addForm));
      setAddForm({ ...emptyForm, district: addForm.district });
      return addForm.active
        ? "Area added and active — checkout now requires an area; districts with no active area are refused."
        : "Area added (inactive — checkout unchanged).";
    });
  }

  return (
    <div className="space-y-6">
      <Card title="How per-location delivery works">
        <p className="text-sm text-charcoal/70">
          Each district + area has its own fee, free-delivery threshold,
          minimum order, ETA and Cash on Delivery flag.{" "}
          {activeCount === 0 ? (
            <strong>
              No area is active yet, so checkout keeps the legacy flow:
              any district, delivery charge confirmed by phone. The moment
              you activate the first area, customers must pick an area and
              districts with no active area are refused — add every area
              you serve before activating.
            </strong>
          ) : (
            <strong>
              {activeCount} active area(s): checkout requires an area
              selection and refuses districts with no active area.
            </strong>
          )}{" "}
          Public list: <a className="font-semibold text-primary-dark underline" href="/delivery">/delivery</a>.
          Zones remain a grouping label only.
        </p>
        {areas !== null && (warnings.inactiveOnly.length > 0 || warnings.unserved.length > 0 || warnings.zeroFee.length > 0) && (
          <div role="alert" className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            {warnings.inactiveOnly.length > 0 && (
              <p className="font-semibold">
                Warning: {warnings.inactiveOnly.join(", ")} ha
                {warnings.inactiveOnly.length === 1 ? "s" : "ve"} areas but
                none active — orders there are refused while any area is active.
              </p>
            )}
            {warnings.zeroFee.length > 0 && (
              <p className="mt-1 font-semibold">
                Active areas with a Rs. 0 fee (free delivery): {warnings.zeroFee.join(", ")}
              </p>
            )}
            {warnings.unserved.length > 0 && (
              <details className="mt-1">
                <summary className="cursor-pointer font-semibold">
                  {warnings.unserved.length} district(s) have no delivery area
                  {activeCount > 0 ? " (unserved — refused at checkout)" : ""}
                </summary>
                <p className="mt-1">{warnings.unserved.join(", ")}</p>
              </details>
            )}
          </div>
        )}
        {msg && <p role="status" className="mt-3 text-sm font-semibold text-primary-dark">{msg}</p>}
        {error && areas === null && (
          <p role="alert" className="mt-3 text-sm font-semibold text-primary-dark">{error}</p>
        )}
      </Card>

      <Card title="Delivery areas by district">
        <div className="mb-4">
          <label className="text-sm font-semibold">Search
            <input aria-label="Search delivery areas"
              className={`${inputClass} mt-1.5`} value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="District, area or zone" />
          </label>
        </div>
        {areas === null ? <PanelSkeleton />
          : areas.length === 0 ? (
            <p className="text-charcoal/65">
              No delivery areas yet. Add the first one below, duplicate a
              rate card, or bulk-import — nothing is pre-filled.
            </p>
          ) : grouped.length === 0 ? (
            <p className="text-charcoal/65">No areas match “{search}”.</p>
          ) : grouped.map(([district, list]) => (
            <div key={district} className="mb-6">
              <h3 className="font-extrabold text-charcoal">
                {district}{" "}
                <Badge tone={list.some((a) => a.active) ? "green" : "amber"}>
                  {list.filter((a) => a.active).length}/{list.length} active
                </Badge>
              </h3>
              <ul className="mt-2 divide-y divide-line">
                {list.map((a) => {
                  const draft = drafts[a.id];
                  return (
                    <li key={a.id} className="py-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-bold">{a.areaName}{" "}
                            <Badge tone={a.active ? "green" : "neutral"}>
                              {a.active ? "Active" : "Inactive"}
                            </Badge>
                          </p>
                          <p className="text-sm text-charcoal/65">
                            {a.feePaisa === 0 ? "Free delivery" : formatNpr(a.feePaisa)}
                            {a.freeAbovePaisa !== null && ` · free over ${formatNpr(a.freeAbovePaisa)}`}
                            {a.minOrderPaisa !== null && ` · min order ${formatNpr(a.minOrderPaisa)}`}
                            {a.etaDays !== null && ` · ETA ${a.etaDays} day(s)`}
                            {` · COD ${a.codAllowed ? "allowed" : "not allowed"}`}
                            {a.zoneName && ` · zone: ${a.zoneName}`}
                          </p>
                        </div>
                        <button className={btnGhost} onClick={() =>
                          setDrafts((d) => ({ ...d, [a.id]: draft ? undefined as any : formFromArea(a) }))}>
                          {draft ? "Close" : "Edit"}
                        </button>
                        <button className={btnGhost} onClick={() => {
                          if (window.confirm(`Delete area "${a.areaName}, ${a.district}"?`))
                            run(async () => {
                              await sendJson("DELETE", `/api/admin/shipping/areas/${a.id}`);
                              return "Area deleted.";
                            });
                        }}>Delete</button>
                      </div>
                      {draft && (
                        <form className="mt-4 space-y-4" noValidate
                          onSubmit={(e) => {
                            e.preventDefault();
                            run(async () => {
                              await sendJson("PATCH",
                                `/api/admin/shipping/areas/${a.id}`,
                                { ...bodyFromForm(draft), zoneId: a.zoneId });
                              return `Saved ${draft.areaName}, ${draft.district}.`;
                            });
                          }}>
                          <AreaFields form={draft} prefix={`area-${a.id}`}
                            set={(f) => setDrafts((d) => ({ ...d, [a.id]: f }))} />
                          <button type="submit" className={btnPrimary}>Save area</button>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
      </Card>

      <Card title="Add delivery area">
        <form onSubmit={addArea} className="space-y-4" noValidate>
          <AreaFields form={addForm} set={setAddForm} prefix="add-area" />
          <button type="submit" className={btnPrimary}>Add area</button>
        </form>
      </Card>

      <Card title="Duplicate rate card to another district">
        <p className="text-sm text-charcoal/70">
          Copies every area (fee, free-over, minimum, ETA, COD, active flag)
          from one district to another you choose. Areas that already exist
          in the target district are skipped and counted — never overwritten.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field label="Copy from district" htmlFor="dup-from">
            <select id="dup-from" className={inputClass} value={dupFrom}
              onChange={(e) => setDupFrom(e.target.value)}>
              <option value="" disabled>Select district</option>
              {districtsWithAreas.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </Field>
          <Field label="Copy to district" htmlFor="dup-to">
            <DistrictSelect id="dup-to" label="Copy to district"
              value={dupTo} onChange={setDupTo} />
          </Field>
          <div className="self-end">
            <button type="button" className={btnPrimary}
              disabled={!dupFrom || !dupTo}
              onClick={() => run(async () => {
                const r = await sendJson("POST",
                  "/api/admin/shipping/areas/duplicate",
                  { fromDistrict: dupFrom, toDistrict: dupTo });
                return `Copied ${r.fromDistrict} → ${r.toDistrict}: ${r.created} area(s) created, ${r.skipped} skipped (already existed).`;
              })}>
              Duplicate rate card
            </button>
          </div>
        </div>
      </Card>

      <Card title="Bulk paste / CSV import">
        <p className="text-sm text-charcoal/70">
          One area per line:{" "}
          <code>district,area,fee[,free_above,min_order,eta_days,cod]</code>{" "}
          — money in NPR, blank optional = none, cod = yes/no (blank = yes).
          A header row starting with “district” is skipped. Imported areas
          are active. <strong>If any line is invalid, nothing is imported</strong>{" "}
          and every line error is listed; areas that already exist are
          skipped and counted.
        </p>
        <label className="mt-4 block text-sm font-semibold">
          Area lines
          <textarea aria-label="Bulk delivery area lines" rows={8}
            className={`${inputClass} mt-1.5 font-mono text-xs`} value={csv}
            onChange={(e) => setCsv(e.target.value)}
            placeholder={"district,area,fee,free_above,min_order,eta_days,cod\n<district>,<area name>,<fee NPR>,<free-over NPR>,,<eta days>,yes"} />
        </label>
        {importErrors.length > 0 && (
          <ul role="alert" className="mt-3 space-y-1 text-sm font-medium text-primary-dark">
            {importErrors.map((e, i) => (
              <li key={i}>Line {e.line}: {e.message}</li>
            ))}
          </ul>
        )}
        <button type="button" className={`${btnPrimary} mt-4`}
          disabled={!csv.trim()}
          onClick={() => {
            setImportErrors([]);
            run(async () => {
              const r = await sendJson("POST",
                "/api/admin/shipping/areas/import", { csv });
              setCsv("");
              return `Import done: ${r.created} area(s) created, ${r.skipped} skipped (already existed).`;
            });
          }}>
          Import areas
        </button>
      </Card>
    </div>
  );
}
