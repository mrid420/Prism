import { useEffect, useState } from "react"
import CountryCodeCombobox from "./CountryCodeCombobox.jsx"
import { COUNTRY_CODES } from "./countryCallingCodes.js"
import SlideModalShell from "./SlideModalShell.jsx"

const PRIVACY_POLICY_HREF = "/privacy-policy"

const JOB_TITLES = [
  "Researcher",
  "Student",
  "Professional",
  "Founder / Builder",
  "Writer / Creator",
  "Just exploring",
]

const INITIAL_FORM = {
  name: "",
  jobTitle: "",
  email: "",
  countryIso: "US",
  phone: "",
  message: "",
}

function isValidEmail(value) {
  const email = String(value || "").trim()
  // Practical address check: local@domain.tld (no spaces / angle brackets).
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function getPhoneCountryCode(countryIso) {
  return COUNTRY_CODES.find((item) => item.iso === countryIso)?.code || ""
}

export default function GuestContactModal({ open, onClose }) {
  const [form, setForm] = useState(INITIAL_FORM)
  const [error, setError] = useState("")
  const [submitted, setSubmitted] = useState(false)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm(INITIAL_FORM)
    setError("")
    setSubmitted(false)
    setSending(false)
  }, [open])

  function updateField(field) {
    return (event) => {
      setForm((prev) => ({ ...prev, [field]: event.target.value }))
      if (error) setError("")
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (sending) return

    const name = form.name.trim()
    const email = form.email.trim()
    const phone = form.phone.trim()
    const message = form.message.trim()

    if (!name) {
      setError("Enter your name.")
      return
    }
    if (!form.jobTitle) {
      setError("Select a job title.")
      return
    }
    if (!email) {
      setError("Enter your email ID.")
      return
    }
    if (!isValidEmail(email)) {
      setError("Enter a valid email address.")
      return
    }

    setSending(true)
    setError("")

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          jobTitle: form.jobTitle,
          email,
          phoneCountryCode: getPhoneCountryCode(form.countryIso),
          phone,
          message,
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.error || "Failed to send message. Please try again.")
      }
      setSubmitted(true)
    } catch (submitError) {
      setError(submitError?.message || "Failed to send message. Please try again.")
    } finally {
      setSending(false)
    }
  }

  return (
    <SlideModalShell
      open={open}
      onClose={onClose}
      panelClassName="modal-auth modal-guest-contact"
      dialogLabelledBy="guest-contact-title"
    >
      {({ requestClose }) => (
        <div className="auth-modal-panel guest-contact-modal-panel">
          <button className="modal-close" type="button" onClick={requestClose} aria-label="Close">
            ×
          </button>

          {submitted ? (
            <div className="guest-contact-success">
              <h2 id="guest-contact-title" className="guest-contact-modal-title">
                Thanks for reaching out
              </h2>
              <p className="guest-contact-success__body">
                We&apos;ll get back to you soon.
              </p>
              <button
                type="button"
                className="guest-pricing-card__cta guest-pricing-card__cta--primary guest-contact-submit"
                onClick={requestClose}
              >
                Close
              </button>
            </div>
          ) : (
            <form className="guest-contact-form" onSubmit={handleSubmit} noValidate>
              <div className="guest-contact-modal-heading">
                <h2 id="guest-contact-title" className="guest-contact-modal-title">
                  Mail us
                </h2>
                <a
                  className="guest-contact-modal-email"
                  href="mailto:hello@goprism.io"
                >
                  hello@goprism.io
                </a>
              </div>

              <div className="guest-contact-row">
                <label className="guest-contact-field">
                  <span className="guest-contact-label">
                    Name:<span className="guest-contact-required" aria-hidden="true">*</span>
                  </span>
                  <input
                    className="guest-contact-input"
                    type="text"
                    name="name"
                    autoComplete="name"
                    placeholder="Your name"
                    value={form.name}
                    onChange={updateField("name")}
                    required
                  />
                </label>

                <label className="guest-contact-field">
                  <span className="guest-contact-label">
                    What do you do?<span className="guest-contact-required" aria-hidden="true">*</span>
                  </span>
                  <span className="guest-contact-select-wrap">
                    <select
                      className="guest-contact-input guest-contact-select"
                      name="jobTitle"
                      value={form.jobTitle}
                      onChange={updateField("jobTitle")}
                      required
                    >
                      <option value="" disabled>
                        Select Job Title
                      </option>
                      {JOB_TITLES.map((title) => (
                        <option key={title} value={title}>
                          {title}
                        </option>
                      ))}
                    </select>
                  </span>
                </label>
              </div>

              <label className="guest-contact-field">
                <span className="guest-contact-label">
                  Email ID
                  <span className="guest-contact-required" aria-hidden="true">*</span>
                </span>
                <input
                  className="guest-contact-input"
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={form.email}
                  onChange={updateField("email")}
                  required
                />
              </label>

              <div className="guest-contact-field">
                <span className="guest-contact-label">Phone number:</span>
                <span className="guest-contact-phone">
                  <CountryCodeCombobox
                    value={form.countryIso}
                    onChange={(countryIso) => {
                      setForm((prev) => ({ ...prev, countryIso }))
                      if (error) setError("")
                    }}
                  />
                  <input
                    className="guest-contact-input guest-contact-phone__number"
                    type="tel"
                    name="phone"
                    autoComplete="tel-national"
                    placeholder="0123456789"
                    value={form.phone}
                    onChange={updateField("phone")}
                  />
                </span>
              </div>

              <label className="guest-contact-field">
                <span className="guest-contact-label">Message</span>
                <textarea
                  className="guest-contact-input guest-contact-textarea"
                  name="message"
                  rows={4}
                  placeholder="Leave us a message..."
                  value={form.message}
                  onChange={updateField("message")}
                />
              </label>

              {error ? <p className="guest-contact-error">{error}</p> : null}

              <button
                type="submit"
                className="guest-pricing-card__cta guest-pricing-card__cta--primary guest-contact-submit"
                disabled={sending}
              >
                {sending ? "Sending..." : "Send"}
              </button>

              <p className="guest-contact-legal">
                By submitting this form you agree to our{" "}
                <a
                  href={PRIVACY_POLICY_HREF}
                  className="guest-contact-legal__link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  privacy policy
                </a>
                .
              </p>
            </form>
          )}
        </div>
      )}
    </SlideModalShell>
  )
}
