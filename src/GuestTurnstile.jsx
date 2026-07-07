import { useEffect, useRef } from "react"
import { getTurnstileSiteKey } from "./lib/guestCaptcha.js"

let turnstileScriptPromise = null

function loadTurnstileScript() {
  if (typeof window === "undefined") return Promise.resolve()
  if (window.turnstile) return Promise.resolve()
  if (turnstileScriptPromise) return turnstileScriptPromise

  turnstileScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script")
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error("Failed to load verification script."))
    document.head.appendChild(script)
  })

  return turnstileScriptPromise
}

export default function GuestTurnstile({ onToken, onExpired, onError }) {
  const containerRef = useRef(null)
  const widgetIdRef = useRef(null)

  useEffect(() => {
    const siteKey = getTurnstileSiteKey()
    if (!siteKey) return undefined

    let cancelled = false

    loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return

        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: "auto",
          callback: (token) => onToken?.(token),
          "expired-callback": () => onExpired?.(),
          "error-callback": () => onError?.(),
        })
      })
      .catch((error) => onError?.(error))

    return () => {
      cancelled = true
      if (widgetIdRef.current != null && window.turnstile?.remove) {
        window.turnstile.remove(widgetIdRef.current)
        widgetIdRef.current = null
      }
    }
  }, [onToken, onExpired, onError])

  return (
    <div
      className="guest-captcha-widget"
      ref={containerRef}
      aria-label="Verification check"
    />
  )
}
