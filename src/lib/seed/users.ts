// Akun petugas simulasi. Nama berupa label peran, bukan nama orang.

import type { AppUser } from "../domain/types";
import { KELURAHAN } from "./kelurahan";

export const SYSTEM_ACTOR = { uid: "sistem_validasi", name: "Daftar penerima dari Perlinsos (data simulasi)" } as const;

export const DEMO_USERS: AppUser[] = [
  { uid: "gudang_01", name: "Petugas Gudang Panaikang", role: "petugas_gudang", kelurahan: null },
  ...KELURAHAN.map<AppUser>((k) => ({ uid: `kel_${k.id}`, name: `Petugas Kel. ${k.name}`, role: "petugas_kelurahan", kelurahan: k.name })),
  ...KELURAHAN.map<AppUser>((k) => ({ uid: `agen_${k.id}_01`, name: `Agen Perlinsos ${k.name} 01`, role: "agen_perlinsos", kelurahan: k.name })),
  { uid: "agen_tallo_02", name: "Agen Perlinsos Tallo 02", role: "agen_perlinsos", kelurahan: "Tallo" },
  { uid: "dinsos_01", name: "Admin Dinsos Kota Makassar", role: "admin_dinsos", kelurahan: null },
];

/** Peran yang tampil sebagai tombol cepat di layar login demo */
export const QUICK_ROLES: { uid: string; label: string; hint: string }[] = [
  { uid: "gudang_01", label: "Petugas Gudang", hint: "Cetak batch QR, scan keluar gudang" },
  { uid: "kel_mangasa", label: "Petugas Kelurahan", hint: "Kel. Mangasa · terima paket dari gudang" },
  { uid: "agen_mangasa_01", label: "Agen Perlinsos", hint: "Kel. Mangasa · antar ke rumah warga" },
  { uid: "dinsos_01", label: "Admin Dinsos", hint: "Dashboard pengawasan" },
];

export function demoUser(uid: string): AppUser | undefined {
  return DEMO_USERS.find((u) => u.uid === uid);
}

/** Email akun demo di MySQL (dibuat oleh skrip db:setup), mis. agen.mangasa.01@sampai.test */
export function demoEmail(uid: string): string {
  return `${uid.replace(/_/g, ".")}@sampai.test`;
}
