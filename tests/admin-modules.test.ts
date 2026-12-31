import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ADMIN_NAV, ADMIN_NAV_GROUPS } from "@/lib/admin-nav";
import {
  BRAND_SEED, CONTENT_SEED, GALLERY_SEED, STORE_SETTINGS_SEED,
} from "@/lib/site-content";
import {
  brandSchema, collectionSchema, contentSchema, gallerySchema,
  notificationReadSchema, offerSchema, refundCreateSchema,
  returnCreateSchema, returnUpdateSchema, settingsSchema,
} from "@/lib/server/admin-resources";
import { contentParagraphs } from "@/lib/server/storefront-content";

describe("admin nav (owner groups)", () => {
  it("first four groups match the owner's list exactly", () => {
    expect(ADMIN_NAV_GROUPS.slice(0, 4).map((g) => [
      g.label, g.items.map((i) => i.label),
    ])).toEqual([
      ["Overview", ["Dashboard", "Notifications"]],
      ["Sales", ["Orders", "Payments", "Returns", "Customers", "Coupons",
        "Offers & pins", "Policy & about"]],
      ["Catalogue", ["Products", "Inventory", "Categories", "Gallery",
        "Brands", "Collections"]],
      ["Store", ["Content", "Reviews", "Support", "Shipping", "Settings",
        "Audit log"]],
    ]);
  });
  it("extra existing pages stay reachable under System", () => {
    const system = ADMIN_NAV_GROUPS.find((g) => g.label === "System");
    const hrefs = system?.items.map((i) => i.href) ?? [];
    for (const href of ["/admin/staff", "/admin/roles", "/admin/zones",
      "/admin/launch", "/admin/reports", "/admin/analytics",
      "/admin/banners", "/admin/promotions", "/admin/refunds"])
      expect(hrefs).toContain(href);
  });
  it("every nav href has a page file, no duplicates", () => {
    const hrefs = ADMIN_NAV.map(([href]) => href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const href of hrefs) {
      const page = join(process.cwd(), "src/app/(clerk)",
        href.replace(/^\//, ""), "page.tsx");
      expect(existsSync(page), `${href} -> ${page}`).toBe(true);
    }
  });
});

describe("admin module schemas", () => {
  it("offers require a title; pin/active default off in API layer", () => {
    expect(offerSchema.safeParse({ title: "x" }).success).toBe(false);
    expect(offerSchema.safeParse({ title: "Festive jar", isPinned: true })
      .success).toBe(true);
  });
  it("gallery is URL/path only (no upload storage yet)", () => {
    expect(gallerySchema.safeParse({ url: "/images/pickloo/x.jpg" }).success)
      .toBe(true);
    expect(gallerySchema.safeParse({ url: "https://example.com/x.jpg" })
      .success).toBe(true);
    expect(gallerySchema.safeParse({ url: "javascript:alert(1)" }).success)
      .toBe(false);
    expect(gallerySchema.safeParse({ url: "relative.jpg" }).success)
      .toBe(false);
  });
  it("brand/collection/content slugs are url-safe", () => {
    expect(brandSchema.safeParse({ slug: "Pickloo!", name: "P" }).success)
      .toBe(false);
    expect(collectionSchema.safeParse({
      slug: "family-pack", name: "Family",
      productSlugs: ["cute-little-pickloo-250g"],
    }).success).toBe(true);
    expect(contentSchema.safeParse({ key: "privacy", body: "x" }).success)
      .toBe(true);
    expect(contentSchema.safeParse({ key: "Bad Key" }).success).toBe(false);
  });
  it("returns/refunds need a real order id and positive amount", () => {
    expect(returnCreateSchema.safeParse({ orderId: "PKL-1", reason: "damaged" })
      .success).toBe(true);
    expect(returnCreateSchema.safeParse({ orderId: "", reason: "x" }).success)
      .toBe(false);
    expect(returnUpdateSchema.safeParse({ status: "approved" }).success)
      .toBe(true);
    expect(returnUpdateSchema.safeParse({ status: "whatever" }).success)
      .toBe(false);
    expect(refundCreateSchema.safeParse({
      orderId: "PKL-1", amountPaisa: 0, reason: "damaged",
    }).success).toBe(false);
    expect(refundCreateSchema.safeParse({
      orderId: "PKL-1", amountPaisa: 47500, reason: "damaged jar",
    }).success).toBe(true);
  });
  it("settings + notification mark-read shapes", () => {
    expect(settingsSchema.safeParse({ codEnabled: true }).success).toBe(true);
    expect(notificationReadSchema.safeParse({ isRead: true }).success)
      .toBe(true);
    expect(notificationReadSchema.safeParse({ isRead: false }).success)
      .toBe(false);
  });
});

describe("verified seeds only", () => {
  it("brand + settings are the verified facts", () => {
    expect(BRAND_SEED.tagline).toBe("WE MAKE EVERYDAY FOOD EXCITING");
    expect(STORE_SETTINGS_SEED).toMatchObject({
      address: "Inaruwa-1, Sunsari, Nepal",
      phone: "+977 9716311232",
      email: "iconiquepickloo@gmail.com",
      codEnabled: true,
      onlinePaymentsNote: "",
    });
  });
  it("content blocks seed empty keys only", () => {
    expect(CONTENT_SEED.map((c) => c.key)).toEqual(
      ["hero", "faq", "contact", "footer", "about", "policies"]);
  });
  it("gallery seed = existing owner photos on disk, unique", () => {
    expect(GALLERY_SEED).toHaveLength(12);
    expect(new Set(GALLERY_SEED.map((g) => g.url)).size).toBe(12);
    for (const img of GALLERY_SEED)
      expect(existsSync(join(process.cwd(), "public", img.url)),
        img.url).toBe(true);
  });
});

describe("storefront content helpers", () => {
  it("splits CMS body into paragraphs", () => {
    expect(contentParagraphs("One.\n\nTwo.\nStill two.\n\n\nThree."))
      .toEqual(["One.", "Two.\nStill two.", "Three."]);
    expect(contentParagraphs("  ")).toEqual([]);
  });
});
