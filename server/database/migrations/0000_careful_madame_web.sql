CREATE TYPE "public"."jenis_izin" AS ENUM('izin', 'sakit', 'cuti');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('pemilik', 'pegawai');--> statement-breakpoint
CREATE TYPE "public"."status_gaji" AS ENUM('draf', 'final', 'dibayar');--> statement-breakpoint
CREATE TYPE "public"."status_kehadiran" AS ENUM('hadir', 'terlambat', 'izin', 'sakit', 'cuti', 'alpha', 'libur');--> statement-breakpoint
CREATE TYPE "public"."status_persetujuan" AS ENUM('menunggu', 'disetujui', 'ditolak');--> statement-breakpoint
CREATE TABLE "catatan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pegawai_id" uuid NOT NULL,
	"tanggal" date NOT NULL,
	"isi" text NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gaji" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pegawai_id" uuid NOT NULL,
	"periode" varchar(7) NOT NULL,
	"gaji_pokok" numeric(14, 2) DEFAULT '0' NOT NULL,
	"lembur" numeric(14, 2) DEFAULT '0' NOT NULL,
	"potongan" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total" numeric(14, 2) DEFAULT '0' NOT NULL,
	"status" "status_gaji" DEFAULT 'draf' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "izin" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pegawai_id" uuid NOT NULL,
	"dari" date NOT NULL,
	"sampai" date NOT NULL,
	"jumlah_hari" integer NOT NULL,
	"jenis" "jenis_izin" NOT NULL,
	"alasan" text NOT NULL,
	"lampiran_url" text,
	"status" "status_persetujuan" DEFAULT 'menunggu' NOT NULL,
	"disetujui_oleh" uuid,
	"disetujui_pada" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kasbon" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pegawai_id" uuid NOT NULL,
	"tanggal" date NOT NULL,
	"jumlah" numeric(14, 2) NOT NULL,
	"sisa" numeric(14, 2) NOT NULL,
	"keterangan" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kehadiran" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pegawai_id" uuid NOT NULL,
	"tanggal" date NOT NULL,
	"jam_masuk" time,
	"jam_pulang" time,
	"lat" double precision,
	"lng" double precision,
	"lat_pulang" double precision,
	"lng_pulang" double precision,
	"jarak_meter" integer,
	"di_luar_radius" boolean DEFAULT false NOT NULL,
	"status" "status_kehadiran" DEFAULT 'hadir' NOT NULL,
	"keterangan" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "koreksi_absen" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pegawai_id" uuid NOT NULL,
	"tanggal" date NOT NULL,
	"masuk_lama" time,
	"pulang_lama" time,
	"masuk_baru" time,
	"pulang_baru" time,
	"alasan" text NOT NULL,
	"status" "status_persetujuan" DEFAULT 'menunggu' NOT NULL,
	"disetujui_oleh" uuid,
	"disetujui_pada" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lembur" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pegawai_id" uuid NOT NULL,
	"tanggal" date NOT NULL,
	"mulai" time NOT NULL,
	"selesai" time NOT NULL,
	"jam" numeric(5, 2) NOT NULL,
	"pekerjaan" text NOT NULL,
	"status" "status_persetujuan" DEFAULT 'menunggu' NOT NULL,
	"disetujui_oleh" uuid,
	"disetujui_pada" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "libur" (
	"tanggal" date PRIMARY KEY NOT NULL,
	"keterangan" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pegawai" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nama" text NOT NULL,
	"email" text NOT NULL,
	"role" "role" DEFAULT 'pegawai' NOT NULL,
	"nik" varchar(32),
	"hp" varchar(32),
	"alamat" text,
	"jabatan" text,
	"tgl_masuk" date NOT NULL,
	"gaji_pokok" numeric(14, 2) DEFAULT '0' NOT NULL,
	"jatah_cuti" integer DEFAULT 12 NOT NULL,
	"kontak_darurat" text,
	"aktif" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pegawai_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "pengaturan" (
	"kunci" text PRIMARY KEY NOT NULL,
	"nilai" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "catatan" ADD CONSTRAINT "catatan_pegawai_id_pegawai_id_fk" FOREIGN KEY ("pegawai_id") REFERENCES "public"."pegawai"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gaji" ADD CONSTRAINT "gaji_pegawai_id_pegawai_id_fk" FOREIGN KEY ("pegawai_id") REFERENCES "public"."pegawai"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "izin" ADD CONSTRAINT "izin_pegawai_id_pegawai_id_fk" FOREIGN KEY ("pegawai_id") REFERENCES "public"."pegawai"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "izin" ADD CONSTRAINT "izin_disetujui_oleh_pegawai_id_fk" FOREIGN KEY ("disetujui_oleh") REFERENCES "public"."pegawai"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kasbon" ADD CONSTRAINT "kasbon_pegawai_id_pegawai_id_fk" FOREIGN KEY ("pegawai_id") REFERENCES "public"."pegawai"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kehadiran" ADD CONSTRAINT "kehadiran_pegawai_id_pegawai_id_fk" FOREIGN KEY ("pegawai_id") REFERENCES "public"."pegawai"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "koreksi_absen" ADD CONSTRAINT "koreksi_absen_pegawai_id_pegawai_id_fk" FOREIGN KEY ("pegawai_id") REFERENCES "public"."pegawai"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "koreksi_absen" ADD CONSTRAINT "koreksi_absen_disetujui_oleh_pegawai_id_fk" FOREIGN KEY ("disetujui_oleh") REFERENCES "public"."pegawai"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lembur" ADD CONSTRAINT "lembur_pegawai_id_pegawai_id_fk" FOREIGN KEY ("pegawai_id") REFERENCES "public"."pegawai"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lembur" ADD CONSTRAINT "lembur_disetujui_oleh_pegawai_id_fk" FOREIGN KEY ("disetujui_oleh") REFERENCES "public"."pegawai"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "gaji_pegawai_periode_idx" ON "gaji" USING btree ("pegawai_id","periode");--> statement-breakpoint
CREATE UNIQUE INDEX "kehadiran_pegawai_tanggal_idx" ON "kehadiran" USING btree ("pegawai_id","tanggal");