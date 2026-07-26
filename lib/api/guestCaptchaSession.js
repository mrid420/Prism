import { createHmac, timingSafeEqual } from 'node:crypto'
import { getSupabaseServiceRoleKey, getTurnstileSecretKey } from './serverEnv.js'

export const GUEST_CAPTCHA_SESSION_TTL_SECONDS = 600
export const GUEST_CAPTCHA_SESSION_HEADER = 'X-Prism-Captcha-Session'

function getSessionSigningSecret() {
  return getTurnstileSecretKey() || getSupabaseServiceRoleKey() || ''
}

function signPayload(payload, secret) {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left || ''))
  const b = Buffer.from(String(right || ''))
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export function mintGuestCaptchaSession(fingerprintHash) {
  const fingerprint = String(fingerprintHash || '').trim()
  const secret = getSessionSigningSecret()
  if (!fingerprint || !secret) return null

  const expiresAt = Math.floor(Date.now() / 1000) + GUEST_CAPTCHA_SESSION_TTL_SECONDS
  const payload = `${fingerprint}.${expiresAt}`
  const signature = signPayload(payload, secret)

  return {
    sessionToken: `${payload}.${signature}`,
    expiresIn: GUEST_CAPTCHA_SESSION_TTL_SECONDS,
    expiresAt: expiresAt * 1000,
  }
}

export function validateGuestCaptchaSession(sessionToken, fingerprintHash) {
  const token = String(sessionToken || '').trim()
  const fingerprint = String(fingerprintHash || '').trim()
  const secret = getSessionSigningSecret()
  if (!token || !fingerprint || !secret) return false

  const lastDot = token.lastIndexOf('.')
  if (lastDot <= 0) return false

  const payload = token.slice(0, lastDot)
  const signature = token.slice(lastDot + 1)
  const separator = payload.lastIndexOf('.')
  if (separator <= 0) return false

  const tokenFingerprint = payload.slice(0, separator)
  const expiresAt = Number(payload.slice(separator + 1))
  if (!tokenFingerprint || !Number.isFinite(expiresAt)) return false
  if (tokenFingerprint !== fingerprint) return false
  if (expiresAt < Math.floor(Date.now() / 1000)) return false

  const expected = signPayload(payload, secret)
  return safeEqual(signature, expected)
}

export function getCaptchaSessionFromRequest(req) {
  return String(
    req.headers?.['x-prism-captcha-session'] ||
    req.headers?.['X-Prism-Captcha-Session'] ||
    '',
  ).trim()
}

export function attachCaptchaSessionHeader(res, captchaSession) {
  const token = captchaSession?.sessionToken
  if (!token || !res || typeof res.setHeader !== 'function') return
  res.setHeader(GUEST_CAPTCHA_SESSION_HEADER, token)
}
