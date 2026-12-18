---
name: "SAMPAI Civic-Tech Design System"
description: "Arah desain SAMPAI (Sistem Pelacakan Penyaluran Bansos), Kota Makassar. Diturunkan dari design system Stitch (design/stitch/sampai_design_system.md) dan PRD §12."
---

# DESIGN.md · SAMPAI

Dial: ENERGY 1 / RHYTHM 2 / MOTION 1

Design Read: aplikasi layanan publik (PWA petugas lapangan, dashboard pengawasan Dinsos, halaman cek status warga) untuk petugas & warga Makassar, bahasa visual civic yang datar dan berkontras tinggi, dial ENERGY 1 / RHYTHM 2 / MOTION 1.

## Identitas

- **Karakter:** resmi, tenang, bisa dipercaya, terbaca di bawah terik matahari. Bukan produk teknologi yang "ramai"; ini alat kerja pemerintahan.
- **Motif identitas:** *jejak serah terima berantai*: rangkaian tahap `Gudang → Kelurahan → Petugas Antar → Warga` yang selalu digambar dengan cara yang sama (garis vertikal tipis, titik per tahap, kode paket monospace, stempel waktu WITA). Muncul di layar scan petugas, investigasi anomali, sanggah, dan cek status warga.
- **Aksen tunggal:** Civic Blue `#1E5BEF` hanya untuk aksi utama di tiap layar (satu tombol utama per layar) dan penanda posisi aktif. Warna status (hijau/amber/merah) bukan aksen, melainkan informasi.
- **Fokus per layar:** petugas = tombol aksi berikutnya; dashboard = peringatan yang perlu ditindaklanjuti; warga = posisi paket saat ini.

## Warna

Navy (`#0B1D51`) untuk header dan sidebar, Civic Blue (`#1E5BEF`) untuk aksi utama. Kanvas Soft Ice (`#F4F7FF`), kartu putih dengan garis 1px Ice Border (`#DCE7FF`). Warna status murni fungsional.

```yaml
colors:
  primary: "#1E5BEF"
  primary-strong: "#1747C4"   # hover/pressed tombol utama
  on-primary: "#FFFFFF"
  primary-soft: "#DCE7FF"
  on-primary-soft: "#0B1D51"
  navy: "#0B1D51"
  on-navy: "#FFFFFF"
  navy-muted: "#1D2D61"
  on-navy-muted: "#C9D4F5"
  background: "#F4F7FF"
  on-background: "#1B2440"
  surface: "#FFFFFF"
  on-surface: "#1B2440"
  on-surface-muted: "#4F5A78"  # digelapkan dari #5B6683 agar ≥ 4.5:1 juga di atas #F4F7FF/#DCE7FF
  border: "#DCE7FF"
  border-strong: "#5B6683"
  success: "#19875B"
  success-soft: "#E6F7F0"
  on-success-soft: "#005233"
  warning: "#FFC233"            # HANYA latar, tidak pernah warna teks
  on-warning: "#261900"
  warning-soft: "#FFEFD6"
  on-warning-soft: "#5C4200"
  danger: "#D64037"
  danger-strong: "#B7211E"
  on-danger-strong: "#FFFFFF"
  danger-soft: "#FDECEA"
  on-danger-soft: "#93000A"
```

## Tipografi

- **Plus Jakarta Sans**: judul & angka KPI. Alasan: geometris dan tegas, memberi suara "resmi tapi ramah", dan dirancang oleh foundry Indonesia (cocok untuk layanan publik Indonesia).
- **Inter**: teks isi, label, tabel. Alasan: keterbacaan tinggi di ukuran kecil dan layar HP kelas menengah, dengan angka `tabular-nums`.
- **JetBrains Mono**: hanya untuk kode paket (`PKT-7F3K-21`), koordinat GPS, dan stempel WITA. Alasan: membedakan data yang harus dicocokkan karakter-per-karakter (bukan estetika "terminal"). Tidak pernah dipakai untuk judul.

```yaml
typography:
  display-lg: { fontFamily: "Plus Jakarta Sans", fontSize: 36px, fontWeight: 700, lineHeight: 44px, letterSpacing: -0.5px }
  display-lg-mobile: { fontFamily: "Plus Jakarta Sans", fontSize: 28px, fontWeight: 700, lineHeight: 36px, letterSpacing: -0.25px }
  headline-lg: { fontFamily: "Plus Jakarta Sans", fontSize: 24px, fontWeight: 700, lineHeight: 32px, letterSpacing: -0.25px }
  headline-md: { fontFamily: "Plus Jakarta Sans", fontSize: 20px, fontWeight: 700, lineHeight: 28px, letterSpacing: -0.15px }
  title-md: { fontFamily: "Plus Jakarta Sans", fontSize: 16px, fontWeight: 600, lineHeight: 24px }
  body-lg: { fontFamily: "Inter", fontSize: 16px, fontWeight: 400, lineHeight: 24px }
  body-md: { fontFamily: "Inter", fontSize: 14px, fontWeight: 400, lineHeight: 20px }
  label-lg: { fontFamily: "Inter", fontSize: 14px, fontWeight: 600, lineHeight: 20px }
  label-sm: { fontFamily: "Inter", fontSize: 12px, fontWeight: 600, lineHeight: 16px, letterSpacing: 0.1px }
  mono-lg: { fontFamily: "JetBrains Mono", fontSize: 20px, fontWeight: 700, lineHeight: 28px }
  mono-md: { fontFamily: "JetBrains Mono", fontSize: 14px, fontWeight: 600, lineHeight: 20px }
  mono-sm: { fontFamily: "JetBrains Mono", fontSize: 12px, fontWeight: 500, lineHeight: 16px }
```

## Tata letak & jarak

- **Mobile (petugas & warga):** satu kolom, lebar acuan 390px, padding halaman 16px, jarak antarblok 12–16px. Tombol aksi petugas 56px, target sentuh lain minimal 48px.
- **Desktop (Dinsos):** sidebar navy 240px (bisa diciutkan, jadi sheet di layar sempit), area kerja padding 24px, grid gap 16–20px, acuan 1280px+.
- **RHYTHM 2:** layar konsisten, tetapi tiap layar punya satu blok utama yang lebih besar/berbeda (mis. peringatan anomali melebar penuh di atas dashboard, tombol konfirmasi menempel di bawah layar petugas).

```yaml
spacing: { xs: 4px, sm: 8px, md: 12px, lg: 16px, xl: 24px, 2xl: 32px, 3xl: 48px }
```

## Elevasi

Garis 1px, bukan bayangan. Kartu datar di atas kanvas. Satu-satunya bayangan: bottom sheet/dialog (alasan: menandai lapisan yang menutupi konten dan harus ditutup dulu). Tanpa `backdrop-blur`, tanpa gradient, tanpa glow.

## Bentuk

```yaml
rounded: { sm: 6px, DEFAULT: 8px, md: 12px, lg: 16px, xl: 20px, full: 9999px }
```

8px tombol & input, 12px kartu & banner, 16px bottom sheet. Pill (`full`) **hanya** untuk lencana status nyata dan chip filter.

## Gerak (MOTION 1)

- Respons tekan/toggle 100ms ease-out; sheet & panel masuk 200ms `cubic-bezier(0.2, 0, 0, 1)`.
- Tidak ada animasi berulang. Anomali baru ditandai warna + label + pengumuman `aria-live`, bukan denyut.
- Semua transisi mati di bawah `prefers-reduced-motion: reduce`.

## Bahasa & konten

- 100% Bahasa Indonesia. Nada jelas, lugas, hormat.
- Tanpa em dash pada teks UI; pakai titik, koma, titik dua, atau tanda kurung.
- Kata yang tidak dipakai: lihat `CLAUDE.md` (dicek `npm run check:kata`).
- Format: `85,6%`, `1.712`, `10.42 WITA`, kode paket monospace.
- Privasi: tidak pernah menampilkan NIK; nama selalu tersamar `S*** (RT 03)`; catatan kepercayaan "QR tanpa NIK".
- Semua angka berasal dari data (simulasi atau Firestore) dan halaman yang memakai data simulasi menampilkan penanda "Data simulasi".

## Ikon

Material Symbols Outlined (dari desain Stitch), dipilih per makna: `qr_code_scanner` scan, `local_shipping` pengantaran, `location_on` GPS, `schedule` terlambat, `report` sanggah, `policy` analisis anomali. Tidak memakai ikon sparkle/robot untuk fitur AI; fitur AI diberi label teks "Analisis Gemini".

## Penyesuaian dari desain Stitch (antislop)

| Stitch | Diubah menjadi | Aturan |
| :-- | :-- | :-- |
| Ikon `auto_awesome` untuk deteksi AI | ikon `policy` + label "Analisis Gemini" | R-04 |
| Klaster anomali berdenyut terus | warna + label, tanpa loop | R-19 |
| Gambar placeholder `lh3.googleusercontent.com` | logo lokal & foto contoh lokal berukuran tetap | R-23, R-40 |
| Teks keterlambatan versi Stitch (memakai kata terlarang) | "Lebih dari 24 jam di satu tahap" | aturan kata project |
| Judul dengan em dash pada tab Stitch | "Petugas · Beranda" | R-02 |
| Angka KPI ditulis di HTML | dihitung dari data | R-17, R-38 |
