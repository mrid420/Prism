const CACHE_VERSION = 1

function conversationsKey(userId) {
  return `prism-history-conversations-${userId}`
}

function clustersKey(userId) {
  return `prism-history-clusters-${userId}`
}

function readJson(key) {
  if (typeof localStorage === "undefined") return null
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.v !== CACHE_VERSION) return null
    return parsed
  } catch {
    return null
  }
}

function writeJson(key, payload) {
  if (typeof localStorage === "undefined") return
  try {
    localStorage.setItem(key, JSON.stringify({
      v: CACHE_VERSION,
      updatedAt: new Date().toISOString(),
      ...payload,
    }))
  } catch {}
}

export function readCachedConversations(userId) {
  if (!userId) return null
  const parsed = readJson(conversationsKey(userId))
  if (!parsed) return null
  return {
    conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
    deletedConversations: Array.isArray(parsed.deleted) ? parsed.deleted : [],
  }
}

export function writeCachedConversations(userId, conversations, deletedConversations) {
  if (!userId) return
  writeJson(conversationsKey(userId), {
    conversations: conversations ?? [],
    deleted: deletedConversations ?? [],
  })
}

export function readCachedClusterSnapshot(userId) {
  if (!userId) return null
  const parsed = readJson(clustersKey(userId))
  if (!parsed) return null
  return Array.isArray(parsed.clusters) ? parsed.clusters : []
}

export function writeCachedClusterSnapshot(userId, clusters) {
  if (!userId) return
  writeJson(clustersKey(userId), {
    clusters: clusters ?? [],
  })
}

export function clearHistorySidebarCache(userId) {
  if (!userId || typeof localStorage === "undefined") return
  try {
    localStorage.removeItem(conversationsKey(userId))
    localStorage.removeItem(clustersKey(userId))
  } catch {}
}
