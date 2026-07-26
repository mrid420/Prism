import { supabase } from './supabase.js'
import { getDeviceFingerprint } from './guestFingerprint.js'

export async function buildPrismApiHeaders({
  guest = false,
  captchaToken = '',
  captchaSession = '',
} = {}) {
  const headers = {}

  if (!guest) {
    const { data: { session } } = await supabase.auth.getSession()
    if (session?.access_token) {
      headers.Authorization = `Bearer ${session.access_token}`
      return headers
    }
  }

  // Guests (and signed-out callers) must send a device id for rate-limited routes.
  headers['X-Prism-Device-Id'] = await getDeviceFingerprint()
  const trimmedSession = String(captchaSession || '').trim()
  if (guest && trimmedSession) {
    headers['X-Prism-Captcha-Session'] = trimmedSession
  }
  const trimmedCaptchaToken = String(captchaToken || '').trim()
  if (guest && trimmedCaptchaToken && !trimmedSession) {
    headers['X-Prism-Captcha-Token'] = trimmedCaptchaToken
  }
  return headers
}

function createApiError(message, { code, status, guestUsage, planUsage, limitKey, limits } = {}) {
  const error = new Error(message)
  if (code) error.code = code
  if (status) error.status = status
  if (guestUsage) error.guestUsage = guestUsage
  if (planUsage) error.planUsage = planUsage
  if (limitKey) error.limitKey = limitKey
  if (limits) error.limits = limits
  return error
}

export function isGuestBlockedError(error) {
  return error?.status === 503 || error?.code === 'GUEST_REQUEST_BLOCKED'
}

export function isGuestLimitError(error) {
  return error?.code === 'GUEST_LIMIT_EXCEEDED'
}

export function isGuestCharLimitError(error) {
  return error?.code === 'GUEST_CHAR_LIMIT_EXCEEDED'
}

export function isGuestCaptchaError(error) {
  return error?.code === 'GUEST_CAPTCHA_REQUIRED' || error?.code === 'GUEST_CAPTCHA_FAILED'
}

export function isPlanLimitError(error) {
  return Boolean(error?.code && String(error.code).startsWith('PLAN_'))
}

export { createApiError as createPrismApiError }
