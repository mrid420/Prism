const PRICING_TIERS = [
  {
    id: "free",
    label: "Free",
    title: "Free",
    blurb: "Forever. No credit card required.",
    cta: "Continue",
    features: [
      { text: "10 imports per month", emphasis: "10 imports" },
      { text: "Maximum of 50,000 characters per import", emphasis: "Maximum of 50,000" },
      { text: "5 clusters", emphasis: "5 clusters" },
      { text: "5 semantic searches per month", emphasis: "5 semantic searches" },
      { text: "5 exports", emphasis: "5 exports" },
      { text: "A 7-day history", emphasis: "A 7-day history" },
      {
        text: "Custom keyword split mode disabled",
        emphasis: "Custom keyword split",
        negative: true,
      },
    ],
  },
  {
    id: "pro",
    label: "Pro",
    title: "Pro",
    blurb: "Use Prism to the fullest.",
    cta: "Get Pro",
    features: [
      { text: "Unlimited imports", emphasis: "Unlimited" },
      { text: "Unlimited clusters", emphasis: "Unlimited" },
      { text: "Unlimited semantic search", emphasis: "Unlimited" },
      { text: "100 exports/month", emphasis: "100" },
      { text: "Full history forever", emphasis: "Full history" },
      { text: "All split modes", emphasis: "All" },
    ],
  },
]

function FeatureIcon({ negative }) {
  if (negative) {
    return (
      <svg
        className="guest-pricing-card__feature-icon guest-pricing-card__feature-icon--cross"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    )
  }

  return (
    <svg
      className="guest-pricing-card__feature-icon guest-pricing-card__feature-icon--check"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3.2 8.2l3.1 3.1 6.5-6.6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function FeatureText({ feature }) {
  if (typeof feature === "string") {
    return feature
  }

  if (feature.emphasis) {
    const rest = feature.text.replace(feature.emphasis, "").trimStart()
    return (
      <>
        <span className="guest-pricing-card__feature-emphasis">{feature.emphasis}</span>
        {rest ? ` ${rest}` : null}
      </>
    )
  }

  return feature.text
}

export default function GuestPricing({ onSignIn }) {
  return (
    <section id="pricing" className="guest-pricing" aria-label="Pricing">
      <div className="guest-pricing-panel guest-pricing-panel--cards">
        {PRICING_TIERS.map((tier) => (
          <article
            key={tier.id}
            id={`pricing-${tier.id}`}
            data-pricing-tier={tier.id}
            className="guest-pricing-card"
            aria-label={`${tier.label} plan`}
          >
            <div className="guest-pricing-card__intro">
              <h3 className="guest-pricing-card__title">{tier.title}</h3>
              {tier.blurb ? <p className="guest-pricing-card__blurb">{tier.blurb}</p> : null}
            </div>

            <ul className="guest-pricing-card__features">
              {tier.features.map((feature) => {
                const key = typeof feature === "string" ? feature : feature.text
                const muted = typeof feature === "object" && feature.muted
                const negative = typeof feature === "object" && feature.negative
                return (
                  <li
                    key={key}
                    className={`guest-pricing-card__feature${muted ? " guest-pricing-card__feature--muted" : ""}${
                      negative ? " guest-pricing-card__feature--negative" : ""
                    }`}
                  >
                    <FeatureIcon negative={Boolean(negative)} />
                    <span className="guest-pricing-card__feature-text">
                      <FeatureText feature={feature} />
                    </span>
                  </li>
                )
              })}
            </ul>

            <button
              type="button"
              className={`guest-pricing-card__cta${
                tier.id === "free"
                  ? " guest-pricing-card__cta--primary"
                  : " guest-pricing-card__cta--secondary"
              }`}
              onClick={() => onSignIn?.()}
            >
              {tier.cta}
            </button>
          </article>
        ))}
      </div>
      <p className="guest-pricing-tagline">
        No more <span className="guest-pricing-tagline-accent">infinite scrolling</span>
      </p>
    </section>
  )
}
