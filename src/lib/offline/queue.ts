// Antrean offline ringan (F-PET-07): aksi petugas saat sinyal terputus disimpan di IndexedDB
// dengan status "Menunggu sinkron", lalu dikirim saat online kembali.

import { openDB, type IDBPDatabase } from "idb";
import type { CapturedPoint, RescheduleInput } from "../domain/mutations";
import type { DataMode } from "../data/source";

export type QueueKind = "handover" | "deliver" | "reschedule";

export interface QueueItem {
  id: string;
  kind: QueueKind;
  package_id: string;
  mode: DataMode;
  actor_uid: string;
  created_at: number;
  point: CapturedPoint | null;
  photo_data_url: string | null;
  photo_stats: PhotoStats | null;
  deliver?: { face_verified: boolean; face_score: number };
  reschedule?: Omit<RescheduleInput, "point" | "has_photo">;
  state: "MENUNGGU" | "GAGAL";
  error: string | null;
}

export interface PhotoStats {
  mean: number;
  contrast: number;
}

let dbp: Promise<IDBPDatabase> | null = null;
function db() {
  if (!dbp) {
    dbp = openDB("sampai-offline", 1, {
      upgrade(d) {
        d.createObjectStore("queue", { keyPath: "id" });
      },
    });
  }
  return dbp;
}

const listeners = new Set<() => void>();
function notify() {
  listeners.forEach((fn) => fn());
}

export function onQueueChange(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

export async function listQueue(): Promise<QueueItem[]> {
  const all = (await (await db()).getAll("queue")) as QueueItem[];
  return all.sort((a, b) => a.created_at - b.created_at);
}

export async function enqueue(item: QueueItem) {
  await (await db()).put("queue", item);
  notify();
}

export async function removeQueued(id: string) {
  await (await db()).delete("queue", id);
  notify();
}

export async function markFailed(id: string, error: string) {
  const d = await db();
  const it = (await d.get("queue", id)) as QueueItem | undefined;
  if (it) await d.put("queue", { ...it, state: "GAGAL", error });
  notify();
}

const SIM_KEY = "sampai:simulasi-offline";

/** Tombol demo untuk mensimulasikan sinyal terputus tanpa mematikan jaringan */
export function isSimulatedOffline(): boolean {
  try {
    return localStorage.getItem(SIM_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSimulatedOffline(on: boolean) {
  try {
    if (on) localStorage.setItem(SIM_KEY, "1");
    else localStorage.removeItem(SIM_KEY);
  } catch {
    /* abaikan */
  }
  window.dispatchEvent(new Event(on ? "sampai-offline" : "sampai-online"));
}

export function isOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine && !isSimulatedOffline();
}
