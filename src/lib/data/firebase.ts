// Sumber data Firebase (Auth + Firestore, paket Spark).
// Petugas & Dinsos membaca langsung lewat onSnapshot (real-time) sesuai Security Rules.
// Warga tidak membaca Firestore langsung: cek status dan sanggah lewat Route Handler server.

import {
  collection, doc, getDoc, limit, onSnapshot, orderBy, query, runTransaction, setDoc, updateDoc, where,
  type Unsubscribe,
} from "firebase/firestore";
import { firestore } from "../firebase/client";
import { newId } from "../domain/codes";
import type { AccessLog, AnomalyRecord, AppUser, Dispute, HandoverLog, Package, PublicStatus } from "../domain/types";
import type { DataSource, NewDisputeRequest, PublicQuery, Snapshot } from "./source";

export class FirebaseSource implements DataSource {
  readonly mode = "firebase" as const;
  private snap: Snapshot = { packages: [], logs: [], anomalyRecords: [], disputes: [], accessLogs: [] };
  private listeners = new Set<(s: Snapshot) => void>();
  private unsubs: Unsubscribe[] = [];
  private userKey: string | null = null;

  async start(user: AppUser | null) {
    const key = user ? `${user.uid}:${user.role}` : "publik";
    if (this.userKey === key) return;
    this.stop();
    this.userKey = key;
    if (!user) return; // warga memakai Route Handler
    const db = firestore();

    await new Promise<void>((resolve, reject) => {
      let first = true;
      this.unsubs.push(
        onSnapshot(
          collection(db, "packages"),
          (qs) => {
            this.set({ packages: qs.docs.map((d) => d.data() as Package) });
            if (first) {
              first = false;
              resolve();
            }
          },
          (err) => reject(new Error(`Gagal memuat paket: ${err.message}`)),
        ),
      );
    });

    const logsQuery =
      user.role === "admin_dinsos"
        ? query(collection(db, "handover_logs"), orderBy("timestamp", "asc"))
        : query(collection(db, "handover_logs"), where("actor_uid", "==", user.uid));
    this.unsubs.push(
      onSnapshot(logsQuery, (qs) => this.set({ logs: qs.docs.map((d) => d.data() as HandoverLog).sort((a, b) => a.timestamp - b.timestamp) })),
    );

    if (user.role === "admin_dinsos") {
      this.unsubs.push(
        onSnapshot(collection(db, "anomalies"), (qs) => this.set({ anomalyRecords: qs.docs.map((d) => d.data() as AnomalyRecord) })),
        onSnapshot(query(collection(db, "disputes"), orderBy("created_at", "desc")), (qs) =>
          this.set({ disputes: qs.docs.map((d) => d.data() as Dispute) }),
        ),
        onSnapshot(query(collection(db, "access_logs"), orderBy("at", "desc"), limit(300)), (qs) =>
          this.set({ accessLogs: qs.docs.map((d) => d.data() as AccessLog) }),
        ),
      );
    }
  }

  stop() {
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    this.userKey = null;
  }

  private set(patch: Partial<Snapshot>) {
    this.snap = { ...this.snap, ...patch };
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

  async commitPackage(pkgId: string, build: Parameters<DataSource["commitPackage"]>[1], photo?: { data_url: string } | null) {
    const db = firestore();
    try {
      return await runTransaction(db, async (tx) => {
        const ref = doc(db, "packages", pkgId);
        const s = await tx.get(ref);
        if (!s.exists()) return { ok: false as const, reason: `Kode paket ${pkgId} tidak ditemukan.` };
        const built = await build(s.data() as Package);
        if (!built.ok) return built;
        tx.set(ref, built.pkg);
        tx.set(doc(db, "handover_logs", built.log.id), built.log);
        if (photo) {
          tx.set(doc(db, "proof_photos", pkgId), { package_id: pkgId, data_url: photo.data_url, uploader_uid: built.log.actor_uid, created_at: built.log.timestamp });
        }
        return { ok: true as const, pkg: built.pkg };
      });
    } catch (e) {
      return { ok: false as const, reason: `Gagal menyimpan ke server: ${(e as Error).message}` };
    }
  }

  async patchPackage(pkgId: string, patch: (pkg: Package) => Package) {
    const db = firestore();
    await runTransaction(db, async (tx) => {
      const ref = doc(db, "packages", pkgId);
      const s = await tx.get(ref);
      if (s.exists()) tx.set(ref, patch(s.data() as Package));
    });
  }

  async createPackage(pkg: Package, log: HandoverLog) {
    const db = firestore();
    await setDoc(doc(db, "packages", pkg.id), pkg);
    await setDoc(doc(db, "handover_logs", log.id), log);
  }

  async saveAnomalyRecord(rec: AnomalyRecord) {
    await setDoc(doc(firestore(), "anomalies", rec.id), rec);
  }

  async updateDispute(id: string, patch: Partial<Pick<Dispute, "status" | "response_note">>) {
    const db = firestore();
    await updateDoc(doc(db, "disputes", id), { ...patch, updated_at: Date.now() });
    if (patch.status === "SELESAI") {
      const d = this.snap.disputes.find((x) => x.id === id);
      const stillOpen = d && this.snap.disputes.some((x) => x.package_id === d.package_id && x.id !== id && x.status !== "SELESAI");
      if (d && !stillOpen) await updateDoc(doc(db, "packages", d.package_id), { sanggah_aktif: false });
    }
  }

  async logAccess(entry: Omit<AccessLog, "id">) {
    const id = newId("akses");
    await setDoc(doc(firestore(), "access_logs", id), { ...entry, id });
  }

  async getPhoto(kind: "proof" | "dispute", id: string) {
    const s = await getDoc(doc(firestore(), kind === "proof" ? "proof_photos" : "dispute_photos", id));
    return s.exists() ? ((s.data() as { data_url: string }).data_url ?? null) : null;
  }

  async publicLookup(q: PublicQuery): Promise<PublicStatus[]> {
    const res = await fetch("/api/warga/status", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(q) });
    const body = (await res.json()) as { results?: PublicStatus[]; error?: string };
    if (!res.ok) throw new Error(body.error ?? "Layanan cek status sedang tidak tersedia.");
    return body.results ?? [];
  }

  async createDispute(req: NewDisputeRequest) {
    const res = await fetch("/api/warga/sanggah", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(req) });
    const body = (await res.json()) as { ticket?: string; error?: string };
    if (!res.ok || !body.ticket) return { ok: false as const, reason: body.error ?? "Sanggah gagal dikirim. Coba lagi beberapa saat." };
    return { ok: true as const, ticket: body.ticket };
  }
}
