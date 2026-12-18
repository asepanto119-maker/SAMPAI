# Product Requirements Document (PRD) — SAMPAI

**Sistem Pelacakan Penyaluran Bansos dari Gudang sampai ke Tangan Warga**

| Atribut | Keterangan |
| :--- | :--- |
| **Nama Produk** | SAMPAI (Sistem Pelacakan Penyaluran Bansos) |
| **Acara / Konteks** | Makassar Hackathon 2026 (Powered by Lontara+ x DevFest Makassar 2026) |
| **Tema** | E-Governance |
| **Tim** | Rahasia Negara *(Anggota & kontak: lengkapi sebelum finalisasi)* |
| **Versi Dokumen** | v1.0 — MVP Prototype (Hackathon Scope) |
| **Sumber Acuan** | `SAMPAI Proposal Makassar Hackathon 2026.pptx` |

---

## 1. Ringkasan Eksekutif

**SAMPAI** adalah platform pelacakan penyaluran **bantuan sosial (bansos) berbentuk barang** (seperti beras dan sembako) dari gudang penyalur hingga benar-benar diterima di rumah warga penerima yang sah.

Posisi SAMPAI adalah **melengkapi (bukan menggantikan)** sistem digitalisasi bansos nasional:
- **Pemerintah (DTSEN & Dukcapil)** menetapkan *siapa yang berhak*.
- **SAMPAI** memastikan *bantuannya benar-benar sampai* secara utuh, tercatat, transparan, dan ramah bagi lansia serta penyandang disabilitas.

Solusi terdiri dari tiga antarmuka terintegrasi — **Aplikasi Web Petugas (PWA)**, **Dashboard Dinsos**, dan **Halaman Cek Status & Sanggah Warga** — yang didukung **Gemini API**, **Firebase**, dan **Google Maps Platform**. Pada tahap prototipe hackathon, integrasi instansi (Dukcapil/SPLP, DTSEN, Lontara+, Bulog/PT Pos) dijalankan menggunakan **data simulasi Kota Makassar**.

---

## 2. Latar Belakang & Masalah

### 2.1 Kondisi Nasional & Kota Makassar (Berdasarkan Proposal)
1. **Ketidaktepatan & kebocoran penyaluran**:
   - `45%` penyaluran perlindungan sosial nasional terindikasi tidak tepat sasaran *(Kemensos, Sep 2026)*.
   - `4,73 juta` KPM belum menerima bansos sembako triwulan IV 2026; realisasi baru `74,7%` *(Komisi VIII DPR RI, Nov 2026)*.
   - `76%` penerima tidak tepat sasaran ditemukan saat uji coba digitalisasi bansos di Banyuwangi *(Kemendagri, 2026)*.
2. **Celah khusus di Kota Makassar**:
   - Dinsos Makassar mengelola `473.501` data DTSEN *(2025)* dan telah memulai pendataan *door-to-door* melalui **Agen Perlinsos** *(Jul 2026)*.
   - Penyaluran bansos barang belum memiliki pencatatan digital di tiap serah terima dan tidak ada visibilitas *real-time* atas posisi paket.
   - Rawan politisasi di tingkat kelurahan (contoh kasus protes warga di Kel. Mangasa, Des 2025).
   - Beban akses bagi kelompok rentan (contoh kasus lansia harus digendong untuk mengambil bansos, Des 2025).

### 2.2 Akar Masalah yang Diselesaikan SAMPAI
- Tidak adanya jejak digital berantai (*chain of custody*) untuk setiap paket barang: siapa memegang, kapan, dan di mana.
- Keterlambatan dan anomali distribusi baru ketahuan setelah warga melapor atau viral.
- Proses rekap bukti serah terima masih manual dan menyita waktu petugas.

---

## 3. Tujuan & Indikator Keberhasilan (KPI)

| Indikator Keberhasilan | Target | Cara Mengukur di Sistem |
| :--- | :--- | :--- |
| **Kelengkapan jejak serah terima** | `100%` paket | Setiap paket dari status `KELUAR_GUDANG` hingga `DITERIMA_WARGA` memiliki log scan lengkap |
| **Kecepatan deteksi keterlambatan** | `< 24 jam` | Sistem menandai paket terlambat otomatis bila melewati batas waktu antar tahap |
| **Efisiensi pelaporan** | `0` rekap manual | Laporan penyaluran per kelurahan & periode dihasilkan otomatis dari Firestore |
| **Layanan kelompok rentan** | `100%` terdaftar | Seluruh penerima bertanda `prioritas_antar` (lansia & disabilitas) dijadwalkan antar ke rumah |

> **Catatan Nilai Ekonomi (PAD)**: SAMPAI bukan sumber Pendapatan Asli Daerah (PAD) langsung; dampak fiskalnya berupa efisiensi operasional dan pencegahan kebocoran anggaran bansos.

---

## 4. Ruang Lingkup Produk (Scope)

### 4.1 Masuk Cakupan — MVP Hackathon (`In-Scope`)
1. **Generasi & Pelacakan QR Unik Tanpa NIK**: Format kode acak per paket (contoh: `PKT-7F3K-21`) yang terikat ke data sasaran simulasi.
2. **Aplikasi Web Petugas (PWA)**:
   - Login berbasis peran (Petugas Gudang, Petugas Kelurahan, Petugas Antar / Agen Perlinsos).
   - Pemindaian QR serah terima berantai (`Gudang -> Kelurahan -> Petugas Antar`).
   - Formulir bukti terima di rumah warga: nama tersamar, simulasi verifikasi wajah, foto serah terima, koordinat GPS, stempel waktu `WITA`, dan tombol penjadwalan ulang.
3. **Dashboard Dinsos**:
   - Ringkasan KPI *real-time* (`% tersalurkan`, `paket terlambat`, `kejanggalan`).
   - Peta titik serah terima & rute (**Google Maps Platform**; cadangan Leaflet saat mode tanpa billing).
   - Panel peringatan anomali otomatis dari **Gemini API** (foto tidak valid & klaster GPS mencurigakan).
   - Daftar sanggah warga & ekspor laporan otomatis (CSV/PDF ringkas).
4. **Halaman Warga & Asisten AI (Simulasi Kanal Lontara+)**:
   - Cek status paket tanpa membuka NIK utuh.
   - Formulir sanggah jika paket tidak sampai/tidak utuh.
   - Chatbot AI (**Gemini API**) untuk cek status dan panduan sanggah dalam bahasa sehari-hari.
5. **Dataset Simulasi Makassar**: Data paket dan kelurahan di Makassar (antara lain **Kel. Mangasa**, **Kel. Tallo**, dan beberapa kelurahan lain) termasuk skenario anomali bawaan untuk demo juri.

### 4.2 Di Luar Cakupan (`Out-of-Scope` pada MVP)
- Penyaluran **bansos tunai** (tetap disalurkan melalui rekening penerima).
- Modul penetapan/seleksi kelayakan penerima bansos (wewenang DTSEN/Kemensos).
- Koneksi produksi langsung ke API resmi **Dukcapil (SPLP)**, **DTSEN Kemensos**, **Lontara+**, dan **Bulog/PT Pos** (disiapkan dalam bentuk *adapter/mock service* agar mudah disambungkan pasca-hackathon).

---

## 5. Peran Pengguna (User Roles)

| Peran | Deskripsi | Hak Akses Utama |
| :--- | :--- | :--- |
| **Petugas Gudang** | Operator gudang Bulog / penyalur logistik | Membuat/mencetak batch QR paket, scan keluar gudang ke kelurahan tujuan |
| **Petugas Kelurahan** | Staf penerima di kantor kelurahan | Scan paket masuk dari gudang, scan serah terima ke Petugas Antar / Agen Perlinsos |
| **Petugas Antar (Agen Perlinsos)** | Kurir / pendamping lapangan *door-to-door* | Melihat daftar antar (prioritas lansia/disabilitas di atas), scan terima dari kelurahan, verifikasi wajah, unggah bukti terima (foto + GPS + waktu), atau jadwalkan antar ulang |
| **Admin Dinsos / OPD** | Pengawas Dinas Sosial Kota Makassar | Akses penuh Dashboard Dinsos, peta sebaran, investigasi anomali AI, tindak lanjut sanggah warga, unduh laporan otomatis |
| **Warga Penerima** | Masyarakat penerima bansos barang | Akses publik terbatas (tanpa akun berat) untuk cek status paket, tanya chatbot AI, dan kirim laporan sanggah |

---

## 6. Alur Kerja & Siklus Status Paket

```mermaid
flowchart LR
    A["TERVALIDASI<br/>(DTSEN & QR Dibuat)"] --> B["KELUAR_GUDANG<br/>(Scan Gudang)"]
    B --> C["DI_KELURAHAN<br/>(Scan Kelurahan)"]
    C --> D["DALAM_PENGANTARAN<br/>(Scan Agen Perlinsos)"]
    D --> E{"Warga di Rumah?"}
    E -- "Ya: Verifikasi Wajah + Foto + GPS" --> F["DITERIMA_WARGA"]
    E -- "Tidak" --> G["DIJADWALKAN_ULANG"]
    G --> D
    F --> H["Audit AI Gemini"]
    H -- "Foto / GPS Janggal" --> I["TANDA_ANOMALI<br/>(Dashboard Dinsos)"]
    F -- "Warga Lapor Tidak Terima" --> J["DALAM_SANGGAH"]
```

### Definisi Status Paket
1. `TERVALIDASI`: Penerima lolos validasi sasaran (simulasi DTSEN + Dukcapil), kode QR acak (`PKT-XXXX-XX`) diterbitkan.
2. `KELUAR_GUDANG`: Petugas gudang memindai paket saat diberangkatkan ke kelurahan tujuan.
3. `DI_KELURAHAN`: Petugas kelurahan mengonfirmasi paket tiba utuh.
4. `DALAM_PENGANTARAN`: Agen Perlinsos mengambil paket untuk diantar ke rumah warga.
5. `DIJADWALKAN_ULANG`: Penerima tidak berada di rumah; kurir mencatat alasan dan memilih jadwal kunjungan berikutnya.
6. `DITERIMA_WARGA`: Penerima lolos verifikasi wajah, foto bukti terima + GPS + stempel `WITA` tersimpan.
7. Bendera Paralel *(tidak menghapus status utama)*:
   - `terlambat: true` jika melewati batas waktu tahap.
   - `anomali: true` jika AI atau aturan GPS menandai kejanggalan.
   - `sanggah_aktif: true` jika warga mengirim laporan sanggah.

---

## 7. Spesifikasi Kebutuhan Fungsional

### 7.1 Modul 1 — Aplikasi Web Petugas (PWA Mobile-First)

| ID | Fitur | Kebutuhan & Kriteria Terima (Acceptance Criteria) |
| :--- | :--- | :--- |
| **F-PET-01** | **Login Peran Petugas** | Login via Firebase Auth (email/kode petugas + PIN/kata sandi). Mode demo hackathon menyediakan tombol cepat ganti peran (*Gudang / Kelurahan / Agen Perlinsos*). |
| **F-PET-02** | **Pemindai QR Paket** | Menggunakan kamera HP untuk memindai QR (`PKT-7F3K-21`) disertai input kode manual bila kamera terkendala. QR hanya berisi ID paket acak, **bukan NIK**. |
| **F-PET-03** | **Konfirmasi Serah Terima Berantai** | Menampilkan asal dan tujuan perpindahan (contoh: `Gudang -> Kel. Mangasa`), nama petugas penyerah/penerima, serta tombol **Konfirmasi Serah Terima** yang langsung mencatat log + GPS + waktu `WITA`. |
| **F-PET-04** | **Daftar Antar & Prioritas Rentan** | Khusus Agen Perlinsos: menampilkan daftar paket yang harus diantar hari ini. Penerima bertanda **Lansia / Disabilitas** muncul paling atas dengan lencana prioritas dan tombol buka rute peta. |
| **F-PET-05** | **Bukti Terima di Rumah Warga** | Menampilkan nama penerima tersamar (contoh: `S*** (RT 03)`), ceklis **Verifikasi Wajah** (simulasi cocok/tidak cocok), unggah/ambil **Foto Serah Terima**, tangkap **Lokasi GPS** otomatis, dan tampilkan waktu `WITA` (contoh: `10.42 WITA`) sebelum tombol **Kirim Bukti Terima** aktif. |
| **F-PET-06** | **Jadwal Antar Ulang** | Jika penerima tidak di rumah, petugas memilih alasan (mis. *Rumah kosong*), mengambil foto depan rumah sebagai bukti kunjungan, dan memilih tanggal/sesi antar ulang. |
| **F-PET-07** | **Antrean Offline Ringan `[Asumsi MVP]`** | Jika sinyal lapangan terputus saat kirim bukti terima, data tersimpan sementara di perangkat (`IndexedDB`) dengan status *Menunggu Sinkron* dan dikirim otomatis saat online kembali. |

### 7.2 Modul 2 — Dashboard Dinsos (Web Desktop)

| ID | Fitur | Kebutuhan & Kriteria Terima (Acceptance Criteria) |
| :--- | :--- | :--- |
| **F-DIN-01** | **Ringkasan KPI Real-Time** | Menampilkan kartu angka utama per periode penyaluran: **Persentase Tersalurkan** (contoh: `85,6%`), **Paket Terlambat** (`37`), **Kejanggalan Terdeteksi** (`4`), dan **Progres Layanan Antar Lansia/Disabilitas**. |
| **F-DIN-02** | **Progres per Kelurahan** | Grafik/tabel perbandingan realisasi antar kelurahan di Makassar, lengkap dengan filter kecamatan, kelurahan, status, dan pencarian kode paket. |
| **F-DIN-03** | **Peta Sebaran & Rute (Google Maps)** | Menampilkan penanda titik serah terima (hijau = normal, kuning = terlambat, merah = anomali) serta tampilan klaster titik GPS mencurigakan. |
| **F-DIN-04** | **Pusat Peringatan Anomali AI** | Menampilkan kartu peringatan terstruktur, misalnya: *"12 paket ditandai 'diterima' di satu titik GPS yang sama (Kel. Tallo)"* atau *"Foto bukti terima buram/tanpa paket"*, disertai ringkasan AI (Gemini), foto bukti, dan tombol tindak lanjut (*Verifikasi Ulang / Eskalasi / Selesai*). |
| **F-DIN-05** | **Manajemen Paket Terlambat** | Daftar paket yang tertahan `> 24 jam` di satu tahap, menampilkan pemegang terakhir, lokasi, dan durasi keterlambatan. |
| **F-DIN-06** | **Kotak Masuk Sanggah Warga** | Menampilkan laporan sanggah dari Halaman Warga/Lontara+, status penanganan (*Baru / Diproses / Selesai*), serta tautan langsung ke jejak serah terima paket terkait. |
| **F-DIN-07** | **Laporan Otomatis (Nol Rekap Manual)** | Tombol **Unduh Laporan** (format CSV/PDF siap cetak) berisi rekap penyaluran per kelurahan, daftar anomali, dan ringkasan eksekutif otomatis buatan Gemini API. |

### 7.3 Modul 3 — Halaman Warga & Asisten AI (Simulasi Kanal Lontara+)

| ID | Fitur | Kebutuhan & Kriteria Terima (Acceptance Criteria) |
| :--- | :--- | :--- |
| **F-WRG-01** | **Cek Status Paket Aman Privasi** | Warga memasukkan **Kode Paket** (`PKT-xxxx`) atau kombinasi verifikasi ringan *(4 digit terakhir NIK + Kelurahan `[Asumsi MVP]`)* untuk melihat lini masa posisi paket tanpa menampilkan NIK utuh atau alamat detail. |
| **F-WRG-02** | **Formulir Sanggah Warga** | Warga dapat melapor jika status tertulis *"Diterima"* padahal belum menerima, paket tidak utuh, atau ada dugaan penyimpangan. Tersedia pilihan kategori, uraian singkat, dan unggah foto opsional, lalu menghasilkan nomor tiket sanggah. |
| **F-WRG-03** | **Chatbot Cek Status (Gemini API)** | Asisten chat berbahasa Indonesia (dan memahami istilah lokal sehari-hari) untuk membantu warga mengecek status paket, menjelaskan jadwal antar ulang, dan memandu cara mengajukan sanggah. |

### 7.4 Modul 4 — Lapisan AI (Gemini API) & Otomasi Backend

| ID | Kemampuan AI / Otomasi | Mekanisme Kerja |
| :--- | :--- | :--- |
| **F-AI-01** | **Pemeriksaan Foto Bukti Terima** | Saat bukti terima masuk, Cloud Function memanggil **Gemini API (multimodal)** untuk mengecek apakah foto jelas, tidak gelap/kosong, dan menunjukkan serah terima paket. Jika meragukan, sistem menandai `anomali_foto`. |
| **F-AI-02** | **Deteksi & Ringkasan Kejanggalan** | Aturan geospasial + Gemini API mendeteksi pola mencurigakan (contoh: banyak paket diselesaikan di koordinat GPS yang sama, jarak GPS terlalu jauh dari titik kelurahan/rumah, atau lonjakan penyelesaian tidak wajar dalam beberapa menit) lalu menyusun ringkasan 1–2 kalimat yang mudah dibaca pejabat Dinsos. |
| **F-AI-03** | **Chatbot Warga Kontekstual** | Menggunakan *function calling* terbatas ke Firestore untuk membaca status paket (dengan data tersamar) dan menjawab pertanyaan warga tanpa pernah membocorkan data penerima lain. |

---

## 8. Arsitektur Teknis & Model Data

### 8.1 Tumpukan Teknologi (Sesuai Slide 6)
- **Frontend**: Web App + PWA responsif (React / Next.js + Tailwind CSS) dengan satu basis kode untuk tampilan Mobile (Petugas & Warga) dan Desktop (Dashboard Dinsos).
- **Backend & Database**: **Firebase** (`Firebase Auth`, `Cloud Firestore`, `Cloud Functions`, `Firebase Storage` untuk foto bukti, `Firebase Hosting`).
- **AI**: **Google Gemini API** (validasi foto, ringkasan anomali, chatbot warga).
- **Peta**: **Google Maps Platform** (`Maps JavaScript API` untuk peta sebaran/anomali, `Routes API` untuk rute antar; fallback opsional Leaflet jika *billing* belum aktif saat pengembangan awal).
- **Development Platform**: **Antigravity** untuk percepatan prototipe.

### 8.2 Skema Koleksi Utama Firestore (Ringkas)

```text
packages/{packageId}                  # contoh ID: PKT-7F3K-21
  ├── period: "2026-Q4"
  ├── item_type: "Beras 10kg + Sembako"
  ├── kelurahan: "Mangasa"
  ├── rt_rw: "RT 03 / RW 02"
  ├── recipient_masked_name: "S*** (RT 03)"
  ├── recipient_ref_hash: "<hash>"    # bukan NIK mentah
  ├── priority_home_delivery: true    # lansia / disabilitas
  ├── status: "DALAM_PENGANTARAN"
  ├── current_holder_uid: "uid_agen_01"
  ├── is_delayed: false
  ├── has_anomaly: false
  ├── last_updated_at: Timestamp
  └── delivery_proof: { photo_url, lat, lng, face_verified, timestamp_wita, ai_check_status }

handover_logs/{logId}                 # bersifat append-only (jejak audit)
  ├── package_id: "PKT-7F3K-21"
  ├── from_stage: "GUDANG"
  ├── to_stage: "KELURAHAN"
  ├── actor_uid: "uid_petugas_01"
  ├── actor_role: "petugas_kelurahan"
  ├── lat, lng, timestamp_wita

anomalies/{anomalyId}
  ├── type: "GPS_CLUSTER" | "PHOTO_INVALID" | "RAPID_COMPLETION"
  ├── kelurahan: "Tallo"
  ├── affected_package_ids: [...]
  ├── severity: "HIGH" | "MEDIUM"
  ├── ai_summary: "12 paket ditandai diterima di satu titik GPS yang sama (Kel. Tallo)"
  ├── status: "OPEN" | "INVESTIGATING" | "RESOLVED"
  └── created_at: Timestamp

disputes/{ticketId}                   # sanggah warga
  ├── package_id: "PKT-7F3K-21"
  ├── category: "BELUM_DITERIMA" | "TIDAK_UTUH" | "LAINNYA"
  ├── description: "..."
  ├── photo_url: "..."
  ├── status: "BARU" | "DIPROSES" | "SELESAI"
  └── created_at: Timestamp
```

### 8.3 Peta Integrasi Sistem Eksternal (4 Sistem)

| Sistem Eksternal | Peran di Produksi | Implementasi di Prototipe Hackathon |
| :--- | :--- | :--- |
| **Dukcapil (via SPLP)** | Verifikasi biometrik wajah penerima | Simulasi verifikasi wajah dengan skor kecocokan & status *Terverifikasi* |
| **DTSEN / Kemensos** | Sumber daftar penerima sah per periode | Seed data simulasi KPM Makassar lengkap dengan bendera lansia/disabilitas |
| **Lontara+** | Kanal warga Makassar untuk cek status & sanggah | Halaman web warga bertema terhubung dengan Lontara+ (*embedded-ready*) |
| **Bulog / PT Pos** | Data stok gudang & jadwal pengiriman | Data simulasi batch gudang & jadwal drop kelurahan |

---

## 9. Keamanan, Privasi Data & Kebutuhan Non-Fungsional

1. **Kepatuhan UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)**:
   - NIK **dilarang** ditanam di dalam QR Code maupun dikirim sebagai teks terbuka ke browser warga.
   - Nama penerima di antarmuka petugas dan warga disamarkan (`S*** (RT 03)`).
   - Akses foto bukti terima dibatasi oleh aturan keamanan *role-based* (hanya Dinsos/OPD berwenang).
2. **Integritas Jejak Audit (*Tamper-Evident*)**:
   - Dokumen `handover_logs` hanya bisa ditambah (*append-only*), tidak bisa dihapus atau diubah oleh petugas lapangan.
3. **Kinerja & Aksesibilitas Lapangan**:
   - PWA ringan, dapat dipakai di HP kelas menengah dengan ukuran tombol minimal `48px` untuk penggunaan satu tangan di lapangan.
   - Zona waktu baku seluruh log menggunakan **WITA (`UTC+8`)**.
4. **Keterbukaan Mode Simulasi**:
   - Dashboard dan halaman demo menampilkan penanda halus `Data Simulasi` agar juri langsung memahami batas prototipe secara transparan.

---

## 10. Keputusan Desain Bawaan untuk MVP (`[Asumsi MVP]`)

Lima hal berikut belum dirinci di slide proposal dan ditetapkan dengan nilai bawaan agar pengembangan bisa langsung berjalan (mudah disesuaikan bila tim menghendaki angka lain):

| Topik | Nilai Default MVP | Catatan |
| :--- | :--- | :--- |
| **Definisi paket terlambat** | `> 24 jam` tertahan di satu tahap setelah `KELUAR_GUDANG` | Menyelaraskan target `< 24 jam` di Slide 8 |
| **Batas antar ulang** | Maksimal `2x` percobaan antar ulang; setelah itu ditandai untuk verifikasi kelurahan/Dinsos | Bisa ditambah opsi perwakilan anggota satu KK pada versi pasca-hackathon |
| **Ambang batas anomali GPS** | `>= 5` paket ditandai diterima dalam radius `15 meter` yang sama dalam `60 menit` (kecuali titik posko resmi) | Langsung menangkap skenario demo *"12 paket di 1 titik GPS di Kel. Tallo"* |
| **Kunci cek status warga** | Input **Kode Paket** (`PKT-xxxx`) atau **4 digit terakhir NIK + Kelurahan** | Menjaga privasi UU PDP tanpa memaksa warga bikin akun rumit |
| **Penanganan sinyal lemah** | Antrean lokal di browser + tombol *Sinkronkan Sekarang* | Menjaga petugas lapangan tetap bisa mencatat bukti di gang sempit |

---

## 11. Skenario Demo Hackathon (Alur 3 Menit untuk Juri)

1. **Gudang -> Kelurahan (`PWA Petugas`)**: Scan `PKT-7F3K-21` dan konfirmasi serah terima `Gudang -> Kel. Mangasa`.
2. **Antar ke Rumah Lansia (`Agen Perlinsos`)**: Buka daftar prioritas, pilih penerima `S*** (RT 03)`, jalankan simulasi verifikasi wajah, ambil foto + GPS + `WITA`, lalu kirim bukti terima.
3. **Deteksi Anomali Real-Time (`Dashboard Dinsos`)**: Tunjukkan angka `85,6%` tersalurkan naik secara langsung, lalu klik peringatan merah di peta: *"12 paket diterima di satu titik GPS yang sama (Kel. Tallo)"* lengkap dengan ringkasan Gemini AI.
4. **Transparansi Warga (`Halaman Warga + Chatbot AI`)**: Cek status `PKT-7F3K-21` lewat chatbot Gemini dan tunjukkan simulasi tombol **Ajukan Sanggah**.

---

## 12. Identitas Visual (Mengacu Langsung ke Proposal)

| Peran Warna | Kode Hex | Penggunaan |
| :--- | :--- | :--- |
| **Biru Tua Otoritatif (Navy)** | `#0B1D51` | Header utama, sidebar Dashboard Dinsos, aksen resmi pemerintahan |
| **Biru Utama (Civic Blue)** | `#1E5BEF` | Tombol aksi utama (CTA), tautan aktif, sorotan QR scanner |
| **Teks Utama (Slate Dark)** | `#1B2440` | Judul dan teks isi utama agar kontras tinggi |
| **Teks Sekunder (Muted Slate)** | `#5B6683` | Label, keterangan waktu, teks pendukung |
| **Latar Halaman (Soft Ice)** | `#F4F7FF` | Latar aplikasi agar bersih dan nyaman dibaca di luar ruangan |
| **Permukaan Kartu (Putih)** | `#FFFFFF` | Kartu KPI, formulir, daftar paket |
| **Aksen Muda (Ice Blue Tint)** | `#DCE7FF` | Latar lencana info, tab aktif, chip filter |
| **Sukses (Emerald)** | `#1FA971` | Status *Diterima Warga*, *Verifikasi Wajah Cocok*, progres sehat |
| **Peringatan (Amber)** | `#FFC233` | Status *Terlambat* (`> 24 jam`), *Dijadwalkan Ulang*, lencana prioritas |
| **Bahaya / Anomali (Alert Red)** | `#E8453C` (latar `#FDECEA`) | Peringatan anomali GPS/AI, status *Dalam Sanggah* |
