import { describe, expect, it } from "vitest";
import { enabledFromStatus, gatewayStatus } from "@/lib/server/gateway-settings";
const full = {
  ESEWA_MERCHANT_CODE: "EPAYTEST", ESEWA_SECRET: "s3cr3t-value",
  KHALTI_PUBLIC_KEY: "pub", KHALTI_SECRET_KEY: "khalti-secret",
};
describe("gateway toggles", () => {
  it("default off: configured but not visible, methods empty", () => {
    const s = gatewayStatus(full, {});
    expect(s.find((g) => g.gateway === "esewa")?.configured).toBe(true);
    expect(enabledFromStatus(s)).toEqual([]);
  });
  it("enable requires configured", () => {
    const s = gatewayStatus({}, { esewa: true });
    expect(s.find((g) => g.gateway === "esewa")?.visible).toBe(false);
    expect(enabledFromStatus(s)).toEqual([]);
  });
  it("configured + on = visible", () => {
    expect(enabledFromStatus(gatewayStatus(full, { khalti: true }))).toEqual(["khalti"]);
  });
  it("no env values leaked, missing names only", () => {
    const json = JSON.stringify(gatewayStatus(full, {}));
    expect(json).not.toContain("s3cr3t-value");
    expect(json).not.toContain("khalti-secret");
    const f = gatewayStatus(full, {}).find((g) => g.gateway === "fonepay");
    expect(f?.missingEnvNames).toContain("FONEPAY_SECRET");
  });
});
