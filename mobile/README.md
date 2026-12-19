# SAMPAI Petugas (Mobile App)

Aplikasi mobile React Native (Expo) terpisah untuk **Petugas Lapangan** (Agen Perlinsos, Petugas Kelurahan, dan Petugas Gudang). Warga dan Admin Dinsos tetap memakai aplikasi web SAMPAI di folder root.

## Fitur Utama

- **Login & Sesi Aman**: Autentikasi Bearer token ke `/api/auth/login` (disimpan dengan `expo-secure-store`) dan alamat server bisa diubah langsung di halaman login.
- **Scan QR Real-Time**: Kamera native (`expo-camera`) dengan senter + input manual kode `PKT-XXXX-XX`, terhubung ke aturan rantai serah terima (`/api/paket/aksi`).
- **Rute Real-Time**: Pemantauan GPS langsung (`expo-location`), perhitungan jarak otomatis ke tiap rumah penerima, pengurutan terdekat, geser urutan manual, dan tombol buka Google Maps / Apple Maps.
- **Bukti Terima**: Validasi jarak GPS real-time maksimal `100 m` dari rumah penerima, langkah verifikasi wajah, foto kamera native (`expo-image-picker`), serta pemeriksaan foto otomatis (`/api/paket/cek-foto`).
- **Jadwalkan Ulang & Antrean Offline**: Foto depan rumah, pilihan tanggal + sesi kunjungan, dan penyimpanan antrean otomatis di perangkat saat sinyal putus.

## Cara Menjalankan

1. Pastikan server web SAMPAI dan MySQL aktif di folder root (port `3005`, agar bisa diakses dari HP di Wi-Fi yang sama jalankan dengan host `0.0.0.0`, misalnya `npx next dev -H 0.0.0.0 -p 3005`).
2. Masuk ke folder `mobile/` dan jalankan Expo:

```bash
cd mobile
npm start
```

3. Buka aplikasi **Expo Go** di HP Android/iOS (pada jaringan Wi-Fi yang sama), lalu pindai QR yang muncul di terminal.
4. Di layar login aplikasi, ketuk baris **Server** jika perlu mengganti alamat ke IP lokal komputer Anda (misalnya `http://192.168.1.11:3005`) lalu tekan **Uji koneksi server**.
