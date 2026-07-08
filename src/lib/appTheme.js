export const APP_THEME_STORAGE_KEY = "prism-settings-theme"

export function readAppTheme() {
  if (typeof localStorage === "undefined") return "dark"
  try {
    const value = localStorage.getItem(APP_THEME_STORAGE_KEY)
    return value === "light" ? "light" : "dark"
  } catch {
    return "dark"
  }
}

export function writeAppTheme(theme) {
  if (typeof localStorage === "undefined") return
  try {
    localStorage.setItem(APP_THEME_STORAGE_KEY, theme === "light" ? "light" : "dark")
  } catch {
    // Ignore quota / privacy mode failures.
  }
}

export function resolveAppTheme(storedTheme, isAuthenticated) {
  if (!isAuthenticated) return "dark"
  return storedTheme === "light" ? "light" : "dark"
}
