import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const checkout = readFileSync("src/app/checkout/page.tsx", "utf8");

describe("checkout submit is never dead for a validation reason", () => {
  it("disables submit only while placing or checking availability", () => {
    expect(checkout).toContain("disabled={placing || backend.loading}");
    expect(checkout).not.toContain('disabled={placing || backend.loading || mode === "blocked"');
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
