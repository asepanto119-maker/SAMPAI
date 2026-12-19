// Generator data simulasi deterministik (Kota Makassar, Triwulan IV 2026).
// Dipakai Mode Demo lokal (IndexedDB) dan skrip db:setup (MySQL), sama-sama 2.000 paket.
// Angka dashboard tidak ditulis mati; semuanya dihitung dari data yang dihasilkan di sini.

import { makePackageCode, makeTicketCode, type Rand } from "../domain/codes";
import { distanceM, offsetM } from "../domain/geo";
import { VERIFIKASI_RADIUS_M, round6 } from "../domain/location";
import { lookupKeyHash } from "../domain/hash";
import { witaDateKey } from "../domain/format";
import type {
  AppUser, Dispute, GeoPoint, HandoverLog, Kelurahan, Package, PackageStatus, PriorityReason, RecipientLocation, Stage, LogEvent,
} from "../domain/types";
import { GUDANG, KELURAHAN } from "./kelurahan";
import { DEMO_USERS, SYSTEM_ACTOR } from "./users";

export const SEED_VERSION = 4;
export const DEMO_PACKAGE_ID = "PKT-7F3K-21";
/** 4 digit simulasi untuk mencoba cek status tanpa kode paket (bukan NIK sungguhan) */
export const DEMO_LAST4 = "4821";

const HOUR = 3_600_000;
const MIN = 60_000;
const DAY = 24 * HOUR;

export function mulberry32(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WEIGHTS: Record<string, number> = {
  Mangasa: 240, Tallo: 260, Rappocini: 210, Panakkukang: 220, Jongaya: 180,
  Bontoala: 170, Karuwisi: 190, Antang: 200, Paccerakkang: 170, Sudiang: 160,
};
const TARGET_PCT: Record<string, number> = {
  Mangasa: 0.94, Tallo: 0.715, Rappocini: 0.89, Panakkukang: 0.864, Jongaya: 0.87,
  Bontoala: 0.83, Karuwisi: 0.9, Antang: 0.85, Paccerakkang: 0.88, Sudiang: 0.86,
};
const INITIALS = "AAABBDDEFHHIJKMMMNNRRRSSSSTWYZ";

export interface SeedData {
  version: number;
  generated_at: number;
  packages: Package[];
  logs: HandoverLog[];
  disputes: Dispute[];
  locations: RecipientLocation[];
  users: AppUser[];
}

export interface SeedOptions {
  total: number;
  now: number;
  salt: string;
  seed?: number;
}

/** Waktu jam kerja (WITA) pada hari ke-`daysAgo`, menit ke-`minuteOfDay` sejak 00.00 WITA */
function witaTime(now: number, daysAgo: number, minuteOfDay: number): number {
  const key = witaDateKey(now - daysAgo * DAY);
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d, 0, 0) - 8 * HOUR + minuteOfDay * MIN;
}

function scaleCounts(total: number): Map<string, number> {
  const sum = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
  const out = new Map<string, number>();
  let acc = 0;
  KELURAHAN.forEach((k, i) => {
    const n = i === KELURAHAN.length - 1 ? total - acc : Math.round((WEIGHTS[k.name] * total) / sum);
    out.set(k.name, n);
    acc += n;
  });
  return out;
}

export async function generateSeed(opts: SeedOptions): Promise<SeedData> {
  const { total, now, salt } = opts;
  const rand = mulberry32(opts.seed ?? 20261218);
  const ri = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
  const pickOne = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
  const user = (uid: string) => DEMO_USERS.find((u) => u.uid === uid)!;
  const kelUser = (k: Kelurahan) => user(`kel_${k.id}`);
  const agenUser = (k: Kelurahan) => user(`agen_${k.id}_01`);
  const gudang = user("gudang_01");

  const counts = scaleCounts(total);
  const targetDelivered = Math.round(total * 0.856);
  const delayedTarget = Math.max(3, Math.round((37 * total) / 2000));

  // Jumlah diterima per kelurahan, disesuaikan agar total persis targetDelivered.
  const deliveredPerKel = new Map<string, number>();
  let deliveredSum = 0;
  for (const k of KELURAHAN) {
    const n = Math.round(counts.get(k.name)! * TARGET_PCT[k.name]);
    deliveredPerKel.set(k.name, n);
    deliveredSum += n;
  }
  const diff = targetDelivered - deliveredSum;
  const adjustKel = "Karuwisi";
  deliveredPerKel.set(adjustKel, deliveredPerKel.get(adjustKel)! + diff);

  const usedCodes = new Set<string>([DEMO_PACKAGE_ID]);
  const newCode = () => {
    let c = makePackageCode(rand);
    while (usedCodes.has(c)) c = makePackageCode(rand);
    usedCodes.add(c);
    return c;
  };

  const periodStart = witaTime(now, 16, 8 * 60);
  const packages: Package[] = [];
  const homes = new Map<string, GeoPoint>();
  const logs: HandoverLog[] = [];
  let logSeq = 0;

  const addLog = (
    p: Package, event: LogEvent, from: Stage, to: Stage, status_after: PackageStatus,
    actor: { uid: string; name: string; role: AppUser["role"] }, at: number, point: { lat: number; lng: number } | null, note: string | null = null,
  ) => {
    logs.push({
      id: `log_${(++logSeq).toString().padStart(6, "0")}`,
      package_id: p.id, event, from_stage: from, to_stage: to, status_after,
      actor_uid: actor.uid, actor_name: actor.name, actor_role: actor.role,
      lat: point ? +point.lat.toFixed(6) : null, lng: point ? +point.lng.toFixed(6) : null,
      timestamp: at, note,
    });
  };

  // Klaster skenario demo
  const clusterTallo = { kel: "Tallo", size: 12, daysAgo: 2, startMin: 13 * 60 + 5, stepMin: 3, uid: "agen_tallo_02", point: { lat: -5.10588, lng: 119.43862 } };
  const clusterBontoala = { kel: "Bontoala", size: 6, daysAgo: 4, startMin: 10 * 60 + 10, stepMin: 5, uid: "agen_bontoala_01", point: { lat: -5.12731, lng: 119.42232 } };
  const photoInvalid: Record<string, { note: string; sample: string }> = {
    Rappocini: { note: "foto terlalu gelap, paket dan penerima tidak terlihat", sample: "/sim/foto-gelap.jpg" },
    Antang: { note: "foto buram, tidak tampak serah terima paket", sample: "/sim/foto-buram.jpg" },
  };

  // Slot antar per petugas per hari agar jarak antarpenyelesaian wajar (>= 20 menit)
  const slotCursor = new Map<string, number>();
  const nextSlot = (uid: string, daysAgo: number) => {
    const key = `${uid}|${daysAgo}`;
    const n = slotCursor.get(key) ?? 0;
    slotCursor.set(key, n + 1);
    return witaTime(now, daysAgo, 8 * 60 + n * 22 + ri(0, 6));
  };

  for (const k of KELURAHAN) {
    const n = counts.get(k.name)!;
    const nDelivered = deliveredPerKel.get(k.name)!;
    const kUser = kelUser(k);
    const aUser = agenUser(k);
    const statuses: PackageStatus[] = [];
    for (let i = 0; i < n; i++) {
      if (i < nDelivered) statuses.push("DITERIMA_WARGA");
      else {
        const r = rand();
        statuses.push(r < 0.2 ? "TERVALIDASI" : r < 0.34 ? "KELUAR_GUDANG" : r < 0.59 ? "DI_KELURAHAN" : r < 0.9 ? "DALAM_PENGANTARAN" : "DIJADWALKAN_ULANG");
      }
    }
    if (k.name === "Mangasa") {
      // Paket demo utama harus masih di gudang
      const idx = statuses.findIndex((s) => s === "TERVALIDASI");
      if (idx === -1) statuses[n - 1] = "TERVALIDASI";
    }

    let clusterIdx = 0;
    let photoInvalidDone = false;
    let demoAssigned = false;

    for (let i = 0; i < n; i++) {
      const status = statuses[i];
      const isDemo = k.name === "Mangasa" && status === "TERVALIDASI" && !demoAssigned;
      if (isDemo) demoAssigned = true;
      const rtN = isDemo ? 3 : ri(1, 12);
      const rwN = isDemo ? 2 : ri(1, 6);
      const rt = rtN.toString().padStart(2, "0");
      const rw = rwN.toString().padStart(2, "0");
      const priorityRoll = rand();
      const priority: PriorityReason | null = isDemo ? "LANSIA" : priorityRoll < 0.05 ? "LANSIA" : priorityRoll < 0.074 ? "DISABILITAS" : null;
      const last4 = isDemo ? DEMO_LAST4 : ri(0, 9999).toString().padStart(4, "0");
      const angle = rand() * Math.PI * 2;
      const radius = 80 + rand() * 650;
      const home = offsetM(k.office, Math.cos(angle) * radius, Math.sin(angle) * radius);
      const initial = isDemo ? "S" : INITIALS[Math.floor(rand() * INITIALS.length)];
      const p: Package = {
        id: isDemo ? DEMO_PACKAGE_ID : newCode(),
        period: "2026-Q4",
        item_type: rand() < 0.82 || isDemo ? "Beras 10 kg + Sembako" : "Beras 10 kg",
        batch_id: `BATCH-20261202-${(KELURAHAN.indexOf(k) + 1).toString().padStart(2, "0")}`,
        kecamatan: k.kecamatan,
        kelurahan: k.name,
        rt_rw: `RT ${rt} / RW ${rw}`,
        recipient_masked_name: `${initial}*** (RT ${rt})`,
        recipient_ref_hash: Math.floor(rand() * 2 ** 52).toString(16).padStart(13, "0"),
        lookup_key_hash: await lookupKeyHash(last4, k.name, salt),
        priority_home_delivery: priority !== null,
        priority_reason: priority,
        status,
        current_holder_uid: null,
        current_holder_name: null,
        current_holder_role: null,
        stage_entered_at: periodStart,
        created_at: periodStart,
        last_updated_at: periodStart,
        reschedule_count: 0,
        next_visit: null,
        needs_verification: false,
        has_anomaly: false,
        sanggah_aktif: false,
        delivery_proof: null,
      };
      addLog(p, "DITERBITKAN", "VALIDASI", "GUDANG", "TERVALIDASI", { ...SYSTEM_ACTOR, role: "admin_dinsos" }, periodStart, null, "Daftar penerima dari Perlinsos (data simulasi), QR diterbitkan");

      const setHolder = (u: AppUser | null) => {
        p.current_holder_uid = u?.uid ?? null;
        p.current_holder_name = u?.name ?? null;
        p.current_holder_role = u?.role ?? null;
      };

      if (status === "DITERIMA_WARGA") {
        let deliveredAt: number;
        let agent = aUser;
        let proofPoint = offsetM(home, ri(-6, 6), ri(-6, 6));
        let sample: string | null = null;
        let aiStatus: "VALID" | "MERAGUKAN" = "VALID";
        let aiNote: string | null = null;
        const cluster = k.name === clusterTallo.kel ? clusterTallo : k.name === clusterBontoala.kel ? clusterBontoala : null;
        if (cluster && clusterIdx < cluster.size) {
          deliveredAt = witaTime(now, cluster.daysAgo, cluster.startMin + clusterIdx * cluster.stepMin);
          agent = user(cluster.uid);
          proofPoint = offsetM(cluster.point, ri(-3, 3), ri(-3, 3));
          clusterIdx++;
        } else {
          const daysAgo = ri(1, 12);
          deliveredAt = nextSlot(agent.uid, daysAgo);
          if (photoInvalid[k.name] && !photoInvalidDone && daysAgo <= 3) {
            photoInvalidDone = true;
            aiStatus = "MERAGUKAN";
            aiNote = photoInvalid[k.name].note;
            sample = photoInvalid[k.name].sample;
          }
        }
        const tOut = deliveredAt - ri(30, 60) * HOUR;
        const tKel = deliveredAt - ri(8, 22) * HOUR;
        const tAgen = deliveredAt - ri(60, 240) * MIN;
        addLog(p, "SERAH_TERIMA", "GUDANG", "KELURAHAN", "KELUAR_GUDANG", gudang, Math.max(tOut, periodStart + HOUR), GUDANG.point, `Diberangkatkan ke Kel. ${k.name}`);
        addLog(p, "SERAH_TERIMA", "GUDANG", "KELURAHAN", "DI_KELURAHAN", kUser, tKel, k.office);
        addLog(p, "SERAH_TERIMA", "KELURAHAN", "AGEN", "DALAM_PENGANTARAN", agent, tAgen, k.office);
        addLog(p, "DITERIMA", "AGEN", "WARGA", "DITERIMA_WARGA", agent, deliveredAt, proofPoint);
        setHolder(agent);
        p.stage_entered_at = deliveredAt;
        p.last_updated_at = deliveredAt;
        p.delivery_proof = {
          lat: +proofPoint.lat.toFixed(6), lng: +proofPoint.lng.toFixed(6), accuracy_m: ri(4, 12),
          face_verified: true, face_score: +(0.86 + rand() * 0.12).toFixed(2), timestamp: deliveredAt,
          has_photo: sample !== null, photo_sample: sample,
          ai_check_status: aiStatus, ai_note: aiNote, ai_source: aiStatus === "MERAGUKAN" ? "aturan" : null,
        };
        if (aiStatus === "MERAGUKAN") p.has_anomaly = true;
      } else if (status !== "TERVALIDASI") {
        // Paket dalam perjalanan. Usia tahap ditentukan setelah semua paket dibuat (lihat penanda terlambat).
        const tOut = now - ri(20, 44) * HOUR;
        addLog(p, "SERAH_TERIMA", "GUDANG", "KELURAHAN", "KELUAR_GUDANG", gudang, tOut, GUDANG.point, `Diberangkatkan ke Kel. ${k.name}`);
        setHolder(gudang);
        p.stage_entered_at = tOut;
        if (status !== "KELUAR_GUDANG") {
          const tKel = tOut + ri(2, 6) * HOUR;
          addLog(p, "SERAH_TERIMA", "GUDANG", "KELURAHAN", "DI_KELURAHAN", kUser, tKel, k.office);
          setHolder(kUser);
          p.stage_entered_at = tKel;
          if (status === "DALAM_PENGANTARAN" || status === "DIJADWALKAN_ULANG") {
            const tAgen = Math.min(now - 2 * HOUR, tKel + ri(1, 5) * HOUR);
            addLog(p, "SERAH_TERIMA", "KELURAHAN", "AGEN", "DALAM_PENGANTARAN", aUser, tAgen, k.office);
            setHolder(aUser);
            p.stage_entered_at = tAgen;
            if (status === "DIJADWALKAN_ULANG") {
              const tVisit = Math.min(now - HOUR, tAgen + ri(1, 3) * HOUR);
              const count = rand() < 0.2 ? 2 : 1;
              const tomorrow = witaDateKey(now + DAY * ri(1, 2));
              const reason = pickOne(["Rumah kosong", "Penerima sedang ke luar kota", "Penerima dirawat di rumah sakit"]);
              addLog(p, "JADWAL_ULANG", "AGEN", "AGEN", "DIJADWALKAN_ULANG", aUser, tVisit, offsetM(home, ri(-5, 5), ri(-5, 5)), `${reason}. Kunjungan berikutnya ${tomorrow}`);
              p.stage_entered_at = tVisit;
              p.reschedule_count = count;
              p.needs_verification = count >= 2;
              p.next_visit = { date: tomorrow, session: pickOne(["PAGI", "SIANG", "SORE"] as const), reason };
            }
          }
        }
        p.last_updated_at = p.stage_entered_at;
      } else {
        setHolder(gudang);
      }
      packages.push(p);
      homes.set(p.id, home);
    }
  }

  // Penanda terlambat: tepat `delayedTarget` paket dalam perjalanan melewati 24 jam di tahapnya.
  const transit = packages.filter((p) => ["KELUAR_GUDANG", "DI_KELURAHAN", "DALAM_PENGANTARAN"].includes(p.status));
  const talloFirst = [...transit.filter((p) => p.kelurahan === "Tallo"), ...transit.filter((p) => p.kelurahan !== "Tallo")];
  const talloShare = Math.min(transit.filter((p) => p.kelurahan === "Tallo").length, Math.ceil(delayedTarget * 0.38));
  const others = talloFirst.slice(talloShare).sort(() => rand() - 0.5);
  const delayedSet = new Set([...talloFirst.slice(0, talloShare), ...others.slice(0, delayedTarget - talloShare)].map((p) => p.id));
  for (const p of transit) {
    const pLogs = logs.filter((l) => l.package_id === p.id);
    const last = pLogs[pLogs.length - 1];
    const target = delayedSet.has(p.id) ? now - ri(25, 80) * HOUR - ri(0, 59) * MIN : now - ri(1, 18) * HOUR - ri(0, 59) * MIN;
    const shift = target - last.timestamp;
    // Geser seluruh jejak paket agar urutan waktu tetap konsisten
    for (const l of pLogs) if (l.event !== "DITERBITKAN") l.timestamp = Math.max(periodStart + HOUR, l.timestamp + shift);
    p.stage_entered_at = last.timestamp;
    p.last_updated_at = last.timestamp;
  }

  // Sanggah warga contoh (isi singkat, tanpa data pribadi)
  const disputes: Dispute[] = [];
  const tallo = packages.filter((p) => p.kelurahan === "Tallo" && p.status === "DITERIMA_WARGA");
  const jongaya = packages.find((p) => p.kelurahan === "Jongaya" && p.status === "DITERIMA_WARGA");
  const antang = packages.find((p) => p.kelurahan === "Antang" && p.status === "DITERIMA_WARGA");
  const sudiang = packages.find((p) => p.kelurahan === "Sudiang" && p.status === "DIJADWALKAN_ULANG");
  const seedDisputes: [Package | undefined, Dispute["category"], string, Dispute["status"], number][] = [
    [tallo[0], "BELUM_DITERIMA", "Di aplikasi tertulis sudah diterima, tetapi saya belum menerima beras dan sembako.", "BARU", 20],
    [tallo[3], "BELUM_DITERIMA", "Status paket diterima dua hari lalu, padahal tidak ada petugas yang datang ke rumah.", "BARU", 9],
    [jongaya, "TIDAK_UTUH", "Beras diterima, tetapi minyak goreng dan gula tidak ada di dalam paket.", "DIPROSES", 40],
    [antang, "LAINNYA", "Petugas meminta tanda tangan dua kali. Mohon dicek apakah tercatat ganda.", "SELESAI", 70],
    [sudiang, "LAINNYA", "Saya sedang dirawat di rumah sakit. Mohon jadwal antar disesuaikan minggu depan.", "DIPROSES", 15],
    [tallo[6], "BELUM_DITERIMA", "Tetangga saya sudah menerima, paket saya belum sampai ke rumah.", "BARU", 5],
  ];
  const disputeCount = total >= 1000 ? seedDisputes.length : 3;
  for (const [p, category, description, status, hoursAgo] of seedDisputes.slice(0, disputeCount)) {
    if (!p) continue;
    const at = now - hoursAgo * HOUR;
    disputes.push({
      id: makeTicketCode(rand), package_id: p.id, kelurahan: p.kelurahan, category, description,
      has_photo: false, status, response_note: status === "SELESAI" ? "Sudah dicek: tercatat satu kali serah terima. Laporan ditutup." : null,
      created_at: at, updated_at: at,
    });
    if (status !== "SELESAI") p.sanggah_aktif = true;
  }

  // Tandai paket di klaster GPS sebagai anomali
  for (const p of packages) {
    if (p.status !== "DITERIMA_WARGA") continue;
    const pr = p.delivery_proof!;
    const inTallo = p.kelurahan === "Tallo" && Math.abs(pr.lat - clusterTallo.point.lat) < 0.0002 && Math.abs(pr.lng - clusterTallo.point.lng) < 0.0002;
    const inBont = p.kelurahan === "Bontoala" && Math.abs(pr.lat - clusterBontoala.point.lat) < 0.0002 && Math.abs(pr.lng - clusterBontoala.point.lng) < 0.0002;
    if (inTallo || inBont) p.has_anomaly = true;
  }

  const locations = buildSeedLocations(packages, homes, opts.seed ?? 20261218, periodStart);

  return { version: SEED_VERSION, generated_at: now, packages, logs, disputes, locations, users: DEMO_USERS };
}

/* ---------------- Lokasi rumah simulasi ---------------- */

const JALAN: Record<string, string[]> = {
  Mangasa: ["Jl. Daeng Tata", "Jl. Mangasa Raya", "Jl. Kampung Bonto"],
  Tallo: ["Jl. Tinumbu", "Jl. Sultan Abdullah", "Jl. Kandea"],
  Rappocini: ["Jl. Rappocini Raya", "Jl. Tidung", "Jl. Mapala"],
  Panakkukang: ["Jl. Pandang Raya", "Jl. Toddopuli", "Jl. Batua Raya"],
  Jongaya: ["Jl. Kumala", "Jl. Andi Tonro", "Jl. Daeng Tompo"],
  Bontoala: ["Jl. Lamuru", "Jl. Butung", "Jl. Bontoala"],
  Karuwisi: ["Jl. Karuwisi Utara", "Jl. Lagaligo", "Jl. Urip Sumoharjo"],
  Antang: ["Jl. Antang Raya", "Jl. Tamangapa Raya", "Jl. Inspeksi PAM"],
  Paccerakkang: ["Jl. Paccerakkang", "Jl. Kapasa Raya", "Jl. Daya"],
  Sudiang: ["Jl. Sudiang Raya", "Jl. Laikang", "Jl. Goa Ria"],
};
const WARNA = ["hijau", "biru", "putih", "kuning", "cokelat", "abu-abu"];
const CIRI = ["rumah pagar", "rumah cat", "rumah panggung cat", "rumah pintu"];
const ARAH = ["sebelah", "depan", "belakang", "dekat"];
const TEMPAT = ["masjid", "pos ronda", "warung kelontong", "sekolah dasar", "lapangan voli", "posyandu", "kios pulsa", "musala"];

/**
 * Alamat & patokan fiktif untuk setiap penerima seed. Memakai deret acak terpisah agar angka
 * dashboard (yang bergantung pada deret utama) tidak berubah.
 */
function buildSeedLocations(packages: Package[], homes: Map<string, GeoPoint>, seed: number, at: number): RecipientLocation[] {
  const r = mulberry32((seed ^ 0x5a17c0de) >>> 0);
  const pick = <T,>(arr: T[]) => arr[Math.floor(r() * arr.length)];
  return packages.map((p) => {
    const home = homes.get(p.id)!;
    const [, rt = "01", rw = "01"] = /RT (\d+) \/ RW (\d+)/.exec(p.rt_rw) ?? [];
    const jalan = pick(JALAN[p.kelurahan] ?? ["Jl. Poros"]);
    const lorong = 1 + Math.floor(r() * 9);
    const proof = p.status === "DITERIMA_WARGA" ? p.delivery_proof : null;
    return {
      package_id: p.id,
      kelurahan: p.kelurahan,
      lat: round6(home.lat),
      lng: round6(home.lng),
      alamat_teks: `${jalan} Lr. ${lorong} No. ${1 + Math.floor(r() * 60)}, Kel. ${p.kelurahan}, Kec. ${p.kecamatan} (simulasi)`,
      patokan: `Lorong ${lorong}, ${pick(CIRI)} ${pick(WARNA)} ${pick(ARAH)} ${pick(TEMPAT)}`,
      rt,
      rw,
      sumber_lokasi: r() < 0.55 ? "gps" : "geser_peta",
      akurasi_meter: 4 + Math.floor(r() * 22),
      lokasi_diverifikasi: proof ? distanceM(proof, home) <= VERIFIKASI_RADIUS_M : false,
      diperbarui_oleh: "Daftar penerima dari Perlinsos (data simulasi)",
      diperbarui_pada: at,
      simulasi: true,
    };
  });
}
