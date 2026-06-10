const PRICING_SECTIONS = ["starter", "pro", "enterprise"]

export default function GuestPricing() {
  return (
    <section id="pricing" className="guest-pricing" aria-label="Pricing">
      <div className="guest-pricing-panel">
        {PRICING_SECTIONS.map((id) => (
          <div key={id} className="guest-pricing-section" />
        ))}
      </div>
      <p className="guest-pricing-tagline">
        No more <span className="guest-pricing-tagline-accent">infinite scrolling!</span>
      </p>
    </section>
  )
}
