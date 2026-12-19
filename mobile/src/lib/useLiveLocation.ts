import { useCallback, useEffect, useRef, useState } from "react";
import * as Location from "expo-location";
import type { CapturedPoint } from "../types";

export interface LiveLocationState {
  status: "meminta" | "siap" | "ditolak" | "galat";
  point: CapturedPoint | null;
  updatedAt: number | null;
  error: string | null;
  refresh: () => Promise<void>;
}

/**
 * Pelacakan GPS real-time perangkat (watchPositionAsync).
 * Otomatis berhenti saat layar ditutup agar hemat baterai.
 */
export function useLiveLocation(active = true): LiveLocationState {
  const [status, setStatus] = useState<LiveLocationState["status"]>("meminta");
  const [point, setPoint] = useState<CapturedPoint | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const subRef = useRef<Location.LocationSubscription | null>(null);

  const applyPos = useCallback((pos: Location.LocationObject) => {
    setPoint({
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy_m: pos.coords.accuracy !== null ? Math.round(pos.coords.accuracy) : null,
    });
    setUpdatedAt(pos.timestamp || Date.now());
    setStatus("siap");
    setError(null);
  }, []);

  const refresh = useCallback(async () => {
    try {
      setStatus((prev) => (prev === "siap" ? "siap" : "meminta"));
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") {
        setStatus("ditolak");
        setError("Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan HP.");
        return;
      }
      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      applyPos(current);
    } catch {
      setStatus("galat");
      setError("Gagal membaca GPS. Pastikan layanan lokasi HP aktif.");
    }
  }, [applyPos]);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;

    const startWatch = async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;
        if (perm.status !== "granted") {
          setStatus("ditolak");
          setError("Izin lokasi diperlukan untuk rute dan validasi jarak bukti terima.");
          return;
        }

        // Ambil posisi terakhir yang cepat dulu agar UI langsung tampil
        const last = await Location.getLastKnownPositionAsync();
        if (!cancelled && last) applyPos(last);

        // Mulai pemantauan GPS real-time
        subRef.current = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            timeInterval: 3000,
            distanceInterval: 3,
          },
          (pos) => {
            if (!cancelled) applyPos(pos);
          },
        );
      } catch {
        if (!cancelled) {
          setStatus("galat");
          setError("Tidak dapat memulai pemantauan GPS real-time.");
        }
      }
    };

    void startWatch();

    return () => {
      cancelled = true;
      subRef.current?.remove();
      subRef.current = null;
    };
  }, [active, applyPos]);

  return { status, point, updatedAt, error, refresh };
}
