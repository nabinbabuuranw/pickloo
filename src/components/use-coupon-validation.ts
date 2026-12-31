"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  couponSignature,
  fetchCouponValidation,
} from "@/lib/coupon-validation";

export interface CouponValidationState {
  status: "idle" | "checking" | "valid" | "invalid";
  /** Code this state describes (attempted or applied). */
  code: string;
  discountPaisa: number;
  error: string;
}

const IDLE: CouponValidationState = {
  status: "idle", code: "", discountPaisa: 0, error: "",
};

/**
 * Coupon apply/remove shared by cart and checkout. The code lives in the
 * shared store (`couponCode` / `setCouponCode` from useStore) so both
 * pages show the same code; this hook only owns the server validation of
 * that code against the current cart lines.
 *
 * - Apply (real backend): POST /api/coupons/validate first. Only a valid
 *   code is stored, with its server-priced discount shown. An invalid
 *   code shows the server error and is NOT stored, so it can never block
 *   placing the order. A previously applied valid code is left in place
 *   when a new attempt fails.
 * - A stored code (restored, or carried from cart) is revalidated when
 *   the cart contents change; if it no longer applies, the error shows
 *   with a Remove option and no discount is displayed.
 * - Demo mode (`enabled` false): apply stores the code directly and the
 *   demo totals price it locally, exactly as before.
 */
export function useCouponValidation({
  enabled,
  couponCode,
  setCouponCode,
  lines,
}: {
  enabled: boolean;
  couponCode: string;
  setCouponCode: (code: string) => void;
  lines: { productId: string; quantity: number }[];
}) {
  const [validation, setValidation] = useState<CouponValidationState>(IDLE);
  const validatedSignature = useRef("");
  const requestSeq = useRef(0);
  const items = lines.map((l) => ({ productId: l.productId, quantity: l.quantity }));
  const itemsKey = couponSignature("", items);

  const runValidation = useCallback(
    async (code: string, storeOnValid: boolean) => {
      const seq = ++requestSeq.current;
      setValidation({ status: "checking", code, discountPaisa: 0, error: "" });
      const result = await fetchCouponValidation(code, items);
      if (seq !== requestSeq.current) return;
      validatedSignature.current = couponSignature(code, items);
      if (result.ok) {
        if (storeOnValid) setCouponCode(result.code);
        setValidation({
          status: "valid", code: result.code,
          discountPaisa: result.discountPaisa, error: "",
        });
      } else {
        setValidation({
          status: "invalid", code, discountPaisa: 0, error: result.error,
        });
      }
    },
    // itemsKey pins the exact cart contents; items is rebuilt each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [itemsKey, setCouponCode],
  );

  const applyCoupon = useCallback(
    (input: string) => {
      const code = input.trim().toUpperCase();
      if (!code) {
        setValidation({
          status: "invalid", code: "", discountPaisa: 0,
          error: "Enter a coupon code first.",
        });
        return;
      }
      if (!enabled) {
        setValidation(IDLE);
        setCouponCode(code);
        return;
      }
      void runValidation(code, true);
    },
    [enabled, runValidation, setCouponCode],
  );

  const removeCoupon = useCallback(() => {
    requestSeq.current += 1;
    validatedSignature.current = "";
    setValidation(IDLE);
    setCouponCode("");
  }, [setCouponCode]);

  // Revalidate a stored code whenever it or the cart contents change
  // (skip the signature an Apply just priced, so Apply costs one POST).
  useEffect(() => {
    if (!enabled || !couponCode || items.length === 0) return;
    if (validatedSignature.current === couponSignature(couponCode, items)) return;
    void runValidation(couponCode, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, couponCode, itemsKey, runValidation]);

  const discountPaisa =
    validation.status === "valid" && validation.code === couponCode
      ? validation.discountPaisa
      : 0;

  return { validation, discountPaisa, applyCoupon, removeCoupon };
}
