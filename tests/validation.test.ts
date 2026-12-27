import { describe, expect, it } from "vitest";
import {
  checkoutSchema,
  isValidNepalMobile,
  normaliseNepalMobile,
  registerSchema,
} from "@/lib/validation";

describe("Nepal mobile validation", () => {
  it("accepts 97/98-prefixed 10-digit numbers, with or without +977", () => {
    expect(isValidNepalMobile("9716311232")).toBe(true);
    expect(isValidNepalMobile("9841234567")).toBe(true);
    expect(isValidNepalMobile("+9779716311232")).toBe(true);
    expect(isValidNepalMobile("977 9841-234567")).toBe(true);
  });

  it("rejects invalid numbers", () => {
    expect(isValidNepalMobile("12345")).toBe(false);
    expect(isValidNepalMobile("9616311232")).toBe(false); // 96 prefix not a mobile range here
    expect(isValidNepalMobile("971631123")).toBe(false); // 9 digits
    expect(isValidNepalMobile("97163112345")).toBe(false); // 11 digits
    expect(isValidNepalMobile("abcdefghij")).toBe(false);
    expect(isValidNepalMobile("")).toBe(false);
  });

  it("normalises to +977 format", () => {
    expect(normaliseNepalMobile("9716311232")).toBe("+9779716311232");
    expect(normaliseNepalMobile("+977 97163 11232")).toBe("+9779716311232");
    expect(normaliseNepalMobile("123")).toBeNull();
  });
});

describe("checkout schema", () => {
  const valid = {
    fullName: "Test Customer",
    phone: "9841234567",
    email: "",
    province: "Koshi",
    district: "Sunsari",
    municipality: "Inaruwa",
    ward: "1",
    city: "Inaruwa",
    locality: "Inaruwa-1",
    address: "Main Road, near chowk",
    deliveryInstructions: "",
    paymentMethod: "cod",
  };

  it("accepts a valid COD checkout", () => {
    expect(checkoutSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts gateway ids in schema; server refuses unconfigured gateways", () => {
    for (const method of ["cod", "esewa", "khalti", "fonepay"]) {
      expect(checkoutSchema.safeParse({ ...valid, paymentMethod: method }).success).toBe(true);
    }
    expect(checkoutSchema.safeParse({ ...valid, paymentMethod: "card" }).success).toBe(false);
  });

  it("rejects bad phone, province and short address", () => {
    expect(checkoutSchema.safeParse({ ...valid, phone: "123" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, province: "Nowhere" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, address: "x" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, municipality: "" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...valid, ward: "" }).success).toBe(true);
  });
});

describe("register schema", () => {
  it("requires matching passwords of 8-15 characters", () => {
    const base = {
      fullName: "Test Customer",
      email: "test@example.com",
      phone: "9841234567",
      password: "secret123",
      confirmPassword: "secret123",
    };
    expect(registerSchema.safeParse(base).success).toBe(true);
    expect(registerSchema.safeParse({ ...base, confirmPassword: "different" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "short", confirmPassword: "short" }).success).toBe(false);
    const tooLong = "a".repeat(16);
    expect(registerSchema.safeParse({ ...base, password: tooLong, confirmPassword: tooLong }).success).toBe(false);
    const maxOk = "a".repeat(15);
    expect(registerSchema.safeParse({ ...base, password: maxOk, confirmPassword: maxOk }).success).toBe(true);
  });
});
