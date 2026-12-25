# Uji perangkat keras

Kerjakan ketika kamera dan printer tersedia. Kode kamera C++ dan binernya tidak diubah dari versi yang pernah berhasil dengan Canon EOS 1300D, tetapi kode yang memanggilnya baru.

## Persiapan kamera

- Kualitas gambar: JPEG, bukan RAW saja.
- Auto power off: Disable.
- Tutup EOS Utility.

## Kamera

1. `npm run camera:check`. Semua langkah harus berhasil dan dua foto berbeda tersimpan di `data/uji-kamera`.
2. `npm start`, lalu selesaikan satu sesi 6 foto.
3. Cabut kabel USB di tengah sesi. Layar "Kamera terputus" harus muncul sekitar 5 detik kemudian dan timer berhenti.
4. Pasang lagi. Sesi harus berlanjut tanpa kehilangan foto.
5. Tutup lensa dan ambil foto. Pesan gagal fokus harus muncul, lalu kamera tetap bisa dipakai.

## Printer

1. Isi `PRINTER_NAME` di `.env`, dan atur kertas 4x6 tanpa tepi di preferensi printer Windows.
2. Cetak satu sesi. Periksa tepi dan warna terhadap pratinjau.
3. Kosongkan kertas lalu cetak. Layar "Cetak gagal" harus muncul.
4. Isi kertas, lalu cetak ulang dengan PIN. Hanya satu lembar yang boleh keluar.
