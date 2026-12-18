// F-AI-01: pemeriksaan foto bukti terima (Gemini multimodal), cadangan aturan kecerahan.

import { generate, hasGemini, parseJson, tidy } from "./gemini";
import { photoCheckByRules, type PhotoCheck } from "../data/photo-check-client";
import type { PhotoStats } from "../offline/queue";

export async function checkPhotoServer(dataUrl: string, stats: PhotoStats | null): Promise<PhotoCheck> {
  const m = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m || !hasGemini()) return photoCheckByRules(stats);
  try {
    const res = await generate({
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType: m[1], data: m[2] } },
            {
              text: "Ini foto bukti serah terima paket bansos (beras/sembako) di rumah warga. Nilai apakah foto layak sebagai bukti: cukup terang, tidak buram, dan paket bansos terlihat. Jangan mengenali atau mendeskripsikan identitas orang. Jawab JSON.",
            },
          ],
        },
      ],
      config: {
        temperature: 0,
        responseMimeType: "application/json",
        responseJsonSchema: {
          type: "object",
          properties: {
            layak: { type: "boolean" },
            alasan: { type: "string", description: "Paling banyak 12 kata, bahasa Indonesia, huruf kecil" },
          },
          required: ["layak", "alasan"],
        },
      },
    });
    const j = parseJson<{ layak: boolean; alasan: string }>(res.text);
    if (!j) return photoCheckByRules(stats);
    return { status: j.layak ? "VALID" : "MERAGUKAN", note: j.layak ? null : tidy(j.alasan), source: "gemini" };
  } catch {
    return photoCheckByRules(stats);
  }
}
