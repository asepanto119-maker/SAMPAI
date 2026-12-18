// Pemeriksaan foto bukti untuk Mode Demo: memanggil Route Handler (Gemini), cadangan aturan di perangkat.

import type { PhotoStats } from "../offline/queue";

export interface PhotoCheck {
  status: "VALID" | "MERAGUKAN";
  note: string | null;
  source: "gemini" | "aturan";
}

export function photoCheckByRules(stats: PhotoStats | null | undefined): PhotoCheck {
  const dark = (stats?.mean ?? 128) < 45;
  const flat = (stats?.contrast ?? 50) < 12;
  return {
    status: dark || flat ? "MERAGUKAN" : "VALID",
    note: dark ? "foto terlalu gelap" : flat ? "foto hampir polos, paket tidak terlihat" : null,
    source: "aturan",
  };
}

export async function checkPhotoRemote(dataUrl: string, stats: PhotoStats): Promise<PhotoCheck> {
  try {
    const res = await fetch("/api/ai/cek-foto", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image: dataUrl, stats }) });
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as PhotoCheck;
  } catch {
    return photoCheckByRules(stats);
  }
}
