import { useEffect, useRef, useState } from "react"
import {
  GUEST_LANDING_NAV_CLICK_EVENT,
  resolveActiveGuestNavHref,
} from "./guestLandingNav.js"

export function useGuestLandingNavSpy(enabled) {
  const [activeHref, setActiveHref] = useState("")
  const pendingHrefRef = useRef("")
  const scrollIdleTimerRef = useRef(0)

  useEffect(() => {
    if (!enabled) {
      setActiveHref("")
      return undefined
    }

    let frameId = 0

    const applyActiveHref = () => {
      setActiveHref(pendingHrefRef.current || resolveActiveGuestNavHref())
    }

    const updateActiveHref = () => {
      cancelAnimationFrame(frameId)
      frameId = requestAnimationFrame(applyActiveHref)

      window.clearTimeout(scrollIdleTimerRef.current)
      scrollIdleTimerRef.current = window.setTimeout(() => {
        pendingHrefRef.current = ""
        applyActiveHref()
      }, 120)
    }

    const handleNavClick = (event) => {
      pendingHrefRef.current = event.detail?.href ?? ""
      applyActiveHref()
    }

    applyActiveHref()
    window.addEventListener("scroll", updateActiveHref, { passive: true })
    window.addEventListener("resize", updateActiveHref)
    window.addEventListener(GUEST_LANDING_NAV_CLICK_EVENT, handleNavClick)

    return () => {
      cancelAnimationFrame(frameId)
      window.clearTimeout(scrollIdleTimerRef.current)
      window.removeEventListener("scroll", updateActiveHref)
      window.removeEventListener("resize", updateActiveHref)
      window.removeEventListener(GUEST_LANDING_NAV_CLICK_EVENT, handleNavClick)
    }
  }, [enabled])

  return activeHref
}
