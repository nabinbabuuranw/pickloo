import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  deriveProductSlug, isValidProductSlug, newProductMessage,
  productSlugError,
} from "@/lib/product-form";
import {
  AdminResourceError, adminCreate,
} from "@/lib/server/admin-resources";

const read = (f: string) => readFileSync(f, "utf8");

describe("add product: slug derive + validate", () => {
  it("derives catalogue-style slugs from name + weight", () => {
    expect(deriveProductSlug("Chicken Pickle", 250)).toBe("chicken-pickle-250g");
    expect(deriveProductSlug("Cute Little Pickloo", "250"))
      .toBe("cute-little-pickloo-250g");
    expect(deriveProductSlug("  Spicy  Achar!! ", 500)).toBe("spicy-achar-500g");
    expect(deriveProductSlug("Chicken Pickle")).toBe("chicken-pickle");
    expect(deriveProductSlug("", 250)).toBe("");
  });
  it("does not duplicate a weight already in the name", () => {
    expect(deriveProductSlug("Pickloo 250 gm", 250)).toBe("pickloo-250g");
    expect(deriveProductSlug("Pickloo 250g", 250)).toBe("pickloo-250g");
    expect(deriveProductSlug("Pickloo 500 gm", 250)).toBe("pickloo-500-gm-250g");
  });
  it("validates format and duplicates", () => {
    expect(isValidProductSlug("chicken-pickle-250g")).toBe(true);
    expect(isValidProductSlug("Chicken Pickle")).toBe(false);
    expect(isValidProductSlug("-chicken-")).toBe(false);
    expect(isValidProductSlug("chicken--pickle")).toBe(false);
    expect(isValidProductSlug("a")).toBe(false);
    expect(productSlugError("")).toContain("required");
    expect(productSlugError("Bad Slug!")).toContain("lowercase");
    expect(productSlugError("taken-250g", ["taken-250g"]))
      .toContain("already used");
    expect(productSlugError("free-250g", ["taken-250g"])).toBe("");
  });
});

describe("add product: draft default + publish gate errors", () => {
  it("create-active with missing food facts is a 400, not a 500", async () => {
    // Gate runs before any DB write, so this needs no database.
    const attempt = adminCreate("products", {
      slug: "gate-test-250g", name: "Gate Test", weightGrams: 250,
      pricePaisa: 47500, isActive: true,
    }, "owner@example.com", "super_admin");
    await expect(attempt).rejects.toBeInstanceOf(AdminResourceError);
    await expect(adminCreate("products", {
      slug: "gate-test-250g", name: "Gate Test", weightGrams: 250,
      pricePaisa: 47500, isActive: true, stock: 5,
    }, "owner@example.com", "super_admin"))
      .rejects.toMatchObject({ status: 400 });
  });
  it("server: explicit draft default, gate only when publishing", () => {
    const a = read("src/lib/server/admin-resources.ts");
    expect(a).toContain("const isActive = d.isActive ?? false;");
    expect(a).not.toContain("d.isActive ?? true, images[0]");
    expect(a).not.toContain("d.isActive !== false");
  });
  it("server: create + publish/restore-via-update gates throw 400", () => {
    const a = read("src/lib/server/admin-resources.ts");
    expect(a.match(/throw new AdminResourceError\(gate, 400\)/g))
      .toHaveLength(2);
    expect(a).not.toContain("throw new Error(gate)");
    // Draft publish AND archived restore-to-live both gated.
    expect(a).toContain("(!beforeProduct.is_active || beforeProduct.archived_at)");
    // adminRestore itself returns an inactive draft (no gate needed).
    expect(a).toContain("is_active = false, updated_at = now()");
  });
});

describe("add product: complete form + success feedback", () => {
  const real = read("src/components/admin-real.tsx");
  it("form carries food facts, stock, category, images, toggle", () => {
    for (const needle of [
      '"ingredients", "Ingredients"', '"allergens", "Allergens"',
      '"netWeight", "Net weight"', '"shelfLife", "Shelf life"',
      '"storage", "Storage instructions"', '"foodLicence", "Food licence no."',
      'htmlFor="p-stock"', 'htmlFor="p-category"',
      'useAdminResource("categories")',
      "categorySlug: form.categorySlug",
      "images: newImages",
      "isActive: form.isActive",
      "isActive: false",
      "Publish live in the shop now",
      "Add draft product",
      "Add & publish product",
    ]) expect(real, needle).toContain(needle);
    // Images editor in held-by-form mode (no premature Save button).
    expect(real).toContain("onChange={setNewImages}");
  });
  it("slug auto-derives until edited and is validated inline", () => {
    expect(real).toContain("deriveProductSlug(value, form.weightGrams)");
    expect(real).toContain("deriveProductSlug(form.name, value)");
    expect(real).toContain("setSlugTouched");
    expect(real).toContain("productSlugError(form.slug, existingSlugs)");
    expect(real).toContain("aria-invalid={slugError ? true : undefined}");
  });
  it("publishing with missing facts is stopped client-side too", () => {
    expect(real).toContain("publishGateError({");
    expect(real).toContain("if (form.isActive && gateError)");
  });
  it("success scrolls to and highlights the new row, draft vs live", () => {
    expect(real).toContain("setHighlightSlug(createdSlug)");
    expect(real).toContain("product-row-${highlightSlug}");
    expect(real).toContain("scrollIntoView");
    expect(real).toContain("highlightSlug === p.slug");
    expect(real).toContain("newProductMessage({");
    expect(newProductMessage({ name: "Chicken Pickle", weightGrams: 250, isActive: false }))
      .toContain("added as a draft");
    expect(newProductMessage({ name: "Chicken Pickle", weightGrams: 250, isActive: false }))
      .toContain("hidden from the shop");
    expect(newProductMessage({ name: "Chicken Pickle", weightGrams: 250, isActive: true }))
      .toContain("live in the shop");
  });
  it("draft is labelled Draft (not Archived) and can be published", () => {
    expect(real).toContain('<Badge tone="amber">Draft</Badge>');
    expect(real).toContain('<Badge tone="green">Live</Badge>');
    expect(real).toContain('"Publish product"');
    expect(real).toContain('"all" | "active" | "draft" | "archived"');
  });
  it("images editor supports onChange and keeps card/blur variants", () => {
    const editor = read("src/components/product-images-editor.tsx");
    expect(editor).toContain("onChange?: (images: ProductImage[]) => void");
    expect(editor).toContain("onSave?: (images: ProductImage[]) => Promise<void>");
    expect(editor).toContain("data.cardUrl");
    expect(editor).toContain("data.blurDataUrl");
    expect(editor).toContain("it saves with the new product");
  });
});
