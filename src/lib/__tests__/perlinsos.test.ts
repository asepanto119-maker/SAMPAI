import { describe, expect, it } from "vitest";
import { buildPackagesFromPerlinsos, getMockPerlinsosList } from "../domain/perlinsos";
import { DISPUTE_CATEGORY_LABEL } from "../domain/mutations";
import { KELURAHAN } from "../seed/kelurahan";
import { DEMO_SALT } from "../domain/hash";
import type { AppUser } from "../domain/types";

const ADMIN: AppUser = { uid: "dinsos_01", name: "Admin Dinsos", role: "admin_dinsos", kelurahan: null };

describe("perlinsos mock import", () => {
  it("tidak memuat NIK (16 digit) pada data penerima simulasi", () => {
    const list = getMockPerlinsosList("2026-Q4");
    expect(list.length).toBeGreaterThan(0);
    const serialized = JSON.stringify(list);
    expect(/\d{16}/.test(serialized)).toBe(false);
    expect(serialized.toLowerCase()).not.toContain("\"nik\"");
  });

  it("membuat paket ber-QR dengan nama tersamar dan melewati impor duplikat", async () => {
    const list = getMockPerlinsosList("2026-Q4");
    const first = await buildPackagesFromPerlinsos(list, "2026-Q4", KELURAHAN, ADMIN, 1_700_000_000_000, DEMO_SALT, new Set(), new Set());
    expect(first.created.length).toBe(list.length);
    expect(first.skipped).toBe(0);
    for (const item of first.created) {
      expect(item.pkg.status).toBe("TERVALIDASI");
      expect(item.pkg.id).toMatch(/^PKT-[A-Z0-9]{4}-[A-Z0-9]{2}$/);
      expect(item.pkg.recipient_masked_name).toContain("***");
      expect(item.log.note).toContain("Perlinsos");
    }

    const refs = new Set(first.created.map((c) => c.pkg.recipient_ref_hash));
    const ids = new Set(first.created.map((c) => c.pkg.id));
    const second = await buildPackagesFromPerlinsos(list, "2026-Q4", KELURAHAN, ADMIN, 1_700_000_000_000, DEMO_SALT, ids, refs);
    expect(second.created.length).toBe(0);
    expect(second.skipped).toBe(list.length);
  });

  it("kategori sanggah penyaluran tidak memuat usulan kelayakan", () => {
    expect(DISPUTE_CATEGORY_LABEL.BELUM_DITERIMA).toBe("Paket belum sampai");
    expect(DISPUTE_CATEGORY_LABEL.TIDAK_UTUH).toBe("Isi paket tidak sesuai");
    expect(DISPUTE_CATEGORY_LABEL.PINDAH_DOMISILI).toBe("Penerima sudah pindah domisili");
    expect(Object.keys(DISPUTE_CATEGORY_LABEL)).not.toContain("usulan_warga_layak");
  });
});
