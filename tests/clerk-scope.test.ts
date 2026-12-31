import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("Clerk off the storefront", () => {
  it("root layout has no provider and one tree", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout).not.toContain("@clerk/nextjs");
    expect(layout).not.toContain("ClerkProvider");
    expect(layout.match(/<Header \/>/g)).toHaveLength(1);
    expect(layout.match(/<Footer \/>/g)).toHaveLength(1);
  });

  it("provider lives in clerk-scope + (clerk) route group", () => {
    expect(read("src/components/clerk-scope.tsx")).toContain("<ClerkProvider");
    expect(read("src/app/(clerk)/layout.tsx")).toContain("<ClerkScope>");
    for (const d of ["account", "admin", "staff", "support", "inventory",
      "delivery-dashboard", "finance", "login", "register"]) {
      expect(existsSync(`src/app/(clerk)/${d}`), d).toBe(true);
      expect(existsSync(`src/app/${d}`), d).toBe(false);
    }
  });

  it("header avatar is lazy and session-gated inside its own scope", () => {
    const header = read("src/components/header.tsx");
    expect(header).toContain('import("./clerk-scope")');
    expect(header).toContain("clerkConfigured && hasSession");
    expect(header).toContain("<ClerkScope><HeaderAuth /></ClerkScope>");
  });

  it("dashboard module carries no Clerk import (track-order is public)", () => {
    expect(read("src/components/dashboard.tsx")).not.toContain('from "@clerk/nextjs"');
  });

  it("prefetch off for footer, mobile menu and later desktop nav only", () => {
    expect(read("src/components/footer.tsx")).toContain("prefetch={false}");
    const header = read("src/components/header.tsx");
    expect(header).toContain("prefetch={i < 4 ? undefined : false}");
    expect(header).toContain("prefetch={false}");
    // Buy path untouched.
    expect(read("src/components/product-card.tsx")).not.toContain("prefetch={false}");
  });
});
