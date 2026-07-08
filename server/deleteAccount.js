import { requireAuthUser, sendError } from '../lib/api/auth.js'
import { getSupabaseAdmin } from '../lib/api/supabaseAdmin.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const user = await requireAuthUser(req)
    const admin = getSupabaseAdmin()

    const { error } = await admin.auth.admin.deleteUser(user.id)
    if (error) {
      const deleteError = new Error(error.message || 'Could not delete account.')
      deleteError.statusCode = 500
      throw deleteError
    }

    return res.status(200).json({ deleted: true })
  } catch (error) {
    sendError(res, error)
  }
}
