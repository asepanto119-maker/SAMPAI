"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
// Pemuat Google Maps JavaScript API bersama. Kunci bersifat publik (dibatasi per domain di Google Cloud);
// tanpa kunci, aplikasi memakai Leaflet + OpenStreetMap.

export const GOOGLE_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

let loading: Promise<any> | null = null;

// Bila Google gagal (kunci salah/dibatasi, kuota habis, skrip diblokir), seluruh peta beralih ke Leaflet + OSM.
let googleFailed = false;
const failListeners = new Set<() => void>();
function markGoogleFailed() {
  if (googleFailed) return;
  googleFailed = true;
  for (const l of failListeners) l();
}

/** true selama Google Maps boleh dipakai; berubah false (sekali) saat Google gagal dimuat atau kunci ditolak */
export function useGoogleMaps(): boolean {
  const [ok, setOk] = useState(() => Boolean(GOOGLE_KEY) && !googleFailed);
  useEffect(() => {
    if (!ok) return;
    if (googleFailed) {
      setOk(false);
      return;
    }
    const l = () => setOk(false);
    failListeners.add(l);
    return () => {
      failListeners.delete(l);
    };
  }, [ok]);
  return ok;
}

export function googleUsable(): boolean {
  return Boolean(GOOGLE_KEY) && !googleFailed;
}

export function loadGoogle(): Promise<any> {
  if (googleFailed) return Promise.reject(new Error("Google Maps tidak tersedia"));
  if ((window as any).google?.maps?.importLibrary) return Promise.resolve((window as any).google);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const cb = "__sampaiMapsReady";
      (window as any)[cb] = () => resolve((window as any).google);
      // Dipanggil Google bila kunci ditolak (domain/API belum diizinkan, tagihan nonaktif).
      (window as any).gm_authFailure = markGoogleFailed;
      const s = document.createElement("script");
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_KEY)}&loading=async&callback=${cb}&language=id&region=ID`;
      s.async = true;
      s.defer = true;
      s.onerror = () => {
        loading = null;
        markGoogleFailed();
        reject(new Error("Google Maps gagal dimuat"));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}

/** Muat pustaka tambahan (places, geocoding, ...) setelah API inti siap */
export async function googleLibrary(name: string): Promise<any> {
  const google = await loadGoogle();
  return google.maps.importLibrary(name);
}

/**
 * Rute sepeda motor dari Routes API (TWO_WHEELER). Mengembalikan null bila tidak tersedia
 * (tanpa kunci, kuota habis, wilayah tidak didukung): pemanggil lalu memakai garis lurus.
 */
export async function computeTwoWheelerRoute(points: { lat: number; lng: number }[]): Promise<{ path: { lat: number; lng: number }[]; meters: number; seconds: number } | null> {
  if (!googleUsable() || points.length < 2 || points.length > 27) return null;
  try {
    const { Route } = await googleLibrary("routes");
    const [origin, ...rest] = points;
    const destination = rest[rest.length - 1];
    const { routes } = await Route.computeRoutes({
      origin,
      destination,
      intermediates: rest.slice(0, -1).map((location) => ({ location })),
      travelMode: "TWO_WHEELER",
      fields: ["path", "distanceMeters", "durationMillis"],
    });
    const r = routes?.[0];
    if (!r?.path?.length) return null;
    const num = (v: any) => (typeof v === "function" ? v() : v);
    return {
      path: r.path.map((p: any) => ({ lat: num(p.lat), lng: num(p.lng) })),
      meters: r.distanceMeters ?? 0,
      seconds: Math.round((r.durationMillis ?? 0) / 1000),
    };
  } catch {
    return null;
  }
}
