// Kontrak sumber data. Dua implementasi: Mode Demo lokal dan Firebase (Auth + Firestore).

import type { Built } from "../domain/mutations";
import type {
  AccessLog, AnomalyRecord, AppUser, Dispute, HandoverLog, Package, PublicStatus,
} from "../domain/types";

export type DataMode = "demo" | "firebase";

export interface Snapshot {
  packages: Package[];
  logs: HandoverLog[];
  anomalyRecords: AnomalyRecord[];
  disputes: Dispute[];
  accessLogs: AccessLog[];
}

export const EMPTY_SNAPSHOT: Snapshot = { packages: [], logs: [], anomalyRecords: [], disputes: [], accessLogs: [] };

export type PublicQuery = { code: string } | { last4: string; kelurahan: string };

export interface NewDisputeRequest {
  package_id: string;
  category: Dispute["category"];
  description: string;
  photo_data_url: string | null;
}

export interface DataSource {
  readonly mode: DataMode;
  /** Mulai memuat/berlangganan data sesuai peran pengguna (null = warga/publik) */
  start(user: AppUser | null): Promise<void>;
  stop(): void;
  subscribe(fn: (s: Snapshot) => void): () => void;
  getSnapshot(): Snapshot;

  /** Ubah satu paket secara atomik: baca versi terbaru, jalankan pembangun, simpan paket + log */
  commitPackage(pkgId: string, build: (pkg: Package) => Built | Promise<Built>, photo?: { data_url: string } | null): Promise<{ ok: true; pkg: Package } | { ok: false; reason: string }>;
  /** Simpan perubahan paket tanpa log (mis. hasil pemeriksaan foto) */
  patchPackage(pkgId: string, patch: (pkg: Package) => Package): Promise<void>;
  createPackage(pkg: Package, log: HandoverLog): Promise<void>;

  saveAnomalyRecord(rec: AnomalyRecord): Promise<void>;
  updateDispute(id: string, patch: Partial<Pick<Dispute, "status" | "response_note">>): Promise<void>;
  logAccess(entry: Omit<AccessLog, "id">): Promise<void>;
  getPhoto(kind: "proof" | "dispute", id: string): Promise<string | null>;

  /** Akses publik warga */
  publicLookup(q: PublicQuery): Promise<PublicStatus[]>;
  createDispute(req: NewDisputeRequest): Promise<{ ok: true; ticket: string } | { ok: false; reason: string }>;

  /** Khusus Mode Demo */
  reset?(): Promise<void>;
  meta?(): { generated_at: number } | null;
}
