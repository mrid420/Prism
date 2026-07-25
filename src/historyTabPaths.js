export const HISTORY_CHATS_PATH = "/chats"
export const HISTORY_CLUSTERS_PATH = "/clusters"

export function getHistoryTabFromPath(pathname = window.location.pathname) {
  if (pathname === HISTORY_CLUSTERS_PATH) return "clusters"
  if (pathname === HISTORY_CHATS_PATH) return "chats"
  return null
}

export function getPathForHistoryTab(tab) {
  return tab === "clusters" ? HISTORY_CLUSTERS_PATH : HISTORY_CHATS_PATH
}

export function setHistoryTabPath(tab, { replace = false } = {}) {
  const nextPath = getPathForHistoryTab(tab)
  if (window.location.pathname === nextPath && !window.location.hash) return

  const url = `${nextPath}${window.location.search}`
  if (replace) {
    window.history.replaceState(null, "", url)
  } else {
    window.history.pushState(null, "", url)
  }
}

export function isHistoryTabPath(pathname = window.location.pathname) {
  return pathname === HISTORY_CHATS_PATH || pathname === HISTORY_CLUSTERS_PATH
}
