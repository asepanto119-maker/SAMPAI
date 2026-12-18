// Kelurahan contoh di Kota Makassar. Koordinat adalah perkiraan untuk simulasi,
// bukan titik resmi kantor kelurahan.

import type { GeoPoint, Kelurahan } from "../domain/types";
import { offsetM } from "../domain/geo";

function kel(id: string, name: string, kecamatan: string, office: GeoPoint): Kelurahan {
  return { id, name, kecamatan, office, posko: [offsetM(office, 40, -25)] };
}

export const KELURAHAN: Kelurahan[] = [
  kel("mangasa", "Mangasa", "Tamalate", { lat: -5.1906, lng: 119.4285 }),
  kel("tallo", "Tallo", "Tallo", { lat: -5.1043, lng: 119.4398 }),
  kel("rappocini", "Rappocini", "Rappocini", { lat: -5.164, lng: 119.4335 }),
  kel("panakkukang", "Panakkukang", "Panakkukang", { lat: -5.1505, lng: 119.447 }),
  kel("jongaya", "Jongaya", "Tamalate", { lat: -5.1785, lng: 119.4205 }),
  kel("bontoala", "Bontoala", "Bontoala", { lat: -5.1265, lng: 119.421 }),
  kel("karuwisi", "Karuwisi", "Panakkukang", { lat: -5.1395, lng: 119.4405 }),
  kel("antang", "Antang", "Manggala", { lat: -5.1655, lng: 119.4925 }),
  kel("paccerakkang", "Paccerakkang", "Biringkanaya", { lat: -5.1055, lng: 119.5065 }),
  kel("sudiang", "Sudiang", "Biringkanaya", { lat: -5.0835, lng: 119.524 }),
];

export const GUDANG = {
  name: "Gudang Penyalur Panaikang (simulasi)",
  point: { lat: -5.137, lng: 119.462 } as GeoPoint,
};

export const KOTA_CENTER: GeoPoint = { lat: -5.145, lng: 119.455 };

const byName = new Map(KELURAHAN.map((k) => [k.name, k]));

export function kelurahanByName(name: string): Kelurahan | undefined {
  return byName.get(name);
}

export function kecamatanOf(name: string): string {
  return byName.get(name)?.kecamatan ?? "-";
}

export const KECAMATAN = [...new Set(KELURAHAN.map((k) => k.kecamatan))].sort((a, b) => a.localeCompare(b, "id"));
