import type { GeoPoint } from "./types";

const R = 6_371_000;

/** Jarak dua titik dalam meter (haversine) */
export function distanceM(a: GeoPoint, b: GeoPoint): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Geser titik sejauh (dx, dy) meter */
export function offsetM(p: GeoPoint, dxEast: number, dyNorth: number): GeoPoint {
  const lat = p.lat + dyNorth / 111_320;
  const lng = p.lng + dxEast / (111_320 * Math.cos((p.lat * Math.PI) / 180));
  return { lat, lng };
}

export function centroid(points: GeoPoint[]): GeoPoint {
  const n = points.length || 1;
  return {
    lat: points.reduce((s, p) => s + p.lat, 0) / n,
    lng: points.reduce((s, p) => s + p.lng, 0) / n,
  };
}
