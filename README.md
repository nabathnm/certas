# Certamen

Photobooth desktop self-service: pilih frame, 6 foto dalam 5 menit, pilih filter, cetak 4R, unduh lewat QR.

## Menjalankan

Perlu Node.js 24 dan Windows (untuk kamera Canon dan printer).

```bash
npm install
npm run start:sim   # aplikasi desktop dengan webcam laptop, printer dan cloud tiruan
npm start           # aplikasi desktop dengan perangkat asli
npm run dev:sim     # pengembangan di browser: http://localhost:5173
```

Mode simulasi (`:sim`) memakai webcam laptop. Izinkan akses kamera bila browser memintanya. Tanpa webcam, isi `SIMULATOR_CAMERA=simulator` di `.env` untuk memakai foto contoh.

Pengaturan perangkat ada di `.env`; salin dari `.env.example`. PIN operator dibuat saat tombol **admin** pertama kali ditekan. Lupa PIN: tutup aplikasi, hapus `data/admin.json` (mode simulasi: `data/simulasi/admin.json`), lalu buat PIN baru.

| Perintah | Guna |
|---|---|
| `npm test` | Tes aturan sesi, kamera, unggah, PIN, dan API |
| `npm run typecheck` / `npm run lint` | Pemeriksaan kode |
| `npm run camera:check` | Uji kamera Canon tanpa membuka aplikasi |
| `npm run drive:login` | Menghubungkan Google Drive ([panduan](docs/GOOGLE-DRIVE.md)) |

## Struktur

```
apps/
  desktop/    Cangkang Electron: jendela layar penuh, menjalankan server
  kiosk/      Antarmuka React
    src/features/session/   Alur pengunjung (aturan sesi: photo-machine.ts)
    src/features/admin/     Kelola frame dan QR sesi
    src/ui/                 Komponen desain dari Figma
  server/     API lokal, hanya bisa diakses dari komputer ini
    src/camera|printing|cloud/   Driver perangkat: asli dan simulator
    src/sessions|frames|admin/   Aturan bisnis dan penyimpanan
packages/shared/   Tipe, konstanta, dan aturan yang dipakai kiosk dan server
native/
  canon-addon/     Addon C++ untuk EDSDK; biner siap pakai di prebuilt/
  edsdk/           Canon EDSDK
data/              Foto, PIN, antrean unggah. Tidak masuk Git
```

Menambah merek kamera, cara cetak, atau layanan cloud: buat kelas baru yang memenuhi `CameraDriver`, `Printer`, atau `CloudDriver`, lalu daftarkan di `apps/server/src/main.ts`.

## Dokumen

- [Hasil audit dan status PRD](docs/AUDIT.md)
- [Uji perangkat keras](docs/UJI-PERANGKAT.md)
- [Menghubungkan Google Drive](docs/GOOGLE-DRIVE.md)
