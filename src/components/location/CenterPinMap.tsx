"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type { GeoPoint } from "@/lib/domain/types";
import { distanceM } from "@/lib/domain/geo";
import { loadGoogle, useGoogleMaps } from "@/lib/google-maps";

export interface CenterPinMapHandle {
  /** Pindahkan peta (pin ikut ke tengah). Perpindahan ini tidak dihitung sebagai geseran petugas. */
  setView(p: GeoPoint, zoom?: number): void;
}

export interface CenterPinMapProps {
  initial: GeoPoint;
  initialZoom?: number;
  /** Dipanggil saat peta berhenti bergerak. `byUser` false bila perpindahan berasal dari setView. */
  onIdle(center: GeoPoint, byUser: boolean): void;
  locked: boolean;
  accuracy: { center: GeoPoint; radius: number } | null;
  label: string;
  className?: string;
}

/**
 * Peta dengan PIN TETAP DI TENGAH: petugas menggeser peta (jari, tetikus, atau tombol panah)
 * sampai pin tepat di atas rumah. Google Maps bila kunci tersedia, selain itu Leaflet + OpenStreetMap.
 */
export const CenterPinMap = forwardRef<CenterPinMapHandle, CenterPinMapProps>(function CenterPinMap(props, ref) {
  const google = useGoogleMaps();
  return google ? <GooglePinMap {...props} ref={ref} /> : <LeafletPinMap {...props} ref={ref} />;
});

function Frame({ el, ready, failed, locked, label, className, engine }: { el: React.RefObject<HTMLDivElement | null>; ready: boolean; failed: boolean; locked: boolean; label: string; className: string; engine: string }) {
  return (
    <div className={`sampai-map relative overflow-hidden rounded-lg border border-border bg-primary-soft ${className}`}>
      <div ref={el} role="region" aria-label={label} aria-roledescription="peta" className="h-full w-full" />
      {ready && (
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-[500]">
          <span className="absolute left-0 top-0 block h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-navy/60" />
          <svg width="40" height="48" viewBox="0 0 40 48" className={`absolute -translate-x-1/2 -translate-y-full drop-shadow ${locked ? "text-success" : "text-danger"}`}>
            <path fill="currentColor" stroke="#fff" strokeWidth="2.5" d="M20 46s16-15.3 16-27A16 16 0 0 0 4 19c0 11.7 16 27 16 27Z" />
            <circle cx="20" cy="19" r="6" fill="#fff" />
          </svg>
        </div>
      )}
      {locked && ready && <div aria-hidden="true" className="absolute inset-0 z-[400] bg-surface/10" />}
      {!ready && !failed && <p className="absolute inset-0 flex items-center justify-center text-body-md text-muted">Memuat peta…</p>}
      {failed && (
        <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-body-md text-muted">
          {engine} tidak bisa dimuat. Lokasi tetap bisa diisi dengan tombol &quot;Gunakan lokasi saya&quot; dan kolom alamat.
        </p>
      )}
    </div>
  );
}

const LeafletPinMap = forwardRef<CenterPinMapHandle, CenterPinMapProps>(function LeafletPinMap(
  { initial, initialZoom = 16, onIdle, locked, accuracy, label, className = "" },
  ref,
) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const L = useRef<any>(null);
  const circle = useRef<any>(null);
  const programmatic = useRef(false);
  const last = useRef<GeoPoint>(initial);
  const idleRef = useRef(onIdle);
  idleRef.current = onIdle;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useImperativeHandle(ref, () => ({
    setView(p, zoom) {
      if (!map.current) return;
      programmatic.current = true;
      map.current.setView([p.lat, p.lng], zoom ?? map.current.getZoom(), { animate: true });
    },
  }));

  useEffect(() => {
    let disposed = false;
    import("leaflet")
      .then((mod) => {
        if (disposed || !el.current) return;
        const leaflet = (mod as any).default ?? mod;
        L.current = leaflet;
        const m = leaflet.map(el.current, { zoomControl: false, keyboard: true, keyboardPanDelta: 60, attributionControl: true }).setView([initial.lat, initial.lng], initialZoom);
        leaflet.control.zoom({ position: "topright", zoomInTitle: "Perbesar peta", zoomOutTitle: "Perkecil peta" }).addTo(m);
        leaflet
          .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">Kontributor OpenStreetMap</a>',
          })
          .addTo(m);
        m.on("moveend", () => {
          const c = m.getCenter();
          const p = { lat: c.lat, lng: c.lng };
          const byUser = !programmatic.current;
          programmatic.current = false;
          // Perbesar/perkecil tanpa menggeser pin tidak mengubah sumber lokasi.
          if (byUser && distanceM(p, last.current) < 1) return;
          last.current = p;
          idleRef.current(p, byUser);
        });
        map.current = m;
        setReady(true);
      })
      .catch(() => setFailed(true));
    return () => {
      disposed = true;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    for (const h of [m.dragging, m.scrollWheelZoom, m.doubleClickZoom, m.touchZoom, m.boxZoom, m.keyboard]) {
      if (locked) h?.disable();
      else h?.enable();
    }
  }, [ready, locked]);

  useEffect(() => {
    if (!ready) return;
    circle.current?.remove();
    circle.current = null;
    if (accuracy) {
      circle.current = L.current
        .circle([accuracy.center.lat, accuracy.center.lng], { radius: accuracy.radius, color: "#1e5bef", weight: 1, fillColor: "#1e5bef", fillOpacity: 0.12, interactive: false })
        .addTo(map.current);
    }
  }, [ready, accuracy]);

  return <Frame el={el} ready={ready} failed={failed} locked={locked} label={label} className={className} engine="Peta" />;
});

const GooglePinMap = forwardRef<CenterPinMapHandle, CenterPinMapProps>(function GooglePinMap(
  { initial, initialZoom = 17, onIdle, locked, accuracy, label, className = "" },
  ref,
) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const circle = useRef<any>(null);
  const programmatic = useRef(false);
  const last = useRef<GeoPoint>(initial);
  const idleRef = useRef(onIdle);
  idleRef.current = onIdle;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useImperativeHandle(ref, () => ({
    setView(p, zoom) {
      if (!map.current) return;
      programmatic.current = true;
      map.current.panTo(p);
      if (zoom) map.current.setZoom(zoom);
    },
  }));

  useEffect(() => {
    let disposed = false;
    loadGoogle()
      .then((google) => {
        if (disposed || !el.current) return;
        const m = new google.maps.Map(el.current, {
          center: initial,
          zoom: initialZoom,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          clickableIcons: false,
          gestureHandling: "greedy",
          keyboardShortcuts: true,
        });
        m.addListener("idle", () => {
          const c = m.getCenter();
          // Kunci ditolak: Google mengosongkan peta sebelum komponen beralih ke Leaflet.
          if (disposed || !c) return;
          const p = { lat: c.lat(), lng: c.lng() };
          const byUser = !programmatic.current;
          programmatic.current = false;
          if (byUser && distanceM(p, last.current) < 1) return;
          last.current = p;
          idleRef.current(p, byUser);
        });
        map.current = m;
        setReady(true);
      })
      .catch(() => setFailed(true));
    return () => {
      disposed = true;
      const g = (window as any).google;
      if (map.current && g?.maps?.event) g.maps.event.clearInstanceListeners(map.current);
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready || !map.current) return;
    map.current.setOptions({ gestureHandling: locked ? "none" : "greedy", keyboardShortcuts: !locked, zoomControl: !locked });
  }, [ready, locked]);

  useEffect(() => {
    if (!ready) return;
    const google = (window as any).google;
    circle.current?.setMap(null);
    circle.current = accuracy
      ? new google.maps.Circle({ map: map.current, center: accuracy.center, radius: accuracy.radius, strokeColor: "#1e5bef", strokeWeight: 1, fillColor: "#1e5bef", fillOpacity: 0.12, clickable: false })
      : null;
  }, [ready, accuracy]);

  return <Frame el={el} ready={ready} failed={failed} locked={locked} label={label} className={className} engine="Google Maps" />;
});
