// Serah terima, bukti terima, dan jadwal ulang. Pelaku diambil dari sesi; transisi divalidasi state machine domain.

import { requireUser } from "@/lib/server/auth";
import { performAction } from "@/lib/server/repo";
import type { PackageAction } from "@/lib/domain/actions";

export const runtime = "nodejs";

const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,/;

export async function POST(req: Request) {
  const user = await requireUser(req, ["petugas_gudang", "petugas_kelurahan", "agen_perlinsos"]);
  if (user instanceof Response) return user;
  const a = (await req.json().catch(() => null)) as PackageAction | null;
  if (!a || !["handover", "deliver", "reschedule"].includes(a.kind) || typeof a.package_id !== "string") {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
  if ((a.kind === "deliver" || a.kind === "reschedule") && (!PHOTO_RE.test(a.photo_data_url ?? "") || a.photo_data_url.length > 900_000)) {
    return Response.json({ error: "Foto wajib dan maksimal ±650 KB." }, { status: 400 });
  }
  const r = await performAction(user, a);
  return r.ok ? Response.json(r) : Response.json({ ok: false, reason: r.reason }, { status: 409 });
}
