// Formulir sanggah warga (mode MySQL).

import { dbConfigured } from "@/lib/server/db";
import { createDisputePublic } from "@/lib/server/repo";
import { rateLimit, tooMany } from "@/lib/server/rate-limit";
import type { Dispute } from "@/lib/domain/types";

export const runtime = "nodejs";

const CATEGORIES: Dispute["category"][] = ["BELUM_DITERIMA", "TIDAK_UTUH", "PINDAH_DOMISILI", "LAINNYA"];

export async function POST(req: Request) {
  if (!dbConfigured()) return Response.json({ error: "Layanan sanggah belum dikonfigurasi (DATABASE_URL)." }, { status: 503 });
  if (!rateLimit(req, "sanggah", 5, 10 * 60_000)) return tooMany();
  const b = (await req.json().catch(() => ({}))) as { package_id?: string; category?: string; description?: string; photo_data_url?: string | null };
  const category = CATEGORIES.find((c) => c === b.category);
  const description = (b.description ?? "").trim().slice(0, 600);
  if (!category) return Response.json({ error: "Kategori tidak valid." }, { status: 400 });
  if (description.length < 10) return Response.json({ error: "Uraian minimal 10 karakter." }, { status: 400 });
  const photo = b.photo_data_url && /^data:image\/(jpeg|png|webp);base64,/.test(b.photo_data_url) && b.photo_data_url.length < 900_000 ? b.photo_data_url : null;
  const r = await createDisputePublic({ package_id: b.package_id ?? "", category, description, photo_data_url: photo });
  return r.ok ? Response.json({ ticket: r.ticket }) : Response.json({ error: r.reason }, { status: r.status });
}
