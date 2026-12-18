// Mode Demo lokal: seluruh data simulasi (2.000 paket) tersimpan di IndexedDB peramban.
// Perubahan disiarkan lewat BroadcastChannel sehingga dashboard di tab lain ikut berubah langsung.

import { openDB, type IDBPDatabase } from "idb";
import { generateSeed, SEED_VERSION } from "../seed/generate";
import { DEMO_SALT, lookupKeyHash } from "../domain/hash";
import { normalizePackageCode } from "../domain/codes";
import { buildDispute, toPublicStatus } from "../domain/mutations";
import type { AccessLog, AnomalyRecord, AppUser, Dispute, HandoverLog, Package } from "../domain/types";
import { newId } from "../domain/codes";
import type { DataSource, NewDisputeRequest, PublicQuery, Snapshot } from "./source";

const DB_NAME = "sampai-demo";
const STORES = ["packages", "logs", "anomalies", "disputes", "access_logs", "photos", "meta"] as const;
type StoreName = (typeof STORES)[number];

type Msg =
  | { type: "put"; store: Exclude<StoreName, "photos" | "meta">; records: unknown[] }
  | { type: "reset" };

export const DEMO_TOTAL = 2000;

export class LocalDemoSource implements DataSource {
  readonly mode = "demo" as const;
  private db: IDBPDatabase | null = null;
  private snap: Snapshot = { packages: [], logs: [], anomalyRecords: [], disputes: [], accessLogs: [] };
  private listeners = new Set<(s: Snapshot) => void>();
  private channel: BroadcastChannel | null = null;
  private started: Promise<void> | null = null;
  private generatedAt: number | null = null;

  start(_user: AppUser | null): Promise<void> {
    if (!this.started) this.started = this.load();
    return this.started;
  }

  stop() {
    /* data lokal tetap di memori; tidak ada langganan jaringan */
  }

  private async open() {
    if (this.db) return this.db;
    this.db = await openDB(DB_NAME, 1, {
      upgrade(db) {
        for (const s of STORES) {
          if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: s === "meta" ? "key" : "id" });
        }
      },
    });
    return this.db;
  }

  private async load() {
    const db = await this.open();
    const meta = (await db.get("meta", "seed")) as { key: string; version: number; generated_at: number } | undefined;
    if (!meta || meta.version !== SEED_VERSION) await this.seed();
    else this.generatedAt = meta.generated_at;
    await this.readAll();
    if (typeof BroadcastChannel !== "undefined" && !this.channel) {
      this.channel = new BroadcastChannel(DB_NAME);
      this.channel.onmessage = (e: MessageEvent<Msg>) => this.onRemote(e.data);
    }
  }

  private async seed() {
    const db = await this.open();
    const now = Date.now();
    const data = await generateSeed({ total: DEMO_TOTAL, now, salt: DEMO_SALT });
    const tx = db.transaction([...STORES], "readwrite");
    await Promise.all(STORES.map((s) => tx.objectStore(s).clear()));
    for (const p of data.packages) tx.objectStore("packages").put(p);
    for (const l of data.logs) tx.objectStore("logs").put(l);
    for (const d of data.disputes) tx.objectStore("disputes").put(d);
    tx.objectStore("meta").put({ key: "seed", version: SEED_VERSION, generated_at: now });
    await tx.done;
    this.generatedAt = now;
  }

  private async readAll() {
    const db = await this.open();
    const [packages, logs, anomalyRecords, disputes, accessLogs] = await Promise.all([
      db.getAll("packages"), db.getAll("logs"), db.getAll("anomalies"), db.getAll("disputes"), db.getAll("access_logs"),
    ]);
    this.snap = {
      packages: packages as Package[],
      logs: (logs as HandoverLog[]).sort((a, b) => a.timestamp - b.timestamp),
      anomalyRecords: anomalyRecords as AnomalyRecord[],
      disputes: (disputes as Dispute[]).sort((a, b) => b.created_at - a.created_at),
      accessLogs: (accessLogs as AccessLog[]).sort((a, b) => b.at - a.at),
    };
    this.emit();
  }

  private emit() {
    for (const fn of this.listeners) fn(this.snap);
  }

  subscribe(fn: (s: Snapshot) => void) {
    this.listeners.add(fn);
    fn(this.snap);
    return () => void this.listeners.delete(fn);
  }

  getSnapshot() {
    return this.snap;
  }

  meta() {
    return this.generatedAt ? { generated_at: this.generatedAt } : null;
  }

  /** Terapkan rekaman ke memori (lokal maupun dari tab lain) */
  private apply(store: Exclude<StoreName, "photos" | "meta">, records: unknown[]) {
    const upsert = <T extends { id: string }>(list: T[], items: T[]) => {
      const map = new Map(list.map((x) => [x.id, x]));
      for (const it of items) map.set(it.id, it);
      return [...map.values()];
    };
    const s = this.snap;
    switch (store) {
      case "packages":
        this.snap = { ...s, packages: upsert(s.packages, records as Package[]) };
        break;
      case "logs":
        this.snap = { ...s, logs: [...s.logs, ...(records as HandoverLog[])].sort((a, b) => a.timestamp - b.timestamp) };
        break;
      case "anomalies":
        this.snap = { ...s, anomalyRecords: upsert(s.anomalyRecords, records as AnomalyRecord[]) };
        break;
      case "disputes":
        this.snap = { ...s, disputes: upsert(s.disputes, records as Dispute[]).sort((a, b) => b.created_at - a.created_at) };
        break;
      case "access_logs":
        this.snap = { ...s, accessLogs: [...(records as AccessLog[]), ...s.accessLogs] };
        break;
    }
  }

  private onRemote(msg: Msg) {
    if (msg.type === "reset") {
      void this.readAll();
      return;
    }
    this.apply(msg.store, msg.records);
    this.emit();
  }

  private async put(store: Exclude<StoreName, "photos" | "meta">, records: unknown[]) {
    const db = await this.open();
    const tx = db.transaction(store, "readwrite");
    for (const r of records) tx.store.put(r);
    await tx.done;
    this.apply(store, records);
    this.channel?.postMessage({ type: "put", store, records } satisfies Msg);
  }

  async commitPackage(pkgId: string, build: Parameters<DataSource["commitPackage"]>[1], photo?: { data_url: string } | null) {
    await this.start(null);
    const db = await this.open();
    const current = (await db.get("packages", pkgId)) as Package | undefined;
    if (!current) return { ok: false as const, reason: `Kode paket ${pkgId} tidak ditemukan.` };
    const built = await build(current);
    if (!built.ok) return built;
    if (photo) await db.put("photos", { id: `proof:${pkgId}`, data_url: photo.data_url, created_at: Date.now() });
    await this.put("packages", [built.pkg]);
    await this.put("logs", [built.log]);
    this.emit();
    return { ok: true as const, pkg: built.pkg };
  }

  async patchPackage(pkgId: string, patch: (pkg: Package) => Package) {
    const db = await this.open();
    const current = (await db.get("packages", pkgId)) as Package | undefined;
    if (!current) return;
    await this.put("packages", [patch(current)]);
    this.emit();
  }

  async createPackage(pkg: Package, log: HandoverLog) {
    await this.put("packages", [pkg]);
    await this.put("logs", [log]);
    this.emit();
  }

  async saveAnomalyRecord(rec: AnomalyRecord) {
    await this.put("anomalies", [rec]);
    this.emit();
  }

  async updateDispute(id: string, patch: Partial<Pick<Dispute, "status" | "response_note">>) {
    const db = await this.open();
    const d = (await db.get("disputes", id)) as Dispute | undefined;
    if (!d) return;
    const next = { ...d, ...patch, updated_at: Date.now() };
    await this.put("disputes", [next]);
    if (patch.status === "SELESAI") {
      const stillOpen = this.snap.disputes.some((x) => x.package_id === d.package_id && x.id !== id && x.status !== "SELESAI");
      if (!stillOpen) {
        const p = (await db.get("packages", d.package_id)) as Package | undefined;
        if (p) await this.put("packages", [{ ...p, sanggah_aktif: false }]);
      }
    }
    this.emit();
  }

  async logAccess(entry: Omit<AccessLog, "id">) {
    await this.put("access_logs", [{ ...entry, id: newId("akses") }]);
    this.emit();
  }

  async getPhoto(kind: "proof" | "dispute", id: string) {
    const db = await this.open();
    const rec = (await db.get("photos", `${kind}:${id}`)) as { data_url: string } | undefined;
    return rec?.data_url ?? null;
  }

  async publicLookup(q: PublicQuery) {
    await this.start(null);
    if ("code" in q) {
      const code = normalizePackageCode(q.code);
      const p = code ? this.snap.packages.find((x) => x.id === code) : undefined;
      return p ? [toPublicStatus(p, this.snap.logs)] : [];
    }
    const hash = await lookupKeyHash(q.last4, q.kelurahan, DEMO_SALT);
    return this.snap.packages
      .filter((p) => p.lookup_key_hash === hash)
      .slice(0, 3)
      .map((p) => toPublicStatus(p, this.snap.logs));
  }

  async createDispute(req: NewDisputeRequest) {
    await this.start(null);
    const code = normalizePackageCode(req.package_id);
    const pkg = code ? this.snap.packages.find((p) => p.id === code) : undefined;
    if (!pkg) return { ok: false as const, reason: "Kode paket tidak ditemukan. Periksa kembali kode pada kartu atau stiker paket." };
    if (req.description.trim().length < 10) return { ok: false as const, reason: "Uraian minimal 10 karakter." };
    const d = buildDispute({ ...req, package_id: pkg.id, has_photo: Boolean(req.photo_data_url) }, pkg, Date.now(), new Set(this.snap.disputes.map((x) => x.id)));
    const db = await this.open();
    if (req.photo_data_url) await db.put("photos", { id: `dispute:${d.id}`, data_url: req.photo_data_url, created_at: Date.now() });
    await this.put("disputes", [d]);
    await this.put("packages", [{ ...pkg, sanggah_aktif: true }]);
    this.emit();
    return { ok: true as const, ticket: d.id };
  }

  async reset() {
    await this.seed();
    await this.readAll();
    this.channel?.postMessage({ type: "reset" } satisfies Msg);
  }
}
