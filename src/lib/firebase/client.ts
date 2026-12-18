// Firebase sisi klien: hanya Auth + Firestore (paket Spark).

import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { browserSessionPersistence, getAuth, setPersistence, type Auth } from "firebase/auth";
import { getFirestore, initializeFirestore, type Firestore } from "firebase/firestore";
import { firebaseConfig, FIREBASE_CONFIGURED } from "../mode";

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;

export function firebaseApp(): FirebaseApp {
  if (!FIREBASE_CONFIGURED) throw new Error("Firebase belum dikonfigurasi. Isi NEXT_PUBLIC_FIREBASE_* di .env.local.");
  if (!app) app = getApps()[0] ?? initializeApp(firebaseConfig);
  return app;
}

export function firebaseAuth(): Auth {
  if (!auth) {
    auth = getAuth(firebaseApp());
    // Sesi per tab: tab petugas dan tab Dinsos bisa login dengan peran berbeda saat demo.
    void setPersistence(auth, browserSessionPersistence);
  }
  return auth;
}

export function firestore(): Firestore {
  if (!db) {
    try {
      db = initializeFirestore(firebaseApp(), { ignoreUndefinedProperties: true });
    } catch {
      db = getFirestore(firebaseApp());
    }
  }
  return db;
}
