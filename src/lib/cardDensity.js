export const CARD_DENSITY_STORAGE_KEY = "prism-settings-density"

export const CARD_DENSITY_OPTIONS = Object.freeze({
  comfortable: "comfortable",
  compact: "compact",
})

export function normalizeCardDensity(value) {
  if (value === CARD_DENSITY_OPTIONS.compact) return CARD_DENSITY_OPTIONS.compact
  if (value === CARD_DENSITY_OPTIONS.comfortable) return CARD_DENSITY_OPTIONS.comfortable
  return CARD_DENSITY_OPTIONS.comfortable
}

export function readCardDensity() {
  if (typeof localStorage === "undefined") return CARD_DENSITY_OPTIONS.comfortable
  try {
    return normalizeCardDensity(localStorage.getItem(CARD_DENSITY_STORAGE_KEY))
  } catch {
    return CARD_DENSITY_OPTIONS.comfortable
  }
}

export function writeCardDensity(density) {
  if (typeof localStorage === "undefined") return
  try {
    localStorage.setItem(CARD_DENSITY_STORAGE_KEY, normalizeCardDensity(density))
  } catch {
    // Ignore quota / privacy mode failures.
  }
}
