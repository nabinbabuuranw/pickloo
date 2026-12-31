import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addRecipientSchema, patchRecipientSchema, recipientIdSchema, resolveRecipients, toRecipient, validRecipient } from "@/lib/server/recipients";
const row=(channel:"email"|"whatsapp",value:string,enabled=true)=>({id:1,channel,value,label:"",enabled});
describe("notification recipients",()=>{
 it("table wins, env fallback, disabled ignored",()=>{
  expect(resolveRecipients("whatsapp",[row("whatsapp","9779716311232"),row("whatsapp","48459080527")],{WHATSAPP_OWNER_NUMBER:"1111111"})).toEqual(["9779716311232","48459080527"]);
  expect(resolveRecipients("whatsapp",[row("whatsapp","9779716311232",false)],{WHATSAPP_OWNER_NUMBER:"9779000000000",WHATSAPP_EXTRA_NUMBERS:"48459080527"})).toEqual(["9779000000000","48459080527"]);
  expect(resolveRecipients("email",[],{ORDER_NOTIFICATION_TO:"Owner@Example.com"})).toEqual(["owner@example.com"]);
  expect(resolveRecipients("email",[row("email","iconiquepickloo@gmail.com")],{ORDER_NOTIFICATION_TO:"x@y.com"})).toEqual(["iconiquepickloo@gmail.com"]);
 });
 it("validates",()=>{expect(validRecipient("email","a@b.com")).toBe(true);expect(validRecipient("email","nope")).toBe(false);expect(validRecipient("whatsapp","+977 9716311232")).toBe(true);expect(validRecipient("whatsapp","123")).toBe(false)});
 it("maps pg bigint ids to real numbers", () => {
  const r = toRecipient({ id: "12", channel: "whatsapp", value: "9779812345678", label: "", enabled: true });
  expect(r.id).toBe(12);
  expect(typeof r.id).toBe("number");
 });
 it("accepts the id as a string, which is what pg sends", () => {
  expect(patchRecipientSchema.safeParse({ id: "12", enabled: false }).success).toBe(true);
  expect(recipientIdSchema.safeParse({ id: "12" }).success).toBe(true);
  expect(patchRecipientSchema.safeParse({ id: 12, channel: "whatsapp", value: "9779812345678" }).success).toBe(true);
  expect(patchRecipientSchema.safeParse({ id: "x", enabled: false }).success).toBe(false);
 });
 it("rejects a number with no country code", () => {
  expect(validRecipient("whatsapp", "9779812345678")).toBe(true);
  expect(validRecipient("whatsapp", "09812345678")).toBe(false);
  expect(validRecipient("whatsapp", "9812345")).toBe(false);
  expect(addRecipientSchema.safeParse({ channel: "whatsapp", value: "" }).success).toBe(false);
 });
 it("migration seeds + admin card + honest test",()=>{
  const m=readFileSync("migrations/0008_notification_recipients.sql","utf8");
  for(const s of ["iconiquepickloo@gmail.com","9779716311232","48459080527"]) expect(m).toContain(s);
  expect(readFileSync("src/components/admin-modules.tsx","utf8")).toContain("NotificationRecipientsCard");
  const test=readFileSync("src/app/api/admin/notification-recipients/test/route.ts","utf8");
  expect(test).toContain("not configured yet"); expect(test).toContain("rateLimit");
  expect(readFileSync("src/app/api/admin/notification-recipients/route.ts","utf8")).toContain("requireAdmin");
 });
});
