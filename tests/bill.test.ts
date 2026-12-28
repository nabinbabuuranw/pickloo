import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Bill, billNo } from "@/components/bill";
import type { RealOrder } from "@/lib/orders-shared";

const base: RealOrder = {
  id: "PKL-123386", clerkUserId: null, customerName: "Test", phone: "9800000000",
  email: "", province: "Koshi", district: "Sunsari", municipality: "Inaruwa",
  ward: "", city: "", locality: "", address: "Main road", instructions: "",
  items: [{ productId: "p1", slug: "chicken-pickle-250g", name: "Chicken Pickle",
    weightGrams: 250, unitPricePaisa: 47500, quantity: 2 }],
  subtotalPaisa: 95000, discountPaisa: 0, couponCode: "",
  deliveryPaisa: 10000, deliveryFeeStatus: "charged", deliveryAreaName: "Inaruwa",
  totalPaisa: 105000, status: "pending", paymentMethod: "cod",
  paymentStatus: "pending", notes: "", history: [],
  createdAt: "2026-12-28T10:00:00.000Z", updatedAt: "2026-12-28T10:00:00.000Z",
};

describe("Bill", () => {
  it("bill number is INV- plus order id", () => {
    expect(billNo("PKL-123386")).toBe("INV-PKL-123386");
  });
  it("charged delivery: grand total includes fee, collect equals total, no licence line", () => {
    const html = renderToStaticMarkup(createElement(Bill, { order: base }));
    expect(html).toContain("Bill no. INV-PKL-123386");
    expect(html).toContain("Grand total");
    expect(html).toContain("Delivery (Inaruwa)");
    expect(html).toContain("Amount to collect:");
    expect(html).not.toContain("+ delivery");
    expect(html).not.toContain("Food licence");
    expect(html).not.toContain("before delivery");
  });
  it("phone delivery: to be confirmed + collect adds delivery", () => {
    const html = renderToStaticMarkup(createElement(Bill, {
      order: { ...base, deliveryFeeStatus: "phone" as const, deliveryPaisa: 0, totalPaisa: 95000 },
      format: "thermal" as const,
    }));
    expect(html).toContain("RECEIPT");
    expect(html).toContain("To be confirmed");
    expect(html).toContain("Total (delivery to be confirmed)");
    expect(html).toContain("+ delivery");
  });
  it("pre-order tag and dispatch note", () => {
    const html = renderToStaticMarkup(createElement(Bill, {
      order: { ...base, hasPreorder: true, items: [{ ...base.items[0], isPreorder: true, preorderDispatchDate: "2027-01-05" }] },
    }));
    expect(html).toContain("PRE-ORDER");
    expect(html).toContain("dispatching from");
  });
});
