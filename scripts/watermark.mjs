/**
 * Watermarks the product photos in place (2026-12-28, copying
 * protection): "pickloo.com.np" bottom-right at 28% opacity, white
 * fill with a dark outline so it reads on both the white packshot
 * background and dark lifestyle shots.
 *
 * Originals are backed up OUTSIDE the repo and outside public/ —
 * ~/workspace/pickloo-originals-backup/ — so they are never deployed
 * or served. Re-running reads from the backup when one exists, so
 * the watermark is never applied twice. Delete the backup copy of a
 * file first if you replace that photo with a new original.
 *
 * Only the product photos are watermarked (the three packshots +
 * jar-250g). Logo, hero and other brand/lifestyle images are left
 * alone. Usage: node scripts/watermark.mjs [file.jpg ...]
 */
import { copyFile, mkdir, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import sharp from "sharp";

const IMAGE_DIR = "public/images/pickloo";
const BACKUP_DIR = join(homedir(), "workspace", "pickloo-originals-backup");
const TEXT = "pickloo.com.np";
const OPACITY = 0.28;

const DEFAULT_TARGETS = [
  "product-250g.jpg",
  "product-500g.jpg",
  "product-1000g.jpg",
  "jar-250g.jpg",
];

const targets = process.argv.slice(2).length
  ? process.argv.slice(2).map((f) => basename(f))
  : DEFAULT_TARGETS;

await mkdir(BACKUP_DIR, { recursive: true });

for (const name of targets) {
  const livePath = join(IMAGE_DIR, name);
  const backupPath = join(BACKUP_DIR, name);
  if (!existsSync(backupPath)) {
    await copyFile(livePath, backupPath);
    console.log(`[watermark] backed up original -> ${backupPath}`);
  }
  const source = backupPath; // always watermark from the clean original
  const { width, height } = await sharp(source).metadata();
  const fontSize = Math.round(width * 0.034);
  const pad = Math.round(width * 0.025);
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <text x="${width - pad}" y="${height - pad}" text-anchor="end"
    font-family="DejaVu Sans, Liberation Sans, Arial, sans-serif"
    font-size="${fontSize}" font-weight="700" letter-spacing="0.5"
    fill="#ffffff" stroke="#1a1a1a" stroke-width="${Math.max(1, fontSize / 7)}"
    paint-order="stroke" opacity="${OPACITY}">${TEXT}</text>
</svg>`;
  const before = (await stat(livePath)).size;
  const tmpPath = `${livePath}.tmp.jpg`;
  await sharp(source)
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(tmpPath);
  await copyFile(tmpPath, livePath);
  const { unlink } = await import("node:fs/promises");
  await unlink(tmpPath);
  const after = (await stat(livePath)).size;
  const meta = await sharp(livePath).metadata();
  console.log(
    `[watermark] ${name} ${meta.width}x${meta.height} ${(before / 1024).toFixed(0)}KB -> ${(after / 1024).toFixed(0)}KB`,
  );
}
console.log(`[watermark] done. Originals kept in ${BACKUP_DIR} (not deployed).`);
