// Menyusun langkah motif jejak serah terima dari log. Tampilan warga tidak memuat nama petugas & koordinat.

import type { TrailStep } from "@/components/CustodyTrail";
import type { IconName } from "@/components/ui/Icon";
import type { HandoverLog, PackageStatus, PublicStatus } from "./domain/types";

const STEP: Record<PackageStatus, { title: (kel: string) => string; icon: IconName }> = {
  TERVALIDASI: { title: () => "Daftar penerima dari Perlinsos (data simulasi), QR diterbitkan", icon: "qr_code_2" },
  KELUAR_GUDANG: { title: (k) => `Keluar gudang menuju Kel. ${k}`, icon: "local_shipping" },
  DI_KELURAHAN: { title: (k) => `Diterima di kantor Kel. ${k}`, icon: "apartment" },
  DALAM_PENGANTARAN: { title: () => "Diambil petugas antar", icon: "route" },
  DIJADWALKAN_ULANG: { title: () => "Penerima tidak di rumah, dijadwalkan ulang", icon: "event_repeat" },
  DITERIMA_WARGA: { title: () => "Diterima warga di rumah", icon: "home" },
};

const ORDER: PackageStatus[] = ["TERVALIDASI", "KELUAR_GUDANG", "DI_KELURAHAN", "DALAM_PENGANTARAN", "DITERIMA_WARGA"];

type LogLike = Pick<HandoverLog, "status_after" | "timestamp"> & Partial<Pick<HandoverLog, "id" | "actor_name" | "note" | "lat" | "lng">>;

export function trailSteps(kelurahan: string, logs: LogLike[], opts: { staff: boolean; flagLast?: boolean }): TrailStep[] {
  const sorted = [...logs].sort((a, b) => a.timestamp - b.timestamp);
  const steps: TrailStep[] = sorted.map((l, i) => {
    const s = STEP[l.status_after];
    const last = i === sorted.length - 1;
    return {
      key: l.id ?? `${l.status_after}-${l.timestamp}`,
      title: s.title(kelurahan),
      icon: s.icon,
      time: l.timestamp,
      detail: opts.staff ? [l.actor_name, l.note].filter(Boolean).join(" · ") || null : l.status_after === "DIJADWALKAN_ULANG" ? "Kunjungan berikutnya sudah dijadwalkan" : null,
      meta: opts.staff && l.lat != null && l.lng != null ? `${l.lat.toFixed(5)}, ${l.lng.toFixed(5)}` : null,
      tone: last && l.status_after !== "DITERIMA_WARGA" ? "current" : last && opts.flagLast ? "warning" : "done",
    };
  });
  const lastStatus = sorted[sorted.length - 1]?.status_after ?? "TERVALIDASI";
  const reached = lastStatus === "DIJADWALKAN_ULANG" ? 3 : ORDER.indexOf(lastStatus);
  for (let i = reached + 1; i < ORDER.length; i++) {
    const s = STEP[ORDER[i]];
    steps.push({ key: `next-${ORDER[i]}`, title: s.title(kelurahan), icon: s.icon, time: null, tone: "pending" });
  }
  return steps;
}

export function publicTrail(s: PublicStatus): TrailStep[] {
  return trailSteps(s.kelurahan, s.timeline, { staff: false });
}
