// Pemanggil API untuk mode Server MySQL. Token sesi disimpan per tab (sessionStorage).

const KEY = "sampai:token";

export function getToken(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setToken(t: string | null) {
  try {
    if (t) sessionStorage.setItem(KEY, t);
    else sessionStorage.removeItem(KEY);
  } catch {
    /* sesi hanya di memori */
  }
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...(init.headers ?? {}) },
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Server tidak terjangkau. Periksa koneksi.", 0);
  }
  const body = (await res.json().catch(() => ({}))) as T & { error?: string; reason?: string };
  if (!res.ok) throw new ApiError(body.error ?? body.reason ?? `Permintaan gagal (${res.status}).`, res.status);
  return body;
}
