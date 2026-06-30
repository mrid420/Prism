import { requireAuthUser, sendError } from '../../api/lib/auth.js'
import { getGoogleDocsIntegration, getGoogleDocsSettings } from '../../api/lib/googleDocs.js'

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const user = await requireAuthUser(req)
    const integration = await getGoogleDocsIntegration(user.id)

    if (!integration?.access_token) {
      return res.status(200).json({ connected: false })
    }

    const settings = await getGoogleDocsSettings(user.id)

    return res.status(200).json({
      connected: true,
      hasDocument: Boolean(settings?.google_document_id),
      documentId: settings?.google_document_id || null,
      documentUrl: settings?.google_document_url || null,
    })
  } catch (error) {
    sendError(res, error)
  }
}
