import { requireUser } from "@/lib/server/auth";
import { updateDispute } from "@/lib/server/repo";

export const runtime = "nodejs";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(req, ["admin_dinsos"]);
  if (user instanceof Response) return user;
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as { status?: string; response_note?: string | null };
  if (b.status && !["BARU", "DIPROSES", "SELESAI"].includes(b.status)) return Response.json({ error: "Status tidak valid." }, { status: 400 });
  await updateDispute(id, { status: b.status as "BARU" | "DIPROSES" | "SELESAI" | undefined, response_note: b.response_note === undefined ? undefined : (b.response_note ?? "").slice(0, 400) || null });
  return Response.json({ ok: true });
}
