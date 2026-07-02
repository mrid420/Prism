import { DEFAULT_PLAN_ID, getPlan, getPlanFeature, getPlanLimit, hasUnlimitedLimit, ROLES } from './plans.js'

const DEFAULT_ADMIN_EMAILS = ['workmridul00@gmail.com']

function parseAdminEmails(rawValue) {
  const source = rawValue ?? (
    typeof process !== 'undefined'
      ? process.env.ADMIN_EMAILS ?? process.env.VITE_ADMIN_EMAILS ?? ''
      : typeof import.meta !== 'undefined'
        ? import.meta.env?.VITE_ADMIN_EMAILS ?? ''
        : ''
  )

  const emails = String(source)
    .split(',')
    .map(email => email.trim().toLowerCase())
    .filter(Boolean)

  if (emails.length > 0) return emails
  return DEFAULT_ADMIN_EMAILS
}

export function getAdminEmails() {
  return parseAdminEmails()
}

export function isAdminEmail(email) {
  const normalized = String(email ?? '').trim().toLowerCase()
  if (!normalized) return false
  return getAdminEmails().includes(normalized)
}

export function resolveRole(user, profile) {
  const email = user?.email ?? profile?.email ?? ''
  if (isAdminEmail(email)) return ROLES.ADMIN
  const profileRole = profile?.role?.trim().toLowerCase()
  if (profileRole === ROLES.ADMIN) return ROLES.ADMIN
  return ROLES.USER
}

export function resolvePlanId(profile) {
  const tier = profile?.subscription_tier?.trim().toLowerCase()
  if (tier && getPlan(tier).id === tier) return tier
  return DEFAULT_PLAN_ID
}

export function resolveAccountAccess(user, profile) {
  const role = resolveRole(user, profile)
  const planId = resolvePlanId(profile)
  const plan = getPlan(planId)

  return {
    role,
    planId,
    plan,
    bypassesLimits: role === ROLES.ADMIN,
    displayLabel: role === ROLES.ADMIN ? ROLES.ADMIN.toUpperCase() : plan.label,
  }
}

export function canUseFeature(access, featureKey) {
  if (access.bypassesLimits) return true
  return getPlanFeature(access.planId, featureKey)
}

export function getEffectiveLimit(access, limitKey) {
  if (access.bypassesLimits) return null
  return getPlanLimit(access.planId, limitKey)
}

export function isWithinLimit(access, limitKey, currentValue) {
  if (access.bypassesLimits || hasUnlimitedLimit(access.planId, limitKey)) return true
  const limit = getPlanLimit(access.planId, limitKey)
  return currentValue < limit
}

export function getHistoryCutoffDate(access) {
  if (access.bypassesLimits) return null

  const historyDays = getEffectiveLimit(access, 'historyDays')
  if (historyDays === null || historyDays === undefined) return null

  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - historyDays)
  return cutoff
}
