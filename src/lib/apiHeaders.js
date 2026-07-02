import { supabase } from './supabase.js'
import { getDeviceFingerprint } from './guestFingerprint.js'

export async function buildPrismApiHeaders({ guest = false } = {}) {
  const headers = {}

  if (guest) {
    headers['X-Prism-Device-Id'] = await getDeviceFingerprint()
    return headers
  }

  const { data: { session } } = await supabase.auth.getSession()
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`
  }

  return headers
}

function createApiError(message, { code, status, guestUsage } = {}) {
  const error = new Error(message)
  if (code) error.code = code
  if (status) error.status = status
  if (guestUsage) error.guestUsage = guestUsage
  return error
}

export function isGuestBlockedError(error) {
  return error?.status === 503 || error?.code === 'GUEST_REQUEST_BLOCKED'
}

export function isGuestLimitError(error) {
  return error?.code === 'GUEST_LIMIT_EXCEEDED'
}

export { createApiError as createPrismApiError }
