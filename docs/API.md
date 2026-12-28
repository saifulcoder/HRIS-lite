# Referensi API HRIS Lite

Semua endpoint berada di server Nuxt (`server/api/**` dan `server/routes/**`). Browser **tidak pernah** mengakses database PostgreSQL secara langsung.

## Autentikasi & Otorisasi

- Sesi disimpan dalam cookie terenkripsi via `nuxt-auth-utils` (kunci `NUXT_APP_SECRET`).
- Identitas pengguna (`pegawaiId`, `role`) **selalu** diambil dari sesi server, bukan dari payload client.
- Endpoint tanpa sesi aktif mengembalikan `401 Unauthorized`.
- Endpoint khusus **Pemilik** mengembalikan `403 Forbidden` jika diakses oleh `Pegawai`.
- Jika `DATABASE_URL` belum diisi, endpoint database mengembalikan `503 Service Unavailable`.

---

## 1. Auth & Health

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/auth/google` | Publik | Memulai & menyelesaikan login Google OAuth (whitelist `pegawai.email` & `aktif = true`). |
| `POST` | `/api/auth/logout` | Login | Menghapus sesi login aktif. |
| `POST` | `/api/auth/dev-login` | Dev only | Login cepat preview lokal. Hanya aktif jika `import.meta.dev && NUXT_DEV_AUTH=true`; otomatis `404` di produksi. |
| `GET` | `/api/health` | Publik | Status server, zona waktu aktif (`WIB`/`WITA`/`WIT`), tanggal/jam server, dan status koneksi DB (`connected` / `not_configured` / `error`). |

Contoh respons `GET /api/health`:

```json
{
  "status": "ok",
  "zonaWaktu": "WIB",
  "timeZone": "Asia/Jakarta",
  "date": "2026-12-28",
  "time": "08:12",
  "dateWib": "2026-12-28",
  "timeWib": "08:12",
  "db": "connected"
}
```

---

## 2. Pengaturan & Hari Libur

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/api/pengaturan` | Login | Membaca konfigurasi nama usaha, zona waktu server (`WIB`/`WITA`/`WIT`), jam kerja, toleransi telat, titik & radius GPS kantor, serta tarif lembur. |
| `PUT` | `/api/pengaturan` | Pemilik | Memperbarui seluruh kunci pengaturan dalam satu transaksi. |
| `GET` | `/api/libur?tahun=2026` | Login | Daftar hari libur (mendukung query `tahun=YYYY` atau `bulan=YYYY-MM`). |
| `POST` | `/api/libur` | Pemilik | Tambah/perbarui hari libur (`{ tanggal, keterangan }`). |
| `DELETE` | `/api/libur/:tanggal` | Pemilik | Hapus hari libur berdasarkan tanggal `YYYY-MM-DD`. |

---

## 3. Data Pegawai

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/api/pegawai` | Login | Pemilik melihat semua pegawai; Pegawai hanya melihat datanya sendiri. Menyertakan `cutiTerpakai`, `cutiMenunggu`, dan `sisaCuti`. |
| `POST` | `/api/pegawai` | Pemilik | Menambah pegawai baru (validasi email unik `409`). |
| `PATCH` | `/api/pegawai/:id` | Pemilik | Memperbarui biodata/status aktif pegawai (mencegah menonaktifkan/menurunkan peran Pemilik aktif terakhir). |

---

## 4. Kehadiran (Absensi GPS)

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/api/kehadiran/hari-ini` | Login | Status absen hari ini, 10 riwayat terbaru milik sendiri, dan ringkasan jam kerja/radius kantor. |
| `POST` | `/api/kehadiran/masuk` | Login | Absen masuk dengan jam server WIB & koordinat `{ lat, lng, keterangan? }`. Menghitung jarak Haversine & flag `diLuarRadius` (tetap diterima). |
| `POST` | `/api/kehadiran/pulang` | Login | Absen pulang dengan jam server WIB & koordinat `{ lat, lng, keterangan? }`. |
| `GET` | `/api/kehadiran?bulan=YYYY-MM` | Login | Daftar kehadiran bulanan. Pemilik dapat memfilter `pegawaiId`. |

Contoh respons `POST /api/kehadiran/masuk`:

```json
{
  "kehadiran": {
    "id": "uuid",
    "tanggal": "2026-12-28",
    "jamMasuk": "08:05",
    "jamPulang": null,
    "jarakMeter": 42,
    "diLuarRadius": false,
    "status": "hadir"
  },
  "jarakMeter": 42,
  "diLuarRadius": false,
  "radiusKantor": 150
}
```

---

## 5. Izin, Sakit & Cuti

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/api/izin` | Login | Query `status`, `scope=mine\|all`. Menyertakan `ringkasanCuti` tahun berjalan. |
| `POST` | `/api/izin` | Login | Ajukan `{ jenis: 'izin'\|'sakit'\|'cuti', dari, sampai, alasan, lampiranUrl? }`. Validasi bentrok tanggal (`409`) & sisa cuti (`400`). |
| `PATCH` | `/api/izin/:id` | Pemilik | `{ status: 'disetujui'\|'ditolak' }`. Bila disetujui, otomatis upsert status ke tabel `kehadiran` dalam transaksi. |

---

## 6. Koreksi Absen

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/api/koreksi` | Login | Query `status`, `scope=mine\|all`. |
| `POST` | `/api/koreksi` | Login | Ajukan `{ tanggal, masukBaru?, pulangBaru?, alasan }`. Jam lama disnapshot otomatis ke `masukLama`/`pulangLama`. |
| `PATCH` | `/api/koreksi/:id` | Pemilik | `{ status: 'disetujui'\|'ditolak' }`. Bila disetujui, memperbarui `kehadiran` dalam transaksi sambil mempertahankan riwayat jam lama. |

---

## 7. Lembur

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/api/lembur` | Login | Query `status`, `scope=mine\|all`, `bulan=YYYY-MM`. Menyertakan `estimasiUpah` yang dihitung server tanpa membocorkan `gajiPokok`. |
| `POST` | `/api/lembur` | Login | Ajukan `{ tanggal, mulai, selesai, pekerjaan }`. Validasi bentrok jam (`409`) & durasi maks 16 jam. |
| `PATCH` | `/api/lembur/:id` | Pemilik | `{ status: 'disetujui'\|'ditolak' }`. |
| `DELETE` | `/api/lembur/:id` | Pemilik / Penulis | Membatalkan pengajuan lembur yang masih berstatus `menunggu`. |

---

## 8. Catatan Harian

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/api/catatan` | Login | Query `bulan=YYYY-MM`, `tanggal=YYYY-MM-DD`, `pegawaiId?` (khusus Pemilik). |
| `POST` | `/api/catatan` | Login | Simpan catatan harian `{ tanggal?, isi }`. |
| `PATCH` | `/api/catatan/:id` | Penulis | Mengubah isi catatan milik sendiri (`403` untuk pengguna lain). |
| `DELETE` | `/api/catatan/:id` | Penulis / Pemilik | Menghapus catatan. |

---

## 9. Rekap Kehadiran, Kasbon & Slip Gaji

| Method | Path | Akses | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/api/rekap/kehadiran?bulan=YYYY-MM` | Login | Ringkasan `hadir`, `terlambat`, `izin`, `sakit`, `cuti`, `alpha`, `luarRadius`, serta lembur disetujui (mengecualikan Minggu & `libur`). |
| `GET` | `/api/kasbon` | Login | Query `pegawaiId?`, `hanyaAktif=true\|false`. Menyertakan `totalSisa`. |
| `POST` | `/api/kasbon` | Pemilik | Mencatat kasbon baru `{ pegawaiId, tanggal, jumlah, keterangan? }`. |
| `PATCH` | `/api/kasbon/:id` | Pemilik | Mencatat pembayaran/cicilan kasbon `{ bayar?, keterangan? }` dalam transaksi. |
| `DELETE` | `/api/kasbon/:id` | Pemilik | Menghapus data kasbon. |
| `GET` | `/api/gaji?periode=YYYY-MM` | Login | Daftar slip gaji beserta ringkasan kehadiran, sisa kasbon aktif, dan `slipText` siap kirim ke WhatsApp. Pegawai hanya melihat slip `final`/`dibayar` miliknya. |
| `POST` | `/api/gaji/generate` | Pemilik | Generate/update draf gaji periode `{ periode }` secara idempoten (tidak menimpa slip `final`/`dibayar`). |
| `PATCH` | `/api/gaji/:id` | Pemilik | Edit nominal saat `draf` atau finalisasi (`final`/`dibayar`). Saat transisi `draf → final/dibayar`, saldo kasbon dipotong otomatis secara FIFO dalam satu transaksi. |

---

**Dikembangkan oleh:** Saiful Anwar · [085647166877](https://wa.me/6285647166877) · [saiful.coder@gmail.com](mailto:saiful.coder@gmail.com)
