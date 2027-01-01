import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  makePrimary, moveImage, NO_IMAGE_PLACEHOLDER, primaryImage,
  validateImageUpload, MAX_IMAGE_BYTES,
} from "@/lib/image-upload";
import { imageStorageKind } from "@/lib/server/image-storage";

/** PROMPT 10 pins: upload validation, reorder/primary, placeholder, auth. */
const root = path.resolve(__dirname, "..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");

describe("upload validation", () => {
  it("accepts jpeg/png/webp/avif up to 5MB", () => {
    for (const t of ["image/jpeg", "image/png", "image/webp", "image/avif"])
      expect(validateImageUpload(t, MAX_IMAGE_BYTES).ok).toBe(true);
  });
  it("rejects oversized and wrong types", () => {
    expect(validateImageUpload("image/jpeg", MAX_IMAGE_BYTES + 1).ok).toBe(false);
    expect(validateImageUpload("image/gif", 1000).ok).toBe(false);
    expect(validateImageUpload("application/pdf", 1000).ok).toBe(false);
    expect(validateImageUpload("image/png", 0).ok).toBe(false);
  });
});

describe("reorder / primary", () => {
  const imgs = [
    { url: "/a.jpg", alt: "a" }, { url: "/b.jpg", alt: "b" },
    { url: "/c.jpg", alt: "c" },
  ];
  it("makePrimary moves image to front", () => {
    expect(makePrimary(imgs, 2).map((i) => i.url))
      .toEqual(["/c.jpg", "/a.jpg", "/b.jpg"]);
    expect(makePrimary(imgs, 0)).toEqual(imgs);
  });
  it("moveImage reorders and guards bounds", () => {
    expect(moveImage(imgs, 0, 2).map((i) => i.url))
      .toEqual(["/b.jpg", "/c.jpg", "/a.jpg"]);
    expect(moveImage(imgs, 0, 9)).toEqual(imgs);
  });
  it("no image falls back to placeholder", () => {
    expect(primaryImage([], "")).toBe(NO_IMAGE_PLACEHOLDER);
    expect(primaryImage(undefined, "/x.jpg")).toBe("/x.jpg");
    expect(primaryImage(imgs, "/x.jpg")).toBe("/a.jpg");
  });
});

describe("storage config + auth gate", () => {
  it("detects blob, s3, and not-configured honestly", () => {
    expect(imageStorageKind({})).toBeNull();
    expect(imageStorageKind({ BLOB_READ_WRITE_TOKEN: "x" })).toBe("vercel-blob");
    expect(imageStorageKind({
      IMAGE_STORAGE_ENDPOINT: "https://r2.example",
      IMAGE_STORAGE_BUCKET: "b", IMAGE_STORAGE_ACCESS_KEY: "k",
      IMAGE_STORAGE_SECRET_KEY: "s", IMAGE_STORAGE_PUBLIC_URL: "https://cdn.example",
    })).toBe("s3");
    expect(imageStorageKind({ IMAGE_STORAGE_BUCKET: "b" })).toBeNull();
  });
  it("upload route is admin-only and sharp-processed", () => {
    const route = read("src/app/api/admin/uploads/route.ts");
    expect(route).toContain("requireAdmin");
    // Sharp decode/variants live in server/image-processing (stage 4).
    expect(route).toContain("processProductImage");
    expect(read("src/lib/server/image-processing.ts")).toContain("sharp");
    expect(route).toContain("STORAGE_NOT_CONFIGURED");
  });
});
