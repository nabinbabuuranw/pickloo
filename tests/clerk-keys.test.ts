import { describe, expect, it } from "vitest";
import {
  isPlausibleClerkPublishableKey,
  isPlausibleClerkSecretKey,
} from "@/lib/clerk";

describe("Clerk key format gate (live 500 regression 2026-12-27)", () => {
  it("accepts plausibly formatted keys", () => {
    expect(isPlausibleClerkPublishableKey("pk_test_" + "a".repeat(40))).toBe(true);
    expect(isPlausibleClerkPublishableKey("pk_live_" + "Ab1-".repeat(10))).toBe(true);
    expect(isPlausibleClerkSecretKey("sk_test_" + "a1".repeat(20))).toBe(true);
    expect(isPlausibleClerkSecretKey("sk_live_" + "Z9".repeat(20))).toBe(true);
  });

  it("rejects masked, truncated, or missing keys", () => {
    expect(isPlausibleClerkSecretKey("sk_test_••••••••••••")).toBe(false);
    expect(isPlausibleClerkSecretKey("sk_test_abc")).toBe(false);
    expect(isPlausibleClerkSecretKey("")).toBe(false);
    expect(isPlausibleClerkSecretKey(undefined)).toBe(false);
    expect(isPlausibleClerkPublishableKey("pk_test_••••")).toBe(false);
    expect(isPlausibleClerkPublishableKey(undefined)).toBe(false);
  });
});
