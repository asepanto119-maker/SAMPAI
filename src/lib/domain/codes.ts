// Kode acak tanpa NIK untuk paket, tiket sanggah, dan batch.

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // tanpa 0/O/1/I agar tidak tertukar saat diketik

export type Rand = () => number;

function pick(rand: Rand, n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) s += ALPHABET[Math.floor(rand() * ALPHABET.length)];
  return s;
}

export function makePackageCode(rand: Rand = Math.random): string {
  return `PKT-${pick(rand, 4)}-${pick(rand, 2)}`;
}

export function makeTicketCode(rand: Rand = Math.random): string {
  return `SGH-${pick(rand, 6)}`;
}

/** Menormalkan input warga/petugas: "pkt 7f3k 21", "PKT7F3K21" → "PKT-7F3K-21" */
export function normalizePackageCode(input: string): string | null {
  const s = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const m = s.match(/^(?:PKT)?([A-Z0-9]{4})([A-Z0-9]{2})$/);
  return m ? `PKT-${m[1]}-${m[2]}` : null;
}

/** Menormalkan nomor tiket sanggah: "sgh ab12cd", "SGHAB12CD" → "SGH-AB12CD" */
export function normalizeTicketCode(input: string): string | null {
  const s = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const m = s.match(/^SGH([A-Z0-9]{6})$/);
  return m ? `SGH-${m[1]}` : null;
}

export const PACKAGE_CODE_RE = /PKT[-\s]?[A-Z0-9]{4}[-\s]?[A-Z0-9]{2}/i;

export function newId(prefix: string, rand: Rand = Math.random): string {
  return `${prefix}_${Date.now().toString(36)}${Math.floor(rand() * 1e9).toString(36)}`;
}
