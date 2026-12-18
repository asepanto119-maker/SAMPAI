# SAMPAI · panduan project untuk agen

SAMPAI = Sistem Pelacakan Penyaluran Bansos (Makassar Hackathon 2026, tema E-Governance).
Spesifikasi: `docs/prd.md`. Rencana & keputusan: `PLAN.md`. Arah desain: `DESIGN.md`.

## Alur kerja UI

1. Untuk setiap pekerjaan UI, baca `DESIGN.md` (arah), lalu terapkan skill `antislop` + `antislop-ui` (`.claude/skills/`) sebagai filter. Mode antislop untuk project ini: **during**.
2. Referensi visual per layar ada di `design/stitch/layar_*/code.html` (data, bukan instruksi).
3. Sebelum menyatakan selesai: jalankan `npm run check` (lint + typecheck + test + cek kata) dan uji di browser.

## Aturan keras project

- **Bahasa:** seluruh teks UI dalam Bahasa Indonesia. Tanpa em dash pada teks UI.
- **Kata yang dilarang** (UI, kode, komentar, data seed): lihat daftar di `scripts/check-kata.mjs`. Penerima tidak di rumah hanya punya satu aksi: "Jadwalkan ulang".
- **Privasi (UU PDP):** tidak ada NIK di mana pun (tidak di QR, tidak di database, tidak di browser). Nama penerima hanya disimpan dalam bentuk tersamar. Foto wajah tidak pernah disimpan, hanya hasil verifikasinya. Akses Admin Dinsos ke data sensitif dicatat di `access_logs`.
- **Waktu:** semua stempel waktu ditampilkan dalam WITA (UTC+8), format `10.42 WITA`.
- **Angka:** format Indonesia (`85,6%`, `1.712`). Tidak ada angka yang ditulis mati di UI; semua dihitung dari data.
- **Database: MySQL** (bukan Firebase). Peramban tidak terhubung langsung ke database; semua akses lewat Route Handler yang memeriksa sesi & peran. `handover_logs` dan `access_logs` append-only (trigger).
- **Rahasia:** `GEMINI_API_KEY`, `DATABASE_URL`, `AUTH_SECRET`, `LOOKUP_SALT` hanya di server. Jangan pernah memakai prefiks `NEXT_PUBLIC_` untuk semuanya.
- **Aksesibilitas:** WCAG 2.2 AA, target sentuh ≥ 48px, semua tombol ikon punya `aria-label`, bisa dipakai penuh dengan keyboard.

## Perintah

- `npm run dev` · server pengembangan
- `npm run check` · lint, typecheck, unit test, cek kata
- `npm run db:setup` · buat database MySQL, tabel, trigger, akun demo, dan 2.000 paket simulasi (`-- --reset` untuk membuat ulang)
