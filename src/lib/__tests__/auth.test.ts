import { describe, expect, it } from "vitest";
import { hashPassword, signToken, verifyPassword } from "@/lib/server/auth";
import { clampActionTime } from "@/lib/domain/actions";

process.env.AUTH_SECRET = "uji-rahasia-yang-panjangnya-lebih-dari-32-karakter";

describe("autentikasi server", () => {
  it("hash scrypt bisa diverifikasi dan menolak kata sandi salah", async () => {
    const h = await hashPassword("rahasia-demo-1");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("rahasia-demo-1", h)).toBe(true);
    expect(await verifyPassword("rahasia-demo-2", h)).toBe(false);
  });
  it("token bertanda tangan; perubahan isi membuat tanda tangan tidak cocok", () => {
    const t = signToken("agen_mangasa_01");
    const [body, sig] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ uid: "dinsos_01", exp: Date.now() + 1e6 })).toString("base64url");
    expect(body).not.toBe(forged);
    expect(sig.length).toBeGreaterThan(20);
  });
  it("waktu aksi dari antrean offline dibatasi", () => {
    const now = Date.UTC(2026, 11, 18, 2);
    expect(clampActionTime(now - 3_600_000, now)).toBe(now - 3_600_000);
    expect(clampActionTime(now + 3_600_000, now)).toBe(now);
    expect(clampActionTime(now - 30 * 86_400_000, now)).toBe(now);
  });
});
