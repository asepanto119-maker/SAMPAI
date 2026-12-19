// Aksi petugas atas satu paket. Dijalankan dengan pembangun yang sama di Mode Demo (peramban)
// dan di server MySQL, sehingga aturan rantai serah terima tidak bisa dilompati.

import { buildDelivery, buildHandover, buildReschedule, type Built, type CapturedPoint } from "./mutations";
import type { AppUser, Package, VisitSession } from "./types";
import type { LocationInput } from "./location";

export type PackageAction =
  | { kind: "handover"; package_id: string; at: number; point: CapturedPoint | null }
  | {
      kind: "deliver";
      package_id: string;
      at: number;
      point: CapturedPoint;
      face_verified: boolean;
      face_score: number;
      photo_data_url: string;
    }
  | {
      kind: "reschedule";
      package_id: string;
      at: number;
      point: CapturedPoint | null;
      reason: string;
      date: string;
      session: VisitSession;
      photo_data_url: string;
    };

export function buildFromAction(pkg: Package, user: AppUser, a: PackageAction, opts?: { hasLocation?: boolean }): Built {
  switch (a.kind) {
    case "handover":
      return buildHandover(pkg, user, a.point, a.at, opts);
    case "deliver":
      return buildDelivery(pkg, user, { point: a.point, face_verified: a.face_verified, face_score: a.face_score, has_photo: Boolean(a.photo_data_url) }, a.at);
    case "reschedule":
      return buildReschedule(pkg, user, { reason: a.reason, date: a.date, session: a.session, point: a.point, has_photo: Boolean(a.photo_data_url) }, a.at);
  }
}

export function actionPhoto(a: PackageAction): string | null {
  return a.kind === "deliver" ? a.photo_data_url : null;
}

/** Waktu aksi dari antrean offline dipercaya hanya dalam batas wajar */
export function clampActionTime(at: number, now: number): number {
  if (!Number.isFinite(at) || at > now + 2 * 60_000 || at < now - 7 * 24 * 3_600_000) return now;
  return at;
}

export interface RecipientRequest {
  nama: string;
  rt: string;
  rw: string;
  kelurahan: string;
  item_type: string;
  priority: "LANSIA" | "DISABILITAS" | null;
  /** Lokasi rumah dari pemilih peta (wajib) */
  lokasi: LocationInput;
}
