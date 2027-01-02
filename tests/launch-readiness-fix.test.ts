import { describe, expect, it } from "vitest";
import { missingEmailVars, ownerEmailConfigured, ownerEmailTarget, resendConfigured } from "@/lib/server/notifications";
import { missingNotificationVars, notificationChannels } from "@/lib/server/notify-order";
import { readFileSync } from "node:fs";

const env = { RESEND_API_KEY: "k", ORDER_NOTIFICATION_FROM: "Pickloo <hello@mail.pickloo.com.np>" };
describe("launch readiness email wiring", () => {
  it("DB recipients satisfy email without ORDER_NOTIFICATION_TO", () => {
    expect(resendConfigured(env)).toBe(true);
    expect(ownerEmailConfigured(env, true)).toBe(true);
    expect(ownerEmailConfigured(env)).toBe(false);
    expect(missingEmailVars(env, true)).toEqual([]);
    expect(missingNotificationVars("email", env)).toEqual([]);
    expect(notificationChannels(env).email).toBe(true);
  });
  it("reply-to is separate from sender", () => {
    expect(ownerEmailTarget({ ...env, ORDER_NOTIFICATION_REPLY_TO: "iconiquepickloo@gmail.com" }).replyTo)
      .toBe("iconiquepickloo@gmail.com");
  });
  it("COD-only is owner decision, not a launch blocker", () => {
    const r = readFileSync("src/lib/server/readiness.ts", "utf8");
    expect(r).toContain("COD only (valid launch state)");
    expect(r).toContain("paymentGatewayNames().length > 0 ? true : null");
  });
});
