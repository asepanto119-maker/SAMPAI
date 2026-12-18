// Autentikasi server: kata sandi scrypt + token bertanda tangan HMAC.
// Token disimpan per tab (sessionStorage) agar tab petugas & tab Dinsos bisa login berbeda saat demo.

import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { AppUser, Role } from "../domain/types";
import { findUserByUid } from "./repo";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const TOKEN_TTL_MS = 12 * 3_600_000;

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(pw, salt, 32);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [algo, saltB64, hashB64] = stored.split("$");
  if (algo !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(pw, Buffer.from(saltB64, "base64"), expected.length);
  return timingSafeEqual(expected, actual);
}

function secret(): string {
  const s = process.env.AUTH_SECRET ?? "";
  if (s.length < 32) throw new Error("AUTH_SECRET minimal 32 karakter.");
  return s;
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

export function signToken(uid: string): string {
  const body = b64url(JSON.stringify({ uid, exp: Date.now() + TOKEN_TTL_MS }));
  const sig = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verifyToken(token: string): string | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret()).update(body).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as { uid: string; exp: number };
    return p.exp > Date.now() ? p.uid : null;
  } catch {
    return null;
  }
}

export async function sessionUser(req: Request): Promise<AppUser | null> {
  const h = req.headers.get("authorization") ?? "";
  const uid = h.startsWith("Bearer ") ? verifyToken(h.slice(7)) : null;
  return uid ? findUserByUid(uid) : null;
}

/** Ambil pengguna sesi dengan peran yang diizinkan, atau Response 401/403 */
export async function requireUser(req: Request, roles?: Role[]): Promise<AppUser | Response> {
  const u = await sessionUser(req);
  if (!u) return Response.json({ error: "Sesi berakhir. Silakan masuk kembali." }, { status: 401 });
  if (roles && !roles.includes(u.role)) return Response.json({ error: "Akun Anda tidak berwenang untuk aksi ini." }, { status: 403 });
  return u;
}
