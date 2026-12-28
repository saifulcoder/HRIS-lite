import { requireDb } from '../../database'
import { requireAuthUser } from '../../utils/auth'
import { getAppSettings } from '../../utils/settings'

export default defineEventHandler(async (event) => {
  await requireAuthUser(event)
  const db = requireDb()
  return getAppSettings(db)
})
