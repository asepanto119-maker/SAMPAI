// Service worker SAMPAI: cache aset statis + halaman yang pernah dibuka,
// agar PWA petugas tetap bisa dibuka saat sinyal lapangan terputus.
const VERSION = "sampai-v2";
const SHELL = ["/petugas", "/petugas/riwayat", "/warga", "/icons/icon-192.png", "/logo-mark.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).catch(() => undefined));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  // Aset statis ber-hash: cache dulu. Berkas tanpa hash (mis. chunk mode pengembangan) tidak di-cache
  // agar versi lama tidak tersaji setelah kode berubah.
  const hashed = /[.-][0-9a-f]{8,}\./i.test(url.pathname) || /\/_next\/static\/(media|css)\//.test(url.pathname);
  if ((url.pathname.startsWith("/_next/static/") && hashed) || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/sim/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
            return res;
          }),
      ),
    );
    return;
  }

  // Halaman: jaringan dulu, jatuh ke cache saat offline
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("/petugas"))),
    );
  }
});
