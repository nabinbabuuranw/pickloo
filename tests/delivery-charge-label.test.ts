import { describe, expect, it } from "vitest";
import { deliveryChargeLabel } from "@/lib/orders-shared";
import { areaCoverageWarnings } from "@/lib/delivery";

describe("deliveryChargeLabel", () => {
  it("charged fee with area snapshot", () => {
    expect(deliveryChargeLabel({ deliveryPaisa: 10000, deliveryFeeStatus: "charged", deliveryAreaName: "Inaruwa" })).toBe("Rs. 100 (Inaruwa)");
  });
  it("free and phone", () => {
    expect(deliveryChargeLabel({ deliveryFeeStatus: "free", deliveryAreaName: "Inaruwa" })).toBe("Free delivery (Inaruwa)");
    expect(deliveryChargeLabel({ deliveryFeeStatus: "phone" })).toBe("Confirmed by phone");
    expect(deliveryChargeLabel({})).toBe("Confirmed by phone");
  });
  it("zeroFee warning lists active Rs.0 areas only", () => {
    const areas = [
      { district: "Sunsari", areaName: "Inaruwa", feePaisa: 0, active: true },
      { district: "Morang", areaName: "Biratnagar", feePaisa: 0, active: false },
      { district: "Kaski", areaName: "Pokhara", feePaisa: 18000, active: true },
    ] as never[];
    expect(areaCoverageWarnings(areas, ["Sunsari"]).zeroFee).toEqual(["Sunsari / Inaruwa"]);
  });
});
