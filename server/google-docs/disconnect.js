import { requireAuthUser, sendError } from '../../api/lib/auth.js'
import { disconnectGoogleDocsIntegration } from '../../api/lib/googleDocs.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const user = await requireAuthUser(req)
    await disconnectGoogleDocsIntegration(user.id)
    return res.status(200).json({ ok: true })
  } catch (error) {
    sendError(res, error)
  }
}
