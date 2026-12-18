"use client";

import { useEffect } from "react";

/** Mendaftarkan service worker (hanya di build produksi) agar PWA petugas tetap terbuka saat sinyal lemah */
export function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") {
      // Mode pengembangan: lepas service worker sisa build produksi agar kode terbaru selalu dimuat
      navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => void r.unregister()));
      if ("caches" in window) void caches.keys().then((keys) => keys.filter((k) => k.startsWith("sampai-")).forEach((k) => void caches.delete(k)));
      return;
    }
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* tanpa SW aplikasi tetap berjalan, hanya tanpa cache offline */
    });
  }, []);
  return null;
}
