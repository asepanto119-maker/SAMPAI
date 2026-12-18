// Penyamaran identitas penerima (UU PDP). Nama lengkap tidak pernah disimpan.

/** "Siti Aminah", "03" → "S*** (RT 03)" */
export function maskName(fullName: string, rt: string): string {
  const initial = fullName.trim().charAt(0).toUpperCase() || "?";
  return `${initial}*** (RT ${padRt(rt)})`;
}

export function padRt(rt: string): string {
  const n = rt.replace(/\D/g, "");
  return n.length === 1 ? `0${n}` : n.slice(-2) || "00";
}

/** "RT 03 / RW 02" → "RT 03" (warga hanya melihat RT, bukan alamat) */
export function rtOnly(rtRw: string): string {
  const m = rtRw.match(/RT\s*\d+/i);
  return m ? m[0].toUpperCase() : rtRw;
}
