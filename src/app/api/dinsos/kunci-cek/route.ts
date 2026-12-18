// Membuat hash kunci cek status (4 digit + kelurahan) dengan salt rahasia server.
// Hanya untuk Admin Dinsos yang login (token ID Firebase).

import { adminConfigured, LOOKUP_SALT, requireRole } from "@/lib/server/firebase-admin";
import { lookupKeyHash } from "@/lib/domain/hash";
import { kelurahanByName } from "@/lib/seed/kelurahan";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!adminConfigured()) return Response.json({ error: "FIREBASE_SERVICE_ACCOUNT_KEY belum diisi." }, { status: 503 });
  const who = await requireRole(req, "admin_dinsos");
  if (!who) return Response.json({ error: "Khusus Admin Dinsos yang sudah login." }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as { kode4?: string; kelurahan?: string };
  if (!/^\d{4}$/.test(body.kode4 ?? "") || !kelurahanByName(body.kelurahan ?? "")) return Response.json({ error: "Data tidak valid." }, { status: 400 });
  return Response.json({ hash: await lookupKeyHash(body.kode4!, body.kelurahan!, LOOKUP_SALT) });
}
