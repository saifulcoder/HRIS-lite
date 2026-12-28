# Blueprint HRIS Lite

Dec 28, 2026 · Saiful Anwar · saiful.coder@gmail.com · 085647166877

Aplikasi absensi dan catatan pegawai untuk tim 2–5 orang, dibuat dengan Nuxt 4 PWA dan `shadcn-vue`. Demo di Vercel memakai **Neon Postgres** (serverless PostgreSQL), sedangkan produksi di VPS memakai **PostgreSQL** dengan skema dan kode yang 100% sama.

## Keputusan Teknis

| Aspek | Keputusan |
| --- | --- |
| Framework | Nuxt 4 (4.6+, full-stack SSR + API server routes) |
| UI Framework | `shadcn-vue` + Tailwind CSS v4 + `lucide-vue-next` (mobile-first PWA + rapi di desktop) |
| PWA | `@vite-pwa/nuxt` (manifest, ikon, Workbox caching aman untuk auth/API) |
| Autentikasi | Google OAuth via `nuxt-auth-utils`, whitelist berdasarkan email pegawai aktif |
| Database Demo | **Neon Postgres** di Vercel (scale-to-zero, tidak dihapus saat idle) |
| Database Produksi | **PostgreSQL** di VPS (cukup ganti `DATABASE_URL`) |
| ORM & Driver | Drizzle ORM + `postgres` (`postgres-js`) dengan `prepare: false` |
| Validasi GPS | Absen di luar radius kantor tetap diperbolehkan dengan flag `di_luar_radius` dan catatan `jarak_meter` |

## Fitur

Cukup dua peran: Pemilik (melihat dan menyetujui semua) dan Pegawai (mengisi datanya sendiri).

### Fitur utama

| Fitur | Isi |
| --- | --- |
| Biodata pegawai | Nama, NIK, nomor HP, alamat, jabatan, tanggal masuk, gaji, kontak darurat |
| Kehadiran | Tombol masuk dan pulang, jam server, lokasi GPS (flag luar radius), rekap bulanan |
| Lembur | Tanggal, jam mulai dan selesai, pekerjaan, persetujuan Pemilik |
| Catatan harian | Catatan bebas per hari: pekerjaan, kendala, atau kejadian |
| Izin, sakit, dan cuti | Pengajuan per tanggal, alasan, persetujuan Pemilik, sisa cuti |
| Koreksi absen | Usulan jam masuk atau pulang untuk yang lupa menekan tombol, dengan persetujuan Pemilik |

### Alur izin, sakit, dan cuti

1. Pegawai memilih jenis (izin, sakit, atau cuti), tanggal, dan alasan.
2. Pemilik menyetujui atau menolak.
3. Yang disetujui otomatis muncul di rekap kehadiran, sehingga tidak dihitung tanpa keterangan.
4. Cuti mengurangi sisa jatah. Jatah diatur per pegawai, umumnya 12 hari setelah bekerja 12 bulan.

Untuk sakit, surat dokter dapat dilampirkan di versi produksi melalui `lampiran_url`.

### Alur koreksi absen

1. Pegawai memilih tanggal, mengisi jam yang benar, dan menulis alasannya.
2. Pemilik menyetujui atau menolak.
3. Bila disetujui, data kehadiran diperbarui. Jam lama tetap tersimpan di pengajuan sebagai riwayat.

### Validasi lokasi GPS

1. Saat absen masuk/pulang, browser mengirim koordinat `lat` dan `lng` dari GPS HP.
2. Server menghitung jarak ke titik koordinat kantor (rumus Haversine) dan menyimpannya di `jarak_meter`.
3. Jika jarak melebihi `kantor_radius_meter`, absen **tetap diterima** dan ditandai `di_luar_radius = true` agar Pemilik dapat meninjau di rekap (misalnya untuk tugas luar).

### Disarankan ditambahkan

| Fitur | Alasan | Prioritas |
| --- | --- | --- |
| Rekap gaji dan slip | Gaji pokok + lembur − potongan, bisa dibagikan lewat WhatsApp | Berikutnya |
| Kasbon | Tercatat dan otomatis mengurangi gaji | Berikutnya |
| Hari libur | Supaya hari libur tidak dihitung tidak hadir | Berikutnya |

Rekrutmen, penilaian kinerja, struktur departemen, dan persetujuan berjenjang tidak perlu untuk tim sekecil ini. Hitungan BPJS dan PPh 21 juga tidak dimasukkan; kewajibannya tetap perlu Anda cek.

## Struktur Database (PostgreSQL — Demo Neon & Produksi VPS)

Satu skema Drizzle ORM yang sama untuk demo (Neon Postgres di Vercel) dan produksi (PostgreSQL di VPS). Berpindah lingkungan cukup mengganti `DATABASE_URL` di `.env`.

| Tabel | Kolom |
| --- | --- |
| `pegawai` | id, nama, email, role, nik, hp, alamat, jabatan, tgl\_masuk, gaji\_pokok, jatah\_cuti, kontak\_darurat, aktif, created\_at, updated\_at |
| `kehadiran` | id, pegawai\_id, tanggal, jam\_masuk, jam\_pulang, lat, lng, lat\_pulang, lng\_pulang, jarak\_meter, di\_luar\_radius, status, keterangan, created\_at, updated\_at |
| `lembur` | id, pegawai\_id, tanggal, mulai, selesai, jam, pekerjaan, status, disetujui\_oleh, disetujui\_pada, created\_at |
| `catatan` | id, pegawai\_id, tanggal, isi, dibuat\_pada |
| `izin` | id, pegawai\_id, dari, sampai, jumlah\_hari, jenis, alasan, lampiran\_url, status, disetujui\_oleh, disetujui\_pada, created\_at |
| `koreksi_absen` | id, pegawai\_id, tanggal, masuk\_lama, pulang\_lama, masuk\_baru, pulang\_baru, alasan, status, disetujui\_oleh, disetujui\_pada, created\_at |
| `kasbon` | id, pegawai\_id, tanggal, jumlah, sisa, keterangan, created\_at, updated\_at |
| `gaji` | id, pegawai\_id, periode, gaji\_pokok, lembur, potongan, total, status, created\_at, updated\_at |
| `libur` | tanggal, keterangan |
| `pengaturan` | kunci, nilai (jam kerja, lokasi kantor, radius, tarif lembur) |

### Rancangan Database

| Hal | Rancangan |
| --- | --- |
| Demo | Neon Postgres (serverless, scale-to-zero, bangun otomatis dalam milidetik, tidak dihapus saat idle) |
| Produksi | PostgreSQL standar di VPS (backup dump otomatis harian di luar server) |
| ORM & Driver | Drizzle ORM + `postgres` (`postgres-js`) dengan `prepare: false` agar aman di pooled Neon maupun direct VPS |
| Perpindahan env | Cukup ubah variabel `DATABASE_URL` di `.env` / Vercel Environment Variables |
| Integritas | UUID primary key, foreign key ke `pegawai`, unik `(pegawai_id, tanggal)` di `kehadiran`, unik `(pegawai_id, periode)` di `gaji`, transaksi untuk kasbon dan gaji |
| Tipe data | `DATE` dan `TIME` untuk tanggal/jam (zona `Asia/Jakarta`), `NUMERIC(14,2)` untuk uang, `DOUBLE PRECISION` untuk koordinat GPS |

## Arsitektur

Satu aplikasi Nuxt 4 berisi tampilan PWA (`shadcn-vue`) dan API server route. Hanya server Nuxt yang menyentuh database PostgreSQL.

![Diagram: Hanya server Nuxt yang menyentuh data (alur data HRIS Lite)](images/chart-504e4356fa37474e.png)

+ PWA di HP · absen, catatan, lembur
+ Server Nuxt (highlighted) · login, validasi, hak akses
+ Database · demo: Neon Postgres, produksi: PostgreSQL VPS
+ PWA di HP ↔ Server Nuxt
+ Server Nuxt ↔ Database

## Aturan penting

- **Browser tidak boleh mengakses database langsung.** Semua lewat server route Nuxt dengan `DATABASE_URL` tersimpan di `.env` / env host.
- **Login:** akun Google dengan `nuxt-auth-utils`; hanya email yang ada di tabel `pegawai` dan berstatus `aktif = true` yang bisa masuk.
- **Hak akses:** server mengambil `pegawaiId` dan `role` dari sesi terenkripsi, bukan dari kiriman browser.
- **Zona waktu:** seluruh tanggal (`YYYY-MM-DD`) dan jam (`HH:mm`) dihitung di server sesuai pengaturan `zona_waktu` (**WIB** `Asia/Jakarta`, **WITA** `Asia/Makassar`, atau **WIT** `Asia/Jayapura`).
- **Lembur:** tarif per jam disimpan di tabel `pengaturan`. Acuan resminya 1/173 upah sebulan, jam pertama 1,5× dan berikutnya 2× pada hari kerja.
- **Offline:** tampilan PWA tetap terbuka, tetapi absen butuh internet agar jamnya memakai jam server.

## Tahapan pengerjaan

1. **Fondasi aplikasi:** Nuxt 4, `@vite-pwa/nuxt`, Tailwind CSS v4 + `shadcn-vue`, `nuxt-auth-utils` (Google OAuth), Drizzle ORM + skema PostgreSQL + migrasi & seed.
2. **Database demo:** Buat project Neon Postgres (lewat Vercel Marketplace / dashboard Neon), isi `.env`, jalankan `npm run db:push` dan `npm run db:seed`.
3. **Modul inti:** Biodata pegawai, absen masuk dan pulang (+ GPS & flag luar radius), izin/cuti, dan koreksi absen.
4. **Lembur dan catatan harian**, termasuk halaman persetujuan Pemilik.
5. **Rekap:** Kehadiran bulanan, slip gaji (bagikan WhatsApp), kasbon, dan hari libur.
6. **Rilis & Produksi:** Uji demo di Vercel (HTTPS aktif untuk PWA & GPS). Saat siap produksi penuh, arahkan `DATABASE_URL` ke PostgreSQL di VPS (atau lanjut memakai Neon), pasang backup harian, pasang PWA di HP pegawai, dan uji satu minggu.
