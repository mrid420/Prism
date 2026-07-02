import { buildPrismApiHeaders } from './apiHeaders.js'
import { getDeviceFingerprint } from './guestFingerprint.js'

export const GUEST_FREE_SPLITS = 3
const STORAGE_KEY = 'prism-guest-usage'

export function readLocalGuestUsage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    return {
      fingerprint: String(parsed.fingerprint || ''),
      useCount: Number(parsed.useCount) || 0,
      updatedAt: parsed.updatedAt ?? null,
    }
  } catch {
    return null
  }
}

export function writeLocalGuestUsage({ fingerprint, useCount }) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      fingerprint,
      useCount,
      updatedAt: Date.now(),
    }))
  } catch {
    // Ignore storage failures; server tracking still applies.
  }
}

export function getLocalGuestRemainingUses(fingerprint) {
  const local = readLocalGuestUsage()
  if (!local || local.fingerprint !== fingerprint) return GUEST_FREE_SPLITS
  return Math.max(GUEST_FREE_SPLITS - local.useCount, 0)
}

export async function getGuestRemainingUses() {
  const fingerprint = await getDeviceFingerprint()
  return getLocalGuestRemainingUses(fingerprint)
}

export function applyGuestUsage({ fingerprint, useCount }) {
  writeLocalGuestUsage({ fingerprint, useCount })
}

export async function syncGuestUsageFromServer() {
  const fingerprint = await getDeviceFingerprint()
  const headers = await buildPrismApiHeaders({ guest: true })

  const response = await fetch('/api/guest/usage', {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: '{}',
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data?.guest) return null

  applyGuestUsage({
    fingerprint,
    useCount: Number(data.useCount) || 0,
  })

  return {
    useCount: Number(data.useCount) || 0,
    remaining: Number(data.remaining) || 0,
    limitReached: Boolean(data.limitReached),
  }
}

export async function refreshGuestUsageAfterSplit(guestUsage) {
  if (!guestUsage || typeof guestUsage.useCount !== 'number') return
  const fingerprint = await getDeviceFingerprint()
  applyGuestUsage({ fingerprint, useCount: guestUsage.useCount })
}
