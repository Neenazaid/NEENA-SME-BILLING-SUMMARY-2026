# Billing Tracker 2026

Aplikasi web untuk mengurus, menjejak, dan menyemak rekod bil kempen media, pecahan kos produksi, serta status penghantaran dokumen sepanjang tahun 2026 dalam satu paparan yang kemas dan pantas.

## Pautan Aplikasi

Buka dan cuba aplikasi terus melalui pautan di bawah:

**[Buka Billing Tracker 2026](https://ais-pre-74cjyo2jub6xz3dh66s5oe-482459596109.asia-east1.run.app)**

---

## Apa Yang Aplikasi Ini Boleh Buat?

- **Pantau Ringkasan Bulanan & Tahunan:** Lihat jumlah pelaburan, kos airtime/media, kos produksi, dan peratusan rekod yang telah dihantar (`Dah Submit`) untuk setiap bulan (`Jan 2026` – `Dis 2026`) atau keseluruhan tahun.
- **Cari & Tapis Rekod Dengan Pantas:** Cari mengikut nama klien, kempen, eksekutif sales, vendor, atau nombor kerja (`Job No`), serta tapis mengikut status penghantaran dan vendor.
- **Semak Perincian Kos Produksi:** Klik mana-mana baris kempen untuk membuka panel sisi yang memaparkan pecahan kos produksi item demi item, catatan, dan maklumat penghantaran.
- **Tukar Status & Kemaskini Nota Serta-Merta:** Tukar status antara `Dah Submit` dan `Belum Submit` atau kemaskini nota terus dari panel perincian tanpa perlu membuka borang penuh.
- **Tambah & Sunting Rekod Baharu:** Masukkan rekod bil baharu dengan senarai item kos produksi yang dikira jumlahnya secara automatik.
- **Rujukan Google Drive & Pratonton PDF:** Simpan pautan folder induk Google Drive, semak senarai dokumen sokongan, serta buka atau cetak paparan ringkasan justifikasi bil dalam format sedia PDF.
- **Eksport ke CSV:** Muat turun senarai rekod yang sedang ditapis sebagai fail `.csv` untuk kegunaan laporan atau Excel.

---

## Cara Menggunakan Aplikasi

1. **Pilih Bulan:** Klik tab bulan di bahagian atas (contohnya `Jan 2026` atau `Semua 2026`) untuk melihat rekod berkaitan.
2. **Lihat Perincian:** Klik mana-mana rekod di dalam jadual untuk membuka panel perincian di sebelah kanan.
3. **Tambah Rekod Baharu:** Klik butang **`+ Tambah Rekod`** di penjuru kanan atas, isi maklumat kempen dan pecahan kos produksi, kemudian klik **Simpan Rekod**.
4. **Akses Fail Drive:** Klik **`Folder BILLING SUMMARY (Drive)`** di bar atas untuk menyimpan pautan folder utama Google Drive anda dan menyemak semua dokumen bil.

> **Nota Simpanan Data:** Semua rekod yang ditambah atau dikemas kini akan disimpan secara automatik dalam pelayar web anda (`localStorage`). Jika anda ingin kembali kepada data contoh asal, klik butang **Pulihkan Data Contoh** di bahagian bawah jadual.

---

## Menjalankan Projek Secara Tempatan (Untuk Pembangun)

Jika anda ingin menjalankan projek ini di komputer sendiri:

```bash
# 1. Muat turun kebergantungan projek
npm install

# 2. Jalankan pelayan pembangunan
npm run dev
```

Kemudian buka `http://localhost:3000` di pelayar web anda.

### Teknologi Digunakan

- React + TypeScript
- Vite
- Tailwind CSS
- Lucide Icons
