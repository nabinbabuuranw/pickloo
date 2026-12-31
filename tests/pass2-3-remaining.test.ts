import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");

describe("Pass2+3 remaining", () => {
  it("quick view portals to body, backdrop-only click, scroll lock restored", () => {
    const q = read("src/components/quick-view.tsx");
    expect(q).toContain('import { createPortal } from "react-dom"');
    expect(q).toContain("return createPortal(");
    expect(q).toContain("document.body,");
    expect(q).toContain("if (e.target === e.currentTarget) onClose()");
    expect(q).toContain('document.body.style.overflow = "hidden"');
    expect(q).toContain("document.body.style.overflow = prevOverflow");
  });

  it("support: short placeholder, bubble paints full text, no clipping", () => {
    const w = read("src/components/support-chat.tsx");
    expect(w).toContain('placeholder="Ask us…"');
    expect(w).not.toContain("revealText");
    expect(w).not.toContain("function Reveal");
    expect(w).toContain("[overflow-wrap:anywhere]");
    expect(w).toContain("h-[70dvh]");
    expect(w).toContain("[field-sizing:content]");
  });

  it("page shell bottom padding clears avatar + dock, skeleton mirrors it", () => {
    const layout = read("src/lib/layout.ts");
    expect(layout).toContain("PAGE_SHELL_PADDING");
    expect(layout).toContain("pb-[calc(9.5rem+env(safe-area-inset-bottom))]");
    expect(layout).toContain("sm:pb-28");
    expect(read("src/components/ui.tsx")).toContain("containerClass(PAGE_SHELL_PADDING)");
    expect(read("src/components/skeleton.tsx").match(/PAGE_SHELL_PADDING/g)?.length)
      .toBeGreaterThanOrEqual(3); // import + two PageShell mirrors
  });

  it("search page: searchFirst autofocus input above collapsed filters", () => {
    expect(read("src/app/search/page.tsx")).toContain("<ShopBrowser searchFirst");
    const b = read("src/components/shop-browser.tsx");
    expect(b).toContain("searchFirst = false");
    expect(b).toContain("autoFocus={searchFirst || undefined}");
    // Search field renders before the mobile filter toggle when searchFirst,
    // and only once in either mode (single id).
    expect(b.indexOf("{searchFirst && (")).toBeLessThan(b.indexOf('aria-controls="shop-filters"'));
    expect(b.match(/id="shop-search"/g)).toHaveLength(1);
    expect(b).toContain("{!searchFirst && searchField}");
  });

  it("activeFilterCount ignores sort", () => {
    const b = read("src/components/shop-browser.tsx");
    const block = b.slice(b.indexOf("const activeFilterCount"), b.indexOf("const searchField"));
    expect(block).not.toContain("sort");
    expect(block).toContain("category");
    expect(block).toContain("availability");
  });

  it("stock filter relabelled Stock counted, phone explanation when empty", () => {
    const b = read("src/components/shop-browser.tsx");
    expect(b).toContain('<option value="in-stock">Stock counted</option>');
    expect(b).not.toContain("In stock (confirmed)");
    expect(b).toContain("No stock counted yet");
    expect(b).toContain("confirm availability by phone (${SITE.phoneDisplay})");
    expect(b).toContain("no stock counted for any product yet");
  });

  it("size chips wrap: 8.5rem basis fits two per 288px phone row", () => {
    const snap = read("src/components/size-snap.tsx");
    expect(snap).toContain("flex flex-wrap");
    expect(snap).toContain("flex-[1_1_8.5rem]");
    // 2 x 136px basis + 8px gap = 280 <= 288 (320 viewport - 16px gutters);
    // the third chip wraps instead of clipping its nowrap label.
    expect(2 * 8.5 * 16 + 8).toBeLessThanOrEqual(320 - 32);
  });
});
