import { useEffect, useRef, useState } from "react"
import {
  getGoogleOAuthRedirectUrl,
  signInWithGoogle,
  signInWithPassword,
} from "./lib/supabase.js"

export default function AuthForm({ active = true }) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [err, setErr] = useState("")
  const passwordRef = useRef(null)
  const googleOAuthUrlRef = useRef("")

  function beginGoogleRedirect(url) {
    try {
      sessionStorage.setItem("prism-auth-return", "1")
    } catch {
      // Ignore storage failures; bootstrap still works without the message.
    }
    window.location.assign(url)
  }

  useEffect(() => {
    if (!active) return

    setEmail("")
    setPassword("")
    setPasswordVisible(false)
    setErr("")
    setLoading(false)
    setGoogleLoading(false)
    googleOAuthUrlRef.current = ""

    let cancelled = false

    getGoogleOAuthRedirectUrl()
      .then((url) => {
        if (cancelled) return
        googleOAuthUrlRef.current = url
      })
      .catch(() => {
        // Fall back to fetching on click if prefetch fails.
      })

    return () => {
      cancelled = true
    }
  }, [active])

  useEffect(() => {
    if (passwordVisible) passwordRef.current?.focus()
  }, [passwordVisible])

  async function handleGoogleSignIn() {
    setGoogleLoading(true)
    setErr("")

    const cachedUrl = googleOAuthUrlRef.current
    if (cachedUrl) {
      beginGoogleRedirect(cachedUrl)
      return
    }

    try {
      await signInWithGoogle()
    } catch (error) {
      setErr(error.message)
      setGoogleLoading(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setErr("")

    if (!passwordVisible) {
      if (!email.trim()) {
        setErr("Enter your email address.")
        return
      }
      setPasswordVisible(true)
      return
    }

    setLoading(true)
    try {
      await signInWithPassword({ email, password })
      // Modal closes from App once onAuthStateChange confirms the session.
    } catch (error) {
      setErr(error.message)
      setLoading(false)
    }
  }

  const authBusy = loading || googleLoading

  return (
    <>
      <div className="auth-modal-google-block">
        <button
          className="auth-modal-google"
          type="button"
          onClick={handleGoogleSignIn}
          disabled={authBusy}
          aria-busy={googleLoading}
        >
          <span className="auth-modal-google-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" focusable="false">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z" />
              <path fill="#EA4335" d="M12 5.37c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.08 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37z" />
            </svg>
          </span>
          <span className="auth-modal-google-word">
            {googleLoading ? "Redirecting to Google…" : "Continue with Google"}
          </span>
        </button>
        <p className="auth-modal-legal">
          By continuing, you agree to the
          <br className="auth-modal-legal__br auth-modal-legal__br--mobile" />
          {" "}
          <span className="auth-modal-legal__tail">
            <a
              href="#terms-of-service"
              className="auth-modal-legal__link"
              onClick={(event) => event.preventDefault()}
            >
              Terms of Service
            </a>{" "}
            and
            <br className="auth-modal-legal__br auth-modal-legal__br--desktop" />
            {" "}
            <a
              href="#privacy-notice"
              className="auth-modal-legal__link"
              onClick={(event) => event.preventDefault()}
            >
              Privacy Notice
            </a>
            .
          </span>
        </p>
      </div>

      <div className="auth-modal-divider">
        <span>or</span>
      </div>

      <form className="auth-modal-form" onSubmit={handleSubmit}>
        <div className="auth-modal-fields">
          <input
            className="auth-modal-input"
            type="email"
            required
            placeholder="Enter your Email address...."
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoFocus
          />
          {passwordVisible && (
            <input
              ref={passwordRef}
              className="auth-modal-input auth-modal-input--password"
              type="password"
              required
              minLength={6}
              placeholder="Enter your password...."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </div>

        {err && <p className="auth-modal-error">{err}</p>}

        <button className="auth-modal-submit" type="submit" disabled={authBusy}>
          {loading ? "Working…" : "Continue with your Email"}
        </button>
      </form>
    </>
  )
}
