import 'dotenv/config'
import { closeDb, getDb, schema } from './index'

const defaultSettings: Array<{ kunci: string, nilai: string }> = [
  { kunci: 'nama_perusahaan', nilai: 'HRIS Lite' },
  { kunci: 'zona_waktu', nilai: 'WIB' },
  { kunci: 'jam_masuk', nilai: '08:00' },
  { kunci: 'jam_pulang', nilai: '17:00' },
  { kunci: 'toleransi_telat_menit', nilai: '15' },
  { kunci: 'kantor_lat', nilai: '-6.200000' },
  { kunci: 'kantor_lng', nilai: '106.816666' },
  { kunci: 'kantor_radius_meter', nilai: '150' },
  { kunci: 'tarif_lembur_mode', nilai: 'rumus_173' },
  { kunci: 'tarif_lembur_per_jam', nilai: '25000' },
]

async function main() {
  const db = getDb()

  for (const item of defaultSettings) {
    await db
      .insert(schema.pengaturan)
      .values(item)
      .onConflictDoUpdate({
        target: schema.pengaturan.kunci,
        set: { nilai: item.nilai },
      })
  }
  console.log(`Seeded ${defaultSettings.length} pengaturan entries.`)

  const ownerEmail = process.env.SEED_OWNER_EMAIL?.trim().toLowerCase()
  const ownerName = process.env.SEED_OWNER_NAME?.trim() || 'Pemilik Usaha'

  if (ownerEmail) {
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())

    await db
      .insert(schema.pegawai)
      .values({
        nama: ownerName,
        email: ownerEmail,
        role: 'pemilik',
        jabatan: 'Pemilik',
        tglMasuk: today,
        gajiPokok: '0',
        jatahCuti: 12,
        aktif: true,
      })
      .onConflictDoNothing({ target: schema.pegawai.email })

    console.log(`Ensured owner account exists: ${ownerEmail}`)
  }
  else {
    console.log('SEED_OWNER_EMAIL is empty; skipped creating initial owner row.')
  }
}

main()
  .catch((err) => {
    console.error('Seed failed:', err)
    process.exitCode = 1
  })
  .finally(async () => {
    await closeDb()
  })
