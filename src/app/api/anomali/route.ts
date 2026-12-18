// Tindak lanjut & ringkasan AI kejanggalan (Admin Dinsos).

import { requireUser } from "@/lib/server/auth";
import { saveAnomaly } from "@/lib/server/repo";
import type { AnomalyRecord } from "@/lib/domain/types";

export const runtime = "nodejs";

const STATUS = ["OPEN", "INVESTIGATING", "ESCALATED", "RESOLVED"];

export async function PUT(req: Request) {
  const user = await requireUser(req, ["admin_dinsos"]);
  if (user instanceof Response) return user;
  const r = (await req.json().catch(() => null)) as AnomalyRecord | null;
  if (!r || typeof r.id !== "string" || !STATUS.includes(r.status) || !Array.isArray(r.affected_package_ids) || !Array.isArray(r.history)) {
    return Response.json({ error: "Data kejanggalan tidak valid." }, { status: 400 });
  }
  // Riwayat tindak lanjut selalu atas nama akun yang login
  const history = r.history.map((h, i) => (i === r.history.length - 1 && h.by_uid !== user.uid ? { ...h, by_uid: user.uid, by_name: user.name } : h));
  await saveAnomaly({ ...r, ai_summary: r.ai_summary?.slice(0, 600) ?? null, history: history.slice(-50), updated_at: Date.now() });
  return Response.json({ ok: true });
}
