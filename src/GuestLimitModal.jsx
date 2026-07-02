import SlideModalShell from "./SlideModalShell.jsx"
import AuthForm from "./AuthForm.jsx"

export default function GuestLimitModal({ open, onClose }) {
  return (
    <SlideModalShell
      open={open}
      onClose={onClose}
      panelClassName="modal-auth modal-guest-limit"
      dialogLabelledBy="guest-limit-title"
      dialogDescribedBy="guest-limit-description"
    >
      {({ requestClose }) => (
        <div className="auth-modal-panel guest-limit-modal-panel">
          <button className="modal-close" type="button" onClick={requestClose} aria-label="Close">×</button>

          <h2 id="guest-limit-title" className="guest-limit-modal-title">
            Sign in to keep using Prism
          </h2>
          <p id="guest-limit-description" className="guest-limit-modal-copy">
            You&apos;ve reached the 3 free splits included
            <br />
            for trying Prism on this device.
          </p>

          <AuthForm active={open} />
        </div>
      )}
    </SlideModalShell>
  )
}
