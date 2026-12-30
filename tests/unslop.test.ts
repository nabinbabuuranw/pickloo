import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read=(p:string)=>readFileSync(p,"utf8");
describe("unslop",()=>{
 it("support panel identity + scrim, no reset/shadow-2xl",()=>{
  const s=read("src/components/support-chat.tsx");
  for(const k of ["shadow-dialog","rounded-t-[1.75rem]","font-display","Common questions","bg-charcoal-deep/25","bottom-20",'role="dialog"'])expect(s).toContain(k);
  expect(s).not.toContain("Reset position");expect(s).not.toContain("shadow-2xl");
 });
 it("contrast, heading line, separator, no glow",()=>{
  const css=read("src/app/globals.css");
  expect(css).toContain("::placeholder { color: rgb(37 37 37 / 0.65); }");
  expect(css).toContain("background:var(--color-primary-dark)");
  expect(css).not.toContain(".cine-glow");
  expect(read("src/components/marquee.tsx")).toContain('separator = "·"');
  expect(read("src/app/page.tsx")).not.toContain("cine-glow");
 });
 it("cart skeleton + read error",()=>{
  expect(read("src/app/cart/page.tsx")).toContain("SkeletonTable");
  expect(read("src/app/cart/page.tsx")).toContain("could not read your saved cart");
  expect(read("src/components/store-provider.tsx")).toContain("cartReadError");
 });
});
