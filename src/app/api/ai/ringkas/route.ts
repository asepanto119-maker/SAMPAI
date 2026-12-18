// F-AI-02: ringkasan 1-2 kalimat kejanggalan untuk pejabat Dinsos.

import { generate, hasGemini, tidy } from "@/lib/server/gemini";
import { rateLimit, tooMany } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!rateLimit(req, "ringkas", 30, 60_000)) return tooMany();
  const body = (await req.json().catch(() => ({}))) as { type?: string; facts?: Record<string, unknown>; rule_summary?: string };
  const fallback = { summary: body.rule_summary ?? "Kejanggalan terdeteksi oleh aturan sistem.", source: "aturan" };
  if (!hasGemini() || !body.facts) return Response.json(fallback);
  try {
    const res = await generate({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Jenis temuan: ${body.type}\nTemuan aturan: ${body.rule_summary}\nFakta (JSON): ${JSON.stringify(body.facts).slice(0, 1500)}\n\nTulis 1 sampai 2 kalimat bahasa Indonesia untuk pejabat Dinas Sosial: apa yang janggal dan langkah verifikasi yang disarankan. Jangan menuduh petugas tertentu, jangan menyebut nama orang, jangan memakai tanda pisah panjang.`,
            },
          ],
        },
      ],
      config: { temperature: 0.2, maxOutputTokens: 220 },
    });
    const text = res.text ? tidy(res.text) : "";
    return Response.json(text ? { summary: text, source: "gemini" } : fallback);
  } catch {
    return Response.json(fallback);
  }
}
