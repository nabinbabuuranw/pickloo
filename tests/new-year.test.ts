import { describe, expect, it } from "vitest";
import { countdownLabel, newYearPhase, newYearWishPhase } from "@/lib/new-year";

describe("New Year 2027 window", () => {
  it("opens, flips at Kathmandu midnight, and expires by itself", () => {
    expect(newYearPhase(Date.parse("2026-12-25T23:59:59+05:45"))).toBe("off");
    expect(newYearPhase(Date.parse("2026-12-30T12:00:00+05:45"))).toBe("before");
    expect(newYearPhase(Date.parse("2026-12-31T23:59:59+05:45"))).toBe("before");
    expect(newYearPhase(Date.parse("2027-01-01T00:00:00+05:45"))).toBe("after");
    expect(newYearPhase(Date.parse("2027-01-03T23:59:59+05:45"))).toBe("after");
    expect(newYearPhase(Date.parse("2027-01-04T00:00:00+05:45"))).toBe("off");
  });

  it("counts down to midnight and goes empty after it", () => {
    expect(countdownLabel(Date.parse("2026-12-31T23:59:59+05:45"))).toBe("0h 00m 01s");
    expect(countdownLabel(Date.parse("2027-01-01T00:00:00+05:45"))).toBe("");
  });
  it("opens the wish only on 1 January", () => {
    expect(newYearWishPhase(Date.parse("2026-12-31T23:59:59+05:45"))).toBe("off");
    expect(newYearWishPhase(Date.parse("2027-01-01T00:00:00+05:45"))).toBe("on");
    expect(newYearWishPhase(Date.parse("2027-01-01T23:59:59+05:45"))).toBe("on");
    expect(newYearWishPhase(Date.parse("2027-01-02T00:00:00+05:45"))).toBe("off");
  });
});
