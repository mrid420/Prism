import { createHash } from 'node:crypto'
import { DEFAULT_PLAN_ID, getPlanLimit } from '../subscription/plans.js'
import { getSupabaseAdmin } from './supabaseAdmin.js'

export const GUEST_FREE_SPLITS = 3

export function getGuestMaxCharsPerImport() {
  return getPlanLimit(DEFAULT_PLAN_ID, 'maxCharsPerImport')
}

export function enforceGuestImportCharLimit(transcript) {
  const maxChars = getGuestMaxCharsPerImport()
  const charCount = String(transcript ?? '').length

  if (maxChars !== null && maxChars !== undefined && charCount > maxChars) {
    const error = new Error(
      `Imports are limited to ${maxChars.toLocaleString()} characters while trying Prism.`,
    )
    error.statusCode = 403
    error.code = 'GUEST_CHAR_LIMIT_EXCEEDED'
    error.limitKey = 'maxCharsPerImport'
    error.limits = { maxCharsPerImport: maxChars }
    throw error
  }
}

export function hashDeviceFingerprint(rawFingerprint) {
  const value = String(rawFingerprint || '').trim()
  if (!value) return ''
  return createHash('sha256').update(value).digest('hex')
}

export function getDeviceFingerprintFromRequest(req) {
  const header = req.headers?.['x-prism-device-id'] || req.headers?.['X-Prism-Device-Id'] || ''
  return hashDeviceFingerprint(header)
}

export async function getGuestSplitUsage(fingerprintHash) {
  if (!fingerprintHash) {
    return { useCount: 0, remaining: GUEST_FREE_SPLITS, limitReached: false }
  }

  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase.rpc('get_guest_split_usage', {
    p_fingerprint: fingerprintHash,
    p_limit: GUEST_FREE_SPLITS,
  })

  if (error) throw error

  const row = Array.isArray(data) ? data[0] : data
  const useCount = row?.use_count ?? 0
  const remaining = row?.remaining ?? Math.max(GUEST_FREE_SPLITS - useCount, 0)

  return {
    useCount,
    remaining,
    limitReached: Boolean(row?.limit_reached ?? useCount >= GUEST_FREE_SPLITS),
  }
}

export async function consumeGuestSplit(fingerprintHash) {
  if (!fingerprintHash) {
    const error = new Error('Guest device identification is required.')
    error.statusCode = 400
    error.code = 'GUEST_DEVICE_REQUIRED'
    throw error
  }

  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase.rpc('consume_guest_split', {
    p_fingerprint: fingerprintHash,
    p_limit: GUEST_FREE_SPLITS,
  })

  if (error) throw error

  const row = Array.isArray(data) ? data[0] : data
  const allowed = Boolean(row?.allowed)
  const useCount = row?.use_count ?? 0
  const remaining = row?.remaining ?? 0

  if (!allowed) {
    const limitError = new Error('You have used all of your free splits on this device.')
    limitError.statusCode = 403
    limitError.code = 'GUEST_LIMIT_EXCEEDED'
    limitError.guestUsage = { useCount, remaining: 0 }
    throw limitError
  }

  return { useCount, remaining }
}
