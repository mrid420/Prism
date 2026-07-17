export const DETAIL_LEVEL_STORAGE_KEY = "prism-settings-detail-level"
export const SPLIT_MODE_STORAGE_KEY = "prism-settings-split-mode"

export const DEFAULT_DETAIL_LEVEL = 50
export const DEFAULT_SPLIT_MODE = "content"

export const SPLIT_MODE_IDS = Object.freeze([
  "content",
  "topic",
  "action-items",
  "qa",
  "importance",
  "custom",
])

const VALID_SPLIT_MODES = new Set(SPLIT_MODE_IDS)

export function normalizeDetailLevel(value) {
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(parsed)) return DEFAULT_DETAIL_LEVEL
  return Math.min(100, Math.max(0, Math.round(parsed)))
}

export function normalizeSplitMode(value) {
  return VALID_SPLIT_MODES.has(value) ? value : DEFAULT_SPLIT_MODE
}

export function readDetailLevel() {
  if (typeof localStorage === "undefined") return DEFAULT_DETAIL_LEVEL
  try {
    return normalizeDetailLevel(localStorage.getItem(DETAIL_LEVEL_STORAGE_KEY))
  } catch {
    return DEFAULT_DETAIL_LEVEL
  }
}

export function writeDetailLevel(level) {
  if (typeof localStorage === "undefined") return
  try {
    localStorage.setItem(DETAIL_LEVEL_STORAGE_KEY, String(normalizeDetailLevel(level)))
  } catch {
    // Ignore quota / privacy mode failures.
  }
}

export function readSplitMode() {
  if (typeof localStorage === "undefined") return DEFAULT_SPLIT_MODE
  try {
    return normalizeSplitMode(localStorage.getItem(SPLIT_MODE_STORAGE_KEY))
  } catch {
    return DEFAULT_SPLIT_MODE
  }
}

export function writeSplitMode(mode) {
  if (typeof localStorage === "undefined") return
  try {
    localStorage.setItem(SPLIT_MODE_STORAGE_KEY, normalizeSplitMode(mode))
  } catch {
    // Ignore quota / privacy mode failures.
  }
}
