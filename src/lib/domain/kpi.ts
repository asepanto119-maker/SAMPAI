// Ringkasan angka dashboard. Semua angka dihitung dari data, tidak ada yang ditulis mati.

import { isDelayed } from "./rules";
import type { Anomaly, Package } from "./types";

export interface Kpis {
  total: number;
  delivered: number;
  delayed: number;
  anomaliesOpen: number;
  anomalyBreakdown: { gps: number; photo: number; other: number };
  priorityTotal: number;
  priorityDelivered: number;
  /** Penerima prioritas yang sudah masuk jadwal antar ke rumah (diantar, dijadwalkan ulang, atau sudah diterima) */
  priorityScheduled: number;
  inWarehouse: number;
  rescheduled: number;
  needsVerification: number;
}

export function computeKpis(packages: Package[], anomalies: Anomaly[], now: number): Kpis {
  let delivered = 0, delayed = 0, priorityTotal = 0, priorityDelivered = 0, priorityScheduled = 0;
  let inWarehouse = 0, rescheduled = 0, needsVerification = 0;
  for (const p of packages) {
    if (p.status === "DITERIMA_WARGA") delivered++;
    if (isDelayed(p, now)) delayed++;
    if (p.status === "TERVALIDASI") inWarehouse++;
    if (p.status === "DIJADWALKAN_ULANG") rescheduled++;
    if (p.needs_verification) needsVerification++;
    if (p.priority_home_delivery) {
      priorityTotal++;
      if (p.status === "DITERIMA_WARGA") priorityDelivered++;
      // Semua penerima prioritas otomatis masuk daftar antar ke rumah sejak validasi.
      priorityScheduled++;
    }
  }
  const open = anomalies.filter((a) => a.status !== "RESOLVED");
  return {
    total: packages.length,
    delivered,
    delayed,
    anomaliesOpen: open.length,
    anomalyBreakdown: {
      gps: open.filter((a) => a.type === "GPS_CLUSTER").length,
      photo: open.filter((a) => a.type === "PHOTO_INVALID").length,
      other: open.filter((a) => a.type !== "GPS_CLUSTER" && a.type !== "PHOTO_INVALID").length,
    },
    priorityTotal,
    priorityDelivered,
    priorityScheduled,
    inWarehouse,
    rescheduled,
    needsVerification,
  };
}

export type KelurahanHealth = "ANOMALI" | "PANTAU" | "NORMAL";

export interface KelurahanRow {
  kelurahan: string;
  kecamatan: string;
  total: number;
  delivered: number;
  delayed: number;
  anomalies: number;
  disputes: number;
  health: KelurahanHealth;
}

/** Ambang "Pantau": realisasi di bawah 85% atau ada paket terlambat lebih dari 3% */
export function perKelurahan(
  packages: Package[],
  anomalies: Anomaly[],
  kecamatanOf: (kel: string) => string,
  now: number,
): KelurahanRow[] {
  const rows = new Map<string, KelurahanRow>();
  for (const p of packages) {
    let r = rows.get(p.kelurahan);
    if (!r) {
      r = { kelurahan: p.kelurahan, kecamatan: kecamatanOf(p.kelurahan), total: 0, delivered: 0, delayed: 0, anomalies: 0, disputes: 0, health: "NORMAL" };
      rows.set(p.kelurahan, r);
    }
    r.total++;
    if (p.status === "DITERIMA_WARGA") r.delivered++;
    if (isDelayed(p, now)) r.delayed++;
    if (p.sanggah_aktif) r.disputes++;
  }
  for (const a of anomalies) {
    if (a.status === "RESOLVED") continue;
    const r = rows.get(a.kelurahan);
    if (r) r.anomalies++;
  }
  for (const r of rows.values()) {
    if (r.anomalies > 0) r.health = "ANOMALI";
    else if (r.delivered * 100 < r.total * 85 || r.delayed * 100 > r.total * 3) r.health = "PANTAU";
  }
  return [...rows.values()].sort((a, b) => a.kelurahan.localeCompare(b.kelurahan, "id"));
}
