// Endpoint simulasi Perlinsos Digital (Kemensos).
// Versi produksi terhubung ke Perlinsos lewat SPLP (Sistem Penghubung Layanan Pemerintah).
// Mengembalikan daftar penerima layak TANPA NIK; POST mengimpor daftar dan otomatis membuat paket + QR.

import { requireUser } from "@/lib/server/auth";
import { importPerlinsosRecipients } from "@/lib/server/repo";
import { getMockPerlinsosList, PERLINSOS_PERIODS } from "@/lib/domain/perlinsos";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const user = await requireUser(req, ["admin_dinsos"]);
  if (user instanceof Response) return user;
  const url = new URL(req.url);
  const period = url.searchParams.get("period") || PERLINSOS_PERIODS[0].id;
  const recipients = getMockPerlinsosList(period);
  return Response.json({
    period,
    source: "Perlinsos Digital (data simulasi)",
    note: "Versi produksi terhubung ke Perlinsos lewat SPLP. Tidak memuat NIK.",
    recipients,
  });
}

export async function POST(req: Request) {
  const user = await requireUser(req, ["admin_dinsos"]);
  if (user instanceof Response) return user;
  const body = (await req.json().catch(() => null)) as { period?: string } | null;
  const period = typeof body?.period === "string" && body.period.trim() ? body.period.trim() : PERLINSOS_PERIODS[0].id;
  const validPeriod = PERLINSOS_PERIODS.some((p) => p.id === period) ? period : PERLINSOS_PERIODS[0].id;
  const result = await importPerlinsosRecipients(user, validPeriod);
  return Response.json(result);
}
