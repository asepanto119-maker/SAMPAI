// Status layanan: apakah server MySQL & Gemini siap. Dipakai halaman awal memilih sumber data.

import { db, dbConfigured } from "@/lib/server/db";
import { hasGemini } from "@/lib/server/gemini";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let mysql = false;
  let reason: string | null = dbConfigured() ? null : "DATABASE_URL belum diisi";
  if (dbConfigured()) {
    try {
      await db().query("SELECT v FROM meta WHERE k = 'seq'");
      mysql = true;
    } catch (e) {
      const msg = String((e as Error).message);
      reason = /ECONNREFUSED|connect/i.test(msg) ? "Server MySQL tidak berjalan" : /doesn't exist|Unknown database/i.test(msg) ? "Skema belum dibuat (npm run db:setup)" : "MySQL tidak bisa diakses";
    }
  }
  return Response.json({ mysql, mysql_reason: reason, gemini: hasGemini(), quick_login: process.env.DEMO_QUICK_LOGIN === "1" });
}
