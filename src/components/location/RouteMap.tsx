"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type { GeoPoint } from "@/lib/domain/types";
import { loadGoogle, useGoogleMaps } from "@/lib/google-maps";

export interface RouteStop extends GeoPoint {
  id: string;
  n: number;
  done: boolean;
  label: string;
}

interface Props {
  start: GeoPoint | null;
  stops: RouteStop[];
  /** Garis yang digambar (jalur Routes API atau garis lurus antar titik) */
  path: GeoPoint[];
  /** true bila path mengikuti jalan (Routes API); garis lurus digambar putus-putus */
  roadPath?: boolean;
  label: string;
  className?: string;
}

// Sama dengan token desain: primary-strong, success, primary, navy (teks putih lolos kontras AA)
const C = { pending: "#1747c4", done: "#19875b", line: "#1e5bef", me: "#0b1d51" };

/** Peta rute antar: penanda bernomor sesuai urutan daftar, posisi petugas, dan garis rute. */
export function RouteMap(props: Props) {
  const google = useGoogleMaps();
  return google ? <GoogleRouteMap {...props} /> : <LeafletRouteMap {...props} />;
}

function Shell({ el, ready, failed, label, className }: { el: React.RefObject<HTMLDivElement | null>; ready: boolean; failed: boolean; label: string; className: string }) {
  return (
    <div className={`sampai-map relative overflow-hidden rounded-lg border border-border bg-primary-soft ${className}`}>
      <div ref={el} role="region" aria-label={label} aria-roledescription="peta" className="h-full w-full" />
      {!ready && !failed && <p className="absolute inset-0 flex items-center justify-center text-body-md text-muted">Memuat peta…</p>}
      {failed && <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-body-md text-muted">Peta tidak bisa dimuat. Daftar di bawah tetap bisa dipakai.</p>}
    </div>
  );
}

function numberIcon(L: any, s: RouteStop) {
  const bg = s.done ? C.done : C.pending;
  return L.divIcon({
    className: "",
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    html: `<span style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:${bg};color:#fff;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4);font:600 14px/1 system-ui,sans-serif">${s.done ? "✓" : s.n}</span>`,
  });
}

function LeafletRouteMap({ start, stops, path, roadPath = false, label, className = "" }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const L = useRef<any>(null);
  const layer = useRef<any>(null);
  const fitted = useRef(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    import("leaflet")
      .then((mod) => {
        if (disposed || !el.current) return;
        const leaflet = (mod as any).default ?? mod;
        L.current = leaflet;
        const first = start ?? stops[0] ?? { lat: -5.147, lng: 119.432 };
        const m = leaflet.map(el.current, { zoomControl: false, keyboard: true, keyboardPanDelta: 60 }).setView([first.lat, first.lng], 15);
        leaflet.control.zoom({ position: "topright", zoomInTitle: "Perbesar peta", zoomOutTitle: "Perkecil peta" }).addTo(m);
        leaflet
          .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">Kontributor OpenStreetMap</a>' })
          .addTo(m);
        layer.current = leaflet.layerGroup().addTo(m);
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
    if (!ready) return;
    const leaflet = L.current;
    const g = layer.current;
    g.clearLayers();
    if (path.length > 1) leaflet.polyline(path.map((p) => [p.lat, p.lng]), { color: C.line, weight: 4, opacity: 0.8, dashArray: roadPath ? undefined : "8 6" }).addTo(g);
    for (const s of stops) leaflet.marker([s.lat, s.lng], { icon: numberIcon(leaflet, s), title: s.label, alt: s.label, keyboard: false }).addTo(g);
    if (start) leaflet.circleMarker([start.lat, start.lng], { radius: 9, color: "#fff", weight: 3, fillColor: C.me, fillOpacity: 1 }).bindTooltip("Posisi Anda").addTo(g);
    if (!fitted.current) {
      const pts = [...stops, ...(start ? [start] : [])];
      if (pts.length) {
        map.current.fitBounds(leaflet.latLngBounds(pts.map((p) => [p.lat, p.lng])), { padding: [32, 32], maxZoom: 17 });
        fitted.current = true;
      }
    }
  }, [ready, start, stops, path, roadPath]);

  return <Shell el={el} ready={ready} failed={failed} label={label} className={className} />;
}

function GoogleRouteMap({ start, stops, path, label, className = "" }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const items = useRef<any[]>([]);
  const fitted = useRef(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    loadGoogle()
      .then((google) => {
        if (disposed || !el.current) return;
        const first = start ?? stops[0] ?? { lat: -5.147, lng: 119.432 };
        map.current = new google.maps.Map(el.current, { center: first, zoom: 15, mapTypeControl: false, streetViewControl: false, fullscreenControl: false, clickableIcons: false });
        setReady(true);
      })
      .catch(() => setFailed(true));
    return () => {
      disposed = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    const google = (window as any).google;
    for (const it of items.current) it.setMap(null);
    items.current = [];
    if (path.length > 1) items.current.push(new google.maps.Polyline({ map: map.current, path, strokeColor: C.line, strokeWeight: 4, strokeOpacity: 0.8 }));
    for (const s of stops) {
      items.current.push(
        new google.maps.Marker({
          map: map.current,
          position: s,
          title: s.label,
          label: { text: s.done ? "✓" : String(s.n), color: "#fff", fontWeight: "600" },
          icon: { path: google.maps.SymbolPath.CIRCLE, scale: 14, fillColor: s.done ? C.done : C.pending, fillOpacity: 1, strokeColor: "#fff", strokeWeight: 2 },
        }),
      );
    }
    if (start) items.current.push(new google.maps.Marker({ map: map.current, position: start, title: "Posisi Anda", icon: { path: google.maps.SymbolPath.CIRCLE, scale: 8, fillColor: C.me, fillOpacity: 1, strokeColor: "#fff", strokeWeight: 3 } }));
    if (!fitted.current) {
      const pts = [...stops, ...(start ? [start] : [])];
      if (pts.length) {
        const b = new google.maps.LatLngBounds();
        for (const p of pts) b.extend(p);
        map.current.fitBounds(b, 32);
        fitted.current = true;
      }
    }
  }, [ready, start, stops, path]);

  return <Shell el={el} ready={ready} failed={failed} label={label} className={className} />;
}
