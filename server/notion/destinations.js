import { requireAuthUser, sendError } from '../../api/lib/auth.js'
import { getNotionIntegration, listNotionDestinations } from '../../api/lib/notion.js'

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const user = await requireAuthUser(req)
    const integration = await getNotionIntegration(user.id)

    if (!integration?.access_token) {
      const error = new Error('Connect Notion before choosing a destination.')
      error.statusCode = 401
      throw error
    }

    const destinations = await listNotionDestinations(integration.access_token)
    return res.status(200).json({ destinations })
  } catch (error) {
    sendError(res, error)
  }
}
