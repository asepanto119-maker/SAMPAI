"use client";

import { useEffect } from "react";

/** Mendaftarkan service worker (hanya di build produksi) agar PWA petugas tetap terbuka saat sinyal lemah */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* tanpa SW aplikasi tetap berjalan, hanya tanpa cache offline */
    });
  }, []);
  return null;
}
