import SlideModalShell from "./SlideModalShell.jsx"
import AuthForm from "./AuthForm.jsx"

export default function AuthModal({ open, onClose }) {
  return (
    <SlideModalShell open={open} onClose={onClose} panelClassName="modal-auth">
      {({ requestClose }) => (
        <div className="auth-modal-panel">
          <button className="modal-close" type="button" onClick={requestClose} aria-label="Close">×</button>
          <AuthForm active={open} />
        </div>
      )}
    </SlideModalShell>
  )
}
