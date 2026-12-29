import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const hook = readFileSync("src/components/use-draggable-fab.ts", "utf8");
const chat = readFileSync("src/components/support-chat.tsx", "utf8");
const globals = readFileSync("src/app/globals.css", "utf8");

describe("draggable support button", () => {
  it("pointer events, 8px tap threshold, drag never opens chat", () => {
    expect(hook).toContain("DRAG_THRESHOLD = 8");
    expect(hook).toContain("onPointerDown");
    expect(hook).toContain("onPointerMove");
    expect(hook).toContain("onPointerUp");
    expect(hook).toContain("onPointerCancel");
    expect(hook).toContain("setPointerCapture");
    expect(hook).not.toContain("touchstart");
    expect(hook).not.toContain("mousedown");
    expect(chat).toContain("if (fab.wasDragged()) return;");
    expect(chat).toContain('touchAction: "none"');
  });

  it("position stored as viewport fraction, clamped, snap to nearer side", () => {
    expect(hook).toContain('"pickloo:support-fab"');
    expect(hook).toContain("fx: target.x / window.innerWidth");
    expect(hook).toContain("fy: target.y / window.innerHeight");
    expect(hook).toContain("reserveBottom");
    expect(hook).toContain("safeBottom.current");
    expect(hook).toContain("window.innerWidth / 2 ? EDGE");
    expect(hook).toContain('window.addEventListener("resize"');
    expect(hook).toContain('window.addEventListener("orientationchange"');
    // Direct transform write during drag: no re-render per move.
    expect(hook).toContain("el.style.transform = `translate3d(");
  });

  it("default corner kept, reserve differs on product pages, reset in panel", () => {
    expect(chat).toContain("const NAV_ONLY = 56;");
    expect(chat).toContain("const NAV_AND_BAR = 132;");
    expect(chat).toContain("useDraggableFab(onProductPage ? NAV_AND_BAR : NAV_ONLY)");
    expect(chat).toContain("bottom-[calc(9.5rem+env(safe-area-inset-bottom))] lg:bottom-6");
    expect(chat).toContain('"bottom-20 sm:bottom-6"');
    expect(chat).toContain("Reset position");
    expect(chat).toContain("onClick={fab.reset}");
    expect(hook).toContain("localStorage.removeItem(STORAGE_KEY)");
  });

  it("height-only resize (URL bar collapse) never moves the bubble; width/orientation reclamp", () => {
    // Guard: unchanged width returns early, so scrolling cannot drift it.
    expect(hook).toContain("let lastWidth = window.innerWidth;");
    expect(hook).toContain("if (!force && window.innerWidth === lastWidth) return;");
    expect(hook).toContain("lastWidth = window.innerWidth;");
    // Mount + orientation force a clamp (product reserve before paint).
    expect(hook).toContain("reclamp(true);");
    expect(hook).toContain("const onOrientationChange = () => reclamp(true);");
    // Resize listener wrapped so the event object is not passed as force.
    expect(hook).toContain("const onResize = () => reclamp();");
    expect(hook).toContain('window.addEventListener("resize", onResize);');
    expect(hook).not.toContain('window.addEventListener("resize", reclamp)');
    // No scroll listener compensating for a fixed element.
    expect(hook).not.toContain('addEventListener("scroll"');
  });

  it("safe-area exposed to JS once; reduced motion kills snap transition", () => {
    expect(globals).toContain(":root { --safe-bottom: env(safe-area-inset-bottom, 0px); }");
    expect(hook).toContain('getPropertyValue("--safe-bottom")');
    expect(chat).toContain("fab.snapping && !reducedMotion");
    expect(chat).toContain('aria-label="Ask us — open support chat. Drag to move it."');
    // No hover scale fighting the drag transform.
    expect(chat).not.toContain("hover:scale-105");
  });
});
