// Tindak lanjut sanggah warga (mode MySQL).

import { dbConfigured } from "@/lib/server/db";
import { followUpDisputePublic } from "@/lib/server/repo";
import { rateLimit, tooMany } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!dbConfigured()) return Response.json({ error: "Layanan sanggah belum dikonfigurasi (DATABASE_URL)." }, { status: 503 });
  if (!rateLimit(req, "sanggah-lanjut", 15, 5 * 60_000)) return tooMany();
  const b = (await req.json().catch(() => ({}))) as { package_id?: string; dispute_id?: string; note?: string };
  const r = await followUpDisputePublic({
    package_id: b.package_id ?? "",
    dispute_id: b.dispute_id ?? "",
    note: b.note ?? "",
  });
  return r.ok ? Response.json({ ok: true }) : Response.json({ error: r.reason }, { status: r.status });
}
