import { useCallback, useEffect, useState } from "react"
import {
  APP_THEME_STORAGE_KEY,
  readAppTheme,
  resolveAppTheme,
  writeAppTheme,
} from "./lib/appTheme.js"

export function useAppTheme(user) {
  const [theme, setThemeState] = useState(() => readAppTheme())
  const isAuthenticated = Boolean(user)
  const resolvedTheme = resolveAppTheme(theme, isAuthenticated)

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === APP_THEME_STORAGE_KEY) {
        setThemeState(readAppTheme())
      }
    }
    window.addEventListener("storage", handleStorage)
    return () => window.removeEventListener("storage", handleStorage)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    if (isAuthenticated) {
      root.dataset.theme = resolvedTheme
    } else {
      delete root.dataset.theme
    }
    return () => {
      delete root.dataset.theme
    }
  }, [isAuthenticated, resolvedTheme])

  const setTheme = useCallback((nextTheme) => {
    const normalized = nextTheme === "light" ? "light" : "dark"
    writeAppTheme(normalized)
    setThemeState(normalized)
  }, [])

  return { theme, resolvedTheme, setTheme }
}
