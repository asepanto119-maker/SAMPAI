import { describe, expect, it } from "vitest";
import { generateSeed, DEMO_PACKAGE_ID } from "@/lib/seed/generate";
import { KELURAHAN } from "@/lib/seed/kelurahan";
import { detectAnomalies, isDelayed } from "@/lib/domain/rules";
import { formatPersen } from "@/lib/domain/format";

const NOW = Date.UTC(2026, 11, 18, 2, 30); // 18 Des 2026 10.30 WITA

describe("seed Mode Demo (2.000 paket)", async () => {
  const seed = await generateSeed({ total: 2000, now: NOW, salt: "uji" });
  const delivered = seed.packages.filter((p) => p.status === "DITERIMA_WARGA").length;

  it("menghasilkan 2.000 paket dengan kode unik", () => {
    expect(seed.packages).toHaveLength(2000);
    expect(new Set(seed.packages.map((p) => p.id)).size).toBe(2000);
  });
  it("85,6% tersalurkan dihitung dari data", () => {
    expect(delivered).toBe(1712);
    expect(formatPersen(delivered, 2000)).toBe("85,6%");
  });
  it("37 paket terlambat", () => {
    expect(seed.packages.filter((p) => isDelayed(p, NOW)).length).toBe(37);
  });
  it("tepat 4 kejanggalan: 2 klaster GPS + 2 foto meragukan", () => {
    const a = detectAnomalies(seed.packages, KELURAHAN);
    expect(a.map((x) => x.type).sort()).toEqual(["GPS_CLUSTER", "GPS_CLUSTER", "PHOTO_INVALID", "PHOTO_INVALID"]);
    const tallo = a.find((x) => x.type === "GPS_CLUSTER" && x.kelurahan === "Tallo")!;
    expect(tallo.affected_package_ids).toHaveLength(12);
    expect(tallo.severity).toBe("HIGH");
  });
  it("paket demo PKT-7F3K-21 masih di gudang Kel. Mangasa, penerima lansia tersamar", () => {
    const p = seed.packages.find((x) => x.id === DEMO_PACKAGE_ID)!;
    expect(p.status).toBe("TERVALIDASI");
    expect(p.kelurahan).toBe("Mangasa");
    expect(p.recipient_masked_name).toBe("S*** (RT 03)");
    expect(p.priority_reason).toBe("LANSIA");
  });
  it("jejak serah terima urut waktu per paket", () => {
    const byPkg = new Map<string, number[]>();
    for (const l of seed.logs) byPkg.set(l.package_id, [...(byPkg.get(l.package_id) ?? []), l.timestamp]);
    for (const ts of byPkg.values()) for (let i = 1; i < ts.length; i++) expect(ts[i]).toBeGreaterThanOrEqual(ts[i - 1]);
  });
  it("tidak ada data menyerupai NIK (16 digit)", () => {
    expect(JSON.stringify(seed)).not.toMatch(/\b\d{16}\b/);
  });
});

describe("seed Firestore (300 paket)", async () => {
  const seed = await generateSeed({ total: 300, now: NOW, salt: "uji" });
  it("300 paket, angka tetap dihitung dari data", () => {
    expect(seed.packages).toHaveLength(300);
    const delivered = seed.packages.filter((p) => p.status === "DITERIMA_WARGA").length;
    expect(delivered).toBe(257);
    expect(detectAnomalies(seed.packages, KELURAHAN)).toHaveLength(4);
    expect(seed.packages.some((p) => p.id === DEMO_PACKAGE_ID)).toBe(true);
  });
  it("jumlah tulis seed jauh di bawah kuota harian Spark", () => {
    const writes = seed.packages.length + seed.logs.length + seed.disputes.length + seed.users.length;
    expect(writes).toBeLessThan(5000);
  });
});
