// Hash satu arah (SHA-256) untuk kunci cek status warga. Tidak ada NIK yang disimpan.

export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const buf = await globalThis.crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Hash dari 4 digit terakhir + kelurahan + salt */
export function lookupKeyHash(last4: string, kelurahan: string, salt: string): Promise<string> {
  return sha256Hex(`${last4.trim()}|${kelurahan.trim().toLowerCase()}|${salt}`);
}

/** Salt Mode Demo. Mode Firebase memakai LOOKUP_SALT di server. */
export const DEMO_SALT = "sampai-demo-salt-2026";
