import { signToken, verifyPassword } from "@/lib/server/auth";
import { findUserForLogin } from "@/lib/server/repo";
import { rateLimit, tooMany } from "@/lib/server/rate-limit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!rateLimit(req, "login", 10, 10 * 60_000)) return tooMany();
  const body = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  const u = body.email && body.password ? await findUserForLogin(body.email) : null;
  if (!u || !(await verifyPassword(body.password!, u.password_hash))) {
    return Response.json({ error: "Email petugas atau kata sandi tidak cocok." }, { status: 401 });
  }
  const { password_hash: _ph, ...user } = u;
  void _ph;
  return Response.json({ token: signToken(user.uid), user });
}
