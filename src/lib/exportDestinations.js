export const OBSIDIAN_EXPORT_ENABLED_KEY = "prism-settings-export-obsidian"
export const LOGSEQ_EXPORT_ENABLED_KEY = "prism-settings-export-logseq"
export const EXPORT_DESTINATIONS_CHANGED_EVENT = "prism-export-destinations-changed"

function readEnabledFlag(key, fallback = true) {
  if (typeof localStorage === "undefined") return fallback
  try {
    const value = localStorage.getItem(key)
    if (value == null) return fallback
    return value !== "0" && value !== "false"
  } catch {
    return fallback
  }
}

function writeEnabledFlag(key, enabled) {
  if (typeof localStorage === "undefined") return
  try {
    localStorage.setItem(key, enabled ? "1" : "0")
  } catch {
    // Ignore quota / privacy mode failures.
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(EXPORT_DESTINATIONS_CHANGED_EVENT))
  }
}

export function readObsidianExportEnabled() {
  return readEnabledFlag(OBSIDIAN_EXPORT_ENABLED_KEY, true)
}

export function writeObsidianExportEnabled(enabled) {
  writeEnabledFlag(OBSIDIAN_EXPORT_ENABLED_KEY, Boolean(enabled))
}

export function readLogseqExportEnabled() {
  return readEnabledFlag(LOGSEQ_EXPORT_ENABLED_KEY, true)
}

export function writeLogseqExportEnabled(enabled) {
  writeEnabledFlag(LOGSEQ_EXPORT_ENABLED_KEY, Boolean(enabled))
}

export function isExportDestinationEnabled(destination, preferences) {
  if (destination === "obsidian") return preferences?.obsidian !== false
  if (destination === "logseq") return preferences?.logseq !== false
  return true
}
