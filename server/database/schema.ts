import { relations } from 'drizzle-orm'
import {
  boolean,
  date,
  doublePrecision,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

// Enums
export const roleEnum = pgEnum('role', ['pemilik', 'pegawai'])
export const statusKehadiranEnum = pgEnum('status_kehadiran', [
  'hadir',
  'terlambat',
  'izin',
  'sakit',
  'cuti',
  'alpha',
  'libur',
])
export const statusPersetujuanEnum = pgEnum('status_persetujuan', [
  'menunggu',
  'disetujui',
  'ditolak',
])
export const jenisIzinEnum = pgEnum('jenis_izin', ['izin', 'sakit', 'cuti'])
export const statusGajiEnum = pgEnum('status_gaji', ['draf', 'final', 'dibayar'])

// 1. Pegawai
export const pegawai = pgTable('pegawai', {
  id: uuid('id').defaultRandom().primaryKey(),
  nama: text('nama').notNull(),
  email: text('email').notNull().unique(),
  role: roleEnum('role').notNull().default('pegawai'),
  nik: varchar('nik', { length: 32 }),
  hp: varchar('hp', { length: 32 }),
  alamat: text('alamat'),
  jabatan: text('jabatan'),
  tglMasuk: date('tgl_masuk').notNull(),
  gajiPokok: numeric('gaji_pokok', { precision: 14, scale: 2 }).notNull().default('0'),
  jatahCuti: integer('jatah_cuti').notNull().default(12),
  kontakDarurat: text('kontak_darurat'),
  aktif: boolean('aktif').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

// 2. Kehadiran
export const kehadiran = pgTable(
  'kehadiran',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    pegawaiId: uuid('pegawai_id')
      .notNull()
      .references(() => pegawai.id, { onDelete: 'cascade' }),
    tanggal: date('tanggal').notNull(),
    jamMasuk: time('jam_masuk'),
    jamPulang: time('jam_pulang'),
    lat: doublePrecision('lat'),
    lng: doublePrecision('lng'),
    latPulang: doublePrecision('lat_pulang'),
    lngPulang: doublePrecision('lng_pulang'),
    jarakMeter: integer('jarak_meter'),
    diLuarRadius: boolean('di_luar_radius').notNull().default(false),
    status: statusKehadiranEnum('status').notNull().default('hadir'),
    keterangan: text('keterangan'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  table => [uniqueIndex('kehadiran_pegawai_tanggal_idx').on(table.pegawaiId, table.tanggal)],
)

// 3. Lembur
export const lembur = pgTable('lembur', {
  id: uuid('id').defaultRandom().primaryKey(),
  pegawaiId: uuid('pegawai_id')
    .notNull()
    .references(() => pegawai.id, { onDelete: 'cascade' }),
  tanggal: date('tanggal').notNull(),
  mulai: time('mulai').notNull(),
  selesai: time('selesai').notNull(),
  jam: numeric('jam', { precision: 5, scale: 2 }).notNull(),
  pekerjaan: text('pekerjaan').notNull(),
  status: statusPersetujuanEnum('status').notNull().default('menunggu'),
  disetujuiOleh: uuid('disetujui_oleh').references(() => pegawai.id, { onDelete: 'set null' }),
  disetujuiPada: timestamp('disetujui_pada', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

// 4. Catatan harian
export const catatan = pgTable('catatan', {
  id: uuid('id').defaultRandom().primaryKey(),
  pegawaiId: uuid('pegawai_id')
    .notNull()
    .references(() => pegawai.id, { onDelete: 'cascade' }),
  tanggal: date('tanggal').notNull(),
  isi: text('isi').notNull(),
  dibuatPada: timestamp('dibuat_pada', { withTimezone: true }).defaultNow().notNull(),
})

// 5. Izin, sakit, cuti
export const izin = pgTable('izin', {
  id: uuid('id').defaultRandom().primaryKey(),
  pegawaiId: uuid('pegawai_id')
    .notNull()
    .references(() => pegawai.id, { onDelete: 'cascade' }),
  dari: date('dari').notNull(),
  sampai: date('sampai').notNull(),
  jumlahHari: integer('jumlah_hari').notNull(),
  jenis: jenisIzinEnum('jenis').notNull(),
  alasan: text('alasan').notNull(),
  lampiranUrl: text('lampiran_url'),
  status: statusPersetujuanEnum('status').notNull().default('menunggu'),
  disetujuiOleh: uuid('disetujui_oleh').references(() => pegawai.id, { onDelete: 'set null' }),
  disetujuiPada: timestamp('disetujui_pada', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

// 6. Koreksi absen
export const koreksiAbsen = pgTable('koreksi_absen', {
  id: uuid('id').defaultRandom().primaryKey(),
  pegawaiId: uuid('pegawai_id')
    .notNull()
    .references(() => pegawai.id, { onDelete: 'cascade' }),
  tanggal: date('tanggal').notNull(),
  masukLama: time('masuk_lama'),
  pulangLama: time('pulang_lama'),
  masukBaru: time('masuk_baru'),
  pulangBaru: time('pulang_baru'),
  alasan: text('alasan').notNull(),
  status: statusPersetujuanEnum('status').notNull().default('menunggu'),
  disetujuiOleh: uuid('disetujui_oleh').references(() => pegawai.id, { onDelete: 'set null' }),
  disetujuiPada: timestamp('disetujui_pada', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

// 7. Kasbon
export const kasbon = pgTable('kasbon', {
  id: uuid('id').defaultRandom().primaryKey(),
  pegawaiId: uuid('pegawai_id')
    .notNull()
    .references(() => pegawai.id, { onDelete: 'cascade' }),
  tanggal: date('tanggal').notNull(),
  jumlah: numeric('jumlah', { precision: 14, scale: 2 }).notNull(),
  sisa: numeric('sisa', { precision: 14, scale: 2 }).notNull(),
  keterangan: text('keterangan'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

// 8. Gaji
export const gaji = pgTable(
  'gaji',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    pegawaiId: uuid('pegawai_id')
      .notNull()
      .references(() => pegawai.id, { onDelete: 'cascade' }),
    periode: varchar('periode', { length: 7 }).notNull(), // YYYY-MM
    gajiPokok: numeric('gaji_pokok', { precision: 14, scale: 2 }).notNull().default('0'),
    lembur: numeric('lembur', { precision: 14, scale: 2 }).notNull().default('0'),
    potongan: numeric('potongan', { precision: 14, scale: 2 }).notNull().default('0'),
    total: numeric('total', { precision: 14, scale: 2 }).notNull().default('0'),
    status: statusGajiEnum('status').notNull().default('draf'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  table => [uniqueIndex('gaji_pegawai_periode_idx').on(table.pegawaiId, table.periode)],
)

// 9. Hari libur
export const libur = pgTable('libur', {
  tanggal: date('tanggal').primaryKey(),
  keterangan: text('keterangan').notNull(),
})

// 10. Pengaturan
export const pengaturan = pgTable('pengaturan', {
  kunci: text('kunci').primaryKey(),
  nilai: text('nilai').notNull(),
})

// Relations
export const pegawaiRelations = relations(pegawai, ({ many }) => ({
  kehadiran: many(kehadiran),
  lembur: many(lembur, { relationName: 'lemburPegawai' }),
  catatan: many(catatan),
  izin: many(izin, { relationName: 'izinPegawai' }),
  koreksiAbsen: many(koreksiAbsen, { relationName: 'koreksiPegawai' }),
  kasbon: many(kasbon),
  gaji: many(gaji),
}))

export const kehadiranRelations = relations(kehadiran, ({ one }) => ({
  pegawai: one(pegawai, { fields: [kehadiran.pegawaiId], references: [pegawai.id] }),
}))

export const lemburRelations = relations(lembur, ({ one }) => ({
  pegawai: one(pegawai, {
    fields: [lembur.pegawaiId],
    references: [pegawai.id],
    relationName: 'lemburPegawai',
  }),
  penyetuju: one(pegawai, {
    fields: [lembur.disetujuiOleh],
    references: [pegawai.id],
    relationName: 'lemburPenyetuju',
  }),
}))

export const catatanRelations = relations(catatan, ({ one }) => ({
  pegawai: one(pegawai, { fields: [catatan.pegawaiId], references: [pegawai.id] }),
}))

export const izinRelations = relations(izin, ({ one }) => ({
  pegawai: one(pegawai, {
    fields: [izin.pegawaiId],
    references: [pegawai.id],
    relationName: 'izinPegawai',
  }),
  penyetuju: one(pegawai, {
    fields: [izin.disetujuiOleh],
    references: [pegawai.id],
    relationName: 'izinPenyetuju',
  }),
}))

export const koreksiAbsenRelations = relations(koreksiAbsen, ({ one }) => ({
  pegawai: one(pegawai, {
    fields: [koreksiAbsen.pegawaiId],
    references: [pegawai.id],
    relationName: 'koreksiPegawai',
  }),
  penyetuju: one(pegawai, {
    fields: [koreksiAbsen.disetujuiOleh],
    references: [pegawai.id],
    relationName: 'koreksiPenyetuju',
  }),
}))

export const kasbonRelations = relations(kasbon, ({ one }) => ({
  pegawai: one(pegawai, { fields: [kasbon.pegawaiId], references: [pegawai.id] }),
}))

export const gajiRelations = relations(gaji, ({ one }) => ({
  pegawai: one(pegawai, { fields: [gaji.pegawaiId], references: [pegawai.id] }),
}))

// Inferred TypeScript types
export type Pegawai = typeof pegawai.$inferSelect
export type NewPegawai = typeof pegawai.$inferInsert
export type Kehadiran = typeof kehadiran.$inferSelect
export type NewKehadiran = typeof kehadiran.$inferInsert
export type Lembur = typeof lembur.$inferSelect
export type NewLembur = typeof lembur.$inferInsert
export type Catatan = typeof catatan.$inferSelect
export type NewCatatan = typeof catatan.$inferInsert
export type Izin = typeof izin.$inferSelect
export type NewIzin = typeof izin.$inferInsert
export type KoreksiAbsen = typeof koreksiAbsen.$inferSelect
export type NewKoreksiAbsen = typeof koreksiAbsen.$inferInsert
export type Kasbon = typeof kasbon.$inferSelect
export type NewKasbon = typeof kasbon.$inferInsert
export type Gaji = typeof gaji.$inferSelect
export type NewGaji = typeof gaji.$inferInsert
export type Libur = typeof libur.$inferSelect
export type Pengaturan = typeof pengaturan.$inferSelect
