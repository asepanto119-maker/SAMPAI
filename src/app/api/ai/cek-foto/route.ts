// F-AI-01: pemeriksaan foto bukti terima (Gemini multimodal), cadangan aturan kecerahan.

import { generate, hasGemini, parseJson, tidy } from "@/lib/server/gemini";
import { rateLimit, tooMany } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

interface Body {
  image?: string;
  stats?: { mean: number; contrast: number };
}

function byRules(stats: Body["stats"]) {
  const dark = (stats?.mean ?? 128) < 45;
  const flat = (stats?.contrast ?? 50) < 12;
  return {
    status: dark || flat ? "MERAGUKAN" : "VALID",
    note: dark ? "foto terlalu gelap" : flat ? "foto hampir polos, paket tidak terlihat" : null,
    source: "aturan" as const,
  };
}

export async function POST(req: Request) {
  if (!rateLimit(req, "cek-foto", 30, 60_000)) return tooMany();
  const body = (await req.json().catch(() => ({}))) as Body;
  const m = body.image?.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m || m[2].length > 2_000_000) return Response.json({ error: "Foto tidak valid atau terlalu besar." }, { status: 400 });
  if (!hasGemini()) return Response.json(byRules(body.stats));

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
    if (!j) return Response.json(byRules(body.stats));
    return Response.json({ status: j.layak ? "VALID" : "MERAGUKAN", note: j.layak ? null : tidy(j.alasan), source: "gemini" });
  } catch {
    return Response.json(byRules(body.stats));
  }
}
