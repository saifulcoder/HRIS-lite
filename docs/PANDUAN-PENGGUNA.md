# Panduan Pengguna HRIS Lite

Panduan singkat pengoperasian **HRIS Lite** untuk dua peran: **Pemilik** dan **Pegawai**.

---

## 1. Masuk ke Aplikasi

1. Buka alamat aplikasi HRIS Lite di browser HP atau laptop.
2. Klik **Masuk dengan Google**.
3. Pilih akun Google yang sudah didaftarkan oleh Pemilik pada menu **Data Pegawai** dan berstatus **Aktif**.
   - Jika muncul pesan *email belum terdaftar* atau *akun nonaktif*, hubungi Pemilik.

![Halaman Login HRIS Lite](screenshots/01-login.png)

### Memasang sebagai Aplikasi di HP (PWA)

- **Android (Chrome):** Buka aplikasi → tekan menu titik tiga (`⋮`) → pilih **Tambahkan ke layar utama / Install app**.
- **iOS (Safari):** Buka aplikasi → tekan ikon **Bagikan** (`Share`) → pilih **Add to Home Screen**.

> **Catatan offline:** Tampilan tetap bisa dibuka tanpa internet, tetapi tombol **Absen Masuk/Pulang** hanya aktif saat terhubung agar waktu absen selalu memakai **jam server (WIB)**.

---

## 2. Panduan Pegawai

### A. Absen Masuk & Pulang (GPS)

![Beranda Mobile PWA](screenshots/03-beranda-mobile.png)

1. Pada halaman **Beranda**, pastikan status koneksi **Online**.
2. Opsional: isi kolom **Keterangan** (misalnya: *kunjungan klien* atau *tugas luar*).
3. Tekan **Absen Masuk** (atau **Absen Pulang** saat selesai bekerja).
4. Izinkan akses lokasi (**GPS**) ketika browser meminta.
5. Sistem mencatat waktu server WIB dan menghitung jarak dari titik kantor:
   - **Dalam Radius:** berwarna hijau (`Dalam Radius (XX m)`).
   - **Luar Radius:** tetap **diterima**, ditandai badge kuning (`Luar Radius (XXX m)`) agar Pemilik dapat meninjau di rekap.

### B. Pengajuan Izin, Sakit, Cuti, Koreksi & Lembur

Buka menu **Pengajuan**, lalu pilih tab yang sesuai:

![Halaman Pengajuan](screenshots/04-pengajuan.png)

- **Izin / Cuti:**
  1. Pilih jenis (`Izin`, `Sakit`, atau `Cuti`).
  2. Tentukan **Dari Tanggal** dan **Sampai Tanggal** (durasi hari dihitung otomatis).
  3. Tulis **Alasan** dengan jelas (khusus `Sakit`, Anda dapat menambahkan tautan surat dokter jika ada).
  4. Klik **Kirim Pengajuan**. Sisa jatah cuti tampil di bagian atas tab.
- **Koreksi Absen:**
  - Digunakan jika lupa menekan tombol masuk/pulang. Pilih tanggal, isi jam baru yang benar, tulis alasan, lalu kirim. Jam lama tetap tersimpan sebagai riwayat.
- **Lembur:**
  - Pilih tanggal, jam mulai & selesai, lalu uraikan pekerjaan lembur. Estimasi durasi dihitung otomatis. Pengajuan yang masih berstatus **Menunggu** masih dapat dibatalkan.

### C. Catatan Harian

Buka menu **Catatan**, pilih tanggal, tulis ringkasan pekerjaan/kendala hari itu, lalu tekan **Simpan Catatan**. Catatan milik sendiri dapat diedit atau dihapus kapan saja.

![Halaman Catatan Harian](screenshots/05-catatan.png)

---

## 3. Panduan Pemilik

### A. Pengaturan Awal Kantor & Hari Libur

Buka menu **Pengaturan**:

![Halaman Pengaturan](screenshots/10-pengaturan.png)

1. Isi **Nama Usaha / Tim**, pilih **Zona Waktu Server** (**WIB**, **WITA**, atau **WIT** beserta pratinjau jam langsung), lalu atur **Jam Masuk**, **Jam Pulang**, dan **Toleransi Keterlambatan (menit)**.
2. Pada bagian **Lokasi & Radius Kantor (GPS)**, saat berada di kantor klik **Ambil Lokasi GPS Saat Ini**, tentukan radius (misal `150` meter), lalu klik **Simpan Pengaturan**.
3. Pilih mode perhitungan lembur:
   - **Rumus 1/173 Upah** (jam ke-1 `1,5×`, jam berikutnya `2×` upah/jam).
   - **Tarif Flat per Jam** (nominal tetap sesuai kolom tarif).
4. Tambahkan **Hari Libur Nasional / Perusahaan** agar tidak dihitung sebagai *alpha* pada rekap bulanan.

### B. Mengelola Data Pegawai

Buka menu **Pegawai** → klik **Tambah Pegawai**:

![Halaman Data Pegawai](screenshots/07-pegawai.png)

- Isi **Nama Lengkap**, **Email Google** (dipakai untuk login), **Peran** (`Pegawai` / `Pemilik`), **Jabatan**, **NIK**, **HP** (untuk tombol kirim slip gaji WhatsApp), **Tanggal Masuk**, **Jatah Cuti/Tahun**, **Gaji Pokok**, **Alamat**, dan **Kontak Darurat**.
- Pegawai yang sudah berhenti bekerja cukup diubah menjadi **Nonaktifkan** (riwayat absensi & gaji tetap tersimpan aman).

### C. Memproses Persetujuan

Buka menu **Persetujuan**:

![Halaman Persetujuan Pemilik](screenshots/06-persetujuan.png)

- Terdapat 3 tab dengan badge jumlah antrean **Menunggu**: **Izin/Cuti**, **Koreksi**, dan **Lembur**.
- Saat **Izin/Sakit/Cuti** disetujui → otomatis mengisi status pada tabel kehadiran.
- Saat **Koreksi Absen** disetujui → otomatis memperbarui jam masuk/pulang di kehadiran sambil menyimpan jam lama pada riwayat koreksi.
- Saat **Lembur** disetujui → otomatis ikut dihitung pada rekap dan draf gaji periode terkait.

### D. Rekap Kehadiran, Kasbon & Slip Gaji WhatsApp

Buka menu **Rekap & Gaji**, lalu pilih **Periode Bulan**:

1. **Tab Kehadiran** — menampilkan jumlah `Hadir`, `Telat`, `Alpha`, `Izin`, `Sakit`, `Cuti`, penanda `luar radius`, serta total jam & upah lembur disetujui.

![Rekap Kehadiran Bulanan](screenshots/08-rekap-kehadiran.png)

2. **Tab Slip Gaji** — klik **Hitung / Perbarui Draf Gaji** untuk membuat draf otomatis (`Gaji Pokok + Lembur − Potongan Kasbon`). Anda dapat menekan **Edit Potongan** selama status masih `Draf`, lalu klik **Finalisasi** (otomatis memotong saldo kasbon secara FIFO), **Tandai Sudah Dibayar**, **Kirim WA** (membuka WhatsApp dengan nomor pegawai dan teks slip siap kirim), atau **Salin Slip**.

![Slip Gaji WhatsApp](screenshots/09-slip-gaji.png)

3. **Tab Kasbon** — catat kasbon baru pegawai, pantau total sisa kasbon aktif, dan catat pembayaran/pelunasan secara manual bila pegawai membayar di luar potongan gaji.

---

## Dukungan & Pengembang

- **Programmer:** Saiful Anwar
- **WhatsApp / HP:** [085647166877](https://wa.me/6285647166877)
- **Email:** [saiful.coder@gmail.com](mailto:saiful.coder@gmail.com)
