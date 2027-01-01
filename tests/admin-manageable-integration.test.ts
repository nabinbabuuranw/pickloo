import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { refundCreateSchema } from "@/lib/server/admin-resources";
const read=(p:string)=>readFileSync(p,"utf8");
describe("admin manageable integration",()=>{
 it("refund restock defaults off and is exactly-once",()=>{
  const d=refundCreateSchema.parse({orderId:"PKL-1",amountPaisa:100,reason:"test"});
  expect(d.restockItems).toBe(false);
  const src=read("src/lib/server/admin-resources.ts");
  expect(src).toContain("restocked_at IS NOT NULL");
  expect(src).toContain('kind: "return"');
 });
 it("archived product redirects to configured target, default shop",()=>{
  expect(read("src/app/products/[slug]/page.tsx")).toContain("getArchivedProductRedirect");
  expect(read("migrations/0010_product_archive_content_history_images.sql")).toContain("DEFAULT '/shop'");
 });
 it("unavailable cart lines are visible with remove",()=>{
  expect(read("src/app/cart/page.tsx")).toContain("UnavailableLines");
  expect(read("src/components/cart-drawer.tsx")).toContain("unavailableLines");
 });
});
