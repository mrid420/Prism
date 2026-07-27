import {
  DEFAULT_PLAN_ID,
  PLAN_IDS,
  PLAN_LABELS,
  PLANS,
  ROLES,
  getPlan,
  getPlanFeature,
  getPlanLabel,
  getPlanLimit,
  hasUnlimitedLimit,
  isKnownPlanId,
} from '../../lib/subscription/plans.js'
import {
  canUseFeature,
  getAdminEmails,
  getEffectiveLimit,
  getHistoryCutoffDate,
  isAdminEmail,
  isWithinLimit,
  resolveAccountAccess,
  resolvePlanId,
  resolveRole,
} from '../../lib/subscription/permissions.js'
import { PLAN_LIMIT_CODES } from '../../lib/subscription/errors.js'

export {
  DEFAULT_PLAN_ID,
  PLAN_IDS,
  PLAN_LABELS,
  PLANS,
  ROLES,
  PLAN_LIMIT_CODES,
  getPlan,
  getPlanFeature,
  getPlanLabel,
  getPlanLimit,
  hasUnlimitedLimit,
  isKnownPlanId,
  canUseFeature,
  getAdminEmails,
  getEffectiveLimit,
  getHistoryCutoffDate,
  isAdminEmail,
  isWithinLimit,
  resolveAccountAccess,
  resolvePlanId,
  resolveRole,
}

export function resolveSubscriptionTier(user, profile) {
  const access = resolveAccountAccess(user, profile)
  if (access.role === ROLES.ADMIN) return ROLES.ADMIN
  return access.planId
}

export function getSubscriptionTierLabel(tier) {
  if (tier === ROLES.ADMIN) return PLAN_LABELS[ROLES.ADMIN]
  return getPlanLabel(tier)
}

export function canExportForAccount(user, profile) {
  // UI hint only — local downloads must also call /api/export/authorize.
  return canUseFeature(resolveAccountAccess(user, profile), 'export')
}

export function getAccountLimits(user, profile) {
  const access = resolveAccountAccess(user, profile)
  return {
    importsPerMonth: getEffectiveLimit(access, 'importsPerMonth'),
    maxCharsPerImport: getEffectiveLimit(access, 'maxCharsPerImport'),
    maxClusters: getEffectiveLimit(access, 'maxClusters'),
    semanticSearchesPerMonth: getEffectiveLimit(access, 'semanticSearchesPerMonth'),
    historyDays: getEffectiveLimit(access, 'historyDays'),
  }
}
