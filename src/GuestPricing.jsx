const PRICING_TIERS = [
  { id: "free", label: "Free" },
  { id: "pro", label: "Pro" },
  { id: "team", label: "Team" },
]

export default function GuestPricing() {
  return (
    <section id="pricing" className="guest-pricing" aria-label="Pricing">
      <div className="guest-pricing-panel">
        <div className="guest-pricing-panel__inset" aria-hidden="true" />
        {PRICING_TIERS.map((tier) => (
          <article
            key={tier.id}
            id={`pricing-${tier.id}`}
            data-pricing-tier={tier.id}
            className="guest-pricing-section"
            aria-label={`${tier.label} plan`}
          >
            <p className="guest-pricing-section__label">{tier.label}</p>
          </article>
        ))}
        <div className="guest-pricing-panel__inset" aria-hidden="true" />
      </div>
      <p className="guest-pricing-tagline">
        No more <span className="guest-pricing-tagline-accent">infinite scrolling!</span>
      </p>
    </section>
  )
}
