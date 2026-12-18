// Penyusun laporan otomatis (nol rekap manual): agregat, CSV, dan ringkasan eksekutif cadangan.

import { computeKpis, perKelurahan, type Kpis, type KelurahanRow } from "./domain/kpi";
import { formatAngka, formatPersen, formatWaktuLengkap } from "./domain/format";
import { kecamatanOf } from "./seed/kelurahan";
import type { Anomaly, Dispute, Package } from "./domain/types";

export interface ReportData {
  generated_at: number;
  kpi: Kpis;
  rows: KelurahanRow[];
  anomalies: Anomaly[];
  disputesOpen: number;
}

export function buildReport(packages: Package[], anomalies: Anomaly[], disputes: Dispute[], now: number): ReportData {
  return {
    generated_at: now,
    kpi: computeKpis(packages, anomalies, now),
    rows: perKelurahan(packages, anomalies, kecamatanOf, now),
    anomalies: anomalies.filter((a) => a.status !== "RESOLVED"),
    disputesOpen: disputes.filter((d) => d.status !== "SELESAI").length,
  };
}

/** Fakta ringkas untuk Gemini (tanpa data pribadi) */
export function reportFacts(r: ReportData) {
  const worst = [...r.rows].sort((a, b) => a.delivered / a.total - b.delivered / b.total)[0];
  return {
    periode: "Triwulan IV 2026",
    total_paket: r.kpi.total,
    tersalurkan: r.kpi.delivered,
    persen_tersalurkan: formatPersen(r.kpi.delivered, r.kpi.total),
    terlambat: r.kpi.delayed,
    kejanggalan_terbuka: r.kpi.anomaliesOpen,
    kejanggalan: r.anomalies.slice(0, 5).map((a) => a.rule_summary),
    penerima_prioritas: r.kpi.priorityTotal,
    prioritas_diterima: r.kpi.priorityDelivered,
    sanggah_terbuka: r.disputesOpen,
    kelurahan_terendah: worst ? `Kel. ${worst.kelurahan} (${formatPersen(worst.delivered, worst.total)})` : "-",
  };
}

/** Ringkasan eksekutif dari aturan, dipakai bila Gemini tidak tersedia */
export function fallbackSummary(r: ReportData): string[] {
  const f = reportFacts(r);
  return [
    `Realisasi penyaluran ${f.persen_tersalurkan} (${formatAngka(f.tersalurkan)} dari ${formatAngka(f.total_paket)} paket) dengan jejak serah terima digital di setiap tahap.`,
    `${formatAngka(f.penerima_prioritas)} penerima lansia dan penyandang disabilitas masuk jadwal antar ke rumah; ${formatAngka(f.prioritas_diterima)} sudah menerima paket.`,
    `${formatAngka(f.kejanggalan_terbuka)} kejanggalan dan ${formatAngka(f.terlambat)} paket terlambat lebih dari 24 jam perlu tindak lanjut; realisasi terendah di ${f.kelurahan_terendah}.`,
  ];
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function reportCsv(r: ReportData): string {
  const lines: (string | number)[][] = [
    ["Laporan Penyaluran Bansos Barang SAMPAI", "Kota Makassar", "Triwulan IV 2026", "Data simulasi"],
    ["Dihasilkan", formatWaktuLengkap(r.generated_at)],
    [],
    ["Kecamatan", "Kelurahan", "Paket", "Tersalurkan", "Realisasi (%)", "Terlambat >24 jam", "Kejanggalan terbuka", "Sanggah aktif"],
    ...r.rows.map((x) => [x.kecamatan, x.kelurahan, x.total, x.delivered, formatPersen(x.delivered, x.total).replace("%", ""), x.delayed, x.anomalies, x.disputes]),
    ["", "Total", r.kpi.total, r.kpi.delivered, formatPersen(r.kpi.delivered, r.kpi.total).replace("%", ""), r.kpi.delayed, r.kpi.anomaliesOpen, r.disputesOpen],
    [],
    ["Kejanggalan terbuka"],
    ["Jenis", "Kelurahan", "Paket terdampak", "Ringkasan"],
    ...r.anomalies.map((a) => [a.type, a.kelurahan, a.affected_package_ids.length, a.ai_summary ?? a.rule_summary]),
  ];
  return "﻿" + lines.map((l) => l.map(csvCell).join(";")).join("\r\n");
}
