import { describe, expect, it } from "vitest";
import { COUNTRIES, countryOf, flagOf, formatE164, parseE164, toE164 } from "@/lib/countries";

describe("country data", () => {
  it("has unique iso codes, sane dial codes and Nepal first", () => {
    expect(new Set(COUNTRIES.map((c) => c.iso2)).size).toBe(COUNTRIES.length);
    for (const c of COUNTRIES) expect(c.dial).toMatch(/^\d{1,3}$/);
    expect(COUNTRIES[0].iso2).toBe("NP");
    expect(COUNTRIES.filter((c) => c.popular).length).toBeLessThanOrEqual(14);
  });
  it("builds flag emoji from the iso code", () => {
    expect(flagOf("NP")).toBe("🇳🇵");
  });
});

describe("toE164", () => {
  it("normalises a Nepal number three ways", () => {
    expect(toE164("NP", "9812345678")).toBe("9779812345678");
    expect(toE164("NP", "09812345678")).toBe("9779812345678");
    expect(toE164("NP", "9779812345678")).toBe("9779812345678");
    expect(toE164("NP", "9716311232")).toBe("9779716311232"); // shop number, 97…
  });
  it("rejects wrong shapes", () => {
    expect(toE164("NP", "12345")).toBeNull();
    expect(toE164("NP", "9612345678")).toBeNull(); // must start 9[78]
    expect(toE164("NP", "981234567")).toBeNull(); // 9 digits
  });
  it("handles other countries and pasted dial codes", () => {
    expect(toE164("IN", "9876543210")).toBe("919876543210");
    expect(toE164("IN", "919876543210")).toBe("919876543210");
    expect(toE164("GB", "07911123456")).toBe("447911123456");
  });
});

describe("parseE164", () => {
  it("parses pasted international numbers", () => {
    expect(parseE164("+977 981-2345-678")).toEqual({ iso2: "NP", national: "9812345678" });
    expect(parseE164("009779812345678")).toEqual({ iso2: "NP", national: "9812345678" });
    expect(parseE164("9779812345678")).toEqual({ iso2: "NP", national: "9812345678" });
    expect(parseE164("+1 415 555 1234")).toEqual({ iso2: "US", national: "4155551234" });
  });
  it("leaves a plain local number alone", () => {
    expect(parseE164("9812345678")).toBeNull();
  });
});

describe("countryOf / formatE164", () => {
  it("round-trips stored digits", () => {
    expect(countryOf("9779812345678")?.iso2).toBe("NP");
    expect(formatE164("9779812345678")).toBe("+977 9812345678");
  });
  it("shows the seeded extra number as Poland", () => {
    expect(countryOf("48459080527")?.iso2).toBe("PL");
  });
});
