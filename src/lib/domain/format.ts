// Format tampilan: waktu WITA (UTC+8, Asia/Makassar) dan angka gaya Indonesia.

export const TZ = "Asia/Makassar";
const HOUR = 3_600_000;

const timeFmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TZ });
const dateFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
const dateLongFmt = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ });
const keyFmt = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: TZ });
const numFmt = new Intl.NumberFormat("id-ID");

/** "10.42 WITA" */
export function formatWita(ts: number): string {
  return `${timeFmt.format(ts)} WITA`;
}

/** "18 Des 2026" */
export function formatTanggal(ts: number): string {
  return dateFmt.format(ts);
}

/** "Jumat, 18 Desember 2026" */
export function formatTanggalPanjang(ts: number): string {
  return dateLongFmt.format(ts);
}

/** "18 Des 2026, 10.42 WITA" */
export function formatWaktuLengkap(ts: number): string {
  return `${formatTanggal(ts)}, ${formatWita(ts)}`;
}

/** Kunci tanggal WITA "2026-12-18" */
export function witaDateKey(ts: number): string {
  return keyFmt.format(ts);
}

/** Tanggal "YYYY-MM-DD" (WITA) ke teks "Sab, 19 Des 2026" */
export function formatDateKey(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const ts = Date.UTC(y, m - 1, d, 4); // 12.00 WITA
  return new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: TZ }).format(ts);
}

/** Akhir hari (23.59.59 WITA) untuk tanggal "YYYY-MM-DD" */
export function endOfWitaDay(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d, 15, 59, 59); // 23.59.59 WITA = 15.59.59 UTC
}

/** "1.712" */
export function formatAngka(n: number): string {
  return numFmt.format(n);
}

/** Persentase dengan satu desimal dari pembilang/penyebut bulat, mis. 1712/2000 → "85,6%" */
export function formatPersen(num: number, den: number): string {
  if (den <= 0) return "0%";
  const permil = Math.round((num * 1000) / den);
  const whole = Math.floor(permil / 10);
  const dec = permil % 10;
  return `${whole},${dec}%`;
}

export function persen(num: number, den: number): number {
  return den <= 0 ? 0 : Math.round((num * 1000) / den) / 10;
}

/** Durasi "1 hari 3 jam" / "5 jam" / "40 menit" */
export function formatDurasi(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000));
  const days = Math.floor(totalMin / (24 * 60));
  const hours = Math.floor((totalMin % (24 * 60)) / 60);
  const mins = totalMin % 60;
  if (days > 0) return hours > 0 ? `${days} hari ${hours} jam` : `${days} hari`;
  if (hours > 0) return `${hours} jam`;
  return `${mins} menit`;
}

export function hoursBetween(a: number, b: number): number {
  return Math.abs(b - a) / HOUR;
}

export function formatKoordinat(lat: number, lng: number): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}
