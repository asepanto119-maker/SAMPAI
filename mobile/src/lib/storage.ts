import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import type { AppUser, QueuedAction, Snapshot } from "../types";

const KEYS = {
  token: "sampai_auth_token",
  user: "sampai:user",
  serverUrl: "sampai:server_url",
  snapshot: "sampai:snapshot",
  version: "sampai:version",
  queue: "sampai:offline_queue",
  routeOrderPrefix: "sampai:route_order:",
} as const;

export const DEFAULT_SERVER_URL = Platform.select({
  android: "http://10.0.2.2:3005",
  ios: "http://192.168.1.11:3005",
  default: "http://localhost:3005",
});

export function normalizeServerUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return DEFAULT_SERVER_URL;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `http://${trimmed}`;
}

export async function getToken(): Promise<string | null> {
  if (Platform.OS === "web") {
    return AsyncStorage.getItem(KEYS.token);
  }
  try {
    return await SecureStore.getItemAsync(KEYS.token);
  } catch {
    return AsyncStorage.getItem(KEYS.token);
  }
}

export async function setToken(token: string | null): Promise<void> {
  if (Platform.OS === "web") {
    if (token) await AsyncStorage.setItem(KEYS.token, token);
    else await AsyncStorage.removeItem(KEYS.token);
    return;
  }
  try {
    if (token) await SecureStore.setItemAsync(KEYS.token, token);
    else await SecureStore.deleteItemAsync(KEYS.token);
  } catch {
    if (token) await AsyncStorage.setItem(KEYS.token, token);
    else await AsyncStorage.removeItem(KEYS.token);
  }
}

export async function getStoredUser(): Promise<AppUser | null> {
  const raw = await AsyncStorage.getItem(KEYS.user);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AppUser;
  } catch {
    return null;
  }
}

export async function setStoredUser(user: AppUser | null): Promise<void> {
  if (user) await AsyncStorage.setItem(KEYS.user, JSON.stringify(user));
  else await AsyncStorage.removeItem(KEYS.user);
}

export async function getServerUrl(): Promise<string> {
  const saved = await AsyncStorage.getItem(KEYS.serverUrl);
  return saved ? normalizeServerUrl(saved) : DEFAULT_SERVER_URL;
}

export async function setServerUrl(url: string): Promise<string> {
  const normalized = normalizeServerUrl(url);
  await AsyncStorage.setItem(KEYS.serverUrl, normalized);
  return normalized;
}

export async function getCachedSnapshot(): Promise<{ version: number; snapshot: Snapshot } | null> {
  const [snapRaw, verRaw] = await Promise.all([
    AsyncStorage.getItem(KEYS.snapshot),
    AsyncStorage.getItem(KEYS.version),
  ]);
  if (!snapRaw) return null;
  try {
    return {
      version: Number(verRaw ?? 0) || 0,
      snapshot: JSON.parse(snapRaw) as Snapshot,
    };
  } catch {
    return null;
  }
}

export async function saveCachedSnapshot(version: number, snapshot: Snapshot): Promise<void> {
  await Promise.all([
    AsyncStorage.setItem(KEYS.snapshot, JSON.stringify(snapshot)),
    AsyncStorage.setItem(KEYS.version, String(version)),
  ]);
}

export async function clearCachedSnapshot(): Promise<void> {
  await Promise.all([
    AsyncStorage.removeItem(KEYS.snapshot),
    AsyncStorage.removeItem(KEYS.version),
  ]);
}

export async function getOfflineQueue(): Promise<QueuedAction[]> {
  const raw = await AsyncStorage.getItem(KEYS.queue);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedAction[]) : [];
  } catch {
    return [];
  }
}

export async function saveOfflineQueue(queue: QueuedAction[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.queue, JSON.stringify(queue));
}

export async function getRouteOrder(uid: string, dayKey: string): Promise<string[] | null> {
  const raw = await AsyncStorage.getItem(`${KEYS.routeOrderPrefix}${uid}:${dayKey}`);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : null;
  } catch {
    return null;
  }
}

export async function saveRouteOrder(uid: string, dayKey: string, ids: string[]): Promise<void> {
  await AsyncStorage.setItem(`${KEYS.routeOrderPrefix}${uid}:${dayKey}`, JSON.stringify(ids));
}
