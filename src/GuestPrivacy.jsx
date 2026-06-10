// TODO: point at privacy policy page or file download when available.
const PRIVACY_POLICY_HREF = "/privacy-policy"

export default function GuestPrivacy() {
  return (
    <section id="privacy" className="guest-privacy" aria-label="Privacy">
      <div className="guest-what-is-prism-text">
        <p>
          <span className="guest-what-is-prism-lead">
            Prism stores your chats and notes securely through Supabase and keeps them private by default.
          </span>{" "}
          <span className="guest-what-is-prism-body">
            Only you can access your data unless you intentionally share it.
          </span>
        </p>
        <p>
          <span className="guest-what-is-prism-lead">
            Prism does not sell user data, does not share stored chats or notes with third-party AI companies
            for training,
          </span>{" "}
          <span className="guest-what-is-prism-body">
            and is designed with a privacy-first approach to ensure your information remains secure and under
            your control.
          </span>
        </p>
        <p>
          <span className="guest-what-is-prism-lead">
            Read the privacy policy{" "}
            <a
              href={PRIVACY_POLICY_HREF}
              className="guest-privacy-policy-link"
              onClick={(event) => event.preventDefault()}
            >
              here
            </a>
            .
          </span>
        </p>
      </div>
    </section>
  )
}
