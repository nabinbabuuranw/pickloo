import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read=(p:string)=>readFileSync(p,"utf8");
describe("B one jar told well",()=>{
 it("home one jar narrative price buy catalogue below",()=>{const s=read("src/app/page.tsx");expect(s).toContain("One jar,");expect(s).toContain("Buy the {featured.weightGrams} gm jar");expect(s).toContain("The Pickloo Family");expect(s).not.toContain("shelf-grid")});
 it("product long story sticky buy",()=>{const s=read("src/app/products/[slug]/page.tsx");expect(s).toContain("pk-story");expect(s).toContain("pk-buy-panel");expect(read("src/app/globals.css")).toContain(".pk-buy-panel { position: sticky")});
});
