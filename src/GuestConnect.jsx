import { useState } from "react"
import discordIcon from "../assets/dscord.svg"
import GuestContactModal from "./GuestContactModal.jsx"

// TODO: replace with real social URLs when available.
const SOCIAL_LINKS = [
  {
    id: "x",
    title: "Follow us on X",
    body: "Stay in the loop with our latest product updates and insights.",
    cta: "Follow @Prism",
    href: "https://x.com/moond0g420",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    id: "discord",
    title: "Connect on Discord",
    body: "Collaborate, contribute, and build the community together.",
    cta: "Join Discord",
    href: "https://discord.gg/usFTbrCnnt",
    icon: <img src={discordIcon} alt="" />,
  },
  {
    id: "linkedin",
    title: "Connect on LinkedIn",
    body: "Follow Prism on LinkedIn for build updates and what's next.",
    cta: "Connect LinekdIn",
    href: "https://www.linkedin.com/",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
      </svg>
    ),
  },
]

export default function GuestConnect() {
  const [contactOpen, setContactOpen] = useState(false)

  return (
    <section id="connect" className="guest-connect" aria-label="Connect">
      <div className="guest-connect-panel">
        <div className="guest-connect-cta">
          <div className="guest-connect-cta__copy">
            <h2 className="guest-connect-cta__title">Let&apos;s Chat</h2>
            <p className="guest-connect-cta__body">
              There&apos;s more in your chats than you think. Prism helps you find it, faster.
            </p>
            <button
              type="button"
              className="guest-pricing-card__cta guest-pricing-card__cta--primary guest-connect-cta__button"
              onClick={() => setContactOpen(true)}
            >
              Mail us
            </button>
          </div>
        </div>

        <div className="guest-connect-social" role="list">
          {SOCIAL_LINKS.map((item) => (
            <article key={item.id} className="guest-connect-social__item" role="listitem">
              <div className="guest-connect-social__icon" aria-hidden="true">
                {item.icon}
              </div>
              <h3 className="guest-connect-social__title">{item.title}</h3>
              <p className="guest-connect-social__body">{item.body}</p>
              <a
                className="guest-pricing-card__cta guest-pricing-card__cta--primary guest-connect-social__button"
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {item.cta}
              </a>
            </article>
          ))}
        </div>

        <footer className="guest-site-footer">
          <p className="guest-site-footer__text">© {new Date().getFullYear()} Prism</p>
        </footer>
      </div>

      <GuestContactModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </section>
  )
}
