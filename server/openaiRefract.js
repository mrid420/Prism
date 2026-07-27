import { readJsonBody } from '../lib/api/localApi.js'
import {
  enforceGuestRequestLimits,
  handleGuestLimitError,
  sendError,
} from '../lib/api/guestRequest.js'
import { attachCaptchaSessionHeader } from '../lib/api/guestCaptchaSession.js'
import { consumeGuestSplit, enforceGuestImportCharLimit } from '../lib/api/guestUsage.js'
import {
  buildAuthenticatedUsageSnapshot,
  enforceUserImport,
  getAccountUsageSnapshot,
  handlePlanLimitError,
} from '../lib/api/planLimits.js'
import { refract, streamRefract } from './openai/refract.js'
import { createPostHogClient, resolveDistinctId, resolveSessionId } from '../lib/api/posthog.js'

async function loadPlanUsageSnapshot(user) {
  if (!user) return null
  const snapshot = await getAccountUsageSnapshot(user)
  return buildAuthenticatedUsageSnapshot(snapshot)
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const body = req.body && typeof req.body === 'object' ? req.body : await readJsonBody(req)
  const transcript = typeof body?.transcript === 'string' ? body.transcript : ''
  const detailLevel = body?.detailLevel ?? 50
  const splitOptions = body?.splitOptions && typeof body.splitOptions === 'object'
    ? body.splitOptions
    : {}
  const wantsStream = body?.stream === true

  let guestUsage = null
  let _authResult

  try {
    _authResult = await enforceGuestRequestLimits(req, res, { consumeSplit: false })

    if (_authResult.user) {
      await enforceUserImport(_authResult.user, transcript)
    } else {
      enforceGuestImportCharLimit(transcript)
      guestUsage = await consumeGuestSplit(_authResult.fingerprintHash, { req })
    }
  } catch (error) {
    if (handleGuestLimitError(res, error)) return
    if (handlePlanLimitError(res, error)) return
    return sendError(res, error)
  }

  attachCaptchaSessionHeader(res, _authResult?.captchaSession)

  if (!wantsStream) {
    try {
      const { notes, conversationTitle } = await refract(transcript, detailLevel, splitOptions)
      const distinctId = resolveDistinctId(req, _authResult?.user, _authResult?.fingerprintHash)
      if (distinctId) {
        const posthog = createPostHogClient()
        const sessionId = resolveSessionId(req)
        void posthog.capture({
          distinctId,
          event: 'transcript_refracting_completed',
          properties: {
            note_count: notes.length,
            transcript_length: transcript.length,
            detail_level: detailLevel,
            ...(sessionId ? { $session_id: sessionId } : {}),
          },
        })
        void posthog.shutdown()
      }

      const planUsage = await loadPlanUsageSnapshot(_authResult?.user)
      return res.status(200).json({
        notes,
        ...(conversationTitle ? { conversationTitle } : {}),
        ...(guestUsage ? { guestUsage } : {}),
        ...(planUsage ? { planUsage } : {}),
      })
    } catch (error) {
      const distinctId = resolveDistinctId(req, _authResult?.user, _authResult?.fingerprintHash)
      const posthog = createPostHogClient()
      posthog.captureException(error, distinctId || undefined)
      void posthog.shutdown()
      return res.status(500).json({ error: error.message || 'Refract request failed.' })
    }
  }

  res.statusCode = 200
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  if (typeof res.flushHeaders === 'function') res.flushHeaders()

  const send = (payload) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`)
  }

  try {
    let streamNoteCount = 0
    const { usage, conversationTitle } = await streamRefract(transcript, detailLevel, splitOptions, {
      onNote: (note) => { streamNoteCount += 1; send({ type: 'note', note }) },
      onConversationTitle: (title) => {
        send({ type: 'conversationTitle', conversationTitle: title })
      },
    })
    const planUsage = await loadPlanUsageSnapshot(_authResult?.user)
    send({
      type: 'done',
      usage: usage ?? null,
      ...(conversationTitle ? { conversationTitle } : {}),
      ...(guestUsage ? { guestUsage } : {}),
      ...(planUsage ? { planUsage } : {}),
    })
    const distinctId = resolveDistinctId(req, _authResult?.user, _authResult?.fingerprintHash)
    if (distinctId) {
      const posthog = createPostHogClient()
      const sessionId = resolveSessionId(req)
      void posthog.capture({
        distinctId,
        event: 'transcript_refracting_completed',
        properties: {
          note_count: streamNoteCount,
          transcript_length: transcript.length,
          detail_level: detailLevel,
          streaming: true,
          ...(sessionId ? { $session_id: sessionId } : {}),
        },
      })
      void posthog.shutdown()
    }
    res.end()
  } catch (error) {
    const distinctId = resolveDistinctId(req, _authResult?.user, _authResult?.fingerprintHash)
    const posthog = createPostHogClient()
    posthog.captureException(error, distinctId || undefined)
    void posthog.shutdown()
    send({ type: 'error', error: error.message || 'Refract request failed.' })
    res.end()
  }
}
