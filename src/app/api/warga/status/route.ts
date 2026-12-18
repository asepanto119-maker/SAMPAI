// Cek status warga (mode Firebase). Hanya mengembalikan proyeksi tersamar; tidak ada hash/koordinat.

import { adminConfigured, adminDb, LOOKUP_SALT } from "@/lib/server/firebase-admin";
import { rateLimit, tooMany } from "@/lib/server/rate-limit";
import { normalizePackageCode } from "@/lib/domain/codes";
import { lookupKeyHash } from "@/lib/domain/hash";
import { toPublicStatus } from "@/lib/domain/mutations";
import { kelurahanByName } from "@/lib/seed/kelurahan";
import type { HandoverLog, Package } from "@/lib/domain/types";

export const runtime = "nodejs";

async function project(pkgs: Package[]) {
  const db = adminDb();
  return Promise.all(
    pkgs.map(async (p) => {
      const logs = await db.collection("handover_logs").where("package_id", "==", p.id).get();
      return toPublicStatus(p, logs.docs.map((d) => d.data() as HandoverLog));
    }),
  );
}

export async function POST(req: Request) {
  if (!adminConfigured()) return Response.json({ error: "Layanan cek status belum dikonfigurasi (FIREBASE_SERVICE_ACCOUNT_KEY)." }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { code?: string; last4?: string; kelurahan?: string };
  const db = adminDb();

  if (body.code) {
    if (!rateLimit(req, "status-kode", 30, 60_000)) return tooMany();
    const code = normalizePackageCode(body.code);
    if (!code) return Response.json({ results: [] });
    const s = await db.collection("packages").doc(code).get();
    return Response.json({ results: s.exists ? await project([s.data() as Package]) : [] });
  }

  // Kunci 4 digit dibatasi ketat agar tidak bisa ditebak beruntun.
  if (!rateLimit(req, "status-4digit", 8, 10 * 60_000)) return tooMany();
  if (!/^\d{4}$/.test(body.last4 ?? "") || !body.kelurahan || !kelurahanByName(body.kelurahan)) {
    return Response.json({ error: "Isi tepat 4 angka dan pilih kelurahan." }, { status: 400 });
  }
  const hash = await lookupKeyHash(body.last4!, body.kelurahan, LOOKUP_SALT);
  const qs = await db.collection("packages").where("lookup_key_hash", "==", hash).limit(3).get();
  return Response.json({ results: await project(qs.docs.map((d) => d.data() as Package)) });
}
