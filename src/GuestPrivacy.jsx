// TODO: point at privacy policy page or file download when available.
const PRIVACY_POLICY_HREF = "/privacy-policy"

export default function GuestPrivacy() {
  return (
    <section id="privacy" className="guest-privacy" aria-label="Privacy">
      <div className="guest-what-is-prism-text">
        <p>
          <span className="guest-what-is-prism-lead">Your data stays yours.</span>
        </p>
        <p>
          <span className="guest-what-is-prism-body">
            <span className="guest-privacy-emphasis">Your conversations stay private.</span> All data
            is encrypted before it leaves your device.{" "}
            <span className="guest-privacy-emphasis">Prism never sells or shares your information.</span>{" "}
            AI only uses the context needed to respond to your requests and{" "}
            <span className="guest-privacy-emphasis">not to train external models.</span>
          </span>
        </p>
        <p>
          <a
            href={PRIVACY_POLICY_HREF}
            className="guest-privacy-policy-link guest-what-is-prism-lead"
            onClick={(event) => event.preventDefault()}
          >
            Read the full privacy policy
          </a>
        </p>
      </div>
    </section>
  )
}
