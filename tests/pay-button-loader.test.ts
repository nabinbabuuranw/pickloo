import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const checkout = readFileSync("src/app/checkout/page.tsx", "utf8");

describe("pay button loader + checkmark", () => {
  it("keeps the disabled logic (placing/checking + owner-brief formInvalid) and reports busy", () => {
    expect(checkout).toContain("disabled={placing || backend.loading || formInvalid || authStep}");
    expect(checkout).toContain("aria-busy={placing}");
  });

  it("shows a loader inside the button while placing, size-stable", () => {
    expect(checkout).toContain('<LoadingLoop size={22} label="Placing your order" />'); // crown loop, static under reduced motion (globals.css)
    expect(checkout).toContain('className="relative block h-6"');
    expect(checkout).toContain("w-full rounded-full");
  });

  it("draws the checkmark stroke, static under reduced motion", () => {
    expect(checkout).toContain('d="m8 12.5 2.6 2.6L16 9.5"');
    expect(checkout).toContain("pathLength: reduced ? 1 : 0");
    expect(checkout).toContain("Order placed");
  });

  it("never fakes success: check only after a confirmed real order", () => {
    const okCheck = checkout.indexOf("if (!res.ok)");
    const firstSuccess = checkout.indexOf("setSucceeded(true)");
    expect(okCheck).toBeGreaterThan(-1);
    expect(firstSuccess).toBeGreaterThan(okCheck);
    // Payment-initiation failure gets no checkmark.
    expect(checkout).toContain("if (data.paymentError) {");
    // Demo branch never sets success.
    const demoAt = checkout.indexOf("DEMO fallback");
    expect(checkout.slice(demoAt)).not.toContain("setSucceeded(true)");
    // A new attempt / error restores the idle label.
    expect(checkout).toContain("setSucceeded(false)");
  });
});
