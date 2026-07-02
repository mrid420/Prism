export const PLAN_IDS = Object.freeze({
  FREE: 'free',
  PRO: 'pro',
  TEAM: 'team',
  BUSINESS: 'business',
  ENTERPRISE: 'enterprise',
})

export const ROLES = Object.freeze({
  USER: 'user',
  ADMIN: 'admin',
})

export const PLAN_LABELS = Object.freeze({
  [PLAN_IDS.FREE]: 'FREE',
  [PLAN_IDS.PRO]: 'PRO',
  [PLAN_IDS.TEAM]: 'TEAM',
  [PLAN_IDS.BUSINESS]: 'BUSINESS',
  [PLAN_IDS.ENTERPRISE]: 'ENTERPRISE',
  [ROLES.ADMIN]: 'ADMIN',
})

/** @typedef {'importsPerMonth' | 'maxCharsPerImport' | 'maxClusters' | 'semanticSearchesPerMonth' | 'historyDays'} PlanLimitKey */
/** @typedef {'export'} PlanFeatureKey */

/**
 * Central subscription plan definitions.
 * Add a new paid tier by appending one entry here.
 */
export const PLANS = Object.freeze({
  [PLAN_IDS.FREE]: Object.freeze({
    id: PLAN_IDS.FREE,
    label: PLAN_LABELS[PLAN_IDS.FREE],
    limits: Object.freeze({
      importsPerMonth: 10,
      maxCharsPerImport: 50_000,
      maxClusters: 5,
      semanticSearchesPerMonth: 10,
      historyDays: 7,
    }),
    features: Object.freeze({
      export: false,
    }),
  }),
  [PLAN_IDS.PRO]: Object.freeze({
    id: PLAN_IDS.PRO,
    label: PLAN_LABELS[PLAN_IDS.PRO],
    limits: Object.freeze({
      importsPerMonth: null,
      maxCharsPerImport: null,
      maxClusters: null,
      semanticSearchesPerMonth: null,
      historyDays: null,
    }),
    features: Object.freeze({
      export: true,
    }),
  }),
  [PLAN_IDS.TEAM]: Object.freeze({
    id: PLAN_IDS.TEAM,
    label: PLAN_LABELS[PLAN_IDS.TEAM],
    limits: Object.freeze({
      importsPerMonth: null,
      maxCharsPerImport: null,
      maxClusters: null,
      semanticSearchesPerMonth: null,
      historyDays: null,
    }),
    features: Object.freeze({
      export: true,
    }),
  }),
})

export const DEFAULT_PLAN_ID = PLAN_IDS.FREE

export function isKnownPlanId(planId) {
  return Boolean(planId && PLANS[planId])
}

export function getPlan(planId) {
  return PLANS[planId] ?? PLANS[DEFAULT_PLAN_ID]
}

export function getPlanLabel(planId) {
  return PLAN_LABELS[planId] ?? PLAN_LABELS[DEFAULT_PLAN_ID]
}

export function getPlanLimit(planId, limitKey) {
  return getPlan(planId).limits[limitKey] ?? null
}

export function getPlanFeature(planId, featureKey) {
  return Boolean(getPlan(planId).features[featureKey])
}

export function hasUnlimitedLimit(planId, limitKey) {
  const value = getPlanLimit(planId, limitKey)
  return value === null || value === undefined
}
