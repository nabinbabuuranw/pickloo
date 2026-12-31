import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hapticTick } from "@/lib/haptic";

const snap = readFileSync("src/components/size-snap.tsx", "utf8");
const gallery = readFileSync("src/components/product-gallery.tsx", "utf8");
const page = readFileSync("src/app/products/[slug]/page.tsx", "utf8");

afterEach(() => vi.unstubAllGlobals());

describe("size snap + haptic tick", () => {
  it("ticks 10ms only when supported and motion is allowed", () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate });
    expect(hapticTick(false)).toBe(true);
    expect(vibrate).toHaveBeenCalledWith(10);
    expect(hapticTick(true)).toBe(false);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it("no-ops without vibrate support", () => {
    vi.stubGlobal("navigator", {});
    expect(hapticTick(false)).toBe(false);
  });

  it("size chips wrap with a sliding pill, never a scroll strip", () => {
    expect(snap).toContain("flex flex-wrap");
    expect(snap).toContain("flex-[1_1_8.5rem]");
    expect(snap).not.toContain("overflow-x-auto");
    expect(snap).not.toContain("snap-x");
    expect(snap).toContain("useSlidingPill");
    expect(page).toContain("<SizeSnap");
  });

  it("haptic fires on change tap only, never on load", () => {
    expect(snap).toContain("onClick={() => snapTo(i)}");
    expect(snap).not.toContain("useEffect");
    expect(gallery).toContain("onClick={() => hapticTick(reduced)}");
  });

  it("semantics preserved: current size marked, others are links", () => {
    expect(snap).toContain('aria-current="true"');
    expect(snap).toContain('role="group"');
    expect(snap).toContain("MorphLink");
  });
});
