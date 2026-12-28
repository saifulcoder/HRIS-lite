<p align="center">
  <img src="docs/images/logo-banner.png" alt="HRIS Lite — Aplikasi Absensi & Catatan Pegawai" width="100%">
</p>

<p align="center">
  Sistem HR untuk pengusaha UMKM skala mikro. Aplikasi dilengkapi dengan absensi GPS, pengajuan izin/sakit/cuti, koreksi absen, lembur, catatan harian, kasbon, dan slip gaji WhatsApp untuk tim kecil (2–5 orang).
</p>

<p align="center">
  <a href="docs/PANDUAN-PENGGUNA.md"><strong>Panduan Pengguna</strong></a> ·
  <a href="docs/API.md"><strong>Referensi API</strong></a> ·
  <a href="blueprint.md"><strong>Blueprint</strong></a>
</p>

---

## Fitur Utama

- **Absensi GPS Berbasis Jam Server (WIB / WITA / WIT):** Tombol Absen Masuk & Pulang mencatat waktu server sesuai zona waktu yang diatur (`WIB`, `WITA`, atau `WIT`) dan jarak Haversine ke kantor. Absen di luar radius tetap diperbolehkan dengan penanda khusus (`Luar Radius · XX m`).
- **Biodata Pegawai:** Kelola nama, email login Google, peran, NIK, HP, alamat, jabatan, tanggal masuk, gaji pokok, jatah cuti tahunan, kontak darurat, dan status aktif.
- **Izin, Sakit & Cuti:** Validasi bentrok tanggal dan sisa cuti otomatis; saat disetujui langsung mengisi rekap kehadiran dalam transaksi database.
- **Koreksi Absen:** Usulan jam masuk/pulang untuk yang lupa absen; jam lama tetap tersimpan sebagai riwayat saat pengajuan disetujui.
- **Lembur & Catatan Harian:** Perhitungan lembur otomatis (rumus resmi `1/173` upah pokok: jam ke-1 `1,5×`, berikutnya `2×`, atau tarif flat per jam) dan catatan pekerjaan harian dengan filter bulan/pegawai.
- **Hari Libur & Rekap Bulanan:** Minggu dan hari libur terdaftar tidak dihitung sebagai *alpha*; dilengkapi ringkasan jumlah flag *luar radius* dan lembur disetujui.
- **Kasbon & Slip Gaji WhatsApp:** Pembuatan draf gaji idempoten, pemotongan kasbon otomatis secara FIFO dalam transaksi saat finalisasi, serta tombol **Kirim WA** & **Salin Slip**.
- **Mobile-First PWA:** Nyaman dipasang di layar utama HP Android/iOS dengan bottom navigation, tetap menampilkan UI saat offline (absen tetap mewajibkan internet).

### Peran Pengguna

| Peran | Hak Akses |
| --- | --- |
| **Pemilik** | Melihat & mengelola seluruh pegawai, pengaturan kantor & hari libur, menyetujui izin/koreksi/lembur, rekap bulanan, kasbon, dan slip gaji. |
| **Pegawai** | Absen masuk/pulang milik sendiri, mengajukan izin/sakit/cuti/koreksi/lembur, menulis & mengedit catatan harian sendiri, serta melihat riwayat miliknya. |

---

## Tampilan Aplikasi (Screenshot)

> *Data pada screenshot berikut merupakan data contoh (demo).*

### Login & Beranda (Desktop & Mobile PWA)

| Login Google OAuth | Beranda Desktop |
| --- | --- |
| ![Login HRIS Lite](docs/screenshots/01-login.png) | ![Beranda Desktop](docs/screenshots/02-beranda-desktop.png) |

| Beranda Mobile PWA | Pengajuan Izin / Koreksi / Lembur |
| --- | --- |
| <img src="docs/screenshots/03-beranda-mobile.png" alt="Beranda Mobile PWA" width="260"> | ![Halaman Pengajuan](docs/screenshots/04-pengajuan.png) |

### Fitur Tim & Manajemen Pemilik

| Catatan Harian | Persetujuan Pemilik |
| --- | --- |
| ![Catatan Harian](docs/screenshots/05-catatan.png) | ![Persetujuan Pemilik](docs/screenshots/06-persetujuan.png) |

| Data Pegawai | Rekap Kehadiran Bulanan |
| --- | --- |
| ![Data Pegawai](docs/screenshots/07-pegawai.png) | ![Rekap Kehadiran Bulanan](docs/screenshots/08-rekap-kehadiran.png) |

| Slip Gaji & Kirim WhatsApp | Pengaturan Kantor, GPS & Hari Libur |
| --- | --- |
| ![Slip Gaji WhatsApp](docs/screenshots/09-slip-gaji.png) | ![Pengaturan Kantor](docs/screenshots/10-pengaturan.png) |

---

## Arsitektur & Stack Teknologi

![Diagram arsitektur HRIS Lite](images/chart-504e4356fa37474e.png)

- **Framework:** Nuxt 4 (full-stack SSR + server API routes)
- **UI & PWA:** `shadcn-vue`, Tailwind CSS v4, `lucide-vue-next`, `@vite-pwa/nuxt`
- **Autentikasi:** Google OAuth via `nuxt-auth-utils` (whitelist berdasarkan email pegawai aktif)
- **Database:** PostgreSQL (**Neon Postgres** untuk demo di Vercel, **PostgreSQL** untuk produksi di VPS)
- **ORM & Driver:** Drizzle ORM + `postgres` (`postgres-js`, `prepare: false`)

Skema database terdiri dari **10 tabel**: `pegawai`, `kehadiran`, `lembur`, `catatan`, `izin`, `koreksi_absen`, `kasbon`, `gaji`, `libur`, dan `pengaturan` ([schema.ts](server/database/schema.ts)).

---

## Dokumentasi Lengkap

- **[Panduan Pengguna (docs/PANDUAN-PENGGUNA.md)](docs/PANDUAN-PENGGUNA.md)** — langkah operasional harian untuk Pemilik dan Pegawai beserta cara pasang PWA.
- **[Referensi API (docs/API.md)](docs/API.md)** — daftar lengkap seluruh endpoint server, hak akses, dan contoh respons.
- **[Blueprint Teknis (blueprint.md)](blueprint.md)** — rancangan fitur, keputusan arsitektur, dan skema data.

---

## Menjalankan Secara Lokal

1. Instal dependensi:
   ```bash
   npm install
   ```
2. Salin `.env.example` menjadi `.env` lalu sesuaikan nilainya:
   ```bash
   cp .env.example .env
   ```
   Buat `NUXT_APP_SECRET` acak minimal 32 karakter:
   ```bash
   openssl rand -base64 32
   ```
3. Dorong skema dan isi data awal (pastikan `DATABASE_URL` dan `SEED_OWNER_EMAIL` sudah diisi):
   ```bash
   npm run db:push
   npm run db:seed
   ```
4. Jalankan server development:
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000`.

> **Catatan Mode Dev:** Di server development lokal, tersedia tombol **Tampilkan Mode Dev (Preview Lokal)** di halaman `/login` selama `NUXT_DEV_AUTH=true`. Endpoint ini otomatis dinonaktifkan (`404`) pada build produksi.

---

## Panduan Rilis Demo ke Vercel + Neon Postgres

Proyek sudah dilengkapi [vercel.json](vercel.json) dengan region `sin1` (Singapura), header cache PWA (`/sw.js` & `/manifest.webmanifest`), dan header keamanan dasar termasuk `Permissions-Policy: geolocation=(self)`.

### 1. Siapkan Database Neon Postgres
1. Buat project baru di [Neon](https://neon.tech) (atau lewat **Vercel Marketplace → Neon**), pilih region **AWS Singapore (`ap-southeast-1`)**.
2. Salin **Pooled Connection String** (hostname mengandung `-pooler`, dengan `?sslmode=require`).
3. Simpan sementara di `.env` lokal sebagai `DATABASE_URL`, isi `SEED_OWNER_EMAIL` dan `SEED_OWNER_NAME`, lalu jalankan:
   ```bash
   npm run db:push
   npm run db:seed
   ```

### 2. Siapkan Google OAuth
1. Buka Google Cloud Console → **APIs & Services → Credentials → Create Credentials → OAuth client ID** (tipe **Web application**).
2. Tambahkan **Authorized redirect URIs**:
   - `http://localhost:3000/auth/google` (lokal)
   - `https://<domain-vercel-anda>/auth/google` (Vercel)
3. Catat **Client ID** dan **Client Secret**.

### 3. Deploy ke Vercel
1. Push repository ini ke GitHub/GitLab/Bitbucket, lalu **Import Project** di Vercel.
2. Tambahkan **Environment Variables** berikut di Vercel (Production & Preview):
   - `DATABASE_URL` → pooled connection string Neon Postgres
   - `NUXT_APP_SECRET` → string acak minimal 32 karakter (jangan sama dengan lokal)
   - `NUXT_OAUTH_GOOGLE_CLIENT_ID` → Client ID Google OAuth
   - `NUXT_OAUTH_GOOGLE_CLIENT_SECRET` → Client Secret Google OAuth
   - *(Opsional)* `NUXT_OAUTH_GOOGLE_REDIRECT_URL` → isi bila memakai domain custom di balik proxy
   - Pastikan `NUXT_DEV_AUTH` **tidak** diisi / `false`
3. Klik **Deploy**. Nitro otomatis mendeteksi environment Vercel (`VERCEL=1`) dan membangun Build Output API.

### 4. Verifikasi Pasca-Deploy
1. Buka `https://<domain-vercel-anda>/api/health` → pastikan `"status": "ok"` dan `"db": "connected"`.
2. Buka `/login` dan masuk dengan akun Google milik `SEED_OWNER_EMAIL`.
3. Masuk ke `/pengaturan`, tekan **Ambil Lokasi GPS Saat Ini**, atur radius kantor, jam kerja, dan hari libur, lalu simpan.
4. Daftarkan email Google pegawai di `/pegawai`.
5. Pasang aplikasi ke layar utama HP (**Add to Home Screen** / install PWA) dan uji **Absen Masuk/Pulang** dengan GPS aktif.

---

## Migrasi ke Produksi VPS + PostgreSQL

Karena demo (Neon) dan produksi (VPS) memakai skema PostgreSQL yang sama persis, perpindahan cukup dilakukan lewat konfigurasi environment:

1. Siapkan database PostgreSQL di VPS (aktifkan backup `pg_dump` otomatis harian ke penyimpanan luar server).
2. Atur `.env` di VPS dengan `DATABASE_URL` PostgreSQL VPS, `NUXT_APP_SECRET`, `NUXT_OAUTH_GOOGLE_CLIENT_ID`, dan `NUXT_OAUTH_GOOGLE_CLIENT_SECRET` (pastikan `NUXT_DEV_AUTH=false` dan Redirect URI Google OAuth sudah memakai domain VPS).
3. Jalankan migrasi dan seed (atau impor dump dari Neon bila ingin mempertahankan data demo):
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
4. Build dan jalankan server Node:
   ```bash
   npm ci
   npm run build
   node .output/server/index.mjs
   ```
   Jalankan di belakang reverse proxy ber-**HTTPS** (Nginx atau Caddy — wajib untuk PWA dan akses GPS browser) dan kelola proses dengan PM2 atau systemd.

---

## Perintah Penting

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Server development lokal |
| `npm run build` | Build produksi (otomatis adaptasi Vercel / Node server) |
| `npm run typecheck` | Pengecekan TypeScript (`nuxt typecheck`) |
| `npm run db:generate` | Generate file migrasi Drizzle dari `server/database/schema.ts` |
| `npm run db:push` | Sinkronisasi skema langsung ke database |
| `npm run db:migrate` | Jalankan migrasi SQL di `server/database/migrations/` |
| `npm run db:seed` | Isi `pengaturan` default & akun Pemilik awal |
| `npm run db:studio` | Buka antarmuka Drizzle Studio |

---

## Aset Brand / Logo

| File | Kegunaan |
| --- | --- |
| [`public/logo-mark.svg`](public/logo-mark.svg) | Ikon squircle HRIS Lite (dipakai di sidebar, header mobile, dan halaman login) |
| [`public/logo.svg`](public/logo.svg) | Lockup logo horizontal (ikon + wordmark) |
| [`public/favicon.svg`](public/favicon.svg) | Favicon browser |
| [`public/pwa-192x192.png`](public/pwa-192x192.png), [`public/pwa-512x512.png`](public/pwa-512x512.png), [`public/apple-touch-icon.png`](public/apple-touch-icon.png) | Ikon instalasi PWA Android & iOS |
| [`docs/images/logo-banner.png`](docs/images/logo-banner.png) | Banner header dokumentasi |

---

## Programmer / Pengembang

| Informasi | Detail |
| --- | --- |
| **Nama** | **Saiful Anwar** |
| **Telepon / WhatsApp** | [085647166877](https://wa.me/6285647166877) |
| **Email** | [saiful.coder@gmail.com](mailto:saiful.coder@gmail.com) |

---

## Lisensi

Proyek ini dilisensikan di bawah **Apache License 2.0**. Lihat file [LICENSE](LICENSE) untuk detail lengkap.
