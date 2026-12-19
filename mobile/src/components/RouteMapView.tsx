import React, { useEffect, useMemo, useRef } from "react";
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

const STATIC_HTML = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map {
      margin: 0; padding: 0; width: 100%; height: 100%;
      background: #eef2ff; overflow: hidden; touch-action: none;
    }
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
    const map = L.map("map", { zoomControl: true, attributionControl: true })
      .setView([-5.1477, 119.4327], 13);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap"
    }).addTo(map);

    const layer = L.layerGroup().addTo(map);
    let hasFitted = false;

    window.updateRouteData = function(data) {
      if (!data) return;
      layer.clearLayers();
      const pts = [];

      (data.stops || []).forEach(function(s) {
        pts.push([s.lat, s.lng]);
        const icon = L.divIcon({
          className: "",
          html: '<div class="pin ' + (s.done ? "pin-done" : "pin-pending") + '">' + s.order + "</div>",
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        });
        L.marker([s.lat, s.lng], { icon }).addTo(layer).bindPopup(s.label);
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
          .addTo(layer)
          .bindPopup("Posisi Anda");
      }

      // Hanya atur zoom/batas otomatis sekali di awal agar zoom & geser pengguna di iOS/Android tidak ter-reset
      if (!hasFitted && pts.length > 0) {
        hasFitted = true;
        if (pts.length === 1) {
          map.setView(pts[0], 16);
        } else {
          map.fitBounds(L.latLngBounds(pts), { padding: [32, 32], maxZoom: 17 });
        }
      }
    };
  </script>
</body>
</html>`;

/**
 * Peta rute pengantaran untuk Agen Perlinsos (Leaflet + OpenStreetMap lewat WebView).
 * HTML dimuat sekali saja; perubahan titik/GPS dikirim lewat injectJavaScript agar zoom/geser
 * pengguna tidak ter-reset pada iOS WKWebView maupun Android.
 */
export function RouteMapView({ stops, current, height = 240 }: RouteMapProps) {
  const webRef = useRef<{ injectJavaScript: (script: string) => void } | null>(null);
  const loadedRef = useRef(false);

  const source = useMemo(() => ({ html: STATIC_HTML }), []);
  const serialized = useMemo(() => JSON.stringify({ stops, current }), [stops, current]);

  const pushData = (payload: string) => {
    webRef.current?.injectJavaScript(`window.updateRouteData && window.updateRouteData(${payload}); true;`);
  };

  useEffect(() => {
    if (!loadedRef.current) return;
    pushData(serialized);
  }, [serialized]);

  return (
    <View
      style={[styles.wrap, { height }]}
      accessibilityLabel="Peta titik rumah penerima berdasarkan urutan kunjungan"
    >
      <WebView
        ref={(r) => {
          webRef.current = r;
        }}
        source={source}
        style={styles.webview}
        originWhitelist={["*"]}
        javaScriptEnabled
        domStorageEnabled
        bounces={false}
        overScrollMode="never"
        scrollEnabled={false}
        nestedScrollEnabled
        onLoadEnd={() => {
          loadedRef.current = true;
          pushData(serialized);
        }}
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
