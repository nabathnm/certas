# Audit dan status PRD

Tanggal: 25 Desember 2026.

## Masalah pada versi lama

| Masalah | Dampak | Status |
|---|---|---|
| Foto disimpan dengan nama dari kamera (`IMG_0001.JPG`) di satu folder | Foto lama tertimpa saat penomoran kamera direset. Ini sudah terjadi pada IMG_0001 sampai IMG_0016 | Diperbaiki: folder per sesi dan nama unik |
| Tombol "Cetak Foto" hanya kembali ke layar awal | Tidak ada yang tercetak | Diperbaiki |
| Server menerima koneksi dari seluruh jaringan tanpa pembatasan | Siapa pun di Wi-Fi yang sama bisa melihat foto dan memicu kamera | Diperbaiki: hanya komputer lokal |
| Live view kedua dianggap "tidak didukung" lalu memicu pemulihan kamera berulang | Preview bisa putus-nyambung | Diperbaiki: satu aliran dibagi ke semua penonton |
| Addon kamera hanya bisa dimuat dari folder `backend` | Gagal bila dijalankan dari tempat lain | Diperbaiki: DLL berada di samping addon |
| Posisi foto di kode tidak cocok dengan lubang frame | Foto tertutup bingkai | Diperbaiki: slot disimpan per frame |
| Berkas RAW dikirim ke layar sebagai foto | Gambar kosong | Diperbaiki: hanya JPEG, dengan pesan jelas |
| Timer habis langsung melompat ke hasil walau slot kosong | Tidak sesuai PRD | Diperbaiki |
| Huruf diambil dari Google Fonts | Tampilan berubah saat offline | Diperbaiki: huruf lokal |
| Foto orang dan `node_modules` ikut di-commit | Privasi, dan repo membesar | Dicegah lewat `.gitignore`. **Riwayat Git lama masih memuatnya** |

## Status PRD

| Fitur | Status |
|---|---|
| 1. Onboarding dan pilih frame | Selesai. Pembayaran di luar aplikasi, langsung ke pilih frame |
| 2. Sesi foto | Selesai. Diuji dengan kamera simulasi |
| 3. Filter | Selesai. Pratinjau dan berkas cetak berasal dari gambar yang sama |
| 4. Cetak | Selesai. 1 lembar per sesi. Ukuran 4x6 inci diuji lewat printer PDF, belum pada printer foto |
| 5. Upload dan QR | Selesai. Belum diuji pada akun Google sungguhan |
| 6. Hapus otomatis 14 hari | Selesai |
| 7. Kelola frame | Selesai |
| 8. Verifikasi bayar | Tidak ada layar di aplikasi. Operator mengecek pembayaran di luar aplikasi |

## Perilaku yang ditambahkan karena PRD atau Figma belum mengaturnya

- PIN dibuat saat pertama kali dipakai. Salah 5 kali mengunci selama 30 detik.
- Tombol jendela (kecilkan, layar penuh, tutup) meminta PIN.
- Foto yang sedang ditinjau ketika waktu habis otomatis dipakai.
- Layar "Waktu habis" lanjut sendiri setelah 10 detik.
- "Masih di sana?" muncul setelah 60 detik diam; 30 detik tanpa jawaban memanggil operator.
- Menu admin punya "QR sesi" untuk memberi QR yang menyusul.
- Folder Drive berisi hasil 4R dan foto asli yang dipakai, tanpa filter.

## Perlu keputusan

1. Repositori memuat Canon EDSDK. Periksa apakah perjanjian lisensi Canon mengizinkannya dibagikan.
2. Folder `reference/` adalah proyek lain berlisensi GPL-3.0. Kodenya tidak dipakai di sini dan tidak ikut Git.
3. Pembuatan installer Windows belum dikerjakan.
