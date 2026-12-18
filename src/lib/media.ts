// Kompresi foto di perangkat: JPEG maks. 640 px agar ringan dikirim dari lapangan dan disimpan di database.

import type { PhotoStats } from "./offline/queue";

export async function fileToCompressedDataUrl(file: Blob, maxSide = 640, quality = 0.62): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return canvas.toDataURL("image/jpeg", quality);
}

/** Kecerahan rata-rata & kontras sederhana (0-255) untuk pemeriksaan dasar tanpa AI */
export async function photoStats(dataUrl: string): Promise<PhotoStats> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const size = 64;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  let sum = 0;
  let sumSq = 0;
  const n = size * size;
  for (let i = 0; i < data.length; i += 4) {
    const y = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    sum += y;
    sumSq += y * y;
  }
  const mean = sum / n;
  return { mean: Math.round(mean), contrast: Math.round(Math.sqrt(Math.max(0, sumSq / n - mean * mean))) };
}

export function dataUrlBytes(dataUrl: string): number {
  const b64 = dataUrl.split(",")[1] ?? "";
  return Math.floor((b64.length * 3) / 4);
}
