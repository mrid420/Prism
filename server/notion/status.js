import { requireAuthUser, sendError } from '../../lib/api/auth.js'
import { getNotionIntegration, getNotionSettings } from '../../lib/api/notion.js'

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

    const settings = await getNotionSettings(user.id, integration.workspace_id)

    return res.status(200).json({
      connected: true,
      workspaceName: integration.workspace_name || 'Notion workspace',
      workspaceId: integration.workspace_id || null,
      hasDatabase: Boolean(settings?.notion_database_id),
      databaseId: settings?.notion_database_id || null,
      databaseParentPageId: settings?.notion_database_parent_page_id || null,
      pagesParentId: settings?.notion_pages_parent_id || null,
    })
  } catch (error) {
    sendError(res, error)
  }
}
