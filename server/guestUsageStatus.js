import { readJsonBody } from '../lib/api/localApi.js'
import {
  getOptionalAuthUser,
  handleGuestLimitError,
  sendError,
} from '../lib/api/guestRequest.js'
import { getDeviceFingerprintFromRequest, getGuestSplitUsage } from '../lib/api/guestUsage.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  if (req.body === undefined) {
    try {
      req.body = await readJsonBody(req)
    } catch {
      req.body = {}
    }
  }

  try {
    const user = await getOptionalAuthUser(req)
    if (user) {
      return res.status(200).json({ guest: false })
    }

    const fingerprintHash = getDeviceFingerprintFromRequest(req)
    if (!fingerprintHash) {
      return res.status(400).json({ error: 'Guest device identification is required.' })
    }

    const usage = await getGuestSplitUsage(fingerprintHash, { req })
    return res.status(200).json({
      guest: true,
      useCount: usage.useCount,
      remaining: usage.remaining,
      limitReached: usage.limitReached,
    })
  } catch (error) {
    if (handleGuestLimitError(res, error)) return
    return sendError(res, error)
  }
}
