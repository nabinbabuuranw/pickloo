"use client";

import Link from "next/link";
import { maxQuantityForStock } from "@/lib/stock";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatNpr } from "@/lib/money";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MOTION, motionTransition } from "@/lib/motion";
import { MoneyValue } from "@/components/motion/money-value";
import { LoadingLoop } from "@/components/loading-loop";
import { CopyButton } from "@/components/copy-button";
import { PRODUCTS } from "@/lib/products";
import {
  NEPAL_PROVINCES,
  PAYMENT_METHODS,
  checkoutSchema,
  fieldErrors,
  normaliseNepalMobile,
  type CheckoutInput,
} from "@/lib/validation";
import { useStore } from "@/components/store-provider";
import { useDemo } from "@/components/demo-provider";
import { calculateOrderTotals, createDemoOrder, type DemoOrder } from "@/lib/demo-db";
import { useBackend } from "@/components/use-backend";
import {
  canCreateDemoOrder, checkoutMode, checkoutSubmitLabel,
} from "@/lib/backend-state";
import {
  cartPreorderSummary, formatPreorderDate, preorderCodError,
  PREORDER_MAX_QUANTITY,
} from "@/lib/preorder";
import type { RealOrder } from "@/lib/orders-shared";
import { EmptyState, Field, PageShell, PendingNotice, inputClass } from "@/components/ui";
import { SITE } from "@/lib/site";
import {
  DELIVERY_CONFIG, deliveryConfigured, resolveAreaDelivery, servedDistricts,
  type DeliveryArea,
} from "@/lib/delivery";
import {
  NEPAL_PROVINCE_DISTRICTS, NEPAL_PROVINCES_LIST,
} from "@/lib/nepal-districts";
import { DeliveryPromise } from "@/components/delivery-promise";
import { SkeletonCheckout } from "@/components/skeleton";
import { useCouponValidation } from "@/components/use-coupon-validation";
import {
  CHECKOUT_DRAFT_KEY, EMPTY_CHECKOUT_DRAFT, checkoutDraftErrors,
  checkoutMissingLabels, isEmptyCheckoutDraft, parseCheckoutDraft,
  serializeCheckoutDraft, storagePersists, type CheckoutDraft,
} from "@/lib/checkout-draft";
import { CheckoutAuthStep } from "@/components/checkout-auth-step";
import type { CheckoutEvent } from "@/lib/checkout-events";

export default function CheckoutPage() {
  const { lines, subtotalPaisa, hydrated, couponCode, setCouponCode, clearCart, stockById } = useStore();
  const { db, update } = useDemo();
  const backend = useBackend();
  // Production NEVER creates a demo order. Unknown (health check
  // failed) is blocked, not demo; warming still orders for real.
  const isProduction = process.env.NODE_ENV === "production";
  const mode = checkoutMode({ status: backend.status, isProduction });
  const real = mode === "real";
  const demo = mode === "demo";
  const [couponInput, setCouponInput] = useState(couponCode);
  const [createdOrder, setCreatedOrder] = useState<DemoOrder | RealOrder | null>(null);
  const [claimCode, setClaimCode] = useState("");
  const [authStep, setAuthStep] = useState(false);
  const [authExpired, setAuthExpired] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [signedEmail, setSignedEmail] = useState("");
  const [storageBlocked, setStorageBlocked] = useState(false);
  const [resumeNotice, setResumeNotice] = useState("");
  const attemptId = useRef("");
  const authShownRef = useRef(false);
  const authDoneRef = useRef(false);
  const [placing, setPlacing] = useState(false);
  // Checkmark only after the server confirms a real order exists.
  const [succeeded, setSucceeded] = useState(false);
  const reducedMotion = useReducedMotion();
  const idempotencyKey = useRef("");
  function getIdempotencyKey(): string {
    if (idempotencyKey.current) return idempotencyKey.current;
    try {
      const saved = window.sessionStorage.getItem("pickloo-checkout-idem-v1");
      if (saved) { idempotencyKey.current = saved; return saved; }
    } catch { /* storage blocked: in-memory key still dedupes retries */ }
    const key = typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    idempotencyKey.current = key;
    try { window.sessionStorage.setItem("pickloo-checkout-idem-v1", key); } catch { /* ignore */ }
    return key;
  }
  function sendCheckoutEvent(event: CheckoutEvent, beacon = false) {
    try {
      if (!attemptId.current) {
        attemptId.current = window.sessionStorage.getItem("pickloo-checkout-attempt-v1") ?? "";
        if (!attemptId.current) {
          attemptId.current = crypto.randomUUID();
          window.sessionStorage.setItem("pickloo-checkout-attempt-v1", attemptId.current);
        }
      }
      const body = JSON.stringify({
        attemptId: attemptId.current, event,
        paymentMethod: draft.paymentMethod,
        itemCount: lines.reduce((n, l) => n + l.quantity, 0),
        subtotalPaisa: subtotalPaisa,
      });
      if (beacon && navigator.sendBeacon)
        navigator.sendBeacon("/api/checkout/events", new Blob([body], { type: "application/json" }));
      else
        void fetch("/api/checkout/events", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => undefined);
    } catch { /* funnel never breaks checkout */ }
  }
  const [orderError, setOrderError] = useState("");
  const [areaError, setAreaError] = useState("");
  const [submitted, setSubmitted] = useState<CheckoutInput | null>(null);
  // Delivery-details draft: restored from localStorage on mount, saved on
  // every change, cleared on a confirmed order (clearCheckoutDraft).
  const [draft, setDraft] = useState<CheckoutDraft>({ ...EMPTY_CHECKOUT_DRAFT });
  const [draftRestored, setDraftRestored] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  useEffect(() => {
    try {
      if (!storagePersists(window.localStorage)) setStorageBlocked(true);
      setDraft(parseCheckoutDraft(window.localStorage.getItem(CHECKOUT_DRAFT_KEY)));
    } catch { setStorageBlocked(true); }
    setDraftRestored(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key !== CHECKOUT_DRAFT_KEY) return;
      setDraft((d) => (isEmptyCheckoutDraft(d) ? parseCheckoutDraft(e.newValue) : d));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  useEffect(() => {
    if (!draftRestored) return;
    try {
      if (isEmptyCheckoutDraft(draft))
        window.localStorage.removeItem(CHECKOUT_DRAFT_KEY);
      else
        window.localStorage.setItem(CHECKOUT_DRAFT_KEY, serializeCheckoutDraft(draft));
    } catch { /* blocked storage: draft simply does not persist */ }
  }, [draft, draftRestored]);
  useEffect(() => {
    if (!draftRestored) return;
    // Signed-in prefill (name/email/verified phone) into EMPTY fields only;
    // never overwrite the draft or what the buyer typed. signedIn only
    // decides whether the auth step can be skipped — server enforces.
    fetch("/api/me/role").then((r) => r.json()).then((me) => {
      setSignedIn(Boolean(me?.signedIn));
      setSignedEmail(me?.email ?? "");
      if (!me?.signedIn) return;
      setDraft((d) => ({
        ...d,
        fullName: d.fullName || me.name || "",
        email: d.email || me.email || "",
        phone: d.phone || me.phone || "",
      }));
    }).catch(() => setSignedIn(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftRestored]);
  function updateDraft<K extends keyof CheckoutDraft>(field: K, value: CheckoutDraft[K]) {
    setDraft((d) => ({ ...d, [field]: value }));
  }
  function blurField(field: string) {
    setTouched((t) => ({ ...t, [field]: true }));
  }
  function clearCheckoutDraft() {
    try { window.localStorage.removeItem(CHECKOUT_DRAFT_KEY); } catch { /* ignore */ }
    setDraft({ ...EMPTY_CHECKOUT_DRAFT });
    setTouched({});
    setSubmitAttempted(false);
    setAreaError("");
  }
  // Same-schema client validation (server re-checks on POST). Errors show
  // on blur / after a submit attempt; the missing line always explains a
  // disabled submit. Delivery area is excluded on purpose (see below).
  const draftErrors = checkoutDraftErrors(draft);
  const missingLabels = checkoutMissingLabels(draft);
  const formInvalid = missingLabels.length > 0;
  const errors: Record<string, string> = {};
  for (const [field, message] of Object.entries(draftErrors))
    if (touched[field] || submitAttempted) errors[field] = message;
  if (areaError) errors.deliveryArea = areaError;
  // Per-location delivery areas (real mode, Prompt 15): only
  // gate/charge once the owner activates an area in /admin/shipping;
  // while none is active, the legacy phone-confirmed flow applies.
  const [dbAreas, setDbAreas] = useState<DeliveryArea[]>([]);
  const [areasConfigured, setAreasConfigured] = useState(false);
  const [areasLoaded, setAreasLoaded] = useState(false);
  const district = draft.district;
  const areaId = draft.deliveryAreaId;
  const setDistrict = (value: string) => updateDraft("district", value);
  const setAreaId = (value: number | null) => updateDraft("deliveryAreaId", value);
  const [gateways, setGateways] = useState<string[]>([]);
  const payMethod = draft.paymentMethod;
  const setPayMethod = (value: string) => updateDraft("paymentMethod", value);
  const preorderSummary = cartPreorderSummary(lines);
  const hasPreorder = preorderSummary.hasPreorder;
  // Pre-orders are COD only (server enforces too): snap back to COD
  // if a pre-order line is in the cart.
  useEffect(() => {
    if (hasPreorder && payMethod !== "cod") setPayMethod("cod");
  }, [hasPreorder, payMethod]);
  const [qr, setQr] = useState<{ attemptId: string; qrData: string } | null>(null);
  useEffect(() => {
    if (!real) return;
    fetch("/api/payments/methods").then((r) => r.json())
      .then((b) => setGateways(b.gateways ?? [])).catch(() => {});
  }, [real]);
  useEffect(() => {
    if (!real) return;
    fetch("/api/delivery-areas").then((r) => r.json()).then((b) => {
      setAreasConfigured(Boolean(b.configured));
      setDbAreas(b.areas ?? []);
    }).catch(() => {}).finally(() => setAreasLoaded(true));
  }, [real]);
  const areasActive = real && areasConfigured;
  const servedDbDistricts = [...new Set(dbAreas.map((a) => a.district))].sort();
  const districtAreas = dbAreas.filter((a) => a.district === district);
  const selectedArea = dbAreas.find((a) => a.id === areaId) ?? null;
  // A restored area id that no longer exists (or belongs to another
  // district) is dropped once areas load — never silently charged for.
  useEffect(() => {
    if (!areasConfigured || areaId === null || dbAreas.length === 0) return;
    const area = dbAreas.find((a) => a.id === areaId);
    if (!area || (district && area.district !== district)) setAreaId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areasConfigured, dbAreas, areaId, district]);

  // Coupon: code lives in the shared store (same code in cart + checkout).
  // Real backend validates via POST /api/coupons/validate (server priceOrder)
  // and only a valid code is stored, with its discount shown; demo prices
  // the demo seed coupon locally. Display totals must never use the demo
  // seed coupon on the real backend (DEMO10 leak).
  const couponValidation = useCouponValidation({
    enabled: !demo, couponCode, setCouponCode, lines,
  });
  useEffect(() => { setCouponInput(couponCode); }, [couponCode]);
  const coupon = !demo
    ? undefined
    : db.coupons.find((c) => c.code === couponCode.trim().toUpperCase() && couponCode.trim() !== "");
  const totals = calculateOrderTotals(lines.map((l) => ({ ...l, categoryId: l.category ?? PRODUCTS.find((p) => p.id === l.productId)?.category })), coupon, null, { customerId: db.profile.id, usages: db.couponUsages });
  const discountPaisa = demo ? totals.discountPaisa : couponValidation.discountPaisa;
  const effectiveSubtotalPaisa = Math.max(0, subtotalPaisa - discountPaisa);
  function applyCoupon() { couponValidation.applyCoupon(couponInput); }
  function removeCoupon() {
    couponValidation.removeCoupon();
    setCouponInput("");
    setOrderError("");
  }
  const deliveryPreview = areasActive && district
    ? resolveAreaDelivery({
        district, areaId,
        // Free-delivery threshold is evaluated after coupon discount,
        // matching priceOrderWithDelivery on the server.
        subtotalPaisa: effectiveSubtotalPaisa,
        paymentMethod: payMethod, areas: dbAreas,
        supportPhone: SITE.phoneDisplay,
      })
    : null;
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await validateAndPlace();
  }
  async function validateAndPlace(opts: { resume?: boolean; retry401?: number } = {}) {
    setSubmitAttempted(true);
    const data = {
      fullName: draft.fullName,
      phone: draft.phone,
      email: draft.email,
      province: draft.province,
      district: draft.district,
      municipality: draft.municipality,
      ward: draft.ward,
      city: draft.municipality,
      locality: draft.locality,
      address: draft.address,
      deliveryInstructions: draft.deliveryInstructions,
      paymentMethod: draft.paymentMethod,
    };
    // Same schema the server re-checks; submit is disabled while this
    // fails, so reaching here invalid means a race — show + focus it.
    const result = checkoutSchema.safeParse(data);
    if (!result.success) {
      const errs = fieldErrors(result.error);
      setSubmitted(null);
      const firstField = Object.keys(errs)[0];
      if (firstField) {
        document.getElementById(firstField)?.scrollIntoView({ block: "center", behavior: "smooth" });
        document.getElementById(firstField)?.focus({ preventScroll: true });
      }
      return;
    }
    setAreaError("");
    setOrderError("");
    if (backend.loading || backend.status === "unknown") {
      setOrderError("Still checking whether ordering is available — please wait a moment and try again. No order was placed.");
      backend.refresh();
      return;
    }
    if (mode === "blocked") {
      setOrderError(`Ordering is temporarily unavailable — please order on WhatsApp ${SITE.phoneDisplay}. No order was placed.`);
      return;
    }
    if (areasActive && !areaId) {
      // Once areas are configured an area is required; a district with
      // no active area is unserved and cannot order online.
      setAreaError(district && districtAreas.length === 0
        ? `We do not deliver to ${district} yet. Call or message ${SITE.phoneDisplay} and we will arrange it.`
        : "Please select your delivery area.");
      document.getElementById("deliveryArea")?.scrollIntoView({ block: "center", behavior: "smooth" });
      document.getElementById("deliveryArea")?.focus({ preventScroll: true });
      return;
    }
    if (areasActive && deliveryPreview?.error) {
      setOrderError(deliveryPreview.error);
      document.getElementById("deliveryArea")?.scrollIntoView({ block: "center", behavior: "smooth" });
      document.getElementById("deliveryArea")?.focus({ preventScroll: true });
      return;
    }
    const lineCap = (l: (typeof lines)[number]) =>
      l.isPreorder ? PREORDER_MAX_QUANTITY : maxQuantityForStock(stockById[l.productId]);
    const overLines = lines.filter((l) => l.quantity > lineCap(l));
    if (real && overLines.length) {
      setOrderError(`Please reduce quantity: ${overLines.map((l) => `${l.name} (max ${lineCap(l)})`).join(", ")}. Quantities were not changed for you.`);
      return;
    }
    const codError = preorderCodError(hasPreorder, result.data.paymentMethod);
    if (real && codError) {
      setOrderError(codError);
      return;
    }
    if (backend.dbDegraded) {
      setOrderError(`Ordering is temporarily unavailable — please order on WhatsApp ${SITE.phoneDisplay}. No order was placed.`);
      return;
    }
    if (real) {
      sendCheckoutEvent("details_valid");
      // Sign-in AFTER details, before creation. Known signed-out shows the
      // inline step without a wasted POST; unknown tries and lets 401 decide.
      if (signedIn === false && !opts.resume) {
        authShownRef.current = true;
        sendCheckoutEvent("auth_shown");
        setAuthExpired(false);
        setAuthStep(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      // REAL order: server re-prices from the catalogue and stores in Postgres.
      setPlacing(true);
      setSucceeded(false);
      try {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customer: result.data,
            items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
            couponCode,
            idempotencyKey: getIdempotencyKey(),
            deliveryAreaId: areasActive ? areaId : null,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (data.code === "LOGIN_REQUIRED") {
            setPlacing(false);
            if (opts.resume && (opts.retry401 ?? 0) < 2) {
              await new Promise((r) => setTimeout(r, 400));
              return validateAndPlace({ resume: true, retry401: (opts.retry401 ?? 0) + 1 });
            }
            authShownRef.current = true;
            sendCheckoutEvent("auth_shown");
            setAuthExpired(signedIn === true || Boolean(opts.resume));
            setSignedIn(false);
            setAuthStep(true);
            setResumeNotice(opts.resume ? "Signed in. Tap Place order to finish." : "");
            if (opts.resume) setAuthStep(false);
            setOrderError(opts.resume ? "Signed in. Tap Place order to finish." : "");
            window.scrollTo({ top: 0, behavior: "smooth" });
            return;
          }
          const lineNote = Array.isArray(data.lines) && data.lines.length
            ? ` Reduce: ${data.lines.map((l: { name: string; cap: number }) => `${l.name} to ${l.cap}`).join(", ")}.`
            : "";
          setOrderError((data.error ?? "Could not place the order. Please try again or call us.") + lineNote);
          return;
        }
        if (data.claimCode) setClaimCode(String(data.claimCode));
        authDoneRef.current = true;
        sendCheckoutEvent("order_created");
        try {
          window.sessionStorage.setItem("pickloo-just-ordered", "1");
          window.sessionStorage.removeItem("pickloo-checkout-idem-v1");
          window.sessionStorage.removeItem("pickloo-checkout-resume-once");
        } catch { /* ignore */ }
        idempotencyKey.current = "";
        if (data.payment) {
          const pay = data.payment;
          clearCart(); removeCoupon(); clearCheckoutDraft();
          if (pay.type === "redirect" && pay.url) { window.location.href = pay.url; return; }
          if (pay.type === "form" && pay.action) {
            const form = document.createElement("form");
            form.method = "POST"; form.action = pay.action;
            for (const [k, v] of Object.entries(pay.fields ?? {})) {
              const input = document.createElement("input");
              input.type = "hidden"; input.name = k; input.value = String(v);
              form.appendChild(input);
            }
            document.body.appendChild(form); form.submit(); return;
          }
          if (pay.type === "qr") {
            setSucceeded(true);
            await new Promise((r) => setTimeout(r, reducedMotion ? 350 : 950));
            setQr({ attemptId: pay.attemptId, qrData: pay.qrData ?? "" });
            setCreatedOrder(data.order as RealOrder);
            setSubmitted(result.data);
            return;
          }
        }
        if (data.paymentError) {
          setOrderError(data.paymentError);
        } else {
          // Real order confirmed by the server: draw the check in the
          // button, then show the confirmation. Cart clears only after,
          // so the empty-cart state can never flash in between.
          setSucceeded(true);
          await new Promise((r) => setTimeout(r, reducedMotion ? 350 : 950));
        }
        setCreatedOrder(data.order as RealOrder);
        setSubmitted(result.data);
        clearCart();
        removeCoupon(); clearCheckoutDraft();
      } catch {
        setOrderError("We could not confirm your order. Tap Retry. If it already went through, you will see the same order, not a second one.");
      } finally {
        setPlacing(false);
      }
      return;
    }
    // DEMO fallback: ONLY outside production and only when the
    // server definitively reports no database. Unknown/warming/down
    // and production can never reach this branch.
    if (!canCreateDemoOrder({ status: backend.status, isProduction })) {
      setOrderError(`Ordering is temporarily unavailable — please order on WhatsApp ${SITE.phoneDisplay}. No order was placed.`);
      return;
    }
    let created: DemoOrder | null = null;
    update((d) => {
      const result2 = createDemoOrder(d, result.data,
        lines.map((l) => ({ productId: l.productId, name: l.name, weightGrams: l.weightGrams,
          unitPricePaisa: l.unitPricePaisa, quantity: l.quantity })), couponCode);
      created = result2.order;
      return result2.db;
    });
    setCreatedOrder(created);
    setSubmitted(result.data);
    clearCart();
    removeCoupon(); clearCheckoutDraft();
  }


  // Resume after inline sign-in: ?resume=1 stripped immediately, one-shot
  // guard, auto-submit exactly once when draft+cart+areas are ready.
  const [resumeWanted, setResumeWanted] = useState(false);
  const resumeFired = useRef(false);
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get("resume") === "1") {
        url.searchParams.delete("resume");
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
        if (!window.sessionStorage.getItem("pickloo-checkout-resume-once")
            && !window.sessionStorage.getItem("pickloo-just-ordered")) {
          window.sessionStorage.setItem("pickloo-checkout-resume-once", "1");
          setResumeWanted(true);
        }
      }
    } catch { /* ignore */ }
    const onHide = () => {
      if (authShownRef.current && !authDoneRef.current)
        sendCheckoutEvent("auth_abandoned", true);
    };
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!resumeWanted || resumeFired.current) return;
    if (!draftRestored || !hydrated || backend.loading || backend.status === "unknown") return;
    if (real && !areasLoaded) return;
    if (lines.length === 0 || isEmptyCheckoutDraft(draft) || formInvalid) {
      setResumeWanted(false);
      return;
    }
    resumeFired.current = true;
    authDoneRef.current = true;
    sendCheckoutEvent("auth_done");
    setResumeNotice(signedEmail ? `Signed in as ${signedEmail}. Placing your order…` : "Signed in. Placing your order…");
    void validateAndPlace({ resume: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeWanted, draftRestored, hydrated, backend.loading, backend.status, real, areasLoaded, lines.length, formInvalid]);

  // While ordering status is unknown (health check pending/failed) or the
  // cart has not hydrated, show the shaped checkout skeleton instead of a
  // form whose mode (real/demo/blocked) is not known yet. The status
  // banner + Retry above it stay visible and reachable.
  const statusUnknown = !submitted
    && (!hydrated || backend.loading || backend.status === "unknown");

  if (hydrated && lines.length === 0 && !submitted) {
    return (
      <PageShell title="Checkout" revealHeader={false}>
        <EmptyState
          title="Your cart is empty"
          message="Add a product before checking out."
          actionHref="/shop"
          actionLabel="Browse Products"
        />
      </PageShell>
    );
  }

  return (
    <PageShell title="Checkout" revealHeader={false} intro={real
      ? "Pay cash on delivery, or online where available. Delivery charge depends on your area — see Delivery Areas & Fees."
      : demo
        ? "Demo checkout — creates a labelled DEMO order locally. Orders not live, database setup pending."
        : "Checking whether ordering is available…"}>
      {(backend.loading || backend.status === "unknown") && (
      <div role="status" className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <p className="font-semibold">Checking whether ordering is available…</p>
        <p className="mt-1">This can take a few seconds while our store wakes up. Your cart is saved.</p>
        <button type="button" onClick={() => backend.refresh()}
          className="mt-3 rounded-full border border-amber-700 px-4 py-1.5 font-semibold hover:bg-amber-100">
          Retry
        </button>
      </div>
      )}
      {backend.status === "warming" && (
      <div role="status" className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <p className="font-semibold">Our store is waking up — ordering works, it may just take a few extra seconds.</p>
      </div>
      )}
      {(backend.dbDegraded || (mode === "blocked" && !backend.loading && backend.status !== "unknown")) && (
      <div role="alert" className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <p className="font-semibold">Ordering is temporarily unavailable right now.</p>
        <p className="mt-1">Please order on WhatsApp{" "}
          <a className="font-semibold underline" href={SITE.whatsappHref} target="_blank" rel="noreferrer">{SITE.phoneDisplay}</a>{" "}
          or call <a className="font-semibold underline" href={SITE.phoneHref}>{SITE.phoneDisplay}</a>.</p>
        <button type="button" onClick={() => backend.refresh()}
          className="mt-3 rounded-full border border-amber-700 px-4 py-1.5 font-semibold hover:bg-amber-100">
          Retry
        </button>
      </div>
      )}
      {demo && (
      <div className="mb-6">
        <PendingNotice>
          <strong>Demo checkout.</strong> Submitting creates a <strong>DEMO order in this
          browser only</strong> (visible in customer/admin dashboards + track-order) — it does
          <strong> not</strong> place a real order or take payment. Real checkout arrives once
          the database is connected.
        </PendingNotice>
      </div>
      )}

      {!submitted && storageBlocked && (
        <p role="status" className="mb-6 rounded-2xl border border-line bg-white p-4 text-sm text-charcoal/70">
          This browser is not saving your details. If you leave this page you will need to type them again.
        </p>
      )}
      {!submitted && resumeNotice && (
        <p role="status" className="mb-6 rounded-2xl border border-line bg-white p-4 text-sm font-semibold">{resumeNotice}</p>
      )}
      {!submitted && preorderSummary.copy && (
        <div role="status" className="mb-6 rounded-2xl border border-secondary-dark/30 bg-secondary-soft p-4 text-sm text-secondary-dark">
          <p className="font-semibold">{preorderSummary.mixed ? "Mixed cart: in-stock + pre-order jars" : "Pre-order"}</p>
          <p className="mt-1">{preorderSummary.copy}</p>
        </div>
      )}

      {submitted ? (
        <section className="motion-fade-rise bg-white rounded-[2rem] border border-line shadow-card p-8" aria-labelledby="demo-summary-heading">
          <h2 id="demo-summary-heading" className="text-2xl font-extrabold text-charcoal">
            {real ? "Order placed — dhanyabad!" : "Demo order created — orders not live"}
          </h2>
          <p className="mt-2 text-charcoal/70">
            {real && qr ? (
              <>Scan the Fonepay QR below with your banking app, then tap
              “I have paid — check”. Your order is confirmed only after we
              verify the payment with Fonepay.</>
            ) : real && submitted.paymentMethod !== "cod" ? (
              <>Your order is placed and payment is being verified with the
              provider. If payment did not complete, use Track Order to retry.
              We will call{" "}</>
            ) : real ? (
              <>Your Cash on Delivery order is confirmed. We will call{" "}
              <strong>{normaliseNepalMobile(submitted.phone)}</strong> to confirm delivery
              details and the delivery charge. Track it any time with your order ID and phone number.</>
            ) : (
              <>A clearly-labelled <strong>demo order</strong> was saved in this browser only.
              No real order was placed and no payment was taken. It now appears in
              Account → Orders, Admin → Orders, and Track Order (demo ID below).</>
            )}
          </p>
          {createdOrder && (
            <div className="mt-4 space-y-2">
              <p className="text-lg">{real ? "Order ID" : "Demo order ID"}: <strong className="font-mono text-primary-dark">{createdOrder.id}</strong>{" "}
                <CopyButton value={createdOrder.id} label="Copy ID" /></p>
              {real && claimCode && !(createdOrder as RealOrder).clerkUserId && (
                <div className="rounded-2xl border border-line bg-warm p-4">
                  <p>Claim code: <strong className="font-mono text-lg tracking-widest">{claimCode}</strong>{" "}
                    <CopyButton value={claimCode} label="Copy code" /></p>
                  <p className="mt-1 text-sm text-charcoal/70">Keep this code. With your order ID and phone number it lets you put this order in an account later, so you can find it again.</p>
                  <Link href="/account/orders" className="mt-2 inline-block text-sm font-semibold text-primary-dark underline">Add it to my account</Link>
                </div>
              )}
              {real && (createdOrder as RealOrder).clerkUserId && (
                <p className="text-sm text-charcoal/70">
                  Saved to your account — find it any time in{" "}
                  <Link href="/account/orders" className="font-semibold text-primary-dark underline">Account → Orders</Link>.
                </p>
              )}
            </div>
          )}
          <dl className="mt-6 grid gap-3 sm:grid-cols-2 text-sm">
            <div><dt className="text-charcoal/65">Name</dt><dd className="font-semibold">{submitted.fullName}</dd></div>
            <div><dt className="text-charcoal/65">Phone</dt><dd className="font-semibold">{normaliseNepalMobile(submitted.phone)}</dd></div>
            {submitted.email && (
              <div><dt className="text-charcoal/65">Email</dt><dd className="font-semibold">{submitted.email}</dd></div>
            )}
            <div>
              <dt className="text-charcoal/65">Delivery address</dt>
              <dd className="font-semibold">
                {submitted.address}, {submitted.locality}, {submitted.municipality}
                {submitted.ward ? ` Ward ${submitted.ward}` : ""}, {submitted.district}, {submitted.province}
              </dd>
            </div>
            <div>
              <dt className="text-charcoal/65">Payment method (selected)</dt>
              <dd className="font-semibold">
                {PAYMENT_METHODS.find((m) => m.id === submitted.paymentMethod)?.label}
              </dd>
            </div>
          </dl>
          <ul className="mt-6 divide-y divide-charcoal/10 border-y border-line text-sm">
            {(createdOrder?.items ?? lines).map((line) => (
              <li key={line.productId} className="py-3 flex justify-between">
                <span>{line.name} {line.weightGrams} gm × {line.quantity}
                  {(line as RealOrder["items"][number]).isPreorder && (
                    <span className="ml-2 rounded-full bg-secondary-dark px-2 py-0.5 text-[11px] font-bold text-white">Pre-order</span>
                  )}
                </span>
                <span className="font-semibold">{formatNpr(line.unitPricePaisa * line.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd className="font-semibold">{formatNpr(createdOrder?.subtotalPaisa ?? subtotalPaisa)}</dd></div>
            {(createdOrder?.discountPaisa ?? 0) > 0 && (
              <div className="flex justify-between"><dt>Coupon {createdOrder?.couponCode}</dt><dd>−{formatNpr(createdOrder?.discountPaisa ?? 0)}</dd></div>)}
            <div className="flex justify-between"><dt>Delivery charge{
              (createdOrder as RealOrder | null)?.deliveryAreaName
                ? ` (${(createdOrder as RealOrder).deliveryAreaName})` : ""
            }</dt><dd>{
              (createdOrder as RealOrder | null)?.deliveryFeeStatus === "charged"
                ? formatNpr(createdOrder?.deliveryPaisa ?? 0)
                : (createdOrder as RealOrder | null)?.deliveryFeeStatus === "free"
                  ? "Free" : "Confirmed by phone"
            }</dd></div>
            <div className="flex justify-between text-base font-bold">
              <dt>{demo ? "Total (before delivery, demo)"
                : (createdOrder as RealOrder | null)?.deliveryFeeStatus === "charged"
                  ? "Total (incl. delivery)" : "Total (before delivery)"}</dt><dd className="text-primary-dark">{formatNpr(createdOrder?.totalPaisa ?? subtotalPaisa)}</dd>
            </div>
          </dl>
          {qr && (
            <div className="mt-6 rounded-2xl border border-line p-5 text-center">
              <p className="font-bold">Fonepay QR</p>
              <p className="mt-2 break-all text-xs text-charcoal/65">{qr.qrData}</p>
              <button type="button" className="mt-4 rounded-full bg-primary-dark text-white font-semibold px-6 py-2.5 text-sm"
                onClick={async () => {
                  const res = await fetch("/api/payments/status", { method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ attemptId: qr.attemptId, orderId: createdOrder?.id ?? "", phone: submitted?.phone ?? "" }) });
                  const b = await res.json().catch(() => ({}));
                  window.location.href = `/payment/result?state=${b.state === "paid" || b.state === "already_paid" ? "paid" : b.state === "pending" ? "pending" : "failed"}&order=${createdOrder?.id ?? ""}`;
                }}>
                I have paid — check
              </button>
            </div>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => { setSubmitted(null); setCreatedOrder(null); setQr(null); }}
              className="rounded-full border border-charcoal/25 font-semibold px-6 py-2.5 text-sm hover:border-primary-dark hover:text-primary-dark"
            >
              {real ? "Place Another Order" : "New Demo Checkout"}
            </button>
            <Link href="/shop" className="rounded-full bg-primary-dark text-white font-semibold px-6 py-2.5 text-sm hover:bg-primary-darker">
              Continue Shopping
            </Link>
          </div>
        </section>
      ) : statusUnknown ? (
        <SkeletonCheckout />
      ) : (
        <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2 bg-white rounded-[2rem] border border-line shadow-card p-6 sm:p-8 space-y-5">
            {authStep && real ? (
              <CheckoutAuthStep
                draft={draft}
                expired={authExpired}
                summaryLine={`${lines.reduce((n, l) => n + l.quantity, 0)} jar${lines.reduce((n, l) => n + l.quantity, 0) === 1 ? "" : "s"} · ${formatNpr(effectiveSubtotalPaisa + (deliveryPreview?.feePaisa ?? 0))} · ${payMethod === "cod" ? "Cash on Delivery" : payMethod}`}
                onEdit={() => setAuthStep(false)}
              />
            ) : (<>
            <h2 className="text-lg font-extrabold text-charcoal">Delivery Details</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Full name" htmlFor="fullName" error={errors.fullName}>
                <input id="fullName" name="fullName" autoComplete="name" required className={inputClass}
                  value={draft.fullName} onChange={(e) => updateDraft("fullName", e.target.value)}
                  onBlur={() => blurField("fullName")}
                  aria-invalid={Boolean(errors.fullName)} aria-describedby={errors.fullName ? "fullName-error" : undefined} />
              </Field>
              <Field label="Mobile number" htmlFor="phone" error={errors.phone} hint="Nepal mobile, e.g. 98XXXXXXXX">
                <input id="phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" required className={inputClass}
                  value={draft.phone} onChange={(e) => updateDraft("phone", e.target.value)}
                  onBlur={() => blurField("phone")}
                  aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "phone-error" : undefined} />
              </Field>
              <Field label="Email (optional)" htmlFor="email" error={errors.email}>
                <input id="email" name="email" type="email" autoComplete="email" className={inputClass}
                  value={draft.email} onChange={(e) => updateDraft("email", e.target.value)}
                  onBlur={() => blurField("email")}
                  aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} />
              </Field>
              <Field label="Province" htmlFor="province" error={errors.province}>
                <select id="province" name="province" required value={draft.province}
                  onChange={(e) => updateDraft("province", e.target.value)}
                  onBlur={() => blurField("province")} className={inputClass}
                  aria-invalid={Boolean(errors.province)} aria-describedby={errors.province ? "province-error" : undefined}>
                  <option value="" disabled>Select province</option>
                  {NEPAL_PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </Field>
              <Field label="District" htmlFor="district" error={errors.district}>
                {areasActive ? (
                  <select id="district" name="district" required value={district}
                    onChange={(e) => { setDistrict(e.target.value); setAreaId(null); setAreaError(""); }}
                    onBlur={() => blurField("district")}
                    className={inputClass}
                    aria-invalid={Boolean(errors.district)} aria-describedby={errors.district ? "district-error" : undefined}>
                    <option value="" disabled>Select your district</option>
                    {NEPAL_PROVINCES_LIST.map((province) => (
                      <optgroup key={province} label={province}>
                        {NEPAL_PROVINCE_DISTRICTS[province].map((d) => (
                          <option key={d} value={d}>
                            {d}{servedDbDistricts.includes(d) ? "" : " — not served yet"}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                ) : deliveryConfigured() ? (
                  <select id="district" name="district" required value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    onBlur={() => blurField("district")} className={inputClass}
                    aria-invalid={Boolean(errors.district)} aria-describedby={errors.district ? "district-error" : undefined}>
                    <option value="" disabled>Select district</option>
                    {servedDistricts().map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                ) : (
                  <input id="district" name="district" autoComplete="address-level2" required className={inputClass}
                    value={district} onChange={(e) => setDistrict(e.target.value)}
                    onBlur={() => blurField("district")}
                    aria-invalid={Boolean(errors.district)} aria-describedby={errors.district ? "district-error" : undefined} />
                )}
              </Field>
              {district ? <DeliveryPromise district={district} className="mt-2" /> : null}
              {areasActive && (
                <Field label="Delivery area (required)" htmlFor="deliveryArea" error={errors.deliveryArea}
                  hint={district && districtAreas.length > 0
                    ? "Fee for your area is shown in the order summary."
                    : undefined}>
                  <select id="deliveryArea" name="deliveryArea" required
                    value={areaId ?? ""} disabled={!district || districtAreas.length === 0}
                    onChange={(e) => { setAreaId(e.target.value ? Number(e.target.value) : null); setAreaError(""); }}
                    onBlur={() => blurField("deliveryArea")}
                    className={inputClass}
                    aria-invalid={Boolean(errors.deliveryArea)}
                    aria-describedby={errors.deliveryArea ? "deliveryArea-error" : undefined}>
                    <option value="" disabled>
                      {!district ? "Select your district first"
                        : districtAreas.length === 0 ? `No delivery areas in ${district} yet`
                        : "Choose your area to see the delivery charge"}
                    </option>
                    {districtAreas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.areaName} — {a.feePaisa === 0 ? "free delivery" : formatNpr(a.feePaisa)}
                        {a.etaDays !== null ? ` · ${a.etaDays === 0 ? "same day" : `${a.etaDays} day(s)`}` : ""}
                        {a.codAllowed ? "" : " · no COD"}
                      </option>
                    ))}
                  </select>
                  {district === "Kathmandu" && (
                    <p className="mt-1.5 text-xs text-charcoal/65">
                      Inside Ring Road covers the city within the ring road. Outside Ring Road covers everything else in the district.
                    </p>
                  )}
                  {district && districtAreas.length === 0 && (
                    <p role="alert" className="mt-1.5 text-xs font-medium text-primary-dark">
                      We do not deliver to {district} yet. Call or WhatsApp{" "}
                      <a className="underline" href={SITE.phoneHref}>{SITE.phoneDisplay}</a>{" "}
                      and we will arrange it.{" "}
                      <Link href="/delivery" className="underline">See delivery areas</Link>
                    </p>
                  )}
                </Field>
              )}
              <Field label="Municipality" htmlFor="municipality" error={errors.municipality}>
                <input id="municipality" name="municipality" autoComplete="address-level2" required className={inputClass}
                  placeholder="e.g. Inaruwa"
                  value={draft.municipality} onChange={(e) => updateDraft("municipality", e.target.value)}
                  onBlur={() => blurField("municipality")}
                  aria-invalid={Boolean(errors.municipality)} aria-describedby={errors.municipality ? "municipality-error" : undefined} />
              </Field>
              <Field label="Ward (optional)" htmlFor="ward" error={errors.ward}>
                <input id="ward" name="ward" inputMode="numeric" className={inputClass}
                  placeholder="e.g. 1"
                  value={draft.ward} onChange={(e) => updateDraft("ward", e.target.value)}
                  onBlur={() => blurField("ward")}
                  aria-invalid={Boolean(errors.ward)} aria-describedby={errors.ward ? "ward-error" : undefined} />
              </Field>
              <Field label="Locality / Tole" htmlFor="locality" error={errors.locality}>
                <input id="locality" name="locality" required className={inputClass}
                  value={draft.locality} onChange={(e) => updateDraft("locality", e.target.value)}
                  onBlur={() => blurField("locality")}
                  aria-invalid={Boolean(errors.locality)} aria-describedby={errors.locality ? "locality-error" : undefined} />
              </Field>
            </div>
            <Field label="Full address" htmlFor="address" error={errors.address}>
              <input id="address" name="address" autoComplete="street-address" required className={inputClass}
                  value={draft.address} onChange={(e) => updateDraft("address", e.target.value)}
                  onBlur={() => blurField("address")}
                aria-invalid={Boolean(errors.address)} aria-describedby={errors.address ? "address-error" : undefined} />
            </Field>
            <Field label="Delivery instructions (optional)" htmlFor="deliveryInstructions" error={errors.deliveryInstructions}>
              <textarea id="deliveryInstructions" name="deliveryInstructions" rows={3} className={inputClass}
                value={draft.deliveryInstructions}
                onChange={(e) => updateDraft("deliveryInstructions", e.target.value)}
                onBlur={() => blurField("deliveryInstructions")} />
            </Field>

            <fieldset>
              <legend className="text-sm font-semibold text-charcoal mb-2">Payment method</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {PAYMENT_METHODS.map((method) => {
                  const available = method.id === "cod"
                    || (real && !hasPreorder && gateways.includes(method.id));
                  return (
                  <label
                    key={method.id}
                    className={`flex min-h-14 items-center gap-3 rounded-xl border border-charcoal/20 px-4 py-3 text-left text-sm font-medium has-checked:border-primary-dark has-checked:bg-primary-dark/5 transition-[background-color,border-color] duration-150 ${available ? "cursor-pointer" : "cursor-not-allowed opacity-60 grayscale"}`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={method.id}
                      disabled={!available}
                      checked={payMethod === method.id}
                      onChange={() => setPayMethod(method.id)}
                      className="accent-primary-dark h-5 w-5 shrink-0"
                    />
                    {/* Official provider logo files were not downloadable
                        from provider brand kits, so this is a plain text
                        wordmark placeholder — never a redrawn logo.
                        Height is reserved (h-6) so swapping in official
                        assets later causes no layout shift. */}
                    <span aria-hidden="true" className="flex h-6 shrink-0 items-center">
                      {method.id === "cod" ? (
                        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 7h11v8H3zM14 10h4l3 3v2h-7z" />
                          <circle cx="7" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" />
                        </svg>
                      ) : (
                        <span className="text-base font-extrabold tracking-tight text-charcoal">
                          {method.label}
                        </span>
                      )}
                    </span>
                    <span className="min-w-0">
                      {method.label}
                      {!available && (
                        <span className="ml-2 rounded-full bg-charcoal/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide">
                          {hasPreorder ? "Not for pre-orders" : "Not available yet"}
                        </span>
                      )}
                    </span>
                  </label>
                  );
                })}
              </div>
              {errors.paymentMethod && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-primary-dark">{errors.paymentMethod}</p>
              )}
              <p className="mt-2 text-xs text-charcoal/65">
                {hasPreorder
                  ? "Pre-orders are Cash on Delivery only — pay when your jars arrive, nothing to pay now."
                  : gateways.length > 0 && real
                  ? "Online payment is confirmed only after we verify it with the provider — a redirect alone never marks an order paid."
                  : demo ? "No payment is taken in this demo."
                  : "Pay in cash when your order arrives."}
              </p>
              {!hasPreorder && gateways.length === 0 && real && (
                <p className="mt-1 text-xs text-charcoal/65">
                  Online payment is not switched on yet. Pay cash when your order arrives, or call{" "}
                  <a href={SITE.phoneHref} className="font-semibold underline">{SITE.phoneDisplay}</a>.
                </p>
              )}
            </fieldset>
            </>)}
          </div>

          <aside className="bg-white rounded-[1.75rem] border border-line shadow-card p-6 h-fit" aria-label="Order summary">
            <h2 className="text-lg font-extrabold text-charcoal">Order Summary</h2>
            <ul className="mt-4 divide-y divide-charcoal/10 text-sm">
              {lines.map((line) => {
                const max = line.isPreorder
                  ? PREORDER_MAX_QUANTITY
                  : maxQuantityForStock(stockById[line.productId]);
                const over = line.quantity > max;
                return (
                <li key={line.productId} className={`py-3 flex justify-between gap-3 ${over ? "rounded-xl bg-warning-soft px-2" : ""}`}>
                  <span>{line.name} {line.weightGrams} gm × {line.quantity}
                    {line.isPreorder && (
                      <span className="ml-2 rounded-full bg-secondary-dark px-2 py-0.5 text-[11px] font-bold text-white">Pre-order</span>
                    )}
                    {line.isPreorder && (
                      <span className="block text-xs font-semibold text-secondary-dark">
                        {formatPreorderDate(line.preorderDispatchDate)
                          ? `Dispatch by ${formatPreorderDate(line.preorderDispatchDate)} · `
                          : ""}Cash on Delivery only
                      </span>
                    )}
                    {over && <span className="block text-xs font-bold text-primary-dark">Over limit — max {max}. Reduce quantity in cart; nothing was changed for you.</span>}
                  </span>
                  <span className="font-semibold shrink-0"><MoneyValue paisa={line.lineTotalPaisa} /></span>
                </li>
                );
              })}
            </ul>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-charcoal/65">Subtotal</dt><dd className="font-semibold"><MoneyValue paisa={subtotalPaisa} /></dd></div>
              <div className="flex justify-between"><dt className="text-charcoal/65">Delivery charge</dt><dd>{
                deliveryPreview && selectedArea
                  ? deliveryPreview.status === "charged" ? formatNpr(deliveryPreview.feePaisa)
                    : deliveryPreview.status === "free" ? "Free"
                    : "Confirmed by phone"
                  : areasActive ? (district ? "Select your delivery area" : "Select your district")
                  : deliveryConfigured() ? "By district — confirmed by phone" : "Confirmed by phone"
              }</dd></div>
              {areasActive && selectedArea?.freeAbovePaisa !== null && selectedArea && (
                <p className="text-xs text-charcoal/65">
                  {effectiveSubtotalPaisa >= (selectedArea.freeAbovePaisa ?? 0)
                    ? `Free delivery unlocked — orders over ${formatNpr(selectedArea.freeAbovePaisa ?? 0)} in ${selectedArea.areaName} ship free.`
                    : `Free delivery on orders over ${formatNpr(selectedArea.freeAbovePaisa ?? 0)} in ${selectedArea.areaName} — add ${formatNpr((selectedArea.freeAbovePaisa ?? 0) - effectiveSubtotalPaisa)} more.`}
                </p>
              )}
              {areasActive && selectedArea?.minOrderPaisa !== null && selectedArea
                && effectiveSubtotalPaisa < (selectedArea.minOrderPaisa ?? 0) && (
                <p role="alert" className="text-xs font-medium text-primary-dark">
                  Minimum order for {selectedArea.areaName} is {formatNpr(selectedArea.minOrderPaisa ?? 0)}.
                </p>
              )}
              {areasActive && selectedArea && !selectedArea.codAllowed && payMethod === "cod" && (
                <p role="alert" className="text-xs font-medium text-primary-dark">
                  Cash on Delivery is not available in {selectedArea.areaName} — please pay online or call {SITE.phoneDisplay}.
                </p>
              )}
              {areasActive && (
                <p className="text-xs text-charcoal/65">
                  We deliver to: {servedDbDistricts.join(", ")}.{" "}
                  <Link href="/delivery" className="font-semibold text-primary-dark underline">
                    Delivery areas &amp; fees
                  </Link>
                </p>
              )}
              {real && !areasActive && (
                <p className="text-xs text-charcoal/65">
                  Delivery areas are being set up — the delivery charge is
                  confirmed by phone after you order.{" "}
                  <Link href="/delivery" className="font-semibold text-primary-dark underline">
                    Delivery areas &amp; fees
                  </Link>
                </p>
              )}
              {!areasActive && deliveryConfigured() && (
                <p className="text-xs text-charcoal/65">We deliver to: {DELIVERY_CONFIG.zones.map((z) => `${z.district} (${formatNpr(z.feePaisa)})`).join(", ")}.</p>
              )}
              {discountPaisa > 0 && (
                <div className="flex justify-between text-primary-dark">
                  <dt>Coupon {demo ? coupon?.code : couponCode}</dt><dd className="font-semibold">−{formatNpr(discountPaisa)}</dd>
                </div>
              )}
              <div className="border-t border-line pt-3 flex justify-between font-bold">
                <dt>{deliveryPreview?.status === "charged" ? "Total (incl. delivery)" : "Total (before delivery)"}</dt><dd className="text-primary-dark"><MoneyValue paisa={effectiveSubtotalPaisa + (deliveryPreview?.feePaisa ?? 0)} /></dd>
              </div>
            </dl>
            <div className="mt-4">
              <label htmlFor="coupon" className="block text-sm font-semibold mb-1.5">{demo ? "Demo coupon code" : "Coupon code (optional)"}</label>
              <div className="flex gap-2">
                <input id="coupon" value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Coupon code" className="w-full rounded-xl border border-charcoal/20 px-3 py-2 text-sm uppercase focus:outline-2 focus:outline-primary-dark" />
                <button type="button" onClick={applyCoupon}
                  disabled={couponValidation.validation.status === "checking" || !couponInput.trim()}
                  className="rounded-full border border-charcoal/25 font-semibold px-4 text-sm hover:border-primary-dark hover:text-primary-dark disabled:opacity-60">
                  {couponValidation.validation.status === "checking" ? <span className="inline-flex items-center gap-1.5"><LoadingLoop size={16} label="Checking coupon" />Checking…</span> : "Apply"}
                </button>
              </div>
              {!demo && couponValidation.validation.status === "checking" && (
                <p role="status" className="mt-1.5 text-xs text-charcoal/65">
                  Checking coupon {couponValidation.validation.code}…
                </p>
              )}
              {!demo && couponValidation.validation.status === "invalid" && (
                <p role="alert" className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-medium text-primary-dark">
                  {couponValidation.validation.error}
                  {couponCode && (
                    <button type="button" onClick={removeCoupon}
                      className="rounded-full border border-primary-dark/30 px-2 py-0.5 font-semibold hover:border-primary-dark">
                      Remove {couponCode}
                    </button>
                  )}
                </p>
              )}
              {!demo && couponCode && couponValidation.validation.status === "valid" && (
                <p role="status" className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-primary-dark">
                  Coupon {couponCode} applied — you save {formatNpr(discountPaisa)}.
                  <button type="button" onClick={removeCoupon}
                    className="rounded-full border border-primary-dark/30 px-2 py-0.5 font-semibold hover:border-primary-dark">
                    Remove
                  </button>
                </p>
              )}
              {!demo && couponCode && couponValidation.validation.status === "idle" && (
                <p role="status" className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-primary-dark">
                  Coupon {couponCode}
                  <button type="button" onClick={removeCoupon}
                    className="rounded-full border border-primary-dark/30 px-2 py-0.5 font-semibold hover:border-primary-dark">
                    Remove
                  </button>
                </p>
              )}
              {demo && couponCode && (
                totals.couponError
                ? (
                  <p role="alert" className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-medium text-primary-dark">
                    {totals.couponError}
                    <button type="button" onClick={removeCoupon}
                      className="rounded-full border border-primary-dark/30 px-2 py-0.5 font-semibold hover:border-primary-dark">
                      Remove {couponCode}
                    </button>
                  </p>
                )
                : (
                  <p role="status" className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-primary-dark">
                    Coupon {coupon?.code} applied (demo) — you save {formatNpr(discountPaisa)}.
                    <button type="button" onClick={removeCoupon}
                      className="rounded-full border border-primary-dark/30 px-2 py-0.5 font-semibold hover:border-primary-dark">
                      Remove
                    </button>
                  </p>
                )
              )}
            </div>
            {orderError && (
              <div role="alert" className="mt-4 text-sm font-medium text-primary-dark">
                <p>{orderError}</p>
                {couponCode && /coupon/i.test(orderError) && (
                  <button type="button"
                    onClick={removeCoupon}
                    className="mt-2 rounded-full border border-primary-dark/30 px-4 py-1.5 text-xs font-semibold hover:border-primary-dark">
                    Remove the code and try again
                  </button>
                )}
              </div>
            )}
            {formInvalid && (
              <p className="mt-4 text-sm font-medium text-primary-dark" role="status">
                Still needed: {missingLabels.join(", ")}.
              </p>
            )}
            {real && areasActive && !areaId && (
              <p className="mt-4 text-sm font-medium text-primary-dark" role="status">
                Choose your delivery area above to continue.
              </p>
            )}
            {/* Disabled while placing/checking, and (owner brief, overriding
                the earlier placing/backend-only rule) while required fields
                are empty/invalid — the "Still needed" line above says why.
                A missing delivery area alone does NOT disable submit, so
                clicking still shows and focuses the area error. Blocked /
                degraded backend also stays clickable to show its error. */}
            <button
              type="submit"
              disabled={placing || backend.loading || formInvalid || authStep}
              aria-busy={placing}
              className="mt-5 w-full rounded-full bg-primary-dark text-white font-semibold py-3 transition-[background-color,opacity] duration-200 hover:bg-primary-darker disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark"
            >
              <SubmitLabel placing={placing} succeeded={succeeded} label={checkoutSubmitLabel({ status: backend.status, isProduction, placing, payMethod, loading: backend.loading })} />
            </button>
            <p className="mt-3 text-xs text-center text-charcoal/65">
              {real
                ? areasActive && selectedArea
                  ? deliveryPreview?.status === "free"
                    ? `Free delivery to ${selectedArea.areaName}, ${selectedArea.district}.`
                    : `Delivery fee included for ${selectedArea.areaName}, ${selectedArea.district}.`
                  : areasActive
                    ? district ? "Choose your delivery area to see the charge." : "Choose your district to see the delivery charge."
                    : payMethod === "cod" ? "Delivery charge confirmed by phone."
                    : "You will be sent to the payment provider to complete payment."
                : demo ? "Demo only — saves a DEMO order locally, no real order/payment."
                : "Ordering will be available once the check above completes."}
            </p>
          </aside>
        </form>
      )}
    </PageShell>
  );
}

/**
 * Pay/place-order button states, inside the button itself: idle label,
 * loader while placing, drawn checkmark on real success. Fixed 24px line
 * and full width, so the button never changes size between states.
 * Error simply returns to the idle label (placing=false, succeeded=false).
 */
function SubmitLabel({ label, placing, succeeded }: { label: string; placing: boolean; succeeded: boolean }) {
  const reduced = useReducedMotion();
  const state = succeeded ? "success" : placing ? "placing" : label;
  return (
    <span className="relative block h-6" role="status" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={state} className="absolute inset-0 flex items-center justify-center gap-2"
          initial={{ opacity: reduced ? 1 : 0 }} animate={{ opacity: 1 }} exit={{ opacity: reduced ? 1 : 0 }}
          transition={motionTransition(MOTION.crossfadeDurationS, reduced)}>
          {succeeded ? (
            <>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <motion.circle cx="12" cy="12" r="10" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduced ? 0 : 0.45, ease: "easeOut" }} />
                <motion.path d="m8 12.5 2.6 2.6L16 9.5" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: reduced ? 0 : 0.35, delay: reduced ? 0 : 0.3, ease: "easeOut" }} />
              </svg>
              Order placed
            </>
          ) : placing ? (
            <>
              <LoadingLoop size={22} label="Placing your order" />
              {label}
            </>
          ) : label}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
