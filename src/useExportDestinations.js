import { useCallback, useEffect, useState } from "react"
import {
  EXPORT_DESTINATIONS_CHANGED_EVENT,
  LOGSEQ_EXPORT_ENABLED_KEY,
  OBSIDIAN_EXPORT_ENABLED_KEY,
  readLogseqExportEnabled,
  readObsidianExportEnabled,
  writeLogseqExportEnabled,
  writeObsidianExportEnabled,
} from "./lib/exportDestinations.js"

function readPreferences() {
  return {
    obsidian: readObsidianExportEnabled(),
    logseq: readLogseqExportEnabled(),
  }
}

export function useExportDestinations() {
  const [obsidianEnabled, setObsidianEnabledState] = useState(() => readObsidianExportEnabled())
  const [logseqEnabled, setLogseqEnabledState] = useState(() => readLogseqExportEnabled())

  useEffect(() => {
    const syncFromStorage = () => {
      setObsidianEnabledState(readObsidianExportEnabled())
      setLogseqEnabledState(readLogseqExportEnabled())
    }

    const handleStorage = (event) => {
      if (
        event.key === OBSIDIAN_EXPORT_ENABLED_KEY ||
        event.key === LOGSEQ_EXPORT_ENABLED_KEY
      ) {
        syncFromStorage()
      }
    }

    window.addEventListener("storage", handleStorage)
    window.addEventListener(EXPORT_DESTINATIONS_CHANGED_EVENT, syncFromStorage)
    return () => {
      window.removeEventListener("storage", handleStorage)
      window.removeEventListener(EXPORT_DESTINATIONS_CHANGED_EVENT, syncFromStorage)
    }
  }, [])

  const setObsidianEnabled = useCallback((enabled) => {
    writeObsidianExportEnabled(enabled)
    setObsidianEnabledState(Boolean(enabled))
  }, [])

  const setLogseqEnabled = useCallback((enabled) => {
    writeLogseqExportEnabled(enabled)
    setLogseqEnabledState(Boolean(enabled))
  }, [])

  return {
    obsidianEnabled,
    setObsidianEnabled,
    logseqEnabled,
    setLogseqEnabled,
    preferences: {
      obsidian: obsidianEnabled,
      logseq: logseqEnabled,
    },
  }
}

export function useExportDestinationPreferences() {
  const [preferences, setPreferences] = useState(readPreferences)

  useEffect(() => {
    const syncFromStorage = () => setPreferences(readPreferences())

    const handleStorage = (event) => {
      if (
        event.key === OBSIDIAN_EXPORT_ENABLED_KEY ||
        event.key === LOGSEQ_EXPORT_ENABLED_KEY
      ) {
        syncFromStorage()
      }
    }

    window.addEventListener("storage", handleStorage)
    window.addEventListener(EXPORT_DESTINATIONS_CHANGED_EVENT, syncFromStorage)
    return () => {
      window.removeEventListener("storage", handleStorage)
      window.removeEventListener(EXPORT_DESTINATIONS_CHANGED_EVENT, syncFromStorage)
    }
  }, [])

  return preferences
}
