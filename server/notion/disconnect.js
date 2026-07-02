import { requireAuthUser, sendError } from '../../lib/api/auth.js'
import { disconnectNotionIntegration } from '../../lib/api/notion.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const user = await requireAuthUser(req)
    await disconnectNotionIntegration(user.id)
    return res.status(200).json({ disconnected: true })
  } catch (error) {
    sendError(res, error)
  }
}
