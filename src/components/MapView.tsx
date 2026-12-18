"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type { GeoPoint } from "@/lib/domain/types";

export interface MapPoint extends GeoPoint {
  id: string;
  tone: "normal" | "late" | "anomaly";
  label: string;
}
export interface MapCluster extends GeoPoint {
  id: string;
  label: string;
  count: number;
}

const COLORS = {
  normal: { fill: "#19875B", stroke: "#005233" },
  late: { fill: "#FFC233", stroke: "#5C4200" },
  anomaly: { fill: "#D64037", stroke: "#93000A" },
};

const GOOGLE_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

/**
 * Peta sebaran titik serah terima. Google Maps dipakai bila kunci tersedia;
 * tanpa kunci (mode tanpa billing) memakai Leaflet + tile OpenStreetMap/CARTO.
 */
export function MapView(props: {
  points: MapPoint[];
  clusters: MapCluster[];
  center: GeoPoint;
  zoom?: number;
  onClusterClick?: (id: string) => void;
  label: string;
  className?: string;
}) {
  return GOOGLE_KEY ? <GoogleMap {...props} /> : <LeafletMap {...props} />;
}

function LeafletMap({ points, clusters, center, zoom = 12, onClusterClick, label, className = "" }: Parameters<typeof MapView>[0]) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const layer = useRef<any>(null);
  const L = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const clickRef = useRef(onClusterClick);
  clickRef.current = onClusterClick;

  useEffect(() => {
    let disposed = false;
    import("leaflet")
      .then((mod) => {
        if (disposed || !el.current) return;
        const leaflet = (mod as any).default ?? mod;
        L.current = leaflet;
        map.current = leaflet.map(el.current, { preferCanvas: true, zoomControl: true, attributionControl: true }).setView([center.lat, center.lng], zoom);
        leaflet
          .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">Kontributor OpenStreetMap</a>',
          })
          .addTo(map.current);
        layer.current = leaflet.layerGroup().addTo(map.current);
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
    map.current.setView([center.lat, center.lng], zoom);
  }, [ready, center.lat, center.lng, zoom]);

  useEffect(() => {
    if (!ready) return;
    const leaflet = L.current;
    const g = layer.current;
    g.clearLayers();
    const renderer = leaflet.canvas({ padding: 0.3 });
    for (const p of points) {
      const c = COLORS[p.tone];
      leaflet
        .circleMarker([p.lat, p.lng], { renderer, radius: p.tone === "normal" ? 3.5 : 5, color: c.stroke, weight: 1, fillColor: c.fill, fillOpacity: 0.85 })
        .bindTooltip(p.label)
        .addTo(g);
    }
    for (const cl of clusters) {
      leaflet
        .circleMarker([cl.lat, cl.lng], { radius: 16, color: "#93000A", weight: 3, fillColor: "#D64037", fillOpacity: 0.35 })
        .bindTooltip(cl.label, { permanent: true, direction: "top", offset: [0, -14] })
        .on("click", () => clickRef.current?.(cl.id))
        .addTo(g);
    }
  }, [ready, points, clusters]);

  return (
    <div className={`relative overflow-hidden rounded-lg border border-border bg-primary-soft ${className}`}>
      <div ref={el} role="region" aria-label={label} className="h-full w-full" />
      {!ready && !failed && <p className="absolute inset-0 flex items-center justify-center text-body-md text-muted">Memuat peta…</p>}
      {failed && <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-body-md text-muted">Peta tidak bisa dimuat. Data yang sama tersedia pada tabel di bawah.</p>}
    </div>
  );
}

let googleLoading: Promise<any> | null = null;
function loadGoogle(): Promise<any> {
  if ((window as any).google?.maps) return Promise.resolve((window as any).google);
  if (!googleLoading) {
    googleLoading = new Promise((resolve, reject) => {
      const cb = "__sampaiMapsReady";
      (window as any)[cb] = () => resolve((window as any).google);
      const s = document.createElement("script");
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_KEY)}&loading=async&callback=${cb}&language=id&region=ID`;
      s.async = true;
      s.defer = true;
      s.onerror = () => reject(new Error("Google Maps gagal dimuat"));
      document.head.appendChild(s);
    });
  }
  return googleLoading;
}

function GoogleMap({ points, clusters, center, zoom = 12, onClusterClick, label, className = "" }: Parameters<typeof MapView>[0]) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const shapes = useRef<any[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const clickRef = useRef(onClusterClick);
  clickRef.current = onClusterClick;

  useEffect(() => {
    loadGoogle()
      .then((google) => {
        if (!el.current) return;
        map.current = new google.maps.Map(el.current, { center, zoom, mapTypeControl: false, streetViewControl: false, clickableIcons: false });
        setReady(true);
      })
      .catch(() => setFailed(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    const google = (window as any).google;
    shapes.current.forEach((s) => s.setMap(null));
    shapes.current = [];
    for (const p of points) {
      const c = COLORS[p.tone];
      shapes.current.push(
        new google.maps.Marker({
          map: map.current,
          position: { lat: p.lat, lng: p.lng },
          title: p.label,
          icon: { path: google.maps.SymbolPath.CIRCLE, scale: p.tone === "normal" ? 3.5 : 5, fillColor: c.fill, fillOpacity: 0.9, strokeColor: c.stroke, strokeWeight: 1 },
        }),
      );
    }
    for (const cl of clusters) {
      const m = new google.maps.Marker({
        map: map.current,
        position: { lat: cl.lat, lng: cl.lng },
        title: cl.label,
        label: { text: String(cl.count), color: "#ffffff", fontWeight: "700" },
        icon: { path: google.maps.SymbolPath.CIRCLE, scale: 16, fillColor: "#D64037", fillOpacity: 0.9, strokeColor: "#93000A", strokeWeight: 3 },
      });
      m.addListener("click", () => clickRef.current?.(cl.id));
      shapes.current.push(m);
    }
  }, [ready, points, clusters]);

  useEffect(() => {
    if (ready) {
      map.current.setCenter(center);
      map.current.setZoom(zoom);
    }
  }, [ready, center, zoom]);

  return (
    <div className={`relative overflow-hidden rounded-lg border border-border bg-primary-soft ${className}`}>
      <div ref={el} role="region" aria-label={label} className="h-full w-full" />
      {!ready && !failed && <p className="absolute inset-0 flex items-center justify-center text-body-md text-muted">Memuat Google Maps…</p>}
      {failed && <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-body-md text-muted">Google Maps tidak bisa dimuat. Periksa kunci API atau kosongkan NEXT_PUBLIC_GOOGLE_MAPS_API_KEY untuk memakai peta Leaflet.</p>}
    </div>
  );
}
