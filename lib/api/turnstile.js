/* global process */
import {
  getCaptchaSessionFromRequest,
  mintGuestCaptchaSession,
  validateGuestCaptchaSession,
} from './guestCaptchaSession.js'
import { getClientIp } from './ipRateLimit.js'
import { getTurnstileSecretKey } from './serverEnv.js'

function isProductionRuntime() {
  return Boolean(
    process.env.VERCEL ||
    process.env.NODE_ENV === 'production',
  )
}

export function isTurnstileConfigured() {
  return Boolean(getTurnstileSecretKey())
}

export function getCaptchaTokenFromRequest(req) {
  return String(
    req.headers?.['x-prism-captcha-token'] ||
    req.headers?.['X-Prism-Captcha-Token'] ||
    '',
  ).trim()
}

export async function verifyTurnstileToken(token, remoteIp) {
  const secret = getTurnstileSecretKey()
  if (!secret) {
    if (isProductionRuntime()) {
      const error = new Error('Something went wrong. Please try again in a few minutes.')
      error.statusCode = 503
      error.code = 'GUEST_REQUEST_BLOCKED'
      throw error
    }
    return { success: true, skipped: true }
  }

  if (!token) {
    const error = new Error('Complete the verification check before splitting.')
    error.statusCode = 403
    error.code = 'GUEST_CAPTCHA_REQUIRED'
    throw error
  }

  const body = new URLSearchParams({
    secret,
    response: token,
  })
  if (remoteIp && remoteIp !== 'unknown') {
    body.set('remoteip', remoteIp)
  }

  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })

  const result = await response.json().catch(() => ({}))
  if (!response.ok || !result?.success) {
    const error = new Error('Verification failed. Please try the check again.')
    error.statusCode = 403
    error.code = 'GUEST_CAPTCHA_FAILED'
    throw error
  }

  return result
}

export async function enforceGuestCaptcha(req, { fingerprintHash } = {}) {
  const existingSession = getCaptchaSessionFromRequest(req)
  if (existingSession && fingerprintHash) {
    const valid = validateGuestCaptchaSession(existingSession, fingerprintHash)
    if (valid) {
      return {
        sessionToken: existingSession,
        reused: true,
      }
    }
  }

  await verifyTurnstileToken(getCaptchaTokenFromRequest(req), getClientIp(req))

  const minted = mintGuestCaptchaSession(fingerprintHash)
  if (!minted) {
    return null
  }

  return {
    sessionToken: minted.sessionToken,
    expiresIn: minted.expiresIn,
    expiresAt: minted.expiresAt,
    reused: false,
  }
}
