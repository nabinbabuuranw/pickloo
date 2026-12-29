// Generates every Pickloo icon from public/images/pickloo/crown.jpg.
// Run: npm run icons   (re-run after the crown asset changes)
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const SRC = "public/images/pickloo/crown.jpg";
const OUT = "public/icons";
// Measured on the source: white margin 16px left, 19px top; circle is 480x474.
const CROP = { left: 16, top: 19, width: 480, height: 474 };
const BLACK = "#0a0a0a"; // --color-label-black
const GOLD = "#f5b301";  // --color-brand-yellow

await mkdir(OUT, { recursive: true });

const square = (size) =>
  sharp(SRC).extract(CROP).resize(size, size, { fit: "cover" })
    .flatten({ background: "#ffffff" })   // stays opaque: iOS needs this
    .png({ compressionLevel: 9, palette: true, quality: 90 });

// Square icons, white corners kept (tab, Android non-maskable, Windows).
await square(192).toFile(`${OUT}/icon-192.png`);
await square(512).toFile(`${OUT}/icon-512.png`);
await square(150).toFile(`${OUT}/tile-150.png`);
// iOS: 180x180, opaque, written to both the new and the legacy path.
await square(180).toFile(`${OUT}/apple-touch-icon.png`);
await square(180).toFile("public/apple-touch-icon.png");

// Maskable: black to all four edges, crown untouched inside the safe zone.
const mask = Buffer.from(
  '<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg"><circle cx="256" cy="256" r="240" fill="#fff"/></svg>',
);
const circle = await sharp(SRC).extract(CROP).resize(512, 512, { fit: "cover" })
  .ensureAlpha()                                   // required: dest-in needs an alpha channel
  .composite([{ input: mask, blend: "dest-in" }])
  .png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: BLACK } })
  .composite([{ input: circle }])
  .flatten({ background: BLACK }) // opaque: no alpha channel in the output
  .removeAlpha()
  .png({ compressionLevel: 9, palette: true, quality: 90 }).toFile(`${OUT}/maskable-512.png`);

// 96px copy for embedding in the SVG favicon.
const small = await square(96).toBuffer();
const b64 = small.toString("base64");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Pickloo">
  <style>
    .ring { fill: none; stroke: transparent; stroke-width: 2; }
    @media (prefers-color-scheme: dark) { .ring { stroke: ${GOLD}; } }
  </style>
  <image href="data:image/png;base64,${b64}" width="64" height="64"/>
  <circle class="ring" cx="32" cy="32" r="30"/>
</svg>
`;
await writeFile(path.join("public/icon.svg"), svg);

// favicon.ico: 16/32/48 RGBA PNG frames. Next's image pipeline rejects
// RGB (no-alpha) PNG frames inside an .ico, so regenerate rather than
// keeping the old RGB file.
const icoSizes = [16, 32, 48];
const frames = [];
for (const size of icoSizes) {
  frames.push(await square(size).ensureAlpha().png().toBuffer());
}
const header = Buffer.alloc(6 + icoSizes.length * 16);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(icoSizes.length, 4);
let offset = header.length;
frames.forEach((frame, i) => {
  const e = 6 + i * 16;
  header[e] = icoSizes[i] === 256 ? 0 : icoSizes[i];
  header[e + 1] = icoSizes[i] === 256 ? 0 : icoSizes[i];
  header.writeUInt16LE(1, e + 4); // planes
  header.writeUInt16LE(32, e + 6); // bits per pixel
  header.writeUInt32LE(frame.length, e + 8);
  header.writeUInt32LE(offset, e + 12);
  offset += frame.length;
});
await writeFile("public/favicon.ico", Buffer.concat([header, ...frames]));

console.log("icons written to public/icons, public/apple-touch-icon.png, public/icon.svg and public/favicon.ico");
