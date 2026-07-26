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
  const onTokenRef = useRef(onToken)
  const onExpiredRef = useRef(onExpired)
  const onErrorRef = useRef(onError)

  onTokenRef.current = onToken
  onExpiredRef.current = onExpired
  onErrorRef.current = onError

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
          callback: (token) => onTokenRef.current?.(token),
          "expired-callback": () => onExpiredRef.current?.(),
          "error-callback": () => onErrorRef.current?.(),
        })
      })
      .catch((error) => onErrorRef.current?.(error))

    return () => {
      cancelled = true
      if (widgetIdRef.current != null && window.turnstile?.remove) {
        window.turnstile.remove(widgetIdRef.current)
        widgetIdRef.current = null
      }
    }
  }, [])

  return (
    <div
      className="guest-captcha-widget"
      ref={containerRef}
      aria-label="Verification check"
    />
  )
}
