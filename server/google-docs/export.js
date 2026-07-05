import { readJsonBody } from '../../lib/api/localApi.js'
import { requireAuthUser, sendError } from '../../lib/api/auth.js'
import { enforceUserExport, handlePlanLimitError } from '../../lib/api/planLimits.js'
import { exportNotesToGoogleDocs, getGoogleDocsIntegration } from '../../lib/api/googleDocs.js'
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
    createdAt: note.createdAt ?? note.created_at ?? null,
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
    const notes = Array.isArray(body.notes) ? body.notes : []

    if (notes.length === 0) {
      const error = new Error('There are no notes to export.')
      error.statusCode = 400
      throw error
    }

    const integration = await getGoogleDocsIntegration(user.id)
    if (!integration?.access_token) {
      const error = new Error('Connect Google Docs before exporting.')
      error.statusCode = 401
      throw error
    }

    const exported = await exportNotesToGoogleDocs({
      userId: user.id,
      notes: notes.map(normalizeExportNote),
    })

    const posthog = createPostHogClient()
    const sessionId = resolveSessionId(req)
    posthog.identify({ distinctId: user.id, properties: { email: user.email } })
    posthog.capture({
      distinctId: user.id,
      event: 'notes_exported_to_google_docs',
      properties: {
        exported_count: exported.exported?.length ?? 0,
        skipped_count: exported.skipped?.length ?? 0,
        document_created: Boolean(exported.documentCreated),
        ...(sessionId ? { $session_id: sessionId } : {}),
      },
    })
    await posthog.shutdown()
    return res.status(200).json({
      exportedCount: exported.exported?.length ?? 0,
      skippedCount: exported.skipped?.length ?? 0,
      documentCreated: Boolean(exported.documentCreated),
      documentId: exported.documentId ?? null,
      documentUrl: exported.documentUrl ?? null,
      exported: exported.exported,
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
