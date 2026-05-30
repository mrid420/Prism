import { requireAuthUser, sendError } from '../lib/auth.js'
import { getNotionIntegration } from '../lib/notion.js'

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const user = await requireAuthUser(req)
    const integration = await getNotionIntegration(user.id)

    if (!integration?.access_token) {
      return res.status(200).json({ connected: false })
    }

    return res.status(200).json({
      connected: true,
      workspaceName: integration.workspace_name || 'Notion workspace',
    })
  } catch (error) {
    sendError(res, error)
  }
}
