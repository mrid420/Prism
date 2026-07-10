import { resolveAccountAccess, canUseFeature, getEffectiveLimit } from '../subscription/permissions.js'
import { PLAN_LIMIT_CODES, createPlanLimitError } from '../subscription/errors.js'
import {
  consumeUserImport,
  consumeUserSearch,
  countActiveClusters,
  getUserUsage,
  loadUserProfile,
} from './userUsage.js'

export async function loadAccountAccess(user) {
  const profile = await loadUserProfile(user.id)
  return resolveAccountAccess(user, profile)
}

export async function getAccountUsageSnapshot(user) {
  const access = await loadAccountAccess(user)
  const importsLimit = getEffectiveLimit(access, 'importsPerMonth')
  const searchesLimit = getEffectiveLimit(access, 'semanticSearchesPerMonth')
  const usage = await getUserUsage(user.id, { importsLimit, searchesLimit })
  const clusterCount = await countActiveClusters(user.id)
  const maxClusters = getEffectiveLimit(access, 'maxClusters')

  return {
    access,
    usage,
    clusters: {
      count: clusterCount,
      remaining: maxClusters === null ? null : Math.max(maxClusters - clusterCount, 0),
      limit: maxClusters,
      limitReached: maxClusters !== null && clusterCount >= maxClusters,
    },
    features: {
      export: canUseFeature(access, 'export'),
    },
    limits: {
      importsPerMonth: importsLimit,
      maxCharsPerImport: getEffectiveLimit(access, 'maxCharsPerImport'),
      maxClusters,
      semanticSearchesPerMonth: searchesLimit,
      historyDays: getEffectiveLimit(access, 'historyDays'),
    },
  }
}

function formatUsagePayload(access, usage) {
  return {
    planId: access.planId,
    role: access.role,
    displayLabel: access.displayLabel,
    usage,
  }
}

export function buildAuthenticatedUsageSnapshot(snapshot) {
  return {
    guest: false,
    planId: snapshot.access.planId,
    role: snapshot.access.role,
    displayLabel: snapshot.access.displayLabel,
    usage: snapshot.usage,
    clusters: snapshot.clusters,
    features: snapshot.features,
    limits: snapshot.limits,
  }
}

export async function enforceUserImport(user, transcript) {
  const access = await loadAccountAccess(user)
  const importsLimit = getEffectiveLimit(access, 'importsPerMonth')
  const maxChars = getEffectiveLimit(access, 'maxCharsPerImport')
  const searchesLimit = getEffectiveLimit(access, 'semanticSearchesPerMonth')
  const charCount = String(transcript ?? '').length

  if (!access.bypassesLimits && maxChars !== null && charCount > maxChars) {
    const usage = await getUserUsage(user.id, { importsLimit, searchesLimit })
    throw createPlanLimitError(
      `Imports are limited to ${maxChars.toLocaleString()} characters on the ${access.plan.label} plan.`,
      {
        code: PLAN_LIMIT_CODES.CHARS,
        limitKey: 'maxCharsPerImport',
        planUsage: formatUsagePayload(access, usage),
      },
    )
  }

  const consumed = await consumeUserImport(user.id, {
    importsLimit,
    charCount,
    maxChars,
  })

  if (!access.bypassesLimits && !consumed.allowed) {
    const usage = await getUserUsage(user.id, { importsLimit, searchesLimit })

    if (maxChars !== null && charCount > maxChars) {
      throw createPlanLimitError(
        `Imports are limited to ${maxChars.toLocaleString()} characters on the ${access.plan.label} plan.`,
        {
          code: PLAN_LIMIT_CODES.CHARS,
          limitKey: 'maxCharsPerImport',
          planUsage: formatUsagePayload(access, usage),
        },
      )
    }

    throw createPlanLimitError(
      `You have used all ${importsLimit} imports included in your ${access.plan.label} plan this month.`,
      {
        code: PLAN_LIMIT_CODES.IMPORTS,
        limitKey: 'importsPerMonth',
        planUsage: formatUsagePayload(access, usage),
      },
    )
  }

  const usage = await getUserUsage(user.id, { importsLimit, searchesLimit })
  return { access, usage, consumed }
}

export async function enforceUserSearch(user) {
  const access = await loadAccountAccess(user)
  const importsLimit = getEffectiveLimit(access, 'importsPerMonth')
  const searchesLimit = getEffectiveLimit(access, 'semanticSearchesPerMonth')
  const consumed = await consumeUserSearch(user.id, { searchesLimit })

  if (!access.bypassesLimits && !consumed.allowed) {
    const usage = await getUserUsage(user.id, { importsLimit, searchesLimit })
    throw createPlanLimitError(
      `You have used all ${searchesLimit} semantic searches included in your ${access.plan.label} plan this month.`,
      {
        code: PLAN_LIMIT_CODES.SEARCHES,
        limitKey: 'semanticSearchesPerMonth',
        planUsage: formatUsagePayload(access, usage),
      },
    )
  }

  const usage = await getUserUsage(user.id, { importsLimit, searchesLimit })
  return { access, usage, consumed }
}

export async function enforceUserClusterCount(user, projectedClusterCount) {
  const access = await loadAccountAccess(user)
  if (access.bypassesLimits) {
    return { access, clusterCount: projectedClusterCount }
  }

  const maxClusters = getEffectiveLimit(access, 'maxClusters')
  if (maxClusters === null) {
    return { access, clusterCount: projectedClusterCount }
  }

  if (projectedClusterCount > maxClusters) {
    const clusterCount = await countActiveClusters(user.id)
    const importsLimit = getEffectiveLimit(access, 'importsPerMonth')
    const searchesLimit = getEffectiveLimit(access, 'semanticSearchesPerMonth')
    const usage = await getUserUsage(user.id, { importsLimit, searchesLimit })

    throw createPlanLimitError(
      `The ${access.plan.label} plan supports up to ${maxClusters} clusters.`,
      {
        code: PLAN_LIMIT_CODES.CLUSTERS,
        limitKey: 'maxClusters',
        planUsage: formatUsagePayload(access, {
          ...usage,
          clusters: {
            count: clusterCount,
            remaining: Math.max(maxClusters - clusterCount, 0),
            limit: maxClusters,
            limitReached: clusterCount >= maxClusters,
          },
        }),
      },
    )
  }

  return { access, clusterCount: projectedClusterCount }
}

export async function enforceUserExport(user) {
  const access = await loadAccountAccess(user)
  if (canUseFeature(access, 'export')) {
    return { access }
  }

  const importsLimit = getEffectiveLimit(access, 'importsPerMonth')
  const searchesLimit = getEffectiveLimit(access, 'semanticSearchesPerMonth')
  const usage = await getUserUsage(user.id, { importsLimit, searchesLimit })

  throw createPlanLimitError(
    'Export is not available on the Free plan.',
    {
      code: PLAN_LIMIT_CODES.EXPORT,
      limitKey: 'export',
      planUsage: formatUsagePayload(access, usage),
    },
  )
}

export function sendPlanLimitExceeded(res, error) {
  res.status(error?.statusCode || 403).json({
    error: error.message,
    code: error.code || 'PLAN_LIMIT_EXCEEDED',
    limitKey: error.limitKey ?? null,
    planUsage: error.planUsage ?? null,
  })
}

export function handlePlanLimitError(res, error) {
  if (!error?.code || !String(error.code).startsWith('PLAN_')) {
    return false
  }

  sendPlanLimitExceeded(res, error)
  return true
}
