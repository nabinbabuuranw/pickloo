import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read=(p:string)=>readFileSync(p,"utf8");
describe("state-change motion",()=>{
 it("money value first paint flat, reduced instant",()=>{const s=read("src/components/motion/money-value.tsx");expect(s).toContain("prev === null || prev === paisa || reduced");expect(s).toContain("ROLL_S")});
 it("shop commit key excludes search",()=>{const s=read("src/components/shop-browser.tsx");const line=s.split("\n").find(l=>l.includes("const commitKey"))!;expect(line).not.toContain("query");expect(s).toContain("key={commitKey}")});
 it("no AnimatePresence in gallery, checkout disabled pinned",()=>{expect(read("src/components/product-gallery.tsx")).not.toContain("AnimatePresence");expect(read("src/app/checkout/page.tsx")).toContain("disabled={placing || backend.loading || formInvalid || authStep}")});
 it("two cart badges",()=>{expect(read("src/components/header.tsx").match(/data-cart-badge/g)).toHaveLength(2)});
});
