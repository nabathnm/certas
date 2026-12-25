# Menghubungkan Google Drive

Pakai akun Google milik penyelenggara. Foto memakai kuota akun ini.

1. Di [Google Cloud Console](https://console.cloud.google.com), buat project lalu aktifkan **Google Drive API**.
2. Atur layar persetujuan OAuth, lalu ubah status penerbitannya menjadi **In production**. Pada status Testing, izin kedaluwarsa setelah 7 hari dan unggahan berhenti.
3. Buat kredensial **OAuth client ID** dengan jenis **Desktop app**.
4. Salin `.env.example` menjadi `.env`, lalu isi `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`.
5. Jalankan `npm run drive:login`, buka alamat yang muncul, dan izinkan akses.
6. Salin `GOOGLE_REFRESH_TOKEN` yang ditampilkan ke `.env`, dan ubah `CLOUD_DRIVER=google-drive`.
7. Jalankan aplikasi dalam keadaan online sekali sebelum acara, supaya folder cadangan untuk keadaan offline terbentuk.

Aplikasi hanya bisa mengakses berkas yang dibuatnya sendiri. Jangan membagikan `.env`.

`GOOGLE_PARENT_FOLDER_ID` boleh dikosongkan. Folder yang dibuat manual di Drive biasanya tidak terlihat oleh aplikasi karena batas izin tersebut.
