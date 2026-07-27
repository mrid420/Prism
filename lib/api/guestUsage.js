import { createHash } from 'node:crypto'
import { DEFAULT_PLAN_ID, getPlanLimit } from '../subscription/plans.js'
import { getClientIp } from './ipRateLimit.js'
import { getSupabaseAdmin } from './supabaseAdmin.js'

export const GUEST_FREE_SPLITS = 3
export const GUEST_FREE_SEARCHES = 5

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

function ipUsageKey(ip) {
  const normalized = String(ip || '').trim()
  if (!normalized || normalized === 'unknown') return ''
  return `ip:${hashDeviceFingerprint(normalized)}`
}

function searchUsageKey(fingerprintHash) {
  const fingerprint = String(fingerprintHash || '').trim()
  if (!fingerprint) return ''
  return `search:${fingerprint}`
}

function searchIpUsageKey(ip) {
  const normalized = String(ip || '').trim()
  if (!normalized || normalized === 'unknown') return ''
  return `search-ip:${hashDeviceFingerprint(normalized)}`
}

function resolveGuestIp(ipOrReq) {
  if (!ipOrReq) return ''
  if (typeof ipOrReq === 'string') return ipOrReq
  return getClientIp(ipOrReq)
}

function mergeUsageSnapshots(usages, limit) {
  const useCount = Math.max(0, ...usages.map(usage => usage.useCount))
  const remaining = Math.max(limit - useCount, 0)
  return {
    useCount,
    remaining,
    limitReached: useCount >= limit,
  }
}

async function getUsageForKey(key, limit) {
  if (!key) {
    return { useCount: 0, remaining: limit, limitReached: false }
  }

  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase.rpc('get_guest_split_usage', {
    p_fingerprint: key,
    p_limit: limit,
  })

  if (error) throw error

  const row = Array.isArray(data) ? data[0] : data
  const useCount = row?.use_count ?? 0
  const remaining = row?.remaining ?? Math.max(limit - useCount, 0)

  return {
    useCount,
    remaining,
    limitReached: Boolean(row?.limit_reached ?? useCount >= limit),
  }
}

async function consumeUsageForKey(key, limit) {
  if (!key) {
    const error = new Error('Guest device identification is required.')
    error.statusCode = 400
    error.code = 'GUEST_DEVICE_REQUIRED'
    throw error
  }

  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase.rpc('consume_guest_split', {
    p_fingerprint: key,
    p_limit: limit,
  })

  if (error) throw error

  const row = Array.isArray(data) ? data[0] : data
  return {
    allowed: Boolean(row?.allowed),
    useCount: row?.use_count ?? 0,
    remaining: row?.remaining ?? 0,
  }
}

function guestLimitKeys(fingerprintHash, ip) {
  const keys = []
  if (fingerprintHash) keys.push(fingerprintHash)
  const ipKey = ipUsageKey(ip)
  if (ipKey) keys.push(ipKey)
  return keys
}

function guestSearchKeys(fingerprintHash, ip) {
  const keys = []
  const searchKey = searchUsageKey(fingerprintHash)
  if (searchKey) keys.push(searchKey)
  const searchIpKey = searchIpUsageKey(ip)
  if (searchIpKey) keys.push(searchIpKey)
  return keys
}

export async function getGuestSplitUsage(fingerprintHash, { ip, req } = {}) {
  const resolvedIp = resolveGuestIp(ip ?? req)
  const keys = guestLimitKeys(fingerprintHash, resolvedIp)
  if (keys.length === 0) {
    return { useCount: 0, remaining: GUEST_FREE_SPLITS, limitReached: false }
  }

  const usages = await Promise.all(keys.map(key => getUsageForKey(key, GUEST_FREE_SPLITS)))
  return mergeUsageSnapshots(usages, GUEST_FREE_SPLITS)
}

export async function consumeGuestSplit(fingerprintHash, { ip, req } = {}) {
  if (!fingerprintHash) {
    const error = new Error('Guest device identification is required.')
    error.statusCode = 400
    error.code = 'GUEST_DEVICE_REQUIRED'
    throw error
  }

  const resolvedIp = resolveGuestIp(ip ?? req)
  const keys = guestLimitKeys(fingerprintHash, resolvedIp)

  const precheck = await Promise.all(keys.map(key => getUsageForKey(key, GUEST_FREE_SPLITS)))
  if (precheck.some(usage => usage.limitReached)) {
    const usage = mergeUsageSnapshots(precheck, GUEST_FREE_SPLITS)
    const limitError = new Error('You have used all of your free splits on this device.')
    limitError.statusCode = 403
    limitError.code = 'GUEST_LIMIT_EXCEEDED'
    limitError.guestUsage = { useCount: usage.useCount, remaining: 0 }
    throw limitError
  }

  let primary = null
  for (const key of keys) {
    const result = await consumeUsageForKey(key, GUEST_FREE_SPLITS)
    if (key === fingerprintHash) primary = result
    if (!result.allowed) {
      const limitError = new Error('You have used all of your free splits on this device.')
      limitError.statusCode = 403
      limitError.code = 'GUEST_LIMIT_EXCEEDED'
      limitError.guestUsage = { useCount: result.useCount, remaining: 0 }
      throw limitError
    }
  }

  return primary ?? {
    useCount: GUEST_FREE_SPLITS,
    remaining: 0,
  }
}

export async function consumeGuestSearch(fingerprintHash, { ip, req } = {}) {
  if (!fingerprintHash) {
    const error = new Error('Guest device identification is required.')
    error.statusCode = 400
    error.code = 'GUEST_DEVICE_REQUIRED'
    throw error
  }

  const resolvedIp = resolveGuestIp(ip ?? req)
  const keys = guestSearchKeys(fingerprintHash, resolvedIp)
  if (keys.length === 0) {
    const error = new Error('Guest device identification is required.')
    error.statusCode = 400
    error.code = 'GUEST_DEVICE_REQUIRED'
    throw error
  }

  const precheck = await Promise.all(keys.map(key => getUsageForKey(key, GUEST_FREE_SEARCHES)))
  if (precheck.some(usage => usage.limitReached)) {
    const usage = mergeUsageSnapshots(precheck, GUEST_FREE_SEARCHES)
    const limitError = new Error('You have used all free semantic searches on this device. Sign in to continue.')
    limitError.statusCode = 403
    limitError.code = 'GUEST_LIMIT_EXCEEDED'
    limitError.guestUsage = { useCount: usage.useCount, remaining: 0 }
    throw limitError
  }

  for (const key of keys) {
    const result = await consumeUsageForKey(key, GUEST_FREE_SEARCHES)
    if (!result.allowed) {
      const limitError = new Error('You have used all free semantic searches on this device. Sign in to continue.')
      limitError.statusCode = 403
      limitError.code = 'GUEST_LIMIT_EXCEEDED'
      limitError.guestUsage = { useCount: result.useCount, remaining: 0 }
      throw limitError
    }
  }

  const usage = mergeUsageSnapshots(
    await Promise.all(keys.map(key => getUsageForKey(key, GUEST_FREE_SEARCHES))),
    GUEST_FREE_SEARCHES,
  )
  return usage
}
