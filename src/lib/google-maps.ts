"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
// Pemuat Google Maps JavaScript API bersama. Kunci bersifat publik (dibatasi per domain di Google Cloud);
// tanpa kunci, aplikasi memakai Leaflet + OpenStreetMap.

export const GOOGLE_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

let loading: Promise<any> | null = null;

export function loadGoogle(): Promise<any> {
  if ((window as any).google?.maps?.importLibrary) return Promise.resolve((window as any).google);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const cb = "__sampaiMapsReady";
      (window as any)[cb] = () => resolve((window as any).google);
      const s = document.createElement("script");
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_KEY)}&loading=async&callback=${cb}&language=id&region=ID`;
      s.async = true;
      s.defer = true;
      s.onerror = () => {
        loading = null;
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
