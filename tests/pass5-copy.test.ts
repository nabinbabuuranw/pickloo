import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FAQS } from "@/lib/faqs";

const read = (p: string) => readFileSync(p, "utf8");

describe("Pass 5 copy honesty", () => {
  it("offers claim no compare-at savings", () => {
    const s = read("src/app/offers/page.tsx");
    expect(s).not.toMatch(/savings|compare-at/i);
    expect(s).toContain("No extra promotions are running yet");
    expect(s).toContain('path: "/offers"');
  });

  it("FAQ makes free delivery conditional, not assumed", () => {
    const a = FAQS.find((f) => f.question.includes("delivery areas"))?.answer ?? "";
    expect(a).toContain("Do not assume delivery is free");
    expect(a).toContain("if a free-delivery threshold applies to your area");
    expect(a).not.toContain("Some areas have free delivery");
  });

  it("delivery copy is conditional and threshold is at-or-above", () => {
    const s = read("src/app/delivery/page.tsx");
    expect(s).toContain("Free-delivery threshold");
    expect(s).toContain("or more`");
    expect(s).not.toContain("Orders over");
    expect(s).toContain("confirm whether delivery is possible");
    expect(read("src/lib/policies.ts")).toContain(
      "any free-delivery threshold that applies",
    );
  });

  it("cart units read as jars in badge, cart and drawer", () => {
    const header = read("src/components/header.tsx");
    expect(header).toContain('jar${itemCount === 1 ? "" : "s"} in your cart');
    expect(header).toContain('Cart, ${hydrated ? itemCount : 0} jar${');
    expect(header).toContain('Cart, ${count} jar${');
    expect(read("src/app/cart/page.tsx")).toContain("per jar");
    expect(read("src/app/cart/page.tsx")).not.toContain("saved items");
    const drawer = read("src/components/cart-drawer.tsx");
    expect(drawer).toContain(">Jars</dt>");
    expect(drawer).toContain("per jar");
    expect(drawer).not.toContain(">Items</dt>");
  });

  it("collections relabelled to the range, URLs kept", () => {
    for (const f of [
      "src/app/best-sellers/page.tsx", "src/app/new-arrivals/page.tsx",
      "src/components/header.tsx", "src/components/footer.tsx",
    ]) {
      expect(read(f), f).not.toMatch(/Best Sellers|New Arrivals/);
    }
    expect(read("src/app/best-sellers/page.tsx")).toContain('title="Full Range"');
    expect(read("src/app/best-sellers/page.tsx")).toContain('path="/best-sellers"');
    expect(read("src/app/new-arrivals/page.tsx")).toContain('title="Current Range"');
    expect(read("src/app/new-arrivals/page.tsx")).toContain('path="/new-arrivals"');
    expect(read("src/components/footer.tsx")).toContain('"/best-sellers", label: "Full Range"');
    expect(read("src/components/footer.tsx")).toContain('"/new-arrivals", label: "Current Range"');
    const sitemap = read("src/app/sitemap.ts");
    expect(sitemap).toContain('"/best-sellers"');
    expect(sitemap).toContain('"/new-arrivals"');
  });
});
