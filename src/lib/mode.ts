// Pemilihan sumber data: Server MySQL bila tersedia, Mode Demo lokal sebagai cadangan (dipilih di halaman awal).

import type { DataMode } from "./data/source";

export interface ServiceStatus {
  mysql: boolean;
  mysql_reason: string | null;
  gemini: boolean;
  quick_login: boolean;
}

const KEY = "sampai:mode";

export async function fetchStatus(): Promise<ServiceStatus> {
  try {
    const r = await fetch("/api/status", { cache: "no-store" });
    return (await r.json()) as ServiceStatus;
  } catch {
    return { mysql: false, mysql_reason: "Server tidak terjangkau", gemini: false, quick_login: false };
  }
}

export function preferredMode(serverAvailable: boolean): DataMode {
  if (!serverAvailable) return "demo";
  try {
    return localStorage.getItem(KEY) === "demo" ? "demo" : "server";
  } catch {
    return "server";
  }
}

export function setMode(mode: DataMode) {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    /* mode kembali ke bawaan saat dimuat ulang */
  }
}

export const MODE_LABEL: Record<DataMode, string> = {
  demo: "Mode Demo lokal",
  server: "Server MySQL",
};
