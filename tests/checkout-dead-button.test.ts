import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const checkout = readFileSync("src/app/checkout/page.tsx", "utf8");

describe("checkout submit disabled rules", () => {
  it("disables while placing/checking, and (owner brief override) while required fields are empty/invalid", () => {
    // Earlier rule was placing/backend only; the owner brief overrides it
    // for empty/invalid fields, with a "Still needed" line saying why.
    expect(checkout).toContain("disabled={placing || backend.loading || formInvalid || authStep}");
    expect(checkout).toContain("Still needed: {missingLabels.join");
    // Blocked/degraded backend and a missing delivery area alone must NOT
    // disable submit: clicking has to reach their errors.
    expect(checkout).not.toContain('disabled={placing || backend.loading || formInvalid || mode === "blocked"');
    expect(checkout).not.toContain("formInvalid || !areaId");
    expect(checkout).not.toContain("formInvalid || areasActive");
  });

  it("makes the delivery-area error reachable and focuses the field", () => {
    expect(checkout).toContain("Please select your delivery area.");
    expect(checkout).toContain('document.getElementById("deliveryArea")?.scrollIntoView');
    expect(checkout).toContain('document.getElementById("deliveryArea")?.focus');
    expect(checkout).toContain('label="Delivery area (required)"');
    expect(checkout).toContain("Choose your area to see the delivery charge");
    expect(checkout).toContain("Choose your delivery area above to continue.");
  });

  it("coupon is optional and removable, including after a coupon error", () => {
    expect(checkout).toContain("Coupon code (optional)");
    expect(checkout).toContain("Remove the code and try again");
    expect(checkout).toContain("/coupon/i.test(orderError)");
  });
});
