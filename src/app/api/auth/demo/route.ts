// Masuk cepat per peran untuk demo hackathon. Aktif hanya bila DEMO_QUICK_LOGIN=1 (matikan setelah pitching).

import { signToken } from "@/lib/server/auth";
import { findUserByUid } from "@/lib/server/repo";
import { DEMO_USERS } from "@/lib/seed/users";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (process.env.DEMO_QUICK_LOGIN !== "1") return Response.json({ error: "Masuk cepat dinonaktifkan. Gunakan email dan kata sandi." }, { status: 403 });
  const { uid } = (await req.json().catch(() => ({}))) as { uid?: string };
  if (!uid || !DEMO_USERS.some((u) => u.uid === uid)) return Response.json({ error: "Akun demo tidak dikenal." }, { status: 400 });
  const user = await findUserByUid(uid);
  if (!user) return Response.json({ error: "Akun demo belum ada. Jalankan npm run db:setup." }, { status: 404 });
  return Response.json({ token: signToken(uid), user });
}
