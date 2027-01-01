import { createHash, createHmac } from "node:crypto";

/**
 * Product image storage. Vercel Blob when BLOB_READ_WRITE_TOKEN is set
 * (create a Blob store in Vercel → Storage, it injects the token), else
 * any S3-compatible bucket (Cloudflare R2 etc.) via env:
 *   IMAGE_STORAGE_ENDPOINT, IMAGE_STORAGE_BUCKET,
 *   IMAGE_STORAGE_ACCESS_KEY, IMAGE_STORAGE_SECRET_KEY,
 *   IMAGE_STORAGE_PUBLIC_URL
 * No credentials = honest not-configured state; uploads refuse.
 * Server-only. Secrets never leave env.
 */
export type StorageKind = "vercel-blob" | "s3" | null;

export function imageStorageKind(
  env: Record<string, string | undefined> = process.env,
): StorageKind {
  if (env.BLOB_READ_WRITE_TOKEN) return "vercel-blob";
  if (env.IMAGE_STORAGE_ENDPOINT && env.IMAGE_STORAGE_BUCKET &&
      env.IMAGE_STORAGE_ACCESS_KEY && env.IMAGE_STORAGE_SECRET_KEY &&
      env.IMAGE_STORAGE_PUBLIC_URL) return "s3";
  return null;
}

export function imageStorageConfigured(): boolean {
  return imageStorageKind() !== null;
}

export const STORAGE_SETUP_HINT =
  "Image storage is not configured. Create a Vercel Blob store " +
  "(Vercel dashboard → Storage → Create → Blob, connect to pickloo) " +
  "or set IMAGE_STORAGE_* env vars for an S3-compatible bucket, then redeploy.";

async function blobPut(pathname: string, body: Buffer): Promise<string> {
  const res = await fetch(
    `https://blob.vercel-storage.com/${pathname}`,
    {
      method: "PUT",
      headers: {
        authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}`,
        "content-type": "image/webp",
        "x-api-version": "7",
      },
      body: new Uint8Array(body),
    },
  );
  if (!res.ok) throw new Error(`Blob upload failed (${res.status})`);
  const data = (await res.json()) as { url: string };
  return data.url;
}

function s3Sign(method: string, key: string, bodyHash: string) {
  const endpoint = new URL(process.env.IMAGE_STORAGE_ENDPOINT!);
  const bucket = process.env.IMAGE_STORAGE_BUCKET!;
  const region = process.env.IMAGE_STORAGE_REGION || "auto";
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const host = endpoint.host;
  const uri = `/${bucket}/${key}`;
  const headers = `host:${host}\nx-amz-content-sha256:${bodyHash}\nx-amz-date:${amzDate}\n`;
  const signed = "host;x-amz-content-sha256;x-amz-date";
  const canonical = [method, uri, "", headers, signed, bodyHash].join("\n");
  const scope = `${date}/${region}/s3/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope,
    createHash("sha256").update(canonical).digest("hex")].join("\n");
  const hmac = (k: Buffer | string, v: string) =>
    createHmac("sha256", k).update(v).digest();
  const kDate = hmac(`AWS4${process.env.IMAGE_STORAGE_SECRET_KEY}`, date);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");
  const signature = createHmac("sha256", kSigning).update(toSign).digest("hex");
  return {
    url: `${endpoint.origin}${uri}`,
    headers: {
      "x-amz-content-sha256": bodyHash,
      "x-amz-date": amzDate,
      authorization:
        `AWS4-HMAC-SHA256 Credential=${process.env.IMAGE_STORAGE_ACCESS_KEY}/${scope}, ` +
        `SignedHeaders=${signed}, Signature=${signature}`,
    },
  };
}

async function s3Put(key: string, body: Buffer): Promise<string> {
  const hash = createHash("sha256").update(body).digest("hex");
  const { url, headers } = s3Sign("PUT", key, hash);
  const res = await fetch(url, {
    method: "PUT",
    headers: { ...headers, "content-type": "image/webp" },
    body: new Uint8Array(body),
  });
  if (!res.ok) throw new Error(`Storage upload failed (${res.status})`);
  return `${process.env.IMAGE_STORAGE_PUBLIC_URL!.replace(/\/$/, "")}/${key}`;
}

export async function uploadProductImage(
  pathname: string, body: Buffer,
): Promise<string> {
  const kind = imageStorageKind();
  if (kind === "vercel-blob") return blobPut(pathname, body);
  if (kind === "s3") return s3Put(pathname, body);
  throw new Error(STORAGE_SETUP_HINT);
}

/**
 * Only URLs this storage actually issued may be deleted: site-path
 * defaults (/images/...) are never deletable, blob URLs must be on a
 * Vercel Blob host, S3 URLs under the configured public base.
 */
export function isDeletableStoredImageUrl(
  url: string,
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (!url || url.startsWith("/")) return false;
  const kind = imageStorageKind(env);
  if (kind === "vercel-blob") {
    try {
      const host = new URL(url).hostname;
      return host.endsWith(".public.blob.vercel-storage.com") ||
        host === "blob.vercel-storage.com";
    } catch {
      return false;
    }
  }
  if (kind === "s3") {
    const base = (env.IMAGE_STORAGE_PUBLIC_URL ?? "").replace(/\/$/, "");
    return Boolean(base) && url.startsWith(base + "/");
  }
  return false;
}

/** Delete a previously uploaded image; logs, never throws to caller. */
export async function deleteStoredImage(url: string): Promise<boolean> {
  try {
    const kind = imageStorageKind();
    if (!kind || !isDeletableStoredImageUrl(url)) return false;
    if (kind === "vercel-blob") {
      const res = await fetch("https://blob.vercel-storage.com/delete", {
        method: "POST",
        headers: {
          authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}`,
          "content-type": "application/json",
          "x-api-version": "7",
        },
        body: JSON.stringify({ urls: [url] }),
      });
      console.info(`[image-storage] blob delete ${url} -> ${res.status}`);
      return res.ok;
    }
    const publicBase = process.env.IMAGE_STORAGE_PUBLIC_URL!.replace(/\/$/, "");
    if (!url.startsWith(publicBase + "/")) return false;
    const key = url.slice(publicBase.length + 1);
    const hash = createHash("sha256").update("").digest("hex");
    const { url: deleteUrl, headers } = s3Sign("DELETE", key, hash);
    const res = await fetch(deleteUrl, { method: "DELETE", headers });
    console.info(`[image-storage] s3 delete ${key} -> ${res.status}`);
    return res.ok;
  } catch (err) {
    console.error("[image-storage] delete failed", url, err);
    return false;
  }
}

/**
 * Best-effort orphan cleanup for a set of URLs (image removed or
 * replaced, upload partially failed). Dedupes, skips non-deletable
 * URLs, never throws; returns how many deletions storage confirmed.
 */
export async function deleteStoredImages(urls: readonly string[]): Promise<number> {
  const unique = [...new Set(urls.filter(Boolean))];
  const results = await Promise.all(unique.map((u) => deleteStoredImage(u)));
  return results.filter(Boolean).length;
}
