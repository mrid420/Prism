const SUBSCRIPTION_TIER_LABELS = {
  admin: "ADMIN",
  free: "FREE",
  pro: "PRO",
  team: "TEAM",
}

const ADMIN_EMAILS = (import.meta.env.VITE_ADMIN_EMAILS ?? "")
  .split(",")
  .map(email => email.trim().toLowerCase())
  .filter(Boolean)

const ADMIN_USERNAMES = (import.meta.env.VITE_ADMIN_USERNAMES ?? "bigadicka")
  .split(",")
  .map(username => username.trim().toLowerCase())
  .filter(Boolean)

export function resolveSubscriptionTier(user, profile) {
  const email = user?.email?.trim().toLowerCase() ?? ""
  const username = (
    profile?.username
    ?? user?.email?.split("@")[0]
    ?? ""
  ).trim().toLowerCase()
  const profileTier = profile?.subscription_tier?.trim().toLowerCase()

  if (email && ADMIN_EMAILS.includes(email)) return "admin"
  if (username && ADMIN_USERNAMES.includes(username)) return "admin"
  if (profileTier && SUBSCRIPTION_TIER_LABELS[profileTier]) return profileTier

  return "free"
}

export function getSubscriptionTierLabel(tier) {
  return SUBSCRIPTION_TIER_LABELS[tier] ?? SUBSCRIPTION_TIER_LABELS.free
}
