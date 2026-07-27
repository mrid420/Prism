import { getBearerToken, sendError } from './auth.js'
import { consumeGuestSplit, getDeviceFingerprintFromRequest } from './guestUsage.js'
import { enforceGuestIpRateLimit } from './ipRateLimit.js'
import { enforceGuestCaptcha } from './turnstile.js'
import { createClient } from '@supabase/supabase-js'
import { getSupabaseAnonKey, getSupabaseUrl } from './serverEnv.js'

export { sendError }

export async function getOptionalAuthUser(req) {
  const token = getBearerToken(req)
  if (!token) return null

  const url = getSupabaseUrl()
  const anonKey = getSupabaseAnonKey()
  if (!url || !anonKey) return null

  const supabase = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data.user) return null
  return data.user
}

export async function enforceGuestRequestLimits(req, res, { consumeSplit = false, requireCaptcha = true } = {}) {
  const user = await getOptionalAuthUser(req)
  if (user) {
    return { user, guestUsage: null, captchaSession: null }
  }

  await enforceGuestIpRateLimit(req)

  const fingerprintHash = getDeviceFingerprintFromRequest(req)
  if (!fingerprintHash) {
    const error = new Error('Guest device identification is required.')
    error.statusCode = 400
    throw error
  }

  const captchaSession = requireCaptcha
    ? await enforceGuestCaptcha(req, { fingerprintHash })
    : null

  const guestUsage = consumeSplit
    ? await consumeGuestSplit(fingerprintHash, { req })
    : null

  return { user: null, guestUsage, fingerprintHash, captchaSession }
}

export function sendGuestLimitExceeded(res, error) {
  res.status(error?.statusCode || 403).json({
    error: error.message,
    code: error.code || 'GUEST_LIMIT_EXCEEDED',
    guestUsage: error.guestUsage ?? null,
  })
}

export function sendGuestBlocked(res) {
  res.status(503).json({
    error: 'Something went wrong. Please try again in a few minutes.',
  })
}

export function handleGuestLimitError(res, error) {
  if (error.code === 'GUEST_LIMIT_EXCEEDED') {
    sendGuestLimitExceeded(res, error)
    return true
  }

  if (error.code === 'GUEST_CHAR_LIMIT_EXCEEDED') {
    res.status(error?.statusCode || 403).json({
      error: error.message,
      code: error.code,
      limitKey: error.limitKey ?? null,
      limits: error.limits ?? null,
    })
    return true
  }

  if (error.code === 'GUEST_REQUEST_BLOCKED') {
    sendGuestBlocked(res)
    return true
  }

  if (error.code === 'GUEST_CAPTCHA_REQUIRED' || error.code === 'GUEST_CAPTCHA_FAILED') {
    res.status(error?.statusCode || 403).json({
      error: error.message,
      code: error.code,
    })
    return true
  }

  return false
}
