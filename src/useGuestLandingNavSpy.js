import { useEffect, useState } from "react"
import { resolveActiveGuestNavHref } from "./guestLandingNav.js"

export function useGuestLandingNavSpy(enabled) {
  const [activeHref, setActiveHref] = useState("")

  useEffect(() => {
    if (!enabled) {
      setActiveHref("")
      return undefined
    }

    let frameId = 0

    const updateActiveHref = () => {
      cancelAnimationFrame(frameId)
      frameId = requestAnimationFrame(() => {
        setActiveHref(resolveActiveGuestNavHref())
      })
    }

    updateActiveHref()
    window.addEventListener("scroll", updateActiveHref, { passive: true })
    window.addEventListener("resize", updateActiveHref)

    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener("scroll", updateActiveHref)
      window.removeEventListener("resize", updateActiveHref)
    }
  }, [enabled])

  return activeHref
}
