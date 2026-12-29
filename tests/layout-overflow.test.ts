import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { containerClass, pageContainer } from "../src/lib/layout";

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe("side gap / overflow (2026-12-29)", () => {
  it("root clip on html+body, scrollbar hidden, no gutter/hidden", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toContain("html,\nbody {\n  overflow-x: clip;\n}");
    expect(css).toContain("scrollbar-width: none;");
    expect(css).toContain("html::-webkit-scrollbar");
    expect(css).not.toContain("scrollbar-gutter");
    expect(css).not.toContain("overflow-x: hidden");
  });
  it("gutter defined once in layout.ts", () => {
    expect(pageContainer).toBe("mx-auto max-w-7xl px-4 sm:px-6");
    expect(containerClass("py-12")).toBe("mx-auto max-w-7xl px-4 sm:px-6 py-12");
    const hits = walk("src").filter((f) => /\.(tsx?|css)$/.test(f))
      .filter((f) => readFileSync(f, "utf8").includes("max-w-7xl px-4 sm:px-6"));
    expect(hits).toEqual(["src/lib/layout.ts"]);
  });
});
