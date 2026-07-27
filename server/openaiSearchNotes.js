import { readJsonBody } from '../lib/api/localApi.js'
import {
  enforceGuestRequestLimits,
  handleGuestLimitError,
  sendError,
} from '../lib/api/guestRequest.js'
import { attachCaptchaSessionHeader } from '../lib/api/guestCaptchaSession.js'
import { consumeGuestSearch } from '../lib/api/guestUsage.js'
import {
  buildAuthenticatedUsageSnapshot,
  enforceUserSearch,
  getAccountUsageSnapshot,
  handlePlanLimitError,
} from '../lib/api/planLimits.js'
import { searchNotes } from './openai/searchNotes.js'
import { createPostHogClient, resolveDistinctId, resolveSessionId } from '../lib/api/posthog.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const body = req.body && typeof req.body === 'object' ? req.body : await readJsonBody(req)
  const question = typeof body?.question === 'string' ? body.question : ''
  const notes = Array.isArray(body?.notes) ? body.notes : []

  let _authResult
  let guestSearchUsage = null

  try {
    _authResult = await enforceGuestRequestLimits(req, res, { consumeSplit: false })

    if (_authResult.user) {
      await enforceUserSearch(_authResult.user)
    } else {
      guestSearchUsage = await consumeGuestSearch(_authResult.fingerprintHash, { req })
    }
  } catch (error) {
    if (handleGuestLimitError(res, error)) return
    if (handlePlanLimitError(res, error)) return
    return sendError(res, error)
  }

  attachCaptchaSessionHeader(res, _authResult?.captchaSession)

  try {
    const result = await searchNotes(question, notes)
    const distinctId = resolveDistinctId(req, _authResult?.user, _authResult?.fingerprintHash)
    if (distinctId) {
      const posthog = createPostHogClient()
      const sessionId = resolveSessionId(req)
      void posthog.capture({
        distinctId,
        event: 'notes_searched',
        properties: {
          note_count: notes.length,
          ...(sessionId ? { $session_id: sessionId } : {}),
        },
      })
      void posthog.shutdown()
    }

    let planUsage = null
    if (_authResult?.user) {
      const snapshot = await getAccountUsageSnapshot(_authResult.user)
      planUsage = buildAuthenticatedUsageSnapshot(snapshot)
    }

    return res.status(200).json({
      ...result,
      ...(planUsage ? { planUsage } : {}),
      ...(guestSearchUsage ? { guestSearchUsage } : {}),
    })
  } catch (error) {
    if (handleGuestLimitError(res, error)) return
    if (handlePlanLimitError(res, error)) return
    const statusCode = error.message?.includes('Enter a question') ||
      error.message?.includes('do not have any saved notes')
      ? 400
      : 500
    return res.status(statusCode).json({ error: error.message || 'Search request failed.' })
  }
}
