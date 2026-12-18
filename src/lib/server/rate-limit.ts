// Pembatas laju sederhana per IP (terbaik-usaha; tiap instance serverless punya memori sendiri).

const buckets = new Map<string, { n: number; reset: number }>();

export function rateLimit(req: Request, key: string, max: number, windowMs: number): boolean {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "lokal";
  const k = `${key}:${ip}`;
  const now = Date.now();
  const b = buckets.get(k);
  if (!b || b.reset < now) {
    buckets.set(k, { n: 1, reset: now + windowMs });
    return true;
  }
  b.n++;
  return b.n <= max;
}

export function tooMany() {
  return Response.json({ error: "Terlalu banyak permintaan. Coba lagi dalam satu menit." }, { status: 429 });
}
