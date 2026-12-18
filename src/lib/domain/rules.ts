// Aturan deterministik: keterlambatan dan deteksi kejanggalan (PRD §10).
// Dijalankan dari data yang sama di klien maupun server, tanpa layanan terjadwal terpisah.

import { centroid, distanceM } from "./geo";
import { endOfWitaDay } from "./format";
import type { DetectedAnomaly, GeoPoint, Kelurahan, Package, PackageStatus } from "./types";

export const DELAY_LIMIT_MS = 24 * 3_600_000;
export const GPS_CLUSTER_MIN = 5;
export const GPS_CLUSTER_RADIUS_M = 15;
export const GPS_CLUSTER_WINDOW_MS = 60 * 60_000;
export const POSKO_RADIUS_M = 30;
export const GPS_FAR_M = 1_000;
export const RAPID_MIN = 6;
export const RAPID_WINDOW_MS = 15 * 60_000;

const IN_TRANSIT: PackageStatus[] = ["KELUAR_GUDANG", "DI_KELURAHAN", "DALAM_PENGANTARAN"];

/**
 * Paket terlambat: lebih dari 24 jam di satu tahap setelah keluar gudang.
 * Untuk paket yang dijadwalkan ulang, batasnya 24 jam setelah tanggal kunjungan berikutnya lewat.
 */
export function delayMs(pkg: Package, now: number): number {
  if (IN_TRANSIT.includes(pkg.status)) {
    return Math.max(0, now - pkg.stage_entered_at - DELAY_LIMIT_MS);
  }
  if (pkg.status === "DIJADWALKAN_ULANG" && pkg.next_visit) {
    return Math.max(0, now - endOfWitaDay(pkg.next_visit.date) - DELAY_LIMIT_MS);
  }
  return 0;
}

export function isDelayed(pkg: Package, now: number): boolean {
  return delayMs(pkg, now) > 0;
}

/** Lama paket di tahap sekarang */
export function stageAgeMs(pkg: Package, now: number): number {
  return Math.max(0, now - pkg.stage_entered_at);
}

function nearPosko(p: { lat: number; lng: number }, kel: Kelurahan | undefined): boolean {
  if (!kel) return false;
  return kel.posko.some((k) => distanceM(k, p) <= POSKO_RADIUS_M);
}

/**
 * Mendeteksi kejanggalan dari data paket yang sudah diterima warga:
 * - GPS_CLUSTER: >= 5 paket diterima dalam radius 15 m dalam 60 menit (kecuali posko resmi)
 * - PHOTO_INVALID: foto bukti ditandai meragukan oleh pemeriksaan foto
 * - GPS_JAUH: titik bukti terima > 1 km dari perkiraan titik rumah
 * - RAPID_COMPLETION: satu petugas menyelesaikan >= 6 paket dalam 15 menit (di luar klaster GPS)
 */
export function detectAnomalies(packages: Package[], kelurahans: Kelurahan[], homes: Map<string, GeoPoint> = new Map()): DetectedAnomaly[] {
  const kelByName = new Map(kelurahans.map((k) => [k.name, k]));
  const delivered = packages
    .filter((p) => p.status === "DITERIMA_WARGA" && p.delivery_proof)
    .sort((a, b) => a.delivery_proof!.timestamp - b.delivery_proof!.timestamp);

  const result: DetectedAnomaly[] = [];
  const inCluster = new Set<string>();

  // Klaster GPS: dari tiap paket, kumpulkan tetangga dalam radius & jendela waktu.
  for (let i = 0; i < delivered.length; i++) {
    const p = delivered[i];
    if (inCluster.has(p.id)) continue;
    const pp = p.delivery_proof!;
    if (nearPosko(pp, kelByName.get(p.kelurahan))) continue;
    const members: Package[] = [p];
    for (let j = i + 1; j < delivered.length; j++) {
      const q = delivered[j];
      const qp = q.delivery_proof!;
      if (qp.timestamp - pp.timestamp > GPS_CLUSTER_WINDOW_MS) break;
      if (inCluster.has(q.id)) continue;
      if (distanceM(pp, qp) <= GPS_CLUSTER_RADIUS_M) members.push(q);
    }
    if (members.length >= GPS_CLUSTER_MIN) {
      members.forEach((m) => inCluster.add(m.id));
      const pts = members.map((m) => ({ lat: m.delivery_proof!.lat, lng: m.delivery_proof!.lng }));
      const span = members[members.length - 1].delivery_proof!.timestamp - pp.timestamp;
      const kel = p.kelurahan;
      result.push({
        id: `GPS_CLUSTER-${p.id}`,
        type: "GPS_CLUSTER",
        kelurahan: kel,
        affected_package_ids: members.map((m) => m.id),
        severity: members.length >= 10 ? "HIGH" : "MEDIUM",
        rule_summary: `${members.length} paket ditandai diterima di satu titik GPS yang sama (Kel. ${kel}) dalam ${Math.max(1, Math.round(span / 60_000))} menit.`,
        center: centroid(pts),
        first_seen_at: members[members.length - 1].delivery_proof!.timestamp,
        facts: {
          jumlah_paket: members.length,
          radius_meter: GPS_CLUSTER_RADIUS_M,
          rentang_menit: Math.max(1, Math.round(span / 60_000)),
          kelurahan: kel,
          petugas: new Set(members.map((m) => m.current_holder_name ?? "-")).size,
        },
      });
    }
  }

  for (const p of delivered) {
    const pr = p.delivery_proof!;
    if (pr.ai_check_status === "MERAGUKAN") {
      result.push({
        id: `PHOTO_INVALID-${p.id}`,
        type: "PHOTO_INVALID",
        kelurahan: p.kelurahan,
        affected_package_ids: [p.id],
        severity: "MEDIUM",
        rule_summary: `Foto bukti terima ${p.id} meragukan: ${pr.ai_note ?? "paket tidak terlihat jelas"}.`,
        center: { lat: pr.lat, lng: pr.lng },
        first_seen_at: pr.timestamp,
        facts: { kode_paket: p.id, catatan_pemeriksaan: pr.ai_note ?? "-", kelurahan: p.kelurahan },
      });
    }
    const home = homes.get(p.id);
    if (home && !inCluster.has(p.id)) {
      const d = distanceM(pr, home);
      if (d > GPS_FAR_M) {
        result.push({
          id: `GPS_JAUH-${p.id}`,
          type: "GPS_JAUH",
          kelurahan: p.kelurahan,
          affected_package_ids: [p.id],
          severity: "MEDIUM",
          rule_summary: `Bukti terima ${p.id} dicatat ${(d / 1000).toFixed(1).replace(".", ",")} km dari perkiraan rumah penerima.`,
          center: { lat: pr.lat, lng: pr.lng },
          first_seen_at: pr.timestamp,
          facts: { kode_paket: p.id, jarak_meter: Math.round(d), kelurahan: p.kelurahan },
        });
      }
    }
  }

  // Penyelesaian terlalu cepat per petugas (di luar klaster GPS)
  const byActor = new Map<string, Package[]>();
  for (const p of delivered) {
    if (inCluster.has(p.id) || !p.current_holder_uid) continue;
    const list = byActor.get(p.current_holder_uid) ?? [];
    list.push(p);
    byActor.set(p.current_holder_uid, list);
  }
  for (const list of byActor.values()) {
    let start = 0;
    const flagged = new Set<string>();
    for (let end = 0; end < list.length; end++) {
      while (list[end].delivery_proof!.timestamp - list[start].delivery_proof!.timestamp > RAPID_WINDOW_MS) start++;
      const windowPkgs = list.slice(start, end + 1);
      if (windowPkgs.length >= RAPID_MIN && !windowPkgs.some((w) => flagged.has(w.id))) {
        windowPkgs.forEach((w) => flagged.add(w.id));
        const first = windowPkgs[0];
        result.push({
          id: `RAPID_COMPLETION-${first.id}`,
          type: "RAPID_COMPLETION",
          kelurahan: first.kelurahan,
          affected_package_ids: windowPkgs.map((w) => w.id),
          severity: "MEDIUM",
          rule_summary: `${windowPkgs.length} paket diselesaikan satu petugas dalam 15 menit (Kel. ${first.kelurahan}).`,
          center: centroid(windowPkgs.map((w) => w.delivery_proof!)),
          first_seen_at: windowPkgs[windowPkgs.length - 1].delivery_proof!.timestamp,
          facts: { jumlah_paket: windowPkgs.length, jendela_menit: 15, kelurahan: first.kelurahan },
        });
      }
    }
  }

  return result.sort((a, b) => (a.severity === b.severity ? b.first_seen_at - a.first_seen_at : a.severity === "HIGH" ? -1 : 1));
}

export const ANOMALY_TYPE_LABEL: Record<DetectedAnomaly["type"], string> = {
  GPS_CLUSTER: "Klaster titik GPS",
  PHOTO_INVALID: "Foto bukti meragukan",
  RAPID_COMPLETION: "Penyelesaian terlalu cepat",
  GPS_JAUH: "Lokasi jauh dari rumah",
};
