// Simulasi integrasi daftar penerima layak dari Perlinsos Digital (Kemensos).
// Versi produksi terhubung ke Perlinsos lewat SPLP (Sistem Penghubung Layanan Pemerintah).
// Data yang diterima minimum: ID acak, nama (disamarkan saat disimpan), kelurahan, RT/RW, jenis bantuan. TANPA NIK.

import { makePackageCode, newId } from "./codes";
import { lookupKeyHash, sha256Hex } from "./hash";
import { maskName, padRt } from "./mask";
import type { AppUser, HandoverLog, Kelurahan, Package, PriorityReason } from "./types";

export interface PerlinsosRecipient {
  /** ID rujukan acak dari Perlinsos (bukan NIK) */
  id: string;
  /** Nama penerima dari data simulasi; hanya inisial yang disimpan di SAMPAI */
  nama: string;
  kelurahan: string;
  rt: string;
  rw: string;
  jenis_bantuan: string;
  prioritas?: PriorityReason | null;
}

export const PERLINSOS_PERIODS = [
  { id: "2026-Q4", label: "Triwulan IV 2026 (Okt - Des 2026)" },
  { id: "2027-Q1", label: "Triwulan I 2027 (Jan - Mar 2027)" },
] as const;

/** Daftar penerima layak simulasi dari Perlinsos (tanpa NIK, seluruhnya fiktif) */
export const MOCK_PERLINSOS_RECIPIENTS: Record<string, PerlinsosRecipient[]> = {
  "2026-Q4": [
    { id: "PL-26Q4-A101", nama: "Baharuddin", kelurahan: "Mangasa", rt: "02", rw: "04", jenis_bantuan: "Beras 10 kg + Sembako", prioritas: "LANSIA" },
    { id: "PL-26Q4-A102", nama: "Hasnah", kelurahan: "Mangasa", rt: "05", rw: "03", jenis_bantuan: "Beras 10 kg + Paket Gizi Lansia", prioritas: "LANSIA" },
    { id: "PL-26Q4-B201", nama: "Ramlah", kelurahan: "Tallo", rt: "03", rw: "01", jenis_bantuan: "Beras 10 kg + Sembako", prioritas: null },
    { id: "PL-26Q4-C301", nama: "Syamsul", kelurahan: "Karampuang", rt: "04", rw: "02", jenis_bantuan: "Beras 10 kg", prioritas: "DISABILITAS" },
    { id: "PL-26Q4-D401", nama: "Nurfadillah", kelurahan: "Manggala", rt: "01", rw: "05", jenis_bantuan: "Beras 10 kg + Sembako", prioritas: null },
  ],
  "2027-Q1": [
    { id: "PL-27Q1-A101", nama: "Dg. Ngawing", kelurahan: "Mangasa", rt: "01", rw: "02", jenis_bantuan: "Beras 10 kg + Paket Gizi Lansia", prioritas: "LANSIA" },
    { id: "PL-27Q1-A102", nama: "Suriati", kelurahan: "Mangasa", rt: "06", rw: "03", jenis_bantuan: "Beras 10 kg + Sembako", prioritas: null },
    { id: "PL-27Q1-B201", nama: "Kamaruddin", kelurahan: "Tallo", rt: "02", rw: "04", jenis_bantuan: "Beras 10 kg", prioritas: "DISABILITAS" },
    { id: "PL-27Q1-C301", nama: "Marlina", kelurahan: "Rappocini", rt: "03", rw: "02", jenis_bantuan: "Beras 10 kg + Sembako", prioritas: null },
    { id: "PL-27Q1-D401", nama: "Jumriah", kelurahan: "Tamalanrea", rt: "04", rw: "01", jenis_bantuan: "Beras 10 kg + Sembako", prioritas: "LANSIA" },
  ],
};

export function getMockPerlinsosList(period: string): PerlinsosRecipient[] {
  return MOCK_PERLINSOS_RECIPIENTS[period] ?? MOCK_PERLINSOS_RECIPIENTS["2026-Q4"];
}

export interface ImportedPerlinsosItem {
  pkg: Package;
  log: HandoverLog;
  kode4: string;
}

/**
 * Mengubah daftar penerima layak dari Perlinsos menjadi paket + QR (status awal TERVALIDASI di gudang).
 * Alamat rumah belum terisi; dilengkapi petugas kelurahan atau admin di layar Data Alamat Pengantaran.
 */
export async function buildPackagesFromPerlinsos(
  recipients: PerlinsosRecipient[],
  period: string,
  kelurahanList: Kelurahan[],
  actor: AppUser,
  at: number,
  salt: string,
  existingIds: Set<string>,
  existingRefHashes: Set<string>,
): Promise<{ created: ImportedPerlinsosItem[]; skipped: number }> {
  const created: ImportedPerlinsosItem[] = [];
  let skipped = 0;
  const usedIds = new Set(existingIds);
  const usedRefs = new Set(existingRefHashes);
  const batchId = `PERLINSOS-${period}`;

  for (const r of recipients) {
    const kel = kelurahanList.find((k) => k.name.toLowerCase() === r.kelurahan.toLowerCase()) ?? kelurahanList[0];
    const refHash = (await sha256Hex(`perlinsos|${period}|${r.id}`)).slice(0, 16);
    if (usedRefs.has(refHash)) {
      skipped++;
      continue;
    }
    usedRefs.add(refHash);

    let id = makePackageCode();
    while (usedIds.has(id)) id = makePackageCode();
    usedIds.add(id);

    const rt = padRt(r.rt);
    const rw = padRt(r.rw);
    const kode4 = Math.floor(Math.random() * 10_000).toString().padStart(4, "0");
    const priority = r.prioritas ?? null;

    const pkg: Package = {
      id,
      period,
      item_type: r.jenis_bantuan,
      batch_id: batchId,
      kecamatan: kel.kecamatan,
      kelurahan: kel.name,
      rt_rw: `RT ${rt} / RW ${rw}`,
      recipient_masked_name: maskName(r.nama, rt),
      recipient_ref_hash: refHash,
      lookup_key_hash: await lookupKeyHash(kode4, kel.name, salt),
      priority_home_delivery: priority !== null,
      priority_reason: priority,
      status: "TERVALIDASI",
      current_holder_uid: null,
      current_holder_name: null,
      current_holder_role: null,
      stage_entered_at: at,
      created_at: at,
      last_updated_at: at,
      reschedule_count: 0,
      next_visit: null,
      needs_verification: false,
      has_anomaly: false,
      sanggah_aktif: false,
      delivery_proof: null,
      manual_entry: true,
    };

    const log: HandoverLog = {
      id: newId("log"),
      package_id: id,
      event: "DITERBITKAN",
      from_stage: "VALIDASI",
      to_stage: "GUDANG",
      status_after: "TERVALIDASI",
      actor_uid: actor.uid,
      actor_name: actor.name,
      actor_role: actor.role,
      lat: null,
      lng: null,
      timestamp: at,
      note: "Daftar penerima dari Perlinsos (data simulasi), QR diterbitkan",
    };

    created.push({ pkg, log, kode4 });
  }

  return { created, skipped };
}
