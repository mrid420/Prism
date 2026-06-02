import { readJsonBody } from '../../api/lib/localApi.js'
import { requireAuthUser, sendError } from '../../api/lib/auth.js'
import { exportNotesToNotion, getNotionIntegration } from '../../api/lib/notion.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const user = await requireAuthUser(req)
    const body = req.body && typeof req.body === 'object' ? req.body : await readJsonBody(req)
    const destinationId = String(body.destinationId || '').trim()
    const destinationType = body.destinationType === 'database' ? 'database' : 'page'
    const notes = Array.isArray(body.notes) ? body.notes : []

    if (!destinationId) {
      const error = new Error('Choose a Notion page or database to export to.')
      error.statusCode = 400
      throw error
    }

    if (notes.length === 0) {
      const error = new Error('There are no notes to export.')
      error.statusCode = 400
      throw error
    }

    const integration = await getNotionIntegration(user.id)
    if (!integration?.access_token) {
      const error = new Error('Connect Notion before exporting.')
      error.statusCode = 401
      throw error
    }

    const exported = await exportNotesToNotion({
      accessToken: integration.access_token,
      destinationId,
      destinationType,
      notes: notes.map(note => ({
        title: String(note.title || 'Untitled note').trim() || 'Untitled note',
        content: String(note.content || ''),
      })),
    })

    return res.status(200).json({
      exportedCount: exported.length,
      pages: exported,
    })
  } catch (error) {
    sendError(res, error)
  }
}
