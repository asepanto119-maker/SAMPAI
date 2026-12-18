// Admin Dinsos menambah penerima ke data simulasi (tanpa NIK). Hash kunci cek status dibuat dengan salt server.
// Lokasi rumah wajib dan diperiksa ulang di server (batas kota, jarak ke kelurahan, konfirmasi petugas).

import { requireUser } from "@/lib/server/auth";
import { createRecipient } from "@/lib/server/repo";
import type { RecipientRequest } from "@/lib/domain/actions";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await requireUser(req, ["admin_dinsos"]);
  if (user instanceof Response) return user;
  const b = (await req.json().catch(() => null)) as RecipientRequest | null;
  if (!b || typeof b.nama !== "string" || b.nama.trim().length < 2 || !/^\d{1,3}$/.test(b.rt ?? "") || !/^\d{1,3}$/.test(b.rw ?? "")) {
    return Response.json({ error: "Data penerima tidak lengkap." }, { status: 400 });
  }
  const r = await createRecipient(user, {
    nama: b.nama.slice(0, 80), rt: b.rt, rw: b.rw, kelurahan: String(b.kelurahan), item_type: String(b.item_type).slice(0, 80),
    priority: b.priority === "LANSIA" || b.priority === "DISABILITAS" ? b.priority : null,
    lokasi: b.lokasi,
  });
  return r.ok ? Response.json(r) : Response.json({ error: r.reason }, { status: 400 });
}
