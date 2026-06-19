import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

const TOOLTIP_SHOW_DELAY_MS = 500
const TOOLTIP_DESKTOP_MEDIA_QUERY = "(min-width: 1024px)"

function useTooltipsEnabled() {
  const [enabled, setEnabled] = useState(
    () => typeof window !== "undefined" && window.matchMedia(TOOLTIP_DESKTOP_MEDIA_QUERY).matches,
  )

  useEffect(() => {
    const mediaQuery = window.matchMedia(TOOLTIP_DESKTOP_MEDIA_QUERY)
    const handleChange = (event) => setEnabled(event.matches)
    mediaQuery.addEventListener("change", handleChange)
    return () => mediaQuery.removeEventListener("change", handleChange)
  }, [])

  return enabled
}

export default function Tooltip({ label, children, className = "" }) {
  const tooltipsEnabled = useTooltipsEnabled()
  const wrapperRef = useRef(null)
  const showTimeoutRef = useRef(null)
  const [visible, setVisible] = useState(false)
  const [position, setPosition] = useState({ top: 0, left: 0 })

  const updatePosition = useCallback(() => {
    const wrapper = wrapperRef.current
    if (!wrapper) return

    const rect = wrapper.getBoundingClientRect()
    setPosition({
      top: rect.top,
      left: rect.left + rect.width / 2,
    })
  }, [])

  const show = useCallback(() => {
    clearTimeout(showTimeoutRef.current)
    showTimeoutRef.current = setTimeout(() => {
      updatePosition()
      setVisible(true)
    }, TOOLTIP_SHOW_DELAY_MS)
  }, [updatePosition])

  const hide = useCallback(() => {
    clearTimeout(showTimeoutRef.current)
    setVisible(false)
  }, [])

  useEffect(() => {
    if (!visible) return undefined

    updatePosition()
    window.addEventListener("resize", updatePosition)
    window.addEventListener("scroll", updatePosition, true)
    return () => {
      window.removeEventListener("resize", updatePosition)
      window.removeEventListener("scroll", updatePosition, true)
    }
  }, [visible, updatePosition])

  useEffect(() => () => clearTimeout(showTimeoutRef.current), [])

  if (!label || !tooltipsEnabled) return children

  return (
    <>
      <div
        ref={wrapperRef}
        className={`ui-tooltip${className ? ` ${className}` : ""}`}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocusCapture={show}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) hide()
        }}
      >
        {children}
      </div>
      {visible && createPortal(
        <span
          className="ui-tooltip-bubble ui-tooltip-bubble-portal"
          role="tooltip"
          style={{
            top: `${position.top}px`,
            left: `${position.left}px`,
          }}
        >
          {label}
        </span>,
        document.body,
      )}
    </>
  )
}
