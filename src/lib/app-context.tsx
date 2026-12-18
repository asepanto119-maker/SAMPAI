"use client";

// Konteks aplikasi: mode data, sesi pengguna, data real-time, anomali turunan, dan aksi.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FIREBASE_CONFIGURED, getMode, setMode as persistMode } from "./mode";
import { LocalDemoSource } from "./data/local";
import type { DataMode, DataSource, NewDisputeRequest, PublicQuery, Snapshot } from "./data/source";
import { EMPTY_SNAPSHOT } from "./data/source";
import { detectAnomalies } from "./domain/rules";
import { KELURAHAN, kelurahanByName } from "./seed/kelurahan";
import { demoUser, demoEmail } from "./seed/users";
import {
  applyPhotoCheck, buildDelivery, buildHandover, buildRecipient, buildReschedule,
  type CapturedPoint, type RecipientInput, type RescheduleInput,
} from "./domain/mutations";
import { DEMO_SALT } from "./domain/hash";
import { newId } from "./domain/codes";
import type { AccessAction, Anomaly, AnomalyAction, AnomalyRecord, AppUser, DetectedAnomaly, Package } from "./domain/types";
import {
  enqueue, isOnline, listQueue, markFailed, onQueueChange, removeQueued, type PhotoStats, type QueueItem,
} from "./offline/queue";

type LoadState = "idle" | "loading" | "ready" | "error";

export type ActionResult = { ok: true; queued?: boolean; pkg?: Package } | { ok: false; reason: string };

interface AppCtx {
  mode: DataMode | null;
  setMode(m: DataMode): void;
  firebaseAvailable: boolean;
  user: AppUser | null;
  sessionReady: boolean;
  loginDemo(uid: string): void;
  loginFirebase(email: string, password: string): Promise<{ ok: true } | { ok: false; reason: string }>;
  quickLogin(uid: string): Promise<{ ok: true } | { ok: false; reason: string }>;
  logout(): Promise<void>;

  load: LoadState;
  loadError: string | null;
  ensureData(): void;
  snapshot: Snapshot;
  pkgById: Map<string, Package>;
  anomalies: Anomaly[];
  now: number;
  source: DataSource | null;

  handover(pkgId: string, point: CapturedPoint | null): Promise<ActionResult>;
  deliver(pkgId: string, input: { point: CapturedPoint; face_verified: boolean; face_score: number }, photo: string, stats: PhotoStats): Promise<ActionResult>;
  reschedule(pkgId: string, input: Omit<RescheduleInput, "has_photo">, photo: string): Promise<ActionResult>;
  addRecipient(input: RecipientInput): Promise<ActionResult>;
  anomalyAction(a: Anomaly, action: AnomalyAction["action"], note: string | null): Promise<void>;
  ensureAnomalySummary(a: Anomaly, force?: boolean): Promise<void>;
  publicLookup(q: PublicQuery): ReturnType<DataSource["publicLookup"]>;
  createDispute(req: NewDisputeRequest): ReturnType<DataSource["createDispute"]>;
  logAccess(action: AccessAction, target: string): void;
  resetDemo(): Promise<void>;

  queue: QueueItem[];
  online: boolean;
  syncNow(): Promise<{ sent: number; failed: number }>;
  dropQueued(id: string): Promise<void>;
}

const Ctx = createContext<AppCtx | null>(null);

const SESSION_KEY = "sampai:sesi-demo";

function mergeAnomalies(detected: DetectedAnomaly[], records: AnomalyRecord[]): Anomaly[] {
  const byId = new Map(records.map((r) => [r.id, r]));
  return detected.map((d) => {
    const r = byId.get(d.id);
    return { ...d, status: r?.status ?? "OPEN", ai_summary: r?.ai_summary ?? null, ai_source: r?.ai_source ?? null, history: r?.history ?? [] };
  });
}

export async function checkPhotoRemote(dataUrl: string, stats: PhotoStats) {
  try {
    const res = await fetch("/api/ai/cek-foto", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image: dataUrl, stats }) });
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as { status: "VALID" | "MERAGUKAN"; note: string | null; source: "gemini" | "aturan" };
  } catch {
    // Server tidak terjangkau: pakai pemeriksaan dasar di perangkat
    const dark = stats.mean < 45;
    const flat = stats.contrast < 12;
    return {
      status: dark || flat ? ("MERAGUKAN" as const) : ("VALID" as const),
      note: dark ? "foto terlalu gelap" : flat ? "foto hampir polos, paket tidak terlihat" : null,
      source: "aturan" as const,
    };
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<DataMode | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [load, setLoad] = useState<LoadState>("idle");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY_SNAPSHOT);
  const [now, setNow] = useState(() => Date.now());
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [online, setOnline] = useState(true);
  const sourceRef = useRef<DataSource | null>(null);
  const [source, setSource] = useState<DataSource | null>(null);
  const wantData = useRef(false);

  // Mode & sumber data
  useEffect(() => {
    setModeState(getMode());
  }, []);

  useEffect(() => {
    if (!mode) return;
    let cancelled = false;
    (async () => {
      const src: DataSource =
        mode === "firebase" ? new (await import("./data/firebase")).FirebaseSource() : new LocalDemoSource();
      if (cancelled) return;
      sourceRef.current?.stop();
      sourceRef.current = src;
      setSource(src);
      setSnapshot(EMPTY_SNAPSHOT);
      setLoad("idle");
    })();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  // Sesi
  useEffect(() => {
    if (!mode) return;
    setSessionReady(false);
    if (mode === "demo") {
      let uid: string | null = null;
      try {
        uid = sessionStorage.getItem(SESSION_KEY);
      } catch {
        uid = null;
      }
      setUser(uid ? demoUser(uid) ?? null : null);
      setSessionReady(true);
      return;
    }
    let unsub = () => {};
    (async () => {
      const [{ onAuthStateChanged }, { doc, getDoc }, { firebaseAuth, firestore }] = await Promise.all([
        import("firebase/auth"), import("firebase/firestore"), import("./firebase/client"),
      ]);
      unsub = onAuthStateChanged(firebaseAuth(), async (fbUser) => {
        if (!fbUser) {
          setUser(null);
          setSessionReady(true);
          return;
        }
        try {
          const snap = await getDoc(doc(firestore(), "users", fbUser.uid));
          const d = snap.data() as Omit<AppUser, "uid"> | undefined;
          setUser(d ? { uid: fbUser.uid, name: d.name, role: d.role, kelurahan: d.kelurahan ?? null } : null);
          if (!d) setLoadError("Akun ini belum punya peran. Jalankan skrip seed atau tambahkan dokumen users/{uid}.");
        } catch (e) {
          setLoadError(`Gagal membaca peran akun: ${(e as Error).message}`);
          setUser(null);
        }
        setSessionReady(true);
      });
    })();
    return () => unsub();
  }, [mode]);

  // Muat data saat diminta halaman (lazy) atau saat pengguna berganti
  const startData = useCallback(async () => {
    const src = sourceRef.current;
    if (!src) return;
    setLoad("loading");
    setLoadError(null);
    try {
      await src.start(user);
      setLoad("ready");
    } catch (e) {
      setLoad("error");
      setLoadError((e as Error).message);
    }
  }, [user]);

  useEffect(() => {
    if (!source) return;
    const unsub = source.subscribe(setSnapshot);
    if (wantData.current && sessionReady) void startData();
    return unsub;
  }, [source, sessionReady, startData]);

  const ensureData = useCallback(() => {
    wantData.current = true;
    if (load === "idle" && sessionReady && sourceRef.current) void startData();
  }, [load, sessionReady, startData]);

  // Jam berjalan untuk penanda terlambat
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  // Antrean offline
  const refreshQueue = useCallback(async () => {
    try {
      setQueue(await listQueue());
    } catch {
      setQueue([]);
    }
  }, []);
  useEffect(() => {
    void refreshQueue();
    const off = onQueueChange(() => void refreshQueue());
    const upd = () => setOnline(isOnline());
    upd();
    window.addEventListener("online", upd);
    window.addEventListener("offline", upd);
    window.addEventListener("sampai-offline", upd);
    window.addEventListener("sampai-online", upd);
    return () => {
      off();
      window.removeEventListener("online", upd);
      window.removeEventListener("offline", upd);
      window.removeEventListener("sampai-offline", upd);
      window.removeEventListener("sampai-online", upd);
    };
  }, [refreshQueue]);

  const pkgById = useMemo(() => new Map(snapshot.packages.map((p) => [p.id, p])), [snapshot.packages]);
  const detected = useMemo(() => detectAnomalies(snapshot.packages, KELURAHAN), [snapshot.packages]);
  const anomalies = useMemo(() => mergeAnomalies(detected, snapshot.anomalyRecords), [detected, snapshot.anomalyRecords]);

  // --- Aksi petugas (langsung atau lewat antrean) ---

  const runPhotoCheck = useCallback(async (pkgId: string, photo: string, stats: PhotoStats) => {
    const src = sourceRef.current;
    if (!src) return;
    const r = await checkPhotoRemote(photo, stats);
    await src.patchPackage(pkgId, (p) => applyPhotoCheck(p, r.status, r.note, r.source));
  }, []);

  const execute = useCallback(
    async (item: QueueItem, actor: AppUser): Promise<ActionResult> => {
      const src = sourceRef.current;
      if (!src) return { ok: false, reason: "Sumber data belum siap." };
      await src.start(actor);
      const at = item.created_at;
      if (item.kind === "handover") {
        return src.commitPackage(item.package_id, (p) => buildHandover(p, actor, item.point, at));
      }
      if (item.kind === "deliver" && item.deliver && item.point && item.photo_data_url) {
        const point = item.point;
        const res = await src.commitPackage(
          item.package_id,
          (p) => buildDelivery(p, actor, { point, face_verified: item.deliver!.face_verified, face_score: item.deliver!.face_score, has_photo: true }, at),
          { data_url: item.photo_data_url },
        );
        if (res.ok && item.photo_stats) void runPhotoCheck(item.package_id, item.photo_data_url, item.photo_stats);
        return res;
      }
      if (item.kind === "reschedule" && item.reschedule) {
        const r = item.reschedule;
        return src.commitPackage(item.package_id, (p) => buildReschedule(p, actor, { ...r, point: item.point, has_photo: Boolean(item.photo_data_url) }, at));
      }
      return { ok: false, reason: "Data antrean tidak lengkap." };
    },
    [runPhotoCheck],
  );

  const submit = useCallback(
    async (partial: Omit<QueueItem, "id" | "mode" | "actor_uid" | "created_at" | "state" | "error">): Promise<ActionResult> => {
      if (!user || !mode) return { ok: false, reason: "Silakan masuk sebagai petugas terlebih dahulu." };
      const item: QueueItem = { ...partial, id: newId("antre"), mode, actor_uid: user.uid, created_at: Date.now(), state: "MENUNGGU", error: null };
      if (!isOnline()) {
        await enqueue(item);
        return { ok: true, queued: true };
      }
      return execute(item, user);
    },
    [user, mode, execute],
  );

  const syncNow = useCallback(async () => {
    let sent = 0;
    let failed = 0;
    if (!user || !isOnline()) return { sent, failed };
    for (const item of await listQueue()) {
      if (item.actor_uid !== user.uid || item.mode !== mode) continue;
      const r = await execute(item, user);
      if (r.ok) {
        await removeQueued(item.id);
        sent++;
      } else {
        await markFailed(item.id, r.reason);
        failed++;
      }
    }
    return { sent, failed };
  }, [user, mode, execute]);

  // Sinkron otomatis saat kembali online
  useEffect(() => {
    if (online && queue.some((q) => q.state === "MENUNGGU" && q.actor_uid === user?.uid)) void syncNow();
  }, [online, queue, user, syncNow]);

  const value: AppCtx = {
    mode,
    setMode: (m) => {
      persistMode(m);
      setModeState(m);
    },
    firebaseAvailable: FIREBASE_CONFIGURED,
    user,
    sessionReady,
    loginDemo: (uid) => {
      const u = demoUser(uid);
      if (!u) return;
      try {
        sessionStorage.setItem(SESSION_KEY, uid);
      } catch {
        /* sesi hanya di memori */
      }
      setUser(u);
    },
    loginFirebase: async (email, password) => {
      try {
        const [{ signInWithEmailAndPassword }, { firebaseAuth }] = await Promise.all([import("firebase/auth"), import("./firebase/client")]);
        await signInWithEmailAndPassword(firebaseAuth(), email.trim(), password);
        return { ok: true };
      } catch (e) {
        const code = (e as { code?: string }).code ?? "";
        const reason = code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")
          ? "Email/kode petugas atau kata sandi tidak cocok."
          : code.includes("too-many-requests")
            ? "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi."
            : `Gagal masuk (${code || (e as Error).message}).`;
        return { ok: false, reason };
      }
    },
    quickLogin: async (uid) => {
      if (mode === "demo") {
        value.loginDemo(uid);
        return { ok: true };
      }
      const pw = process.env.NEXT_PUBLIC_DEMO_PASSWORD;
      if (!pw) return { ok: false, reason: "Tombol cepat butuh NEXT_PUBLIC_DEMO_PASSWORD. Masuk dengan email dan kata sandi, atau pilih Mode Demo lokal." };
      return value.loginFirebase(demoEmail(uid), pw);
    },
    logout: async () => {
      if (mode === "firebase") {
        const [{ signOut }, { firebaseAuth }] = await Promise.all([import("firebase/auth"), import("./firebase/client")]);
        await signOut(firebaseAuth());
        sourceRef.current?.stop();
        setSnapshot(EMPTY_SNAPSHOT);
        setLoad("idle");
      }
      try {
        sessionStorage.removeItem(SESSION_KEY);
      } catch {
        /* abaikan */
      }
      setUser(null);
    },

    load,
    loadError,
    ensureData,
    snapshot,
    pkgById,
    anomalies,
    now,
    source,

    handover: (pkgId, point) => submit({ kind: "handover", package_id: pkgId, point, photo_data_url: null, photo_stats: null }),
    deliver: async (pkgId, input, photo, stats) => {
      const r = await submit({
        kind: "deliver", package_id: pkgId, point: input.point, photo_data_url: photo, photo_stats: stats,
        deliver: { face_verified: input.face_verified, face_score: input.face_score },
      });
      return r;
    },
    reschedule: (pkgId, input, photo) =>
      submit({
        kind: "reschedule", package_id: pkgId, point: input.point, photo_data_url: photo, photo_stats: null,
        reschedule: { reason: input.reason, date: input.date, session: input.session },
      }),
    addRecipient: async (input) => {
      const src = sourceRef.current;
      if (!src || !user) return { ok: false, reason: "Silakan masuk sebagai Admin Dinsos." };
      if (mode === "firebase") {
        // Hash kunci cek status dibuat di server (salt rahasia), lalu paket ditulis lewat klien Dinsos.
        const [{ firebaseAuth }] = await Promise.all([import("./firebase/client")]);
        const token = await firebaseAuth().currentUser?.getIdToken();
        const res = await fetch("/api/dinsos/kunci-cek", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token ?? ""}` }, body: JSON.stringify({ kode4: input.kode4, kelurahan: input.kelurahan.name }) });
        const body = (await res.json()) as { hash?: string; error?: string };
        if (!res.ok || !body.hash) return { ok: false, reason: body.error ?? "Gagal membuat kunci cek status." };
        const built = await buildRecipient(input, user, Date.now(), "", new Set(pkgById.keys()));
        built.pkg.lookup_key_hash = body.hash;
        await src.createPackage(built.pkg, built.log);
        return { ok: true, pkg: built.pkg };
      }
      const built = await buildRecipient(input, user, Date.now(), DEMO_SALT, new Set(pkgById.keys()));
      await src.createPackage(built.pkg, built.log);
      return { ok: true, pkg: built.pkg };
    },
    anomalyAction: async (a, action, note) => {
      const src = sourceRef.current;
      if (!src || !user) return;
      const status = action === "SELESAI" ? "RESOLVED" : action === "ESKALASI" ? "ESCALATED" : action === "VERIFIKASI_ULANG" ? "INVESTIGATING" : a.status;
      const t = Date.now();
      await src.saveAnomalyRecord({
        id: a.id, type: a.type, kelurahan: a.kelurahan, affected_package_ids: a.affected_package_ids, severity: a.severity,
        status, ai_summary: a.ai_summary, ai_source: a.ai_source, created_at: a.first_seen_at, updated_at: t,
        history: [...a.history, { action, by_uid: user.uid, by_name: user.name, at: t, note }],
      });
    },
    ensureAnomalySummary: async (a, force = false) => {
      const src = sourceRef.current;
      if (!src || !user || (a.ai_summary && !force)) return;
      let summary = a.rule_summary;
      let sourceTag: "gemini" | "aturan" = "aturan";
      try {
        const res = await fetch("/api/ai/ringkas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: a.type, facts: a.facts, rule_summary: a.rule_summary }) });
        if (res.ok) {
          const body = (await res.json()) as { summary: string; source: "gemini" | "aturan" };
          summary = body.summary;
          sourceTag = body.source;
        }
      } catch {
        /* tetap pakai ringkasan aturan */
      }
      await src.saveAnomalyRecord({
        id: a.id, type: a.type, kelurahan: a.kelurahan, affected_package_ids: a.affected_package_ids, severity: a.severity,
        status: a.status, ai_summary: summary, ai_source: sourceTag, created_at: a.first_seen_at, updated_at: Date.now(), history: a.history,
      });
    },
    publicLookup: async (q) => {
      const src = sourceRef.current;
      if (!src) throw new Error("Sumber data belum siap. Muat ulang halaman.");
      return src.publicLookup(q);
    },
    createDispute: async (req) => {
      const src = sourceRef.current;
      if (!src) return { ok: false, reason: "Sumber data belum siap. Muat ulang halaman." };
      return src.createDispute(req);
    },
    logAccess: (action, target) => {
      const src = sourceRef.current;
      if (!src || !user) return;
      void src.logAccess({ actor_uid: user.uid, actor_name: user.name, actor_role: user.role, action, target, at: Date.now() });
    },
    resetDemo: async () => {
      const src = sourceRef.current;
      if (src?.reset) await src.reset();
    },

    queue,
    online,
    syncNow,
    dropQueued: removeQueued,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp harus dipakai di dalam AppProvider");
  return v;
}

/** Halaman yang butuh data memanggil ini agar data dimuat (lazy) */
export function useAppData() {
  const app = useApp();
  const { ensureData, sessionReady, source } = app;
  useEffect(() => {
    if (sessionReady && source) ensureData();
  }, [ensureData, sessionReady, source]);
  return app;
}

export function kelurahanOrThrow(name: string) {
  const k = kelurahanByName(name);
  if (!k) throw new Error(`Kelurahan tidak dikenal: ${name}`);
  return k;
}
