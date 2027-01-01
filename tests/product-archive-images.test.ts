import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  archiveActionError, DEFAULT_PRODUCT_REDIRECT, isArchivedProduct,
  isStorefrontVisible, normalizeRedirectTo, priceChangeError,
} from "@/lib/product-archive";
import {
  defaultAltText, isValidBlurDataUrl, normalizeProductImages,
  orphanedImageUrls, siblingVariantUrl, sniffImageFormat,
  validateImageUpload,
} from "@/lib/image-upload";
import {
  ImageProcessingError, processProductImage,
} from "@/lib/server/image-processing";
import { isDeletableStoredImageUrl } from "@/lib/server/image-storage";
import { productSchema } from "@/lib/server/admin-resources";

/** Stages 2-4 backend: product archive/restore, price gate, content
 * history, image blur/alt/decode/HEIC/orphan cleanup. */
const root = path.resolve(__dirname, "..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");

describe("archive redirect target", () => {
  it("defaults to /shop", () => {
    expect(DEFAULT_PRODUCT_REDIRECT).toBe("/shop");
    expect(normalizeRedirectTo(undefined)).toBe("/shop");
    expect(normalizeRedirectTo("")).toBe("/shop");
    expect(normalizeRedirectTo("  /shop  ")).toBe("/shop");
  });
  it("allows same-site paths incl. replacement product", () => {
    expect(normalizeRedirectTo("/products/lovely-medium-pickloo-500g"))
      .toBe("/products/lovely-medium-pickloo-500g");
    expect(normalizeRedirectTo("/")).toBe("/");
  });
  it("rejects open-redirect shapes", () => {
    for (const bad of [
      "https://evil.example", "//evil.example", "/\\evil.example",
      "javascript:alert(1)", "/shop now", "/#frag", 42, {},
    ]) expect(normalizeRedirectTo(bad)).toBeNull();
  });
  it("visibility needs active AND not archived", () => {
    expect(isStorefrontVisible({ is_active: true, archived_at: null })).toBe(true);
    expect(isStorefrontVisible({ is_active: true, archived_at: "2027-01-01" })).toBe(false);
    expect(isStorefrontVisible({ is_active: false, archived_at: null })).toBe(false);
    expect(isArchivedProduct({ archivedAt: new Date() })).toBe(true);
    expect(isArchivedProduct(null)).toBe(false);
  });
});

describe("price change + archive are super_admin only", () => {
  const before = { price_paisa: 47500, compare_at_paisa: 60000 };
  it("super_admin may change price and compare-at", () => {
    expect(priceChangeError("super_admin", { pricePaisa: 50000 }, before)).toBeNull();
    expect(priceChangeError("super_admin", { compareAtPaisa: null }, before)).toBeNull();
  });
  it("staff roles and no-role may not change price", () => {
    for (const role of ["staff", "inventory", "finance", null, undefined] as const)
      expect(priceChangeError(role, { pricePaisa: 1 }, before)).toMatch(/super admin/);
    expect(priceChangeError("inventory", { compareAtPaisa: 1 }, before))
      .toMatch(/super admin/);
  });
  it("re-saving the same price is not a change", () => {
    expect(priceChangeError("staff",
      { pricePaisa: 47500, compareAtPaisa: 60000 }, before)).toBeNull();
    expect(priceChangeError("staff", {}, before)).toBeNull();
  });
  it("creating a product sets its price (super_admin only)", () => {
    expect(priceChangeError("staff", { pricePaisa: 47500 }, null)).toMatch(/super admin/);
    expect(priceChangeError("super_admin", { pricePaisa: 47500 }, null)).toBeNull();
  });
  it("archive/restore gate", () => {
    expect(archiveActionError("super_admin")).toBeNull();
    expect(archiveActionError("staff")).toMatch(/super admin/);
    expect(archiveActionError(null)).toMatch(/super admin/);
  });
});

describe("alt text required/default + blur validation", () => {
  it("explicit alt wins, then product, then file, then default", () => {
    expect(defaultAltText({ alt: " Jar on cloth " })).toBe("Jar on cloth");
    expect(defaultAltText({ productName: "Cute Little Pickloo" }))
      .toContain("Cute Little Pickloo");
    expect(defaultAltText({ fileName: "jar-and-bowl.jpg" })).toContain("jar and bowl");
    expect(defaultAltText({ fileName: "IMG_2041.HEIC" })).toBe("Pickloo product photo");
    expect(defaultAltText({})).toBe("Pickloo product photo");
  });
  it("normalize fills empty alt and drops bogus blur", () => {
    const [img] = normalizeProductImages(
      [{ url: "https://cdn.example/a-1600.webp", alt: "", blurDataUrl: "https://evil" }],
      "Cute Little Pickloo", 250);
    expect(img.alt).toBe("Cute Little Pickloo 250 gm chicken pickle jar");
    expect(img.blurDataUrl).toBeUndefined();
    const blur = "data:image/webp;base64,UklGRg==";
    expect(isValidBlurDataUrl(blur)).toBe(true);
    expect(normalizeProductImages([{ url: "/a.jpg", alt: "x", blurDataUrl: blur }])[0]
      .blurDataUrl).toBe(blur);
  });
  it("product schema accepts card/blur/redirect, rejects bad redirect", () => {
    const base = { slug: "test-250g", name: "Test", weightGrams: 250, pricePaisa: 100 };
    expect(productSchema.parse({ ...base, redirectTo: "/shop" }).redirectTo).toBe("/shop");
    expect(() => productSchema.parse({ ...base, redirectTo: "https://evil.example" }))
      .toThrow();
    expect(productSchema.parse({ ...base, images: [{
      url: "https://cdn.example/a-1600.webp", alt: "",
      cardUrl: "https://cdn.example/a-800.webp",
      blurDataUrl: "data:image/webp;base64,UklGRg==",
    }] }).images?.[0].cardUrl).toContain("-800");
  });
});

describe("orphan cleanup computation", () => {
  it("derives the card sibling both ways", () => {
    expect(siblingVariantUrl("https://cdn.example/products/x-1600.webp"))
      .toBe("https://cdn.example/products/x-800.webp");
    expect(siblingVariantUrl("https://cdn.example/products/x-800.webp"))
      .toBe("https://cdn.example/products/x-1600.webp");
    expect(siblingVariantUrl("/images/pickloo/crown.jpg")).toBeNull();
  });
  it("removed image orphans url + card; kept and site defaults stay", () => {
    const before = [
      { url: "https://cdn.example/a-1600.webp", alt: "a" },
      { url: "https://cdn.example/b-1600.webp", alt: "b",
        cardUrl: "https://cdn.example/b-800.webp" },
      { url: "/images/pickloo/crown.jpg", alt: "default" },
    ];
    const after = [before[1]];
    expect(orphanedImageUrls(before, after).sort()).toEqual([
      "https://cdn.example/a-1600.webp",
      "https://cdn.example/a-800.webp",
    ]);
    expect(orphanedImageUrls(before, before)).toEqual([]);
  });
  it("only storage-issued URLs are deletable", () => {
    const blobEnv = { BLOB_READ_WRITE_TOKEN: "x" };
    expect(isDeletableStoredImageUrl(
      "https://abc.public.blob.vercel-storage.com/products/a.webp", blobEnv)).toBe(true);
    expect(isDeletableStoredImageUrl("https://evil.example/a.webp", blobEnv)).toBe(false);
    expect(isDeletableStoredImageUrl("/images/pickloo/crown.jpg", blobEnv)).toBe(false);
    const s3Env = {
      IMAGE_STORAGE_ENDPOINT: "https://r2.example", IMAGE_STORAGE_BUCKET: "b",
      IMAGE_STORAGE_ACCESS_KEY: "k", IMAGE_STORAGE_SECRET_KEY: "s",
      IMAGE_STORAGE_PUBLIC_URL: "https://cdn.example",
    };
    expect(isDeletableStoredImageUrl("https://cdn.example/products/a.webp", s3Env)).toBe(true);
    expect(isDeletableStoredImageUrl("https://cdn.example.evil.com/a.webp", s3Env)).toBe(false);
    expect(isDeletableStoredImageUrl("https://cdn.example/a.webp", {})).toBe(false);
  });
});

describe("magic-byte sniffing", () => {
  it("sniffs jpeg/png/webp/gif/svg and ftyp brands", () => {
    expect(sniffImageFormat(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpeg");
    expect(sniffImageFormat(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("png");
    expect(sniffImageFormat(Buffer.from("RIFFxxxxWEBP"))).toBe("webp");
    expect(sniffImageFormat(Buffer.from("GIF89a"))).toBe("gif");
    const ftyp = (brand: string) =>
      Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from(`ftyp${brand}`)]);
    expect(sniffImageFormat(ftyp("avif"))).toBe("avif");
    expect(sniffImageFormat(ftyp("heic"))).toBe("heic");
    expect(sniffImageFormat(ftyp("mif1"))).toBe("heic");
    expect(sniffImageFormat(Buffer.from("not an image"))).toBe("unknown");
  });
  it("heic passes the type gate so the server can try to convert", () => {
    expect(validateImageUpload("image/heic", 1000).ok).toBe(true);
    expect(validateImageUpload("image/gif", 1000).ok).toBe(false);
  });
});

describe("decode validation + variants (real sharp)", () => {
  const makePng = (w = 64, h = 48) => sharp({
    create: { width: w, height: h, channels: 3, background: { r: 160, g: 30, b: 30 } },
  }).png().toBuffer();

  it("png -> 1600/800 webp variants + tiny blur data URL", async () => {
    const out = await processProductImage(await makePng(), "image/png");
    expect(out.format).toBe("png");
    expect(out.width).toBe(64);
    expect(sniffImageFormat(out.large)).toBe("webp");
    expect(sniffImageFormat(out.card)).toBe("webp");
    expect(out.blurDataUrl).toMatch(/^data:image\/webp;base64,/);
    expect(isValidBlurDataUrl(out.blurDataUrl)).toBe(true);
    const blurMeta = await sharp(
      Buffer.from(out.blurDataUrl.split(",")[1], "base64")).metadata();
    expect(blurMeta.width).toBeLessThanOrEqual(20);
  });
  it("avif converts to webp", async () => {
    const avif = await sharp({
      create: { width: 32, height: 32, channels: 3, background: { r: 0, g: 120, b: 0 } },
    }).avif().toBuffer();
    const out = await processProductImage(avif, "image/avif");
    expect(out.format).toBe("avif");
    expect(sniffImageFormat(out.large)).toBe("webp");
  });
  it("spoofed declared type is rejected by bytes", async () => {
    await expect(processProductImage(await makePng(), "image/jpeg"))
      .rejects.toMatchObject({ status: 415, code: "IMAGE_TYPE_MISMATCH" });
    await expect(processProductImage(Buffer.from("hello"), "image/png"))
      .rejects.toBeInstanceOf(ImageProcessingError);
  });
  it("truncated image fails full decode, not just metadata", async () => {
    const png = await makePng(200, 200);
    await expect(processProductImage(png.subarray(0, 60), "image/png"))
      .rejects.toMatchObject({ code: "IMAGE_DECODE_FAILED" });
  });
  it("heic bytes: converts if decoder exists, else honest 415", async () => {
    // Minimal HEIC ftyp header; this sharp build has no HEVC decoder
    // (heif input is AVIF-only), so decode must fail with the hint.
    const heic = Buffer.concat([
      Buffer.from([0, 0, 0, 24]), Buffer.from("ftypheic"),
      Buffer.from([0, 0, 0, 0]), Buffer.from("mif1heic"),
      Buffer.alloc(64),
    ]);
    await expect(processProductImage(heic, "image/heic"))
      .rejects.toMatchObject({ status: 415, code: "HEIC_UNSUPPORTED" });
  });
});

describe("schema + wiring pins", () => {
  it("migration 0010 and db.ts mirror carry the same objects", () => {
    const migration = read("migrations/0010_product_archive_content_history_images.sql");
    const db = read("src/lib/server/db.ts");
    for (const needle of [
      "archived_at", "archived_by", "redirect_to", "DEFAULT '/shop'",
      "content_history", "image_alt", "image_blur_data_url",
      "products_archived_idx", "products_redirect_to_check",
      "gallery_images ADD COLUMN IF NOT EXISTS alt",
      "gallery_images ADD COLUMN IF NOT EXISTS blur_data_url",
    ]) {
      expect(migration).toContain(needle);
      expect(db).toContain(needle);
    }
    expect(migration).not.toMatch(/DROP TABLE|DROP COLUMN|DELETE FROM products/);
  });
  it("no permanent product delete; archive/restore + history wired", () => {
    const admin = read("src/lib/server/admin-resources.ts");
    expect(admin).not.toMatch(/DELETE FROM products/);
    expect(admin).toContain("export async function adminRestore");
    expect(admin).toContain("archived_at = COALESCE(archived_at, now())");
    expect(admin).toContain("recordContentHistory");
    expect(admin).toContain("priceChangeError(actorRole");
    expect(admin).toContain("orphanedImageUrls(before, images)");
    const catalogue = read("src/lib/server/catalogue.ts");
    expect(catalogue).toContain("archived_at IS NULL");
    expect(catalogue).toContain("getArchivedProductRedirect");
  });
  it("upload route returns blur/alt and cleans partial uploads", () => {
    const route = read("src/app/api/admin/uploads/route.ts");
    expect(route).toContain("processProductImage");
    expect(route).toContain("blurDataUrl");
    expect(route).toContain("deleteStoredImages(uploaded)");
    expect(route).toContain("orphanedImageUrls([{ url, cardUrl }], [])");
  });
});
