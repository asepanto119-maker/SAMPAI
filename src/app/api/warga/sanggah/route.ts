// Formulir sanggah warga (mode Firebase): dibuat server agar koleksi tidak terbuka untuk publik.

import { adminConfigured, adminDb } from "@/lib/server/firebase-admin";
import { rateLimit, tooMany } from "@/lib/server/rate-limit";
import { normalizePackageCode } from "@/lib/domain/codes";
import { buildDispute } from "@/lib/domain/mutations";
import type { Dispute, Package } from "@/lib/domain/types";

export const runtime = "nodejs";

const CATEGORIES: Dispute["category"][] = ["BELUM_DITERIMA", "TIDAK_UTUH", "LAINNYA"];

export async function POST(req: Request) {
  if (!adminConfigured()) return Response.json({ error: "Layanan sanggah belum dikonfigurasi (FIREBASE_SERVICE_ACCOUNT_KEY)." }, { status: 503 });
  if (!rateLimit(req, "sanggah", 5, 10 * 60_000)) return tooMany();
  const body = (await req.json().catch(() => ({}))) as { package_id?: string; category?: string; description?: string; photo_data_url?: string | null };
  const code = normalizePackageCode(body.package_id ?? "");
  const category = CATEGORIES.find((c) => c === body.category);
  const description = (body.description ?? "").trim();
  if (!code || !category) return Response.json({ error: "Kode paket atau kategori tidak valid." }, { status: 400 });
  if (description.length < 10) return Response.json({ error: "Uraian minimal 10 karakter." }, { status: 400 });
  const photo = body.photo_data_url && /^data:image\/(jpeg|png|webp);base64,/.test(body.photo_data_url) && body.photo_data_url.length < 900_000 ? body.photo_data_url : null;

  const db = adminDb();
  const ref = db.collection("packages").doc(code);
  const snap = await ref.get();
  if (!snap.exists) return Response.json({ error: "Kode paket tidak ditemukan. Periksa kembali kode pada stiker atau kartu paket." }, { status: 404 });

  const pkg = snap.data() as Package;
  const d = buildDispute({ package_id: code, category, description, has_photo: Boolean(photo) }, pkg, Date.now(), new Set());
  const batch = db.batch();
  batch.set(db.collection("disputes").doc(d.id), d);
  batch.update(ref, { sanggah_aktif: true });
  if (photo) batch.set(db.collection("dispute_photos").doc(d.id), { dispute_id: d.id, data_url: photo, created_at: d.created_at });
  await batch.commit();
  return Response.json({ ticket: d.id });
}
