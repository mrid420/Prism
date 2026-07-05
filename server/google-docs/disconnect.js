import { requireAuthUser, sendError } from '../../lib/api/auth.js'
import { disconnectGoogleDocsIntegration } from '../../lib/api/googleDocs.js'
import { createPostHogClient, resolveSessionId } from '../../lib/api/posthog.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const user = await requireAuthUser(req)
    await disconnectGoogleDocsIntegration(user.id)
    const posthog = createPostHogClient()
    const sessionId = resolveSessionId(req)
    posthog.identify({ distinctId: user.id, properties: { email: user.email } })
    posthog.capture({
      distinctId: user.id,
      event: 'google_docs_disconnected',
      properties: { ...(sessionId ? { $session_id: sessionId } : {}) },
    })
    await posthog.shutdown()
    return res.status(200).json({ ok: true })
  } catch (error) {
    sendError(res, error)
  }
}
