// Data Alamat Pengantaran: melengkapi lokasi rumah & patokan untuk penerima yang sudah ada di daftar Perlinsos.
// Admin Dinsos dan Petugas Kelurahan (khusus kelurahannya sendiri) boleh mengisi/memperbarui alamat.
// GET hanya mengembalikan daftar package_id yang sudah lengkap (tanpa koordinat untuk petugas kelurahan).

import { requireUser } from "@/lib/server/auth";
import { listLocationFilledIds, saveRecipientLocation } from "@/lib/server/repo";
import type { LocationInput } from "@/lib/domain/location";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const user = await requireUser(req, ["admin_dinsos", "petugas_kelurahan"]);
  if (user instanceof Response) return user;
  const ids = await listLocationFilledIds(user);
  return Response.json({ ids });
}

export async function PUT(req: Request) {
  const user = await requireUser(req, ["admin_dinsos", "petugas_kelurahan"]);
  if (user instanceof Response) return user;
  const body = (await req.json().catch(() => null)) as { package_id?: string; lokasi?: LocationInput } | null;
  if (!body || typeof body.package_id !== "string" || !body.lokasi) {
    return Response.json({ error: "Data alamat pengantaran tidak lengkap." }, { status: 400 });
  }
  const r = await saveRecipientLocation(user, body.package_id, body.lokasi);
  return r.ok ? Response.json({ ok: true, location: r.location }) : Response.json({ error: r.reason }, { status: r.status });
}
