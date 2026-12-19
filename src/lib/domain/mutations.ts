// Pembangun perubahan data (murni, tanpa I/O). Dipakai bersama oleh Mode Demo dan server MySQL
// sehingga aturan serah terima selalu sama di kedua mode.

import { canDeliver, canReschedule, planHandover } from "./status";
import { makePackageCode, makeTicketCode, newId } from "./codes";
import { lookupKeyHash, sha256Hex } from "./hash";
import { maskName, padRt } from "./mask";
import { buildLocation, type LocationInput } from "./location";
import type {
  AiCheckStatus, AppUser, Dispute, DisputeCategory, GeoPoint, HandoverLog, Kelurahan, Package,
  PriorityReason, PublicStatus, RecipientLocation, VisitSession,
} from "./types";

export type Built = { ok: true; pkg: Package; log: HandoverLog } | { ok: false; reason: string };

export interface CapturedPoint extends GeoPoint {
  accuracy_m: number | null;
}

function log(pkg: Package, user: AppUser, partial: Pick<HandoverLog, "event" | "from_stage" | "to_stage" | "status_after" | "note">, at: number, point: CapturedPoint | null): HandoverLog {
  return {
    id: newId("log"),
    package_id: pkg.id,
    actor_uid: user.uid,
    actor_name: user.name,
    actor_role: user.role,
    lat: point ? +point.lat.toFixed(6) : null,
    lng: point ? +point.lng.toFixed(6) : null,
    timestamp: at,
    ...partial,
  };
}

/** Serah terima berantai dari pindaian QR */
export function buildHandover(pkg: Package, user: AppUser, point: CapturedPoint | null, at: number, opts?: { hasLocation?: boolean }): Built {
  const r = planHandover(pkg, user, opts);
  if (!r.ok) return r;
  const next: Package = {
    ...pkg,
    status: r.plan.to,
    current_holder_uid: user.uid,
    current_holder_name: user.name,
    current_holder_role: user.role,
    stage_entered_at: at,
    last_updated_at: at,
  };
  const note = r.plan.to === "KELUAR_GUDANG" ? `Diberangkatkan ke Kel. ${pkg.kelurahan}` : null;
  return { ok: true, pkg: next, log: log(pkg, user, { event: "SERAH_TERIMA", from_stage: r.plan.from_stage, to_stage: r.plan.to_stage, status_after: r.plan.to, note }, at, point) };
}

export interface DeliveryInput {
  point: CapturedPoint;
  face_verified: boolean;
  face_score: number;
  has_photo: boolean;
}

/** Bukti terima di rumah warga. Foto wajah tidak ikut disimpan, hanya hasil verifikasi. */
export function buildDelivery(pkg: Package, user: AppUser, input: DeliveryInput, at: number): Built {
  const r = canDeliver(pkg, user);
  if (!r.ok) return r;
  if (!input.face_verified) return { ok: false, reason: "Verifikasi wajah belum cocok. Paket tidak bisa diserahkan." };
  if (!input.has_photo) return { ok: false, reason: "Foto serah terima wajib diambil." };
  const reverify = pkg.status === "DITERIMA_WARGA";
  const next: Package = {
    ...pkg,
    status: "DITERIMA_WARGA",
    current_holder_uid: user.uid,
    current_holder_name: user.name,
    current_holder_role: user.role,
    stage_entered_at: at,
    last_updated_at: at,
    next_visit: null,
    needs_verification: false,
    has_anomaly: false,
    delivery_proof: {
      lat: +input.point.lat.toFixed(6),
      lng: +input.point.lng.toFixed(6),
      accuracy_m: input.point.accuracy_m,
      face_verified: true,
      face_score: input.face_score,
      timestamp: at,
      has_photo: true,
      photo_sample: null,
      ai_check_status: "MENUNGGU",
      ai_note: null,
      ai_source: null,
    },
  };
  return {
    ok: true,
    pkg: next,
    log: log(pkg, user, { event: "DITERIMA", from_stage: "AGEN", to_stage: "WARGA", status_after: "DITERIMA_WARGA", note: reverify ? "Verifikasi ulang bukti terima" : null }, at, input.point),
  };
}

export interface RescheduleInput {
  reason: string;
  date: string;
  session: VisitSession;
  point: CapturedPoint | null;
  has_photo: boolean;
}

export function buildReschedule(pkg: Package, user: AppUser, input: RescheduleInput, at: number): Built {
  const r = canReschedule(pkg, user);
  if (!r.ok) return r;
  if (!input.has_photo) return { ok: false, reason: "Foto depan rumah wajib diambil sebagai bukti kunjungan." };
  const count = pkg.reschedule_count + 1;
  const next: Package = {
    ...pkg,
    status: "DIJADWALKAN_ULANG",
    stage_entered_at: at,
    last_updated_at: at,
    reschedule_count: count,
    needs_verification: count >= 2,
    next_visit: { date: input.date, session: input.session, reason: input.reason },
  };
  return {
    ok: true,
    pkg: next,
    log: log(pkg, user, { event: "JADWAL_ULANG", from_stage: "AGEN", to_stage: "AGEN", status_after: "DIJADWALKAN_ULANG", note: `${input.reason}. Kunjungan berikutnya ${input.date}` }, at, input.point),
  };
}

/** Hasil pemeriksaan foto (Gemini atau aturan dasar) disimpan ke bukti terima */
export function applyPhotoCheck(pkg: Package, status: AiCheckStatus, note: string | null, source: "gemini" | "aturan"): Package {
  if (!pkg.delivery_proof) return pkg;
  return {
    ...pkg,
    has_anomaly: pkg.has_anomaly || status === "MERAGUKAN",
    delivery_proof: { ...pkg.delivery_proof, ai_check_status: status, ai_note: note, ai_source: source },
  };
}

export interface RecipientInput {
  nama: string;
  rt: string;
  rw: string;
  kelurahan: Kelurahan;
  item_type: string;
  priority: PriorityReason | null;
  /** 4 digit simulasi untuk cek status warga (bukan NIK) */
  kode4: string;
  /** Lokasi rumah yang sudah diperiksa (lihat sanitizeLocationInput) */
  lokasi: LocationInput;
}

/** Penerima baru dari formulir data simulasi. Nama lengkap tidak disimpan. */
export async function buildRecipient(input: RecipientInput, user: AppUser, at: number, salt: string, existing: Set<string>): Promise<{ pkg: Package; log: HandoverLog; location: RecipientLocation }> {
  let id = makePackageCode();
  while (existing.has(id)) id = makePackageCode();
  const rt = padRt(input.rt);
  const rw = padRt(input.rw);
  const pkg: Package = {
    id,
    period: "2026-Q4",
    item_type: input.item_type,
    batch_id: "BATCH-MANUAL",
    kecamatan: input.kelurahan.kecamatan,
    kelurahan: input.kelurahan.name,
    rt_rw: `RT ${rt} / RW ${rw}`,
    recipient_masked_name: maskName(input.nama, rt),
    recipient_ref_hash: (await sha256Hex(`${id}|${at}|${Math.random()}`)).slice(0, 16),
    lookup_key_hash: await lookupKeyHash(input.kode4, input.kelurahan.name, salt),
    priority_home_delivery: input.priority !== null,
    priority_reason: input.priority,
    status: "TERVALIDASI",
    current_holder_uid: null,
    current_holder_name: null,
    current_holder_role: null,
    stage_entered_at: at,
    created_at: at,
    last_updated_at: at,
    reschedule_count: 0,
    next_visit: null,
    needs_verification: false,
    has_anomaly: false,
    sanggah_aktif: false,
    delivery_proof: null,
    manual_entry: true,
  };
  return {
    pkg,
    log: log(pkg, user, { event: "DITERBITKAN", from_stage: "VALIDASI", to_stage: "GUDANG", status_after: "TERVALIDASI", note: "Ditambahkan dari formulir data simulasi" }, at, null),
    location: buildLocation(id, input.kelurahan, rt, rw, input.lokasi, user.name, at),
  };
}

export interface DisputeInput {
  package_id: string;
  category: DisputeCategory;
  description: string;
  has_photo: boolean;
}

export function buildDispute(input: DisputeInput, pkg: Package, at: number, existing: Set<string>): Dispute {
  let id = makeTicketCode();
  while (existing.has(id)) id = makeTicketCode();
  return {
    id,
    package_id: pkg.id,
    kelurahan: pkg.kelurahan,
    category: input.category,
    description: input.description.trim().slice(0, 600),
    has_photo: input.has_photo,
    status: "BARU",
    response_note: null,
    created_at: at,
    updated_at: at,
  };
}

/** Proyeksi aman-privasi untuk warga */
export function toPublicStatus(pkg: Package, logs: HandoverLog[], disputes: Dispute[] = []): PublicStatus {
  return {
    id: pkg.id,
    kelurahan: pkg.kelurahan,
    rt: pkg.rt_rw.split("/")[0].trim(),
    recipient_masked_name: pkg.recipient_masked_name,
    item_type: pkg.item_type,
    period: pkg.period,
    status: pkg.status,
    priority_home_delivery: pkg.priority_home_delivery,
    next_visit: pkg.next_visit,
    sanggah_aktif: pkg.sanggah_aktif,
    disputes: disputes
      .filter((d) => d.package_id === pkg.id)
      .sort((a, b) => b.created_at - a.created_at)
      .map((d) => ({
        id: d.id,
        category: d.category,
        status: d.status,
        response_note: d.response_note,
        messages: d.messages ?? [],
        created_at: d.created_at,
        updated_at: d.updated_at,
      })),
    timeline: logs
      .filter((l) => l.package_id === pkg.id)
      .sort((a, b) => a.timestamp - b.timestamp)
      .map((l) => ({ event: l.event, to_stage: l.to_stage, status_after: l.status_after, timestamp: l.timestamp })),
  };
}

export const DISPUTE_CATEGORY_LABEL: Record<DisputeCategory, string> = {
  BELUM_DITERIMA: "Paket belum sampai",
  TIDAK_UTUH: "Isi paket tidak sesuai",
  PINDAH_DOMISILI: "Penerima sudah pindah domisili",
  LAINNYA: "Kendala penyaluran lainnya",
};
