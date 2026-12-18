import { sessionUser } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await sessionUser(req);
  return user ? Response.json({ user }) : Response.json({ error: "Belum masuk." }, { status: 401 });
}
