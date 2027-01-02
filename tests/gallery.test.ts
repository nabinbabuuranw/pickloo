import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  moveGalleryItem, renumberGallery, resolveGalleryImages, toGalleryItem,
  upsertGalleryItem, type GalleryItem,
} from "@/lib/gallery";
import { GALLERY_SEED } from "@/lib/site-content";
import {
  galleryItemSchema, galleryListSchema,
} from "@/lib/server/gallery";

const read = (p: string) => readFileSync(p, "utf8");
const item = (url: string, extra: Partial<GalleryItem> = {}): GalleryItem => ({
  id: null, url, caption: "", alt: "", blurDataUrl: "",
  isActive: true, sortOrder: 0, ...extra,
});

describe("gallery list logic", () => {
  it("upsert by URL updates in place, never duplicates", () => {
    const start = [item("/a.jpg", { id: 1, caption: "A" }), item("/b.jpg", { id: 2 })];
    const next = upsertGalleryItem(start,
      item("/a.jpg", { caption: "A2", alt: "alt a" }));
    expect(next).toHaveLength(2);
    expect(next[0]).toMatchObject({ id: 1, caption: "A2", alt: "alt a" });
    expect(next[1].url).toBe("/b.jpg");
    // Blank incoming fields do not erase saved text.
    const blank = upsertGalleryItem(next, item("/a.jpg"));
    expect(blank[0].caption).toBe("A2");
    // A new URL appends.
    expect(upsertGalleryItem(start, item("/c.jpg"))).toHaveLength(3);
  });

  it("move up/down/drag renumbers sort_order from position", () => {
    const start = renumberGallery([item("/a.jpg"), item("/b.jpg"), item("/c.jpg")]);
    expect(moveGalleryItem(start, 0, 1).map((g) => [g.url, g.sortOrder]))
      .toEqual([["/b.jpg", 0], ["/a.jpg", 1], ["/c.jpg", 2]]);
    expect(moveGalleryItem(start, 2, 0).map((g) => g.url))
      .toEqual(["/c.jpg", "/a.jpg", "/b.jpg"]);
    // Out-of-range moves are no-ops (first up / last down).
    expect(moveGalleryItem(start, 0, -1).map((g) => g.url))
      .toEqual(["/a.jpg", "/b.jpg", "/c.jpg"]);
    expect(moveGalleryItem(start, 2, 3).map((g) => g.url))
      .toEqual(["/a.jpg", "/b.jpg", "/c.jpg"]);
  });

  it("toGalleryItem maps DB rows and fills alt from caption", () => {
    expect(toGalleryItem({
      id: 7, url: "/x.jpg", caption: "Jar", alt: "", blur_data_url: "",
      is_active: false, sort_order: 3,
    })).toMatchObject({ id: 7, alt: "Jar", isActive: false, sortOrder: 3 });
  });
});

describe("storefront gallery resolution", () => {
  it("DB absent (null) falls back to the code seed", () => {
    const images = resolveGalleryImages(null, GALLERY_SEED);
    expect(images).toHaveLength(GALLERY_SEED.length);
    expect(images[0].url).toBe(GALLERY_SEED[0].url);
    expect(images.every((i) => i.alt.length > 0)).toBe(true);
  });

  it("DB present but none active hides the strip (no seed resurrection)", () => {
    expect(resolveGalleryImages([], GALLERY_SEED)).toEqual([]);
    expect(resolveGalleryImages(
      [{ url: "/a.jpg", caption: "A", is_active: false, sort_order: 0 }],
      GALLERY_SEED)).toEqual([]);
  });

  it("active DB rows win, ordered by sort_order", () => {
    const images = resolveGalleryImages([
      { url: "/b.jpg", caption: "B", alt: "bee", is_active: true, sort_order: 2 },
      { url: "/a.jpg", caption: "A", alt: "", is_active: true, sort_order: 1 },
      { url: "/off.jpg", caption: "Off", is_active: false, sort_order: 0 },
    ], GALLERY_SEED);
    expect(images.map((i) => i.url)).toEqual(["/a.jpg", "/b.jpg"]);
    expect(images[0].alt).toBe("A");
  });
});

describe("gallery API schemas", () => {
  it("item accepts site path / https, rejects script and relative", () => {
    expect(galleryItemSchema.safeParse({ url: "/images/pickloo/x.jpg" }).success).toBe(true);
    expect(galleryItemSchema.safeParse({ url: "https://cdn.example/x.webp", alt: "x" }).success).toBe(true);
    expect(galleryItemSchema.safeParse({ url: "javascript:alert(1)" }).success).toBe(false);
    expect(galleryItemSchema.safeParse({ url: "relative.jpg" }).success).toBe(false);
  });

  it("whole list rejects duplicate URLs and duplicate ids", () => {
    expect(galleryListSchema.safeParse({ items: [
      { url: "/a.jpg" }, { url: "/b.jpg", caption: "B", isActive: false },
    ] }).success).toBe(true);
    expect(galleryListSchema.safeParse({ items: [
      { url: "/a.jpg" }, { url: "/a.jpg" },
    ] }).success).toBe(false);
    expect(galleryListSchema.safeParse({ items: [
      { id: 1, url: "/a.jpg" }, { id: 1, url: "/b.jpg" },
    ] }).success).toBe(false);
    expect(galleryListSchema.safeParse({ items: [] }).success).toBe(true);
  });
});

describe("gallery wiring (source contract)", () => {
  it("PUT whole list is transactional with audit inside, upsert on URL", () => {
    const server = read("src/lib/server/gallery.ts");
    expect(server).toContain("withTransaction");
    expect(server).toContain("ON CONFLICT (url) DO UPDATE");
    expect(server).toContain("'gallery.replace'");
    expect(server).toContain("DELETE FROM gallery_images WHERE id = ANY");
    expect(server).toContain("deleteStoredImages");
    const route = read("src/app/api/admin/gallery/route.ts");
    expect(route).toContain("export async function PUT");
    expect(route).toContain("replaceGalleryList");
    expect(route).toContain("upsertGalleryImage");
    expect(route).toContain("requireAdmin");
  });

  it("real delete (row+blob) is separate from deactivate (PATCH)", () => {
    const server = read("src/lib/server/gallery.ts");
    expect(server).toContain("DELETE FROM gallery_images WHERE id = $1");
    expect(server).toContain("'gallery.delete'");
    expect(server).toContain("gallery.deactivate");
    const route = read("src/app/api/admin/gallery/[id]/route.ts");
    expect(route).toContain("export async function DELETE");
    expect(route).toContain("deleteGalleryImage");
    expect(route).toContain("patchGalleryImage");
    // Legacy archive path also really deletes gallery rows now.
    const resources = read("src/lib/server/admin-resources.ts");
    expect(resources).not.toContain("gallery.deactivate");
    expect(resources).toContain("deleteGalleryImage");
  });

  it("editor uploads with progress, inline alt/caption, reorder, no off-screen form", () => {
    const editor = read("src/components/admin-gallery.tsx");
    expect(editor).toContain('xhr.open("POST", "/api/admin/uploads")');
    expect(editor).toContain("xhr.upload.onprogress");
    expect(editor).toContain('role="progressbar"');
    expect(editor).toContain("moveGalleryItem");
    expect(editor).toContain("draggable");
    expect(editor).toContain("↑ Up");
    expect(editor).toContain("↓ Down");
    expect(editor).toContain("Deactivate");
    expect(editor).toContain("Delete");
    expect(editor).toContain('adminSend("PUT", "/api/admin/gallery"');
    expect(editor).toContain('adminSend("DELETE", `/api/admin/gallery/${item.id}`)');
    expect(editor).toContain("{ isActive: nextActive }");
    // Inline per-card editors, and the old bottom form is gone.
    expect(editor).toContain("g-caption-");
    expect(editor).toContain("g-alt-");
    const modules = read("src/components/admin-modules.tsx");
    expect(modules).not.toContain("Add image (URL / path)");
    expect(modules).toContain('export { RealGalleryPage } from "./admin-gallery"');
  });

  it("homepage strip reads DB active/sort_order with seed fallback, hides when empty", () => {
    const storefront = read("src/lib/server/storefront-content.ts");
    expect(storefront).toContain("getGalleryImages");
    expect(storefront).toContain("WHERE is_active = true");
    expect(storefront).toContain("ORDER BY sort_order, id");
    expect(storefront).toContain("resolveGalleryImages(null, GALLERY_SEED)");
    const strip = read("src/components/gallery-strip.tsx");
    expect(strip).toContain("if (images.length === 0) return null");
    expect(strip).toContain("data-gallery-strip");
    const home = read("src/app/page.tsx");
    expect(home).toContain("getGalleryImages()");
    expect(home).toContain("<GalleryStrip images={galleryImages} />");
  });
});
