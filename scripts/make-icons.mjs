// Membuat ikon PWA & tanda logo dari logo SAMPAI (design/stitch/logo_sampai/screen.jpeg).
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const SRC = "design/stitch/logo_sampai/screen.jpeg";
mkdirSync("public/icons", { recursive: true });

// Ikon aplikasi: logo utuh (latar navy, tanda di tengah) aman untuk ikon maskable.
for (const size of [192, 512]) {
  await sharp(SRC).resize(size, size).png().toFile(`public/icons/icon-${size}.png`);
}
await sharp(SRC).resize(180, 180).png().toFile("public/icons/apple-touch-icon.png");
await sharp(SRC).resize(64, 64).png().toFile("src/app/icon.png");
// favicon.ico berisi PNG 48 px (didukung semua peramban modern) agar permintaan /favicon.ico tidak 404
await sharp(SRC).resize(48, 48).png().toFile("public/favicon.ico");

// Tanda logo terpotong rapat untuk header (ditampilkan 32-40px).
await sharp(SRC)
  .extract({ left: 262, top: 262, width: 500, height: 500 })
  .resize(128, 128)
  .png()
  .toFile("public/logo-mark.png");

console.log("Ikon dibuat di public/icons, public/logo-mark.png, src/app/icon.png");
