import { useEffect, useRef, useState } from "react"
import {
  GUEST_HOME_PATH,
  GUEST_LANDING_NAV_CLICK_EVENT,
  GUEST_SIGN_IN_PATH,
  isGuestLandingPath,
  resolveActiveGuestNavHref,
  setGuestLandingPath,
} from "./guestLandingNav.js"

export function useGuestLandingNavSpy(enabled, { syncUrl = true } = {}) {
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
      const nextHref = pendingHrefRef.current || resolveActiveGuestNavHref()
      setActiveHref(nextHref)

      if (!syncUrl) return
      if (window.location.pathname === GUEST_SIGN_IN_PATH) return

      if (isGuestLandingPath(window.location.pathname) || window.location.hash) {
        setGuestLandingPath(nextHref || GUEST_HOME_PATH, { replace: true })
      }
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
  }, [enabled, syncUrl])

  return activeHref
}
