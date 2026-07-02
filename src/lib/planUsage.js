import { buildPrismApiHeaders } from './apiHeaders.js'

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
