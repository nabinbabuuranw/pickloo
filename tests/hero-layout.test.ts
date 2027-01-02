import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const page = readFileSync("src/app/page.tsx", "utf8");
describe("hero photo layout", () => {
  it("photo fills its container, not a small centred box", () => {
    expect(page).toContain("aspect-[4/3] w-full overflow-hidden");
    expect(page).not.toContain("max-w-lg overflow-hidden rounded-[2rem]");
    expect(page).toContain('sizes="(max-width: 1024px) 100vw, 640px"');
  });
  it("size chips are a tidy full-width row under the photo", () => {
    expect(page).toContain("mt-4 grid w-full grid-cols-3 gap-2");
  });
});
