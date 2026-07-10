import { buildPrismApiHeaders } from './apiHeaders.js'

let activeRefreshRequest = 0

export async function syncPlanUsageFromServer() {
  const headers = await buildPrismApiHeaders()
  const response = await fetch('/api/plan/usage', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({}),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || 'Could not load plan usage.')
  }

  if (data.guest) {
    return { guest: true, ...data }
  }

  return {
    guest: false,
    planId: data.planId,
    role: data.role,
    displayLabel: data.displayLabel,
    usage: data.usage,
    clusters: data.clusters,
    features: data.features,
    limits: data.limits,
  }
}

export function applyPlanUsageResponse(current, next) {
  if (!next || next.guest) return current
  return next
}

function isUsageCountsPayload(value) {
  return Boolean(value?.imports || value?.searches)
}

export function mergeAuthenticatedPlanUsage(current, next) {
  if (!next) return current

  if (next.guest === false && next.usage) {
    return {
      ...(current ?? {}),
      guest: false,
      planId: next.planId ?? current?.planId,
      role: next.role ?? current?.role,
      displayLabel: next.displayLabel ?? current?.displayLabel,
      usage: next.usage,
      clusters: next.clusters ?? current?.clusters,
      features: next.features ?? current?.features,
      limits: next.limits ?? current?.limits,
    }
  }

  if (next.usage && isUsageCountsPayload(next.usage)) {
    return {
      ...(current ?? {}),
      guest: false,
      planId: next.planId ?? current?.planId,
      role: next.role ?? current?.role,
      displayLabel: next.displayLabel ?? current?.displayLabel,
      usage: next.usage,
      clusters: next.clusters ?? current?.clusters,
      features: next.features ?? current?.features,
      limits: next.limits ?? current?.limits,
    }
  }

  if (isUsageCountsPayload(next)) {
    return {
      ...(current ?? {}),
      usage: next,
      limits: current?.limits,
      clusters: current?.clusters,
      features: current?.features,
    }
  }

  return current
}

export function applyPlanUsageUpdate(setPlanUsage, update) {
  if (!update || !setPlanUsage) return
  activeRefreshRequest += 1
  setPlanUsage(prev => mergeAuthenticatedPlanUsage(prev, update))
}

export async function refreshPlanUsage(setPlanUsage) {
  if (!setPlanUsage) return null

  const requestId = ++activeRefreshRequest
  try {
    const snapshot = await syncPlanUsageFromServer()
    if (requestId !== activeRefreshRequest) return snapshot
    if (!snapshot?.guest) setPlanUsage(snapshot)
    return snapshot
  } catch {
    return null
  }
}
