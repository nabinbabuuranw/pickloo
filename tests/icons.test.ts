import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

describe("device icon set", () => {
  it("manifest is installable with maskable icon", () => {
    const m = manifest();
    expect(m.short_name).toBe("Pickloo");
    expect(m.display).toBe("standalone");
    expect(m.theme_color).toBe("#ffffff");
    expect(m.background_color).toBe("#fff8f2");
    expect(m.icons?.map((i) => i.sizes)).toEqual(["192x192", "512x512", "512x512"]);
    expect(m.icons?.[2].purpose).toBe("maskable");
  });

  it("icon files exist and svg carries the dark-mode ring", () => {
    for (const f of [
      "public/favicon.ico",
      "public/icon.svg",
      "public/icons/icon-192.png",
      "public/icons/icon-512.png",
      "public/icons/maskable-512.png",
      "public/icons/apple-touch-icon.png",
      "public/icons/tile-150.png",
      "public/apple-touch-icon.png",
      "public/browserconfig.xml",
    ]) {
      expect(existsSync(f), f).toBe(true);
    }
    const svg = readFileSync("public/icon.svg", "utf8");
    expect(svg).toContain("prefers-color-scheme: dark");
    expect(svg).toContain("data:image/png;base64,");
  });
});
