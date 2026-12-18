// Pemilihan sumber data. Firebase dipakai bila konfigurasinya diisi di .env.local;
// Mode Demo lokal tetap bisa dipilih sebagai cadangan saat pitching.

import type { DataMode } from "./data/source";

export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
};

export const FIREBASE_CONFIGURED = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

const KEY = "sampai:mode";

export function getMode(): DataMode {
  if (!FIREBASE_CONFIGURED) return "demo";
  try {
    return localStorage.getItem(KEY) === "demo" ? "demo" : "firebase";
  } catch {
    return "firebase";
  }
}

export function setMode(mode: DataMode) {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    /* penyimpanan diblokir: mode kembali ke bawaan saat dimuat ulang */
  }
}

export const MODE_LABEL: Record<DataMode, string> = {
  demo: "Mode Demo lokal",
  firebase: "Firebase",
};
