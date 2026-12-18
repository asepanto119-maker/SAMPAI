# SAMPAI

**Sistem Pelacakan Penyaluran Bansos dari gudang sampai ke tangan warga.**
Prototipe Makassar Hackathon 2026 (tema E-Governance) oleh Tim Rahasia Negara. Seluruh data adalah data simulasi Kota Makassar.

SAMPAI melengkapi sistem bansos nasional: DTSEN dan Dukcapil menetapkan siapa yang berhak, SAMPAI memastikan bansos barang benar-benar sampai. Setiap paket punya kode acak tanpa NIK, setiap perpindahan tangan dipindai dengan titik GPS dan waktu WITA, dan kejanggalan terdeteksi otomatis.

| Antarmuka | Rute | Untuk |
| :-- | :-- | :-- |
| Aplikasi Petugas (PWA) | `/petugas` | Petugas Gudang, Petugas Kelurahan, Agen Perlinsos |
| Dashboard Dinsos | `/dinsos` | Admin Dinas Sosial |
| Halaman Warga | `/warga` | Warga penerima (simulasi kanal Lontara+) |

Dokumen terkait: [PRD](docs/prd.md) · [Rencana & keputusan](PLAN.md) · [Arah desain](DESIGN.md) · [Panduan agen](CLAUDE.md)

## Menjalankan

Butuh Node.js 20 atau lebih baru.

```bash
npm install
npm run dev
```

Buka http://localhost:3000. Tanpa konfigurasi apa pun aplikasi berjalan di **Mode Demo lokal**: 2.000 paket simulasi dibuat di IndexedDB peramban. Buka Dashboard Dinsos di tab lain untuk melihat perubahan dari tab petugas secara langsung.

| Perintah | Fungsi |
| :-- | :-- |
| `npm run dev` | Server pengembangan |
| `npm run build && npm start` | Build produksi (service worker PWA aktif di mode ini) |
| `npm run check` | Lint, typecheck, unit test, cek kata terlarang |
| `npm run seed:firestore` | Isi Firestore dengan ±300 paket + akun demo (`-- --reset` untuk menghapus data lama dulu) |

## Alur demo 3 menit

1. **Gudang ke kelurahan.** `/petugas/login`, masuk cepat sebagai Petugas Gudang, scan atau ketik `PKT-7F3K-21`, konfirmasi. Keluar, masuk sebagai Petugas Kelurahan (Kel. Mangasa), scan paket yang sama.
2. **Antar ke rumah lansia.** Masuk sebagai Agen Perlinsos, scan `PKT-7F3K-21` untuk mengambil paket. Paket muncul paling atas di daftar antar (prioritas lansia). Buka "Antar & bukti": verifikasi wajah (simulasi), ambil foto, kirim.
3. **Dashboard Dinsos.** Di tab lain masuk sebagai Admin Dinsos. Angka tersalurkan naik dari 85,6% ke 85,7% begitu bukti terkirim. Klik peringatan klaster 12 paket di satu titik GPS (Kel. Tallo).
4. **Warga.** `/warga/asisten`, tanyakan `PKT-7F3K-21`, lalu coba "Ajukan sanggah". Cek status tanpa kode: 4 digit simulasi `4821` + Kel. Mangasa.

Sesi login Mode Demo berlaku per tab, jadi tab petugas dan tab Dinsos bisa dibuka bersamaan. Tombol "Atur ulang data demo" di halaman awal membuat ulang data simulasi.

## Menyambungkan Firebase (paket Spark) dan Gemini

Hanya **Authentication** dan **Cloud Firestore** yang dipakai. Tidak ada Cloud Functions, Cloud Storage, atau App Hosting, jadi tidak perlu paket Blaze.

1. Buat project Firebase, aktifkan **Authentication > Email/Password** dan **Firestore Database**.
2. Tambahkan Web app, salin konfigurasinya ke `.env.local` (lihat `.env.example`).
3. Buat service account (Project settings > Service accounts > Generate new private key), isi `FIREBASE_SERVICE_ACCOUNT_KEY` dengan isi JSON-nya. Isi `LOOKUP_SALT` dengan string acak panjang dan `NEXT_PUBLIC_DEMO_PASSWORD` dengan kata sandi khusus demo.
4. Terapkan Security Rules dari `firestore.rules` (Konsol > Firestore > Rules, atau `firebase deploy --only firestore:rules` bila memakai Firebase CLI).
5. `npm run seed:firestore` membuat akun demo per peran (email `<uid>@sampai.test`, misalnya `agen.mangasa.01@sampai.test`) dan ±300 paket. Skrip mencetak jumlah tulis; seed penuh sekitar 1.800 tulis, jauh di bawah kuota harian Spark 20.000.
6. Isi `GEMINI_API_KEY` dari Google AI Studio. Tanpa kunci, fitur AI memakai aturan cadangan dan diberi label "mode tanpa Gemini".

Begitu `NEXT_PUBLIC_FIREBASE_*` terisi, halaman awal menampilkan pilihan sumber data **Firebase** atau **Mode Demo lokal**, sehingga Mode Demo tetap tersedia sebagai cadangan saat pitching.

### Deploy ke Vercel (Hobby)

Impor repositori di Vercel, isi environment variable yang sama dengan `.env.local`, lalu deploy. Kunci Gemini dan service account hanya dibaca oleh Route Handler di server.

## Arsitektur singkat

- **Next.js 15 (App Router) + TypeScript + Tailwind v4.** Satu basis kode untuk PWA mobile dan dashboard desktop. Token desain dari `DESIGN.md`.
- **Lapisan data** `src/lib/data`: satu kontrak `DataSource` dengan dua implementasi, `LocalDemoSource` (IndexedDB + BroadcastChannel) dan `FirebaseSource` (Firestore `onSnapshot`). Aturan serah terima dipakai bersama di `src/lib/domain/mutations.ts`.
- **Aturan domain** `src/lib/domain`: state machine status paket, terlambat lebih dari 24 jam per tahap, klaster GPS (minimal 5 paket, radius 15 m, 60 menit, kecuali posko), foto meragukan, lokasi jauh dari rumah, penyelesaian terlalu cepat.
- **Route Handler** `src/app/api`: `ai/cek-foto` (Gemini multimodal), `ai/ringkas`, `ai/laporan`, `ai/chat` (function calling terbatas), `warga/status`, `warga/sanggah`, `dinsos/kunci-cek` (Firebase Admin).
- **Peta:** Leaflet + OpenStreetMap tanpa billing; otomatis memakai Google Maps bila `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` diisi.
- **Offline:** antrean IndexedDB untuk serah terima, bukti terima, dan jadwal ulang, dengan tombol "Sinkronkan sekarang" dan sakelar simulasi sinyal terputus. Service worker menyimpan halaman yang pernah dibuka.

## Pelindungan data pribadi

- Tidak ada NIK di QR, di Firestore, atau di peramban. Cek status dengan 4 digit memakai hash bergaram (salt di server).
- Nama penerima hanya disimpan tersamar (`S*** (RT 03)`). Formulir penerima simulasi tidak punya kolom NIK.
- Foto wajah tidak pernah diambil atau disimpan; hanya hasil verifikasi simulasi.
- Security Rules berbasis peran: `handover_logs` dan `access_logs` hanya bisa ditambah, foto bukti hanya untuk Admin Dinsos, koleksi tidak terbuka untuk publik.
- Setiap akses Admin Dinsos ke foto bukti, jejak paket, sanggah, dan laporan tercatat di Log akses data.
- Halaman privasi warga: `/warga/privasi`.

## Aksesibilitas

Target WCAG 2.2 AA: kontras warna AA, target sentuh minimal 48 px, label pada setiap kontrol, navigasi keyboard penuh dengan tautan "Lewati ke konten", pengumuman `aria-live` untuk hasil scan dan perubahan angka dashboard, text-to-speech bahasa Indonesia di halaman warga, dan Mode Tampilan Sederhana untuk lansia.

## Batasan prototipe

- Integrasi Dukcapil (SPLP), DTSEN, Lontara+, dan Bulog/PT Pos disimulasikan.
- Verifikasi wajah adalah simulasi; tidak ada pencocokan biometrik sungguhan.
- Mode Demo menyimpan data di peramban, sehingga log di mode ini tidak tahan ubah seperti di Firestore.
- Bukan layanan resmi pemerintah.
