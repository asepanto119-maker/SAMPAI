// F-AI-01 untuk Mode Demo: foto dikirim dari peramban. Mode MySQL memeriksa foto yang tersimpan di server.

import { checkPhotoServer } from "@/lib/server/photo-check";
import { rateLimit, tooMany } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!rateLimit(req, "cek-foto", 30, 60_000)) return tooMany();
  const body = (await req.json().catch(() => ({}))) as { image?: string; stats?: { mean: number; contrast: number } };
  if (!body.image || body.image.length > 2_000_000) return Response.json({ error: "Foto tidak valid atau terlalu besar." }, { status: 400 });
  return Response.json(await checkPhotoServer(body.image, body.stats ?? null));
}
