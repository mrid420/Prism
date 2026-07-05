import { readJsonBody } from '../../lib/api/localApi.js'
import { requireAuthUser, sendError } from '../../lib/api/auth.js'
import { enforceUserExport, handlePlanLimitError } from '../../lib/api/planLimits.js'
import { exportNotesToNotion, getAppOrigin, getNotionIntegration, getNotionSettings } from '../../lib/api/notion.js'
import { createPostHogClient, resolveSessionId } from '../../lib/api/posthog.js'

function normalizeExportNote(note) {
  return {
    id: note.id ? String(note.id) : null,
    title: String(note.title || 'Untitled note').trim() || 'Untitled note',
    content: String(note.content || ''),
    source: String(note.source || ''),
    colorIndex: note.colorIndex ?? note.color_index ?? null,
    colorLabel: note.colorLabel ?? null,
    splitMode: note.splitMode ?? note.split_mode ?? null,
    conversationId: note.conversationId ? String(note.conversationId) : null,
    conversationTitle: String(note.conversationTitle || note.sourceChat || '').trim(),
    conversationSourceType: String(note.conversationSourceType || note.sourceType || '').trim(),
    conversationSourceUrl: String(note.conversationSourceUrl || note.sourceUrl || '').trim(),
    platform: String(note.platform || '').trim(),
    clusterTitle: String(note.clusterTitle || '').trim(),
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const user = await requireAuthUser(req)
    await enforceUserExport(user)
    const body = req.body && typeof req.body === 'object' ? req.body : await readJsonBody(req)
    const destinationId = String(body.destinationId || '').trim()
    const mode = body.mode === 'pages' ? 'pages' : 'database'
    const destinationType = 'page'
    const databaseName = String(body.databaseName || '').trim()
    const notes = Array.isArray(body.notes) ? body.notes : []

    if (mode === 'pages' && !destinationId) {
      const error = new Error('Choose a Notion page to export to.')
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

    const settings = await getNotionSettings(user.id, integration.workspace_id)
    const exported = await exportNotesToNotion({
      accessToken: integration.access_token,
      userId: user.id,
      workspaceId: integration.workspace_id,
      settings,
      mode,
      destinationId,
      destinationType,
      databaseName,
      notes: notes.map(normalizeExportNote),
      appOrigin: getAppOrigin(req.headers?.origin),
    })

    const posthog = createPostHogClient()
    const sessionId = resolveSessionId(req)
    posthog.identify({ distinctId: user.id, properties: { email: user.email } })
    posthog.capture({
      distinctId: user.id,
      event: 'notes_exported_to_notion',
      properties: {
        exported_count: exported.exported?.length ?? 0,
        skipped_count: exported.skipped?.length ?? 0,
        mode,
        database_created: Boolean(exported.databaseCreated),
        ...(sessionId ? { $session_id: sessionId } : {}),
      },
    })
    await posthog.shutdown()
    return res.status(200).json({
      exportedCount: exported.exported?.length ?? 0,
      skippedCount: exported.skipped?.length ?? 0,
      databaseCreated: Boolean(exported.databaseCreated),
      databaseId: exported.databaseId ?? null,
      databaseUrl: exported.databaseUrl ?? null,
      mode: exported.mode,
      pages: exported.exported,
      skipped: exported.skipped,
    })
  } catch (error) {
    if (handlePlanLimitError(res, error)) return
    if (!error.statusCode || error.statusCode >= 500) {
      const posthog = createPostHogClient()
      posthog.captureException(error)
      await posthog.shutdown()
    }
    sendError(res, error)
  }
}
