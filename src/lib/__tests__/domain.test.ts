import { describe, expect, it } from "vitest";
import { generateSeed, DEMO_PACKAGE_ID } from "@/lib/seed/generate";
import { KELURAHAN } from "@/lib/seed/kelurahan";
import { demoUser } from "@/lib/seed/users";
import { buildDelivery, buildHandover, buildReschedule, toPublicStatus } from "@/lib/domain/mutations";
import { canDeliver, canReschedule } from "@/lib/domain/status";
import { detectAnomalies, isDelayed } from "@/lib/domain/rules";
import { formatPersen, formatWita, formatAngka, endOfWitaDay } from "@/lib/domain/format";
import { maskName } from "@/lib/domain/mask";
import { normalizePackageCode, normalizeTicketCode } from "@/lib/domain/codes";
import { offsetM } from "@/lib/domain/geo";
import type { Package } from "@/lib/domain/types";

const NOW = Date.UTC(2026, 11, 18, 2, 30);
const gudang = demoUser("gudang_01")!;
const kelMangasa = demoUser("kel_mangasa")!;
const kelTallo = demoUser("kel_tallo")!;
const agen = demoUser("agen_mangasa_01")!;
const dinsos = demoUser("dinsos_01")!;
const pt = { lat: -5.19, lng: 119.43, accuracy_m: 8 };

describe("rantai serah terima", async () => {
  const seed = await generateSeed({ total: 300, now: NOW, salt: "uji" });
  const demo = seed.packages.find((p) => p.id === DEMO_PACKAGE_ID)!;

  it("alur lengkap Gudang -> Kelurahan -> Agen -> Warga", () => {
    const a = buildHandover(demo, gudang, pt, NOW);
    expect(a.ok && a.pkg.status).toBe("KELUAR_GUDANG");
    if (!a.ok) return;
    const b = buildHandover(a.pkg, kelMangasa, pt, NOW + 1);
    expect(b.ok && b.pkg.status).toBe("DI_KELURAHAN");
    if (!b.ok) return;
    const c = buildHandover(b.pkg, agen, pt, NOW + 2);
    expect(c.ok && c.pkg.current_holder_uid).toBe(agen.uid);
    if (!c.ok) return;
    const d = buildDelivery(c.pkg, agen, { point: pt, face_verified: true, face_score: 0.95, has_photo: true }, NOW + 3);
    expect(d.ok && d.pkg.status).toBe("DITERIMA_WARGA");
    expect(d.ok && d.log.event).toBe("DITERIMA");
  });

  it("menolak lompatan tahap dan peran yang salah", () => {
    expect(buildHandover(demo, kelMangasa, pt, NOW).ok).toBe(false); // belum keluar gudang
    expect(buildHandover(demo, agen, pt, NOW).ok).toBe(false);
    expect(buildHandover(demo, dinsos, pt, NOW).ok).toBe(false);
    const out = buildHandover(demo, gudang, pt, NOW);
    if (!out.ok) throw new Error();
    expect(buildHandover(out.pkg, kelTallo, pt, NOW).ok).toBe(false); // kelurahan lain
  });

  it("bukti terima wajib wajah cocok dan foto", () => {
    const p: Package = { ...demo, status: "DALAM_PENGANTARAN", current_holder_uid: agen.uid };
    expect(buildDelivery(p, agen, { point: pt, face_verified: false, face_score: 0.4, has_photo: true }, NOW).ok).toBe(false);
    expect(buildDelivery(p, agen, { point: pt, face_verified: true, face_score: 0.9, has_photo: false }, NOW).ok).toBe(false);
  });

  it("jadwal ulang maksimal 2 kali, lalu perlu verifikasi", () => {
    let p: Package = { ...demo, status: "DALAM_PENGANTARAN", current_holder_uid: agen.uid };
    for (let i = 1; i <= 2; i++) {
      const r = buildReschedule(p, agen, { reason: "Rumah kosong", date: "2026-12-19", session: "PAGI", point: pt, has_photo: true }, NOW);
      if (!r.ok) throw new Error(r.reason);
      p = r.pkg;
    }
    expect(p.reschedule_count).toBe(2);
    expect(p.needs_verification).toBe(true);
    expect(buildReschedule(p, agen, { reason: "Rumah kosong", date: "2026-12-20", session: "PAGI", point: pt, has_photo: true }, NOW).ok).toBe(false);
  });

  it("proyeksi warga tidak membawa hash, koordinat, atau nama petugas", () => {
    const pub = toPublicStatus(demo, seed.logs, seed.disputes);
    const json = JSON.stringify(pub);
    expect(json).not.toContain(demo.lookup_key_hash);
    expect(json).not.toContain(demo.recipient_ref_hash);
    expect(json).not.toContain("Petugas");
    expect(json).not.toMatch(/"lat"|"lng"|"home"/);
  });

  it("proyeksi warga membawa status & tanggapan sanggah tanpa membocorkan uraian warga", () => {
    const d = {
      id: "SGH-TEST01",
      package_id: demo.id,
      kelurahan: demo.kelurahan,
      category: "TIDAK_UTUH" as const,
      description: "Uraian pribadi pelapor yang hanya untuk Admin Dinsos.",
      has_photo: false,
      status: "SELESAI" as const,
      response_note: "Paket pengganti sudah diterima warga.",
      created_at: NOW,
      updated_at: NOW + 60_000,
    };
    const pub = toPublicStatus(demo, seed.logs, [d]);
    expect(pub.disputes).toHaveLength(1);
    expect(pub.disputes[0].id).toBe("SGH-TEST01");
    expect(pub.disputes[0].status).toBe("SELESAI");
    expect(pub.disputes[0].response_note).toBe("Paket pengganti sudah diterima warga.");
    expect(JSON.stringify(pub)).not.toContain("Uraian pribadi pelapor");
  });
});

describe("aturan keterlambatan & anomali", () => {
  const home = { lat: -5.19, lng: 119.43 };
  const base = { kelurahan: "Mangasa", status: "DITERIMA_WARGA", current_holder_uid: "x", current_holder_name: "x" } as Package;
  const at = (i: number, dx: number, minutes: number): Package => ({
    ...base,
    id: `PKT-TEST-${i}`,
    delivery_proof: { lat: offsetM(home, dx, 0).lat, lng: offsetM(home, dx, 0).lng, accuracy_m: 5, face_verified: true, face_score: 0.9, timestamp: NOW + minutes * 60_000, has_photo: true, ai_check_status: "VALID", ai_note: null, ai_source: null },
  });

  it("5 paket dalam 15 m dan 60 menit = klaster", () => {
    const pkgs = [0, 1, 2, 3, 4].map((i) => at(i, i * 2, i * 10));
    expect(detectAnomalies(pkgs, KELURAHAN).filter((a) => a.type === "GPS_CLUSTER")).toHaveLength(1);
  });
  it("4 paket belum klaster; 5 paket tersebar 2 jam juga bukan klaster", () => {
    expect(detectAnomalies([0, 1, 2, 3].map((i) => at(i, i, i * 10)), KELURAHAN).filter((a) => a.type === "GPS_CLUSTER")).toHaveLength(0);
    expect(detectAnomalies([0, 1, 2, 3, 4].map((i) => at(i, i, i * 30)), KELURAHAN).filter((a) => a.type === "GPS_CLUSTER")).toHaveLength(0);
  });
  it("titik posko resmi dikecualikan", () => {
    const posko = KELURAHAN.find((k) => k.name === "Mangasa")!.posko[0];
    const pkgs = [0, 1, 2, 3, 4, 5].map((i) => ({ ...at(i, 0, i * 5), delivery_proof: { ...at(i, 0, i * 5).delivery_proof!, lat: posko.lat, lng: posko.lng } }));
    expect(detectAnomalies(pkgs, KELURAHAN).filter((a) => a.type === "GPS_CLUSTER")).toHaveLength(0);
  });
  it("bukti terima > 1 km dari rumah = GPS_JAUH (memakai tabel lokasi)", () => {
    const p = at(9, 1500, 0);
    expect(detectAnomalies([p], KELURAHAN, new Map([[p.id, home]])).filter((a) => a.type === "GPS_JAUH")).toHaveLength(1);
    expect(detectAnomalies([p], KELURAHAN).filter((a) => a.type === "GPS_JAUH")).toHaveLength(0);
  });
  it("terlambat setelah 24 jam di satu tahap", () => {
    const p = { ...base, status: "DI_KELURAHAN", stage_entered_at: NOW - 25 * 3_600_000 } as Package;
    expect(isDelayed(p, NOW)).toBe(true);
    expect(isDelayed({ ...p, stage_entered_at: NOW - 23 * 3_600_000 }, NOW)).toBe(false);
    expect(isDelayed({ ...p, status: "TERVALIDASI", stage_entered_at: NOW - 99 * 3_600_000 }, NOW)).toBe(false);
  });
});

describe("format & privasi", () => {
  it("WITA, persen, angka Indonesia", () => {
    expect(formatWita(Date.UTC(2026, 11, 17, 2, 42))).toBe("10.42 WITA");
    expect(formatPersen(1712, 2000)).toBe("85,6%");
    expect(formatPersen(1713, 2000)).toBe("85,7%");
    expect(formatAngka(1712)).toBe("1.712");
    expect(endOfWitaDay("2026-12-18")).toBe(Date.UTC(2026, 11, 18, 15, 59, 59));
  });
  it("nama tersamar, kode paket & tiket sanggah", () => {
    expect(maskName("siti aminah", "3")).toBe("S*** (RT 03)");
    expect(normalizePackageCode("pkt 7f3k 21")).toBe("PKT-7F3K-21");
    expect(normalizePackageCode("PKT7F3K21")).toBe("PKT-7F3K-21");
    expect(normalizePackageCode("12345")).toBeNull();
    expect(normalizeTicketCode("sgh ab12cd")).toBe("SGH-AB12CD");
    expect(normalizeTicketCode("SGHAB12CD")).toBe("SGH-AB12CD");
    expect(normalizeTicketCode("PKT-7F3K-21")).toBeNull();
  });
});

describe("verifikasi ulang bukti anomali", async () => {
  const seed = await generateSeed({ total: 300, now: NOW, salt: "uji" });
  const demo = seed.packages.find((p) => p.id === DEMO_PACKAGE_ID)!;

  it("paket DITERIMA_WARGA dengan has_anomaly boleh kirim ulang bukti, tanpa anomali ditolak", () => {
    const normal = { ...demo, status: "DITERIMA_WARGA", current_holder_uid: agen.uid, has_anomaly: false } as Package;
    expect(canDeliver(normal, agen).ok).toBe(false);
    const flagged = { ...normal, has_anomaly: true } as Package;
    expect(canDeliver(flagged, agen).ok).toBe(true);
    expect(canReschedule(flagged, agen).ok).toBe(false);
    const rebuilt = buildDelivery(flagged, agen, { point: pt, face_verified: true, face_score: 0.94, has_photo: true }, NOW + 10_000);
    expect(rebuilt.ok).toBe(true);
    if (rebuilt.ok) {
      expect(rebuilt.pkg.has_anomaly).toBe(false);
      expect(rebuilt.log.note).toBe("Verifikasi ulang bukti terima");
    }
  });

  it("paket hanya bisa masuk DALAM_PENGANTARAN bila lokasi rumah sudah diisi", () => {
    const atKelurahan = { ...demo, status: "DI_KELURAHAN" } as Package;
    const blocked = buildHandover(atKelurahan, agen, pt, NOW, { hasLocation: false });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.reason).toContain("Alamat pengantaran belum diisi");
    }
    const allowed = buildHandover(atKelurahan, agen, pt, NOW, { hasLocation: true });
    expect(allowed.ok).toBe(true);
    if (allowed.ok) {
      expect(allowed.pkg.status).toBe("DALAM_PENGANTARAN");
    }
  });
});
