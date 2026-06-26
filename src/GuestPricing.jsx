const ALL_PRICING_TIERS = [
  { id: "free", label: "Free" },
  { id: "pro", label: "Pro" },
  { id: "team", label: "Team" },
]

// Launch: Free tier only. Post-launch: replace with ALL_PRICING_TIERS.
const LAUNCH_PRICING_TIERS = ALL_PRICING_TIERS.filter((tier) => tier.id === "free")

export default function GuestPricing() {
  const pricingTiers = LAUNCH_PRICING_TIERS
  const isLaunchPricing = pricingTiers.length < ALL_PRICING_TIERS.length

  return (
    <section id="pricing" className="guest-pricing" aria-label="Pricing">
      <div
        className={`guest-pricing-panel${isLaunchPricing ? " guest-pricing-panel--launch" : ""}`}
      >
        <div className="guest-pricing-panel__inset" aria-hidden="true" />
        {pricingTiers.map((tier) => (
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
