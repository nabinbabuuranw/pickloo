import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const actions = readFileSync("src/components/product-detail-actions.tsx", "utf8");
const chat = readFileSync("src/components/support-chat.tsx", "utf8");
const page = readFileSync("src/app/products/[slug]/page.tsx", "utf8");

describe("mobile product sticky bar owns add to cart", () => {
  it("hides the inline add button below lg, keeps stepper and Buy Now", () => {
    expect(actions).toContain('className="hidden min-w-[13rem] lg:inline-flex lg:flex-none"');
    expect(actions).toContain('aria-label="Quantity"');
    expect(actions).toContain("Buy Now");
  });

  it("flies the plane from the sticky button, not the bar", () => {
    expect(actions).toContain("flyToCart(stickyButtonRef.current)");
    expect(actions).toContain('<div ref={stickyButtonRef} className="ml-auto shrink-0">');
    expect(actions).not.toContain("flyToCart(stickyRef.current)");
  });

  it("keeps the bar offset and z-index unchanged", () => {
    expect(actions).toContain("bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 lg:hidden");
  });

  it("moves Ask us clear of the bar on product pages only", () => {
    expect(chat).toContain('pathname.startsWith("/products/")');
    expect(chat).toContain("bottom-[calc(9.5rem+env(safe-area-inset-bottom))]");
    expect(chat).toContain('"bottom-20 sm:bottom-6"');
    expect(chat).toContain("support-avatar.webp");
    expect(chat).toContain('aria-label="Ask us — open support chat. Drag to move it."');
    expect(chat).not.toContain(">\n        Ask us\n      </button>");
  });

  it("pads the page so the bar never covers the last row", () => {
    expect(page).toContain("pb-[calc(9rem+env(safe-area-inset-bottom))] lg:pb-10");
  });
});
