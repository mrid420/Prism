import { readJsonBody } from '../lib/api/localApi.js'
import {
  enforceGuestRequestLimits,
  handleGuestLimitError,
  sendError,
} from '../lib/api/guestRequest.js'
import { consumeGuestSplit, enforceGuestImportCharLimit } from '../lib/api/guestUsage.js'
import {
  enforceUserImport,
  handlePlanLimitError,
} from '../lib/api/planLimits.js'
import { refract, streamRefract } from './openai/refract.js'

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
  let planUsage = null

  try {
    const guestResult = await enforceGuestRequestLimits(req, res, { consumeSplit: false })

    if (guestResult.user) {
      const importResult = await enforceUserImport(guestResult.user, transcript)
      planUsage = importResult.usage
    } else {
      enforceGuestImportCharLimit(transcript)
      guestUsage = await consumeGuestSplit(guestResult.fingerprintHash)
    }
  } catch (error) {
    if (handleGuestLimitError(res, error)) return
    if (handlePlanLimitError(res, error)) return
    return sendError(res, error)
  }

  if (!wantsStream) {
    try {
      const notes = await refract(transcript, detailLevel, splitOptions)
      return res.status(200).json({
        notes,
        ...(guestUsage ? { guestUsage } : {}),
        ...(planUsage ? { planUsage } : {}),
      })
    } catch (error) {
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
    const { usage } = await streamRefract(transcript, detailLevel, splitOptions, {
      onNote: (note) => send({ type: 'note', note }),
    })
    send({
      type: 'done',
      usage: usage ?? null,
      ...(guestUsage ? { guestUsage } : {}),
      ...(planUsage ? { planUsage } : {}),
    })
    res.end()
  } catch (error) {
    send({ type: 'error', error: error.message || 'Refract request failed.' })
    res.end()
  }
}
