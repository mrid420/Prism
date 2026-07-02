import SlideModalShell from "./SlideModalShell.jsx"

const LIMIT_COPY = {
  importsPerMonth: {
    title: "Monthly import limit reached",
    description: (limits) =>
      `You have used all ${limits.importsPerMonth} imports included in your Free plan this month.`,
  },
  maxCharsPerImport: {
    title: "Import is too large",
    description: (limits) =>
      `Imports are limited to ${limits.maxCharsPerImport?.toLocaleString()} characters on the Free plan.`,
  },
  maxClusters: {
    title: "Cluster limit reached",
    description: (limits) =>
      `The Free plan supports up to ${limits.maxClusters} clusters.`,
  },
  semanticSearchesPerMonth: {
    title: "Monthly search limit reached",
    description: (limits) =>
      `You have used all ${limits.semanticSearchesPerMonth} semantic searches included in your Free plan this month.`,
  },
  export: {
    title: "Export is not available",
    description: () => "Export is not included in the Free plan.",
  },
}

export default function PlanLimitModal({
  open,
  onClose,
  limitKey = null,
  message = "",
  limits = null,
  showComingSoon = true,
}) {
  const preset = limitKey ? LIMIT_COPY[limitKey] : null
  const title = preset?.title ?? "Plan limit reached"
  const description = message || (preset && limits ? preset.description(limits) : "You have reached a limit on your current plan.")

  return (
    <SlideModalShell
      open={open}
      onClose={onClose}
      panelClassName="modal-auth modal-guest-limit modal-plan-limit"
      dialogLabelledBy="plan-limit-title"
      dialogDescribedBy="plan-limit-description"
    >
      {({ requestClose }) => (
        <div className="auth-modal-panel guest-limit-modal-panel plan-limit-modal-panel">
          <button className="modal-close" type="button" onClick={requestClose} aria-label="Close">×</button>

          <h2 id="plan-limit-title" className="guest-limit-modal-title">
            {title}
          </h2>
          <p id="plan-limit-description" className="guest-limit-modal-copy">
            {description}
          </p>

          {showComingSoon ? (
            <p className="plan-limit-coming-soon">More subscription plans coming soon.</p>
          ) : null}
        </div>
      )}
    </SlideModalShell>
  )
}
