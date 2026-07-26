import { readJsonBody } from '../lib/api/localApi.js'
import {
  enforceGuestRequestLimits,
  handleGuestLimitError,
  sendError,
} from '../lib/api/guestRequest.js'
import { attachCaptchaSessionHeader } from '../lib/api/guestCaptchaSession.js'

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
    const authResult = await enforceGuestRequestLimits(req, res, {
      consumeSplit: false,
      requireCaptcha: true,
    })

    if (authResult.user) {
      return res.status(200).json({ guest: false })
    }

    const captchaSession = authResult.captchaSession
    if (!captchaSession?.sessionToken) {
      const error = new Error('Complete the verification check before splitting.')
      error.statusCode = 403
      error.code = 'GUEST_CAPTCHA_REQUIRED'
      throw error
    }

    attachCaptchaSessionHeader(res, captchaSession)
    return res.status(200).json({
      guest: true,
      sessionToken: captchaSession.sessionToken,
      expiresIn: captchaSession.expiresIn ?? null,
      expiresAt: captchaSession.expiresAt ?? null,
    })
  } catch (error) {
    if (handleGuestLimitError(res, error)) return
    return sendError(res, error)
  }
}
