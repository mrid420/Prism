import { useCallback, useEffect, useState } from "react"
import {
  CARD_DENSITY_STORAGE_KEY,
  normalizeCardDensity,
  readCardDensity,
  writeCardDensity,
} from "./lib/cardDensity.js"

export function useCardDensity() {
  const [density, setDensityState] = useState(() => readCardDensity())

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === CARD_DENSITY_STORAGE_KEY) {
        setDensityState(readCardDensity())
      }
    }
    window.addEventListener("storage", handleStorage)
    return () => window.removeEventListener("storage", handleStorage)
  }, [])

  const setDensity = useCallback((nextDensity) => {
    const normalized = normalizeCardDensity(nextDensity)
    writeCardDensity(normalized)
    setDensityState(normalized)
  }, [])

  return { density, setDensity }
}
