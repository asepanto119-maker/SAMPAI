// F-DIN-07: ringkasan eksekutif otomatis untuk laporan penyaluran.

import { generate, hasGemini, parseJson, tidy } from "@/lib/server/gemini";
import { rateLimit, tooMany } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!rateLimit(req, "laporan", 10, 60_000)) return tooMany();
  const body = (await req.json().catch(() => ({}))) as { facts?: Record<string, unknown> };
  if (!hasGemini() || !body.facts) return Response.json({ lines: [], source: "aturan" });
  try {
    const res = await generate({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Data agregat penyaluran bansos barang Kota Makassar (data simulasi):\n${JSON.stringify(body.facts).slice(0, 3000)}\n\nSusun ringkasan eksekutif tepat 3 butir untuk Kepala Dinas Sosial. Setiap butir satu kalimat, memakai angka dari data apa adanya (format Indonesia, misalnya 85,6% dan 1.712), tanpa menambah angka baru, tanpa tanda pisah panjang.`,
            },
          ],
        },
      ],
      config: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseJsonSchema: { type: "object", properties: { butir: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 3 } }, required: ["butir"] },
      },
    });
    const j = parseJson<{ butir: string[] }>(res.text);
    return Response.json({ lines: (j?.butir ?? []).map(tidy).slice(0, 3), source: j ? "gemini" : "aturan" });
  } catch {
    return Response.json({ lines: [], source: "aturan" });
  }
}
