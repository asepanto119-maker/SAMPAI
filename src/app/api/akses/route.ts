import { requireUser } from "@/lib/server/auth";
import { logAccess } from "@/lib/server/repo";
import type { AccessAction } from "@/lib/domain/types";

export const runtime = "nodejs";

const ACTIONS: AccessAction[] = ["LIHAT_JEJAK_PAKET", "LIHAT_SANGGAH", "UNDUH_LAPORAN_CSV", "CETAK_LAPORAN"];

export async function POST(req: Request) {
  const user = await requireUser(req, ["admin_dinsos"]);
  if (user instanceof Response) return user;
  const b = (await req.json().catch(() => ({}))) as { action?: AccessAction; target?: string };
  if (!b.action || !ACTIONS.includes(b.action) || typeof b.target !== "string") return Response.json({ error: "Data tidak valid." }, { status: 400 });
  await logAccess(user, b.action, b.target);
  return Response.json({ ok: true });
}
