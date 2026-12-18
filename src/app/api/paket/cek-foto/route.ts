// Pemeriksaan foto bukti yang tersimpan di server (hasil tidak bisa dipalsukan dari peramban).

import { requireUser } from "@/lib/server/auth";
import { getProofPhoto, savePhotoCheck } from "@/lib/server/repo";
import { checkPhotoServer } from "@/lib/server/photo-check";
import { rateLimit, tooMany } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!rateLimit(req, "cek-foto-server", 30, 60_000)) return tooMany();
  const user = await requireUser(req, ["agen_perlinsos"]);
  if (user instanceof Response) return user;
  const body = (await req.json().catch(() => ({}))) as { package_id?: string; stats?: { mean: number; contrast: number } };
  const photo = body.package_id ? await getProofPhoto(body.package_id) : null;
  if (!photo) return Response.json({ error: "Foto bukti tidak ditemukan." }, { status: 404 });
  const check = await checkPhotoServer(photo, body.stats ?? null);
  await savePhotoCheck(user, body.package_id!, check);
  return Response.json(check);
}
