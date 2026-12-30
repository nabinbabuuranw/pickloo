import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TILT_MAX_X_DEG, TILT_MAX_Y_DEG, TILT_SPRING_MS, tiltFromDrag } from "@/lib/tilt";

describe("jar photo finger tilt", () => {
  it("tilts with offset and faster with velocity, capped", () => {
    expect(tiltFromDrag(0, 0, 0, 0).rotateX).toBeCloseTo(0); expect(tiltFromDrag(0, 0, 0, 0).rotateY).toBeCloseTo(0);
    expect(tiltFromDrag(100, 0, 0, 0).rotateY).toBeCloseTo(4);
    expect(tiltFromDrag(100, 0, 1, 0).rotateY).toBeGreaterThan(tiltFromDrag(100, 0, 0, 0).rotateY);
    expect(tiltFromDrag(9999, -9999, 99, -99)).toEqual({ rotateX: TILT_MAX_X_DEG, rotateY: TILT_MAX_Y_DEG });
    expect(tiltFromDrag(-9999, 9999, -99, 99)).toEqual({ rotateX: -TILT_MAX_X_DEG, rotateY: -TILT_MAX_Y_DEG });
  });
  it("springs back ~300ms, scroll-safe, reduced-motion off, swipe kept", () => {
    const src = readFileSync("src/components/product-gallery.tsx", "utf8");
    expect(TILT_SPRING_MS).toBe(300);
    expect(src).toContain("[touch-action:pan-y]");
    expect(src).toContain("perspective(900px) rotateX");
    expect(src).toContain("cubic-bezier(0.34,1.56,0.64,1)");
    expect(src).toContain("if (!d || d.id !== e.pointerId || reduced) return;");
    expect(src).toContain("TILT_SWIPE_PX");
    expect(src).toContain("suppressClickRef");
  });
});
