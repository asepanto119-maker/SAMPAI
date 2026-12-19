import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { COLORS, RADIUS } from "../theme";

export interface RouteMapStop {
  id: string;
  order: number;
  lat: number;
  lng: number;
  label: string;
  done: boolean;
}

export interface RouteMapProps {
  stops: RouteMapStop[];
  current: { lat: number; lng: number } | null;
  height?: number;
}

/**
 * Peta rute pengantaran untuk Agen Perlinsos (Leaflet + OpenStreetMap lewat WebView).
 * Hanya menampilkan titik bernomor (tanpa garis rute), sama seperti versi web /petugas/rute.
 */
export function RouteMapView({ stops, current, height = 240 }: RouteMapProps) {
  const html = useMemo(() => {
    const payload = JSON.stringify({ stops, current });
    return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #eef2ff; }
    .pin {
      display: flex; align-items: center; justify-content: center;
      width: 30px; height: 30px; border-radius: 999px;
      color: #fff; font: 800 13px/1 system-ui, -apple-system, sans-serif;
      border: 2px solid #fff; box-shadow: 0 2px 6px rgba(11,29,81,0.35);
    }
    .pin-pending { background: #1e5bef; }
    .pin-done { background: #19875b; }
    .me-dot {
      width: 16px; height: 16px; border-radius: 999px;
      background: #0b1d51; border: 3px solid #fff;
      box-shadow: 0 0 0 3px rgba(30,91,239,0.28);
    }
    .leaflet-control-attribution { font-size: 9px; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const data = ${payload};
    const pts = [];
    const map = L.map("map", { zoomControl: true, attributionControl: true });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap"
    }).addTo(map);

    data.stops.forEach((s) => {
      pts.push([s.lat, s.lng]);
      const icon = L.divIcon({
        className: "",
        html: '<div class="pin ' + (s.done ? "pin-done" : "pin-pending") + '">' + s.order + "</div>",
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });
      L.marker([s.lat, s.lng], { icon }).addTo(map).bindPopup(s.label);
    });

    if (data.current) {
      pts.push([data.current.lat, data.current.lng]);
      const meIcon = L.divIcon({
        className: "",
        html: '<div class="me-dot"></div>',
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      L.marker([data.current.lat, data.current.lng], { icon: meIcon })
        .addTo(map)
        .bindPopup("Posisi Anda");
    }

    if (pts.length === 1) {
      map.setView(pts[0], 16);
    } else if (pts.length > 1) {
      map.fitBounds(L.latLngBounds(pts), { padding: [32, 32], maxZoom: 17 });
    } else {
      map.setView([-5.1477, 119.4327], 13);
    }
  </script>
</body>
</html>`;
  }, [stops, current]);

  return (
    <View
      style={[styles.wrap, { height }]}
      accessibilityLabel="Peta titik rumah penerima berdasarkan urutan kunjungan"
    >
      <WebView
        source={{ html }}
        style={styles.webview}
        originWhitelist={["*"]}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        nestedScrollEnabled
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: "100%",
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.primaryTint,
  },
  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
