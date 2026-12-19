import type { AppUser, Package, PackageStatus, Role, Stage } from "./types";

export const STATUS_LABEL: Record<PackageStatus, string> = {
  TERVALIDASI: "Daftar penerima dari Perlinsos (data simulasi)",
  KELUAR_GUDANG: "Keluar gudang",
  DI_KELURAHAN: "Di kantor kelurahan",
  DALAM_PENGANTARAN: "Dalam pengantaran",
  DIJADWALKAN_ULANG: "Dijadwalkan ulang",
  DITERIMA_WARGA: "Diterima warga",
};

/** Penjelasan untuk warga, bahasa sehari-hari */
export const STATUS_WARGA: Record<PackageStatus, string> = {
  TERVALIDASI: "Paket Anda terdaftar dalam daftar penerima dari Perlinsos (data simulasi) dan sedang disiapkan di gudang penyalur.",
  KELUAR_GUDANG: "Paket sudah berangkat dari gudang menuju kantor kelurahan.",
  DI_KELURAHAN: "Paket sudah sampai di kantor kelurahan dan menunggu diantar.",
  DALAM_PENGANTARAN: "Petugas sedang mengantar paket ke rumah Anda.",
  DIJADWALKAN_ULANG: "Petugas sudah datang tetapi belum bertemu Anda. Kunjungan berikutnya sudah dijadwalkan.",
  DITERIMA_WARGA: "Paket tercatat sudah diterima di rumah.",
};

export const ROLE_LABEL: Record<Role, string> = {
  petugas_gudang: "Petugas Gudang",
  petugas_kelurahan: "Petugas Kelurahan",
  agen_perlinsos: "Agen Perlinsos",
  admin_dinsos: "Admin Dinsos",
};

export const STAGE_LABEL: Record<Stage, string> = {
  VALIDASI: "Daftar penerima dari Perlinsos (data simulasi)",
  GUDANG: "Gudang",
  KELURAHAN: "Kelurahan",
  AGEN: "Petugas antar",
  WARGA: "Warga",
};

/** Urutan tahap untuk motif jejak serah terima */
export const STATUS_ORDER: PackageStatus[] = [
  "TERVALIDASI",
  "KELUAR_GUDANG",
  "DI_KELURAHAN",
  "DALAM_PENGANTARAN",
  "DITERIMA_WARGA",
];

export function statusStep(status: PackageStatus): number {
  if (status === "DIJADWALKAN_ULANG") return 3;
  return STATUS_ORDER.indexOf(status);
}

export const MAX_RESCHEDULE = 2;

export interface HandoverPlan {
  to: PackageStatus;
  from_stage: Stage;
  to_stage: Stage;
  /** Teks perpindahan, mis. "Gudang → Kel. Mangasa" */
  route: string;
  action: string;
}

export type PlanResult = { ok: true; plan: HandoverPlan } | { ok: false; reason: string };

/**
 * Menentukan serah terima berikutnya untuk pindaian QR oleh peran tertentu.
 * Menolak transisi yang tidak sah supaya rantai serah terima tidak bisa dilompati.
 */
export function planHandover(pkg: Package, user: AppUser, opts?: { hasLocation?: boolean }): PlanResult {
  const kel = `Kel. ${pkg.kelurahan}`;
  switch (user.role) {
    case "petugas_gudang":
      if (pkg.status === "TERVALIDASI") {
        return {
          ok: true,
          plan: { to: "KELUAR_GUDANG", from_stage: "GUDANG", to_stage: "KELURAHAN", route: `Gudang → ${kel}`, action: "Berangkatkan ke kelurahan" },
        };
      }
      return { ok: false, reason: `Paket sudah keluar gudang (status: ${STATUS_LABEL[pkg.status]}).` };
    case "petugas_kelurahan":
      if (user.kelurahan && user.kelurahan !== pkg.kelurahan) {
        return { ok: false, reason: `Paket ini untuk ${kel}, bukan Kel. ${user.kelurahan}.` };
      }
      if (pkg.status === "KELUAR_GUDANG") {
        return {
          ok: true,
          plan: { to: "DI_KELURAHAN", from_stage: "GUDANG", to_stage: "KELURAHAN", route: `Gudang → ${kel}`, action: "Terima paket di kelurahan" },
        };
      }
      if (pkg.status === "TERVALIDASI") return { ok: false, reason: "Paket belum dipindai keluar oleh petugas gudang." };
      return { ok: false, reason: `Paket sudah melewati kelurahan (status: ${STATUS_LABEL[pkg.status]}).` };
    case "agen_perlinsos":
      if (user.kelurahan && user.kelurahan !== pkg.kelurahan) {
        return { ok: false, reason: `Paket ini untuk ${kel}, bukan wilayah tugas Anda (Kel. ${user.kelurahan}).` };
      }
      if (pkg.status === "DI_KELURAHAN") {
        if (opts?.hasLocation === false) {
          return { ok: false, reason: "Alamat pengantaran belum diisi. Lengkapi lokasi rumah di menu Data Alamat Pengantaran sebelum paket masuk pengantaran." };
        }
        return {
          ok: true,
          plan: { to: "DALAM_PENGANTARAN", from_stage: "KELURAHAN", to_stage: "AGEN", route: `${kel} → Agen Perlinsos`, action: "Ambil paket untuk diantar" },
        };
      }
      if (pkg.status === "DALAM_PENGANTARAN" || pkg.status === "DIJADWALKAN_ULANG") {
        return { ok: false, reason: "Paket sudah Anda pegang. Buka dari daftar antar untuk mencatat bukti terima." };
      }
      if (pkg.status === "DITERIMA_WARGA") return { ok: false, reason: "Paket sudah tercatat diterima warga." };
      return { ok: false, reason: "Paket belum sampai di kantor kelurahan." };
    case "admin_dinsos":
      return { ok: false, reason: "Admin Dinsos tidak melakukan serah terima paket." };
  }
}

export function canDeliver(pkg: Package, user: AppUser): PlanResult {
  if (user.role !== "agen_perlinsos") return { ok: false, reason: "Hanya Agen Perlinsos yang mencatat bukti terima." };
  const reverify = pkg.status === "DITERIMA_WARGA" && pkg.has_anomaly;
  if (pkg.status !== "DALAM_PENGANTARAN" && pkg.status !== "DIJADWALKAN_ULANG" && !reverify) {
    return { ok: false, reason: `Paket tidak sedang diantar (status: ${STATUS_LABEL[pkg.status]}).` };
  }
  if (pkg.current_holder_uid && pkg.current_holder_uid !== user.uid) {
    return { ok: false, reason: "Paket ini dipegang petugas antar lain." };
  }
  return {
    ok: true,
    plan: {
      to: "DITERIMA_WARGA",
      from_stage: "AGEN",
      to_stage: "WARGA",
      route: reverify ? `Verifikasi ulang → ${pkg.recipient_masked_name}` : `Agen Perlinsos → ${pkg.recipient_masked_name}`,
      action: reverify ? "Kirim ulang bukti terima" : "Kirim bukti terima",
    },
  };
}

export function canReschedule(pkg: Package, user: AppUser): PlanResult {
  if (pkg.status === "DITERIMA_WARGA") return { ok: false, reason: "Paket sudah tercatat diterima warga." };
  const base = canDeliver(pkg, user);
  if (!base.ok) return base;
  if (pkg.reschedule_count >= MAX_RESCHEDULE) {
    return {
      ok: false,
      reason: `Sudah ${MAX_RESCHEDULE} kali dijadwalkan ulang. Paket menunggu verifikasi kelurahan atau Dinsos.`,
    };
  }
  return {
    ok: true,
    plan: { to: "DIJADWALKAN_ULANG", from_stage: "AGEN", to_stage: "AGEN", route: "Kunjungan berikutnya", action: "Jadwalkan ulang" },
  };
}
