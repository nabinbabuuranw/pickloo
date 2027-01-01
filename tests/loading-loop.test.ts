import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const loop = readFileSync("src/components/loading-loop.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");
const checkout = readFileSync("src/app/checkout/page.tsx", "utf8");
const cart = readFileSync("src/app/cart/page.tsx", "utf8");
const track = readFileSync("src/app/track-order/page.tsx", "utf8");
const support = readFileSync("src/components/support-chat.tsx", "utf8");

describe("loading loops", () => {
  it("crown + orbiting dots, fixed box, announced", () => {
    expect(loop).toContain("data-loading-loop");
    expect(loop).toContain("pk-loop-orbit");
    expect(loop).toContain("pk-loop-crown");
    expect(loop).toContain('role="status"');
    expect(loop).toContain("style={{ width: size, height: size }}");
    expect(css).toContain("@keyframes pk-loop-spin");
  });
  it("reduced motion fully static", () => {
    expect(css).toContain(".pk-loop-orbit, .pk-loop-crown { animation: none; }");
  });
  it("wired into checkout, cart coupon, search and support", () => {
    expect(checkout).toContain('<LoadingLoop size={22} label="Placing your order" />');
    expect(checkout).toContain('label="Checking coupon"');
    expect(cart).toContain('label="Checking coupon"');
    expect(track).toContain('label="Searching for your order"');
    expect(support).toContain('label="Pickloo support is replying"');
    expect(support).toContain("typing-dot");
  });
});
