import { useCallback, useEffect, useState } from "react"
import {
  DEFAULT_DETAIL_LEVEL,
  DEFAULT_SPLIT_MODE,
  DETAIL_LEVEL_STORAGE_KEY,
  SPLIT_MODE_STORAGE_KEY,
  normalizeDetailLevel,
  normalizeSplitMode,
  readDetailLevel,
  readSplitMode,
  writeDetailLevel,
  writeSplitMode,
} from "./lib/pasteDefaults.js"

export function usePasteDefaults(user) {
  const isAuthenticated = Boolean(user)
  const [detailLevel, setDetailLevelState] = useState(DEFAULT_DETAIL_LEVEL)
  const [splitMode, setSplitModeState] = useState(DEFAULT_SPLIT_MODE)
  const [defaultDetailLevel, setDefaultDetailLevelState] = useState(DEFAULT_DETAIL_LEVEL)
  const [defaultSplitMode, setDefaultSplitModeState] = useState(DEFAULT_SPLIT_MODE)

  useEffect(() => {
    if (!isAuthenticated) {
      setDetailLevelState(DEFAULT_DETAIL_LEVEL)
      setSplitModeState(DEFAULT_SPLIT_MODE)
      setDefaultDetailLevelState(DEFAULT_DETAIL_LEVEL)
      setDefaultSplitModeState(DEFAULT_SPLIT_MODE)
      return
    }

    const storedDetail = readDetailLevel()
    const storedSplit = readSplitMode()
    setDefaultDetailLevelState(storedDetail)
    setDefaultSplitModeState(storedSplit)
    setDetailLevelState(storedDetail)
    setSplitModeState(storedSplit)
  }, [isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated) return undefined

    const handleStorage = (event) => {
      if (event.key === DETAIL_LEVEL_STORAGE_KEY) {
        const next = readDetailLevel()
        setDefaultDetailLevelState(next)
        setDetailLevelState(next)
      }
      if (event.key === SPLIT_MODE_STORAGE_KEY) {
        const next = readSplitMode()
        setDefaultSplitModeState(next)
        setSplitModeState(next)
      }
    }

    window.addEventListener("storage", handleStorage)
    return () => window.removeEventListener("storage", handleStorage)
  }, [isAuthenticated])

  const setDetailLevel = useCallback((nextLevel) => {
    setDetailLevelState(normalizeDetailLevel(nextLevel))
  }, [])

  const setSplitMode = useCallback((nextMode) => {
    setSplitModeState(nextMode == null ? null : normalizeSplitMode(nextMode))
  }, [])

  const setDefaultDetailLevel = useCallback((nextLevel) => {
    const normalized = normalizeDetailLevel(nextLevel)
    writeDetailLevel(normalized)
    setDefaultDetailLevelState(normalized)
    setDetailLevelState(normalized)
  }, [])

  const setDefaultSplitMode = useCallback((nextMode) => {
    const normalized = normalizeSplitMode(nextMode)
    writeSplitMode(normalized)
    setDefaultSplitModeState(normalized)
    setSplitModeState(normalized)
  }, [])

  return {
    detailLevel,
    setDetailLevel,
    splitMode,
    setSplitMode,
    defaultDetailLevel,
    setDefaultDetailLevel,
    defaultSplitMode,
    setDefaultSplitMode,
  }
}
