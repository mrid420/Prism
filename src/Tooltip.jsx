export default function Tooltip({ label, children, className = "" }) {
  if (!label) return children

  return (
    <div className={`ui-tooltip${className ? ` ${className}` : ""}`}>
      {children}
      <span className="ui-tooltip-bubble" role="tooltip">
        {label}
      </span>
    </div>
  )
}
