"use client";

import { useCallback, useEffect, useState } from "react";
import type { CapturedPoint } from "./domain/mutations";
import type { GeoPoint } from "./domain/types";
import { offsetM } from "./domain/geo";

export type LocationSource = "perangkat" | "simulasi";
export type LocationState = "mencari" | "siap" | "gagal";

/**
 * Menangkap lokasi serah terima. Mode Demo memakai lokasi simulasi di dekat titik tujuan
 * (presentasi biasanya tidak dilakukan di Makassar), dan petugas bisa beralih ke GPS perangkat.
 * Izin lokasi diminta setelah aksi pengguna/halaman tugas dibuka, bukan saat aplikasi dimuat.
 */
export function useLocation(simTarget: GeoPoint | null, preferDevice: boolean) {
  const [source, setSource] = useState<LocationSource>(preferDevice ? "perangkat" : "simulasi");
  const [point, setPoint] = useState<CapturedPoint | null>(null);
  const [state, setState] = useState<LocationState>("mencari");
  const [error, setError] = useState<string | null>(null);

  const capture = useCallback(() => {
    setError(null);
    if (source === "simulasi") {
      if (!simTarget) {
        setState("mencari");
        return;
      }
      const p = offsetM(simTarget, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
      setPoint({ lat: p.lat, lng: p.lng, accuracy_m: null });
      setState("siap");
      return;
    }
    if (!("geolocation" in navigator)) {
      setState("gagal");
      setError("Perangkat tidak mendukung GPS. Pakai lokasi simulasi.");
      return;
    }
    setState("mencari");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy_m: Math.round(pos.coords.accuracy) });
        setState("siap");
      },
      (err) => {
        setState("gagal");
        setError(
          err.code === err.PERMISSION_DENIED
            ? "Izin lokasi ditolak. Izinkan lokasi di pengaturan peramban, atau pakai lokasi simulasi."
            : "GPS belum mendapat sinyal. Coba lagi di tempat terbuka.",
        );
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 },
    );
  }, [source, simTarget]);

  useEffect(() => {
    capture();
  }, [capture]);

  return { point, state, error, source, setSource, retry: capture };
}
