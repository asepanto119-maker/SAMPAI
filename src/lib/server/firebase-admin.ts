// Firebase Admin SDK (server). Dipakai untuk akses publik warga lewat Route Handler,
// sehingga koleksi Firestore tidak perlu dibuka untuk umum. Tetap paket Spark.

import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

function readServiceAccount(): Record<string, string> | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY ?? "";
  if (!raw) return null;
  try {
    const json = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    return JSON.parse(json);
  } catch {
    return null;
  }
}

let app: App | null = null;

export function adminConfigured(): boolean {
  return readServiceAccount() !== null;
}

function adminApp(): App {
  if (app) return app;
  const sa = readServiceAccount();
  if (!sa) throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY belum diisi.");
  app = getApps()[0] ?? initializeApp({ credential: cert(sa as never), projectId: sa.project_id });
  return app;
}

export function adminDb() {
  return getFirestore(adminApp());
}

export function adminAuth() {
  return getAuth(adminApp());
}

export const LOOKUP_SALT = process.env.LOOKUP_SALT ?? "";

/** Verifikasi token ID Firebase dan peran dari users/{uid} */
export async function requireRole(req: Request, role: string): Promise<{ uid: string } | null> {
  const h = req.headers.get("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!token) return null;
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    const u = await adminDb().collection("users").doc(decoded.uid).get();
    return u.exists && u.data()?.role === role ? { uid: decoded.uid } : null;
  } catch {
    return null;
  }
}
