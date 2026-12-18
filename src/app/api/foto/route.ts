// Foto bukti/sanggah hanya untuk Admin Dinsos. Setiap pembukaan dicatat di log akses oleh server.

import { requireUser } from "@/lib/server/auth";
import { getPhoto, logAccess } from "@/lib/server/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await requireUser(req, ["admin_dinsos"]);
  if (user instanceof Response) return user;
  const u = new URL(req.url);
  const kind = u.searchParams.get("kind") === "dispute" ? "dispute" : "proof";
  const id = u.searchParams.get("id") ?? "";
  if (!id) return Response.json({ error: "id wajib." }, { status: 400 });
  await logAccess(user, kind === "proof" ? "LIHAT_FOTO_BUKTI" : "LIHAT_FOTO_SANGGAH", id);
  return Response.json({ data_url: await getPhoto(kind, id) });
}
