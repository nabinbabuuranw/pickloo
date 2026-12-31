import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const card = readFileSync("src/components/admin-recipients.tsx", "utf8");
const route = readFileSync("src/app/api/admin/notification-recipients/route.ts", "utf8");
const testRoute = readFileSync("src/app/api/admin/notification-recipients/test/route.ts", "utf8");
const recipients = readFileSync("src/lib/server/recipients.ts", "utf8");

describe("recipients panel wiring", () => {
  it("uses the country picker and stores E.164", () => {
    expect(card).toContain("CountryPicker");
    expect(card).toContain("toE164");
    expect(card).toContain("parseE164");
    expect(card).not.toContain('"Number with country code"');
  });
  it("has a real error state, not a permanent one", () => {
    expect(card).toContain("aria-invalid={Boolean(fieldError)}");
    expect(card).toContain('setFieldError("")');
    expect(card).toContain("text-error");
    expect(card).toContain("text-success");
    expect(card).not.toContain('sr-only" role="status">Loading');
    expect(card).toContain("Loading recipients…");
    expect(card).toContain("loadError");
  });
  it("separates row status from form status", () => {
    expect(card).toContain("listStatus");
    expect(card).toContain("formStatus");
    expect(card).toContain("Cancel edit");
    expect(card).toContain("Remove it");
    expect(card).toContain("aria-pressed");
    expect(card).toContain("fall back to the env numbers");
  });
  it("ids are coerced and duplicates are a 409", () => {
    expect(recipients).toContain("z.coerce.number()");
    expect(recipients).toContain("ON CONFLICT (channel, value) DO NOTHING");
    expect(route).toContain("409");
    expect(route).toContain("already on the list");
    expect(route).toContain("notificationChannels");
  });
  it("the test send reads the provider result", () => {
    expect(testRoute).toContain("sendWhatsApp");
    expect(testRoute).toContain(".ok");
    expect(testRoute).toContain("did not accept it");
  });
});
