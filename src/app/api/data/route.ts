// Sinkronisasi bertahap: klien mengirim versi terakhir (since), server hanya mengembalikan baris yang berubah.
// Cakupan data mengikuti peran: petugas melihat paket + log miliknya; Admin Dinsos melihat semuanya.

import { requireUser } from "@/lib/server/auth";
import { snapshotSince } from "@/lib/server/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await requireUser(req);
  if (user instanceof Response) return user;
  const since = Math.max(0, Number(new URL(req.url).searchParams.get("since") ?? 0) || 0);
  return Response.json(await snapshotSince(user, since));
}
