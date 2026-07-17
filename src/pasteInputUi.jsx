import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import Tooltip from "./Tooltip.jsx"

const DETAIL_SLIDER_BROAD_TOOLTIP = "Less Notes"
const DETAIL_SLIDER_TRACK_TOOLTIP = "Choose number of notes"
const DETAIL_SLIDER_GRANULAR_TOOLTIP = "More Notes"

const DETAIL_SLIDER_SEGMENT_COUNT = 12

export const SPLIT_MODE_LABELS = {
  content: "By Content",
  topic: "By Topic",
  "action-items": "By Action Items",
  qa: "By Q&A",
  importance: "By Importance",
  custom: "By Custom Keywords",
}

export function getSplitModeLabel(mode) {
  return SPLIT_MODE_LABELS[mode] ?? null
}

export function getSplitButtonLabel(loading, loadingMessage) {
  if (!loading) return "Split"
  switch (loadingMessage) {
    case "Fetching conversation...":
      return "Fetching..."
    case "Extracting topics...":
      return "Extracting..."
    default:
      return loadingMessage || "Splitting..."
  }
}

export function CopyIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )
}

export function EyeIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

const DETAIL_SLIDER_MIN = 0
const DETAIL_SLIDER_MAX = 100
const DETAIL_SLIDER_SEGMENT_STEP = Math.round(DETAIL_SLIDER_MAX / (DETAIL_SLIDER_SEGMENT_COUNT - 1))
const DETAIL_SLIDER_LABEL_NUDGE_STEPS = 4
const DETAIL_SLIDER_LABEL_NUDGE = DETAIL_SLIDER_SEGMENT_STEP * DETAIL_SLIDER_LABEL_NUDGE_STEPS

function DetailSliderRangeInput({
  value,
  onChange,
  disabled = false,
  readOnly = false,
  ariaLabel,
  tabIndex = 0,
}) {
  const handleValue = readOnly || !onChange
    ? undefined
    : (event) => onChange(Number(event.target.value))

  return (
    <input
      type="range"
      min={DETAIL_SLIDER_MIN}
      max={DETAIL_SLIDER_MAX}
      value={value}
      onChange={handleValue}
      onInput={handleValue}
      className="detail-slider-input"
      disabled={disabled || readOnly}
      aria-label={ariaLabel}
      tabIndex={readOnly ? -1 : tabIndex}
    />
  )
}

function DetailSliderCompact({ value, onChange, disabled = false, readOnly = false }) {
  return (
    <div
      className={`detail-slider detail-slider-compact${readOnly ? " detail-slider-readonly" : ""}`}
      aria-label={`Detail level: ${value}`}
    >
      <div className="detail-slider-track-wrap detail-slider-track-wrap-compact">
        <div className="detail-slider-input-hit-wrap detail-slider-input-hit-wrap-compact">
          <DetailSliderRangeInput
            value={value}
            onChange={onChange}
            disabled={disabled}
            readOnly={readOnly}
            ariaLabel={`Detail level: ${value}`}
          />
        </div>
      </div>
    </div>
  )
}

export function DetailSlider({ value, onChange, disabled = false, readOnly = false, compact = false, tutorialGlow = false }) {
  if (compact) {
    return (
      <DetailSliderCompact
        value={value}
        onChange={onChange}
        disabled={disabled}
        readOnly={readOnly}
      />
    )
  }

  return (
    <DetailSliderFull
      value={value}
      onChange={onChange}
      disabled={disabled}
      readOnly={readOnly}
      tutorialGlow={tutorialGlow}
    />
  )
}

function DetailSliderFull({ value, onChange, disabled = false, readOnly = false, tutorialGlow = false }) {
  const segmentsRef = useRef(null)
  const trackWrapRef = useRef(null)

  const handleBroadClick = useCallback(() => {
    if (readOnly || disabled) return
    onChange?.(Math.max(DETAIL_SLIDER_MIN, value - DETAIL_SLIDER_LABEL_NUDGE))
  }, [disabled, onChange, readOnly, value])

  const handleGranularClick = useCallback(() => {
    if (readOnly || disabled) return
    onChange?.(Math.min(DETAIL_SLIDER_MAX, value + DETAIL_SLIDER_LABEL_NUDGE))
  }, [disabled, onChange, readOnly, value])

  const syncTrackMetrics = useCallback(() => {
    const segments = segmentsRef.current
    const trackWrap = trackWrapRef.current
    if (!segments || !trackWrap) return

    const segmentEls = segments.querySelectorAll(".detail-slider-segment")
    if (!segmentEls.length) return

    const thumbSize = parseFloat(getComputedStyle(trackWrap).getPropertyValue("--detail-slider-thumb-size")) || 10
    const thumbInset = thumbSize / 2
    const first = segmentEls[0]
    const last = segmentEls[segmentEls.length - 1]
    const lineStart = segments.offsetLeft + first.offsetLeft + first.offsetWidth / 2
    const lastDashRight = segments.offsetLeft + last.offsetLeft + last.offsetWidth
    const lineEnd = lastDashRight - thumbInset
    const travel = lineEnd - lineStart

    trackWrap.style.setProperty("--detail-slider-input-width", `${travel + thumbSize}px`)
    trackWrap.style.setProperty("--detail-slider-input-offset", `${lineStart - thumbInset}px`)
    trackWrap.style.setProperty("--detail-slider-track-measured-width", `${lastDashRight}px`)
    segments.style.width = `${segments.scrollWidth}px`
  }, [])

  useLayoutEffect(() => {
    syncTrackMetrics()
    const observer = new ResizeObserver(syncTrackMetrics)
    const segments = segmentsRef.current
    const trackWrap = trackWrapRef.current
    const slider = trackWrap?.closest(".detail-slider")
    if (segments) observer.observe(segments)
    if (slider) observer.observe(slider)
    window.addEventListener("resize", syncTrackMetrics)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", syncTrackMetrics)
    }
  }, [syncTrackMetrics])

  const broadTooltip = readOnly ? null : DETAIL_SLIDER_BROAD_TOOLTIP
  const trackTooltip = readOnly ? null : DETAIL_SLIDER_TRACK_TOOLTIP
  const granularTooltip = readOnly ? null : DETAIL_SLIDER_GRANULAR_TOOLTIP

  return (
    <div className={`detail-slider${readOnly ? " detail-slider-readonly" : ""}${tutorialGlow ? " guest-paste-tutorial-detail-glow" : ""}`}>
      <Tooltip label={broadTooltip} className="ui-tooltip-label">
        <button
          type="button"
          className="detail-slider-label detail-slider-label--broad detail-slider-label-btn"
          onClick={handleBroadClick}
          disabled={disabled || readOnly}
          aria-label="Less Notes"
        >
          Broad
        </button>
      </Tooltip>
      <Tooltip label={trackTooltip} className="ui-tooltip-track">
        <div className="detail-slider-track-wrap" ref={trackWrapRef}>
          <div className="detail-slider-segments" ref={segmentsRef} aria-hidden="true">
            {Array.from({ length: DETAIL_SLIDER_SEGMENT_COUNT }, (_, index) => {
              const progress = index === 0 ? 0 : (index - 1) / (DETAIL_SLIDER_SEGMENT_COUNT - 1)
              return (
                <span
                  key={index}
                  className="detail-slider-segment"
                  style={
                    index === 0
                      ? undefined
                      : {
                          marginLeft: `calc(var(--detail-slider-dash-gap-broad) - ${progress} * (var(--detail-slider-dash-gap-broad) - var(--detail-slider-dash-gap-granular)))`,
                        }
                  }
                />
              )
            })}
          </div>
          <div className="detail-slider-input-hit-wrap">
            <DetailSliderRangeInput
              value={value}
              onChange={onChange}
              disabled={disabled}
              readOnly={readOnly}
              ariaLabel={readOnly ? `Detail level: ${value}` : "Choose number of notes"}
            />
          </div>
        </div>
      </Tooltip>
      <Tooltip label={granularTooltip} className="ui-tooltip-label">
        <button
          type="button"
          className="detail-slider-label detail-slider-label--granular detail-slider-label-btn"
          onClick={handleGranularClick}
          disabled={disabled || readOnly}
          aria-label="More Notes"
        >
          Granular
        </button>
      </Tooltip>
    </div>
  )
}

const SPLIT_MODES = [
  { id: "content", label: SPLIT_MODE_LABELS.content, description: "Preserve existing structure, or split by sequential ideas", default: true },
  { id: "topic", label: SPLIT_MODE_LABELS.topic, description: "Split by different subjects discussed" },
  { id: "action-items", label: SPLIT_MODE_LABELS["action-items"], description: "Tasks, decisions, and next steps only" },
  { id: "qa", label: SPLIT_MODE_LABELS.qa, description: "Each question paired with the AI's answer" },
  { id: "importance", label: SPLIT_MODE_LABELS.importance, description: "Only the most valuable insights" },
  { id: "custom", label: SPLIT_MODE_LABELS.custom, description: "Organise around your own categories" },
]

function HamburgerIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M5 7h14M5 12h14M5 17h14" />
    </svg>
  )
}

export function SplitModeMenu({
  mode,
  customKeywords,
  onModeChange,
  onCustomKeywordsChange,
  disabled,
  tutorialGlow = false,
  tutorialAwaitingSelection = false,
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return
    function handleClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [open])

  const showSelection = !tutorialAwaitingSelection

  return (
    <div className="split-mode-menu" ref={containerRef}>
      <Tooltip label="Choose between different Split Modes">
        <button
          className={`split-mode-trigger${open ? " split-mode-trigger-open" : ""}${tutorialGlow ? " guest-paste-tutorial-split-mode-glow" : ""}`}
          type="button"
          onClick={() => setOpen(prev => !prev)}
          disabled={disabled}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-label="Choose how Prism reads your chat"
        >
          <HamburgerIcon />
        </button>
      </Tooltip>

      {open && (
        <div className="split-mode-dropdown" role="listbox" aria-label="Split mode">
          <p className="split-mode-dropdown-label">Split mode</p>
          <div className="split-mode-options">
            {SPLIT_MODES.map(option => {
              const isActive = showSelection && mode === option.id
              return (
              <Tooltip
                key={option.id}
                label={option.description}
                className="split-mode-option-tooltip"
              >
                <button
                  className={`split-mode-option${isActive ? " split-mode-option-active" : ""}`}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onClick={() => {
                    onModeChange(option.id)
                    if (option.id !== "custom") setOpen(false)
                  }}
                >
                  <span className="split-mode-option-label">{option.label}</span>
                </button>
              </Tooltip>
              )
            })}
          </div>

          {showSelection && mode === "custom" && (
            <div className="split-mode-keywords">
              <input
                className="split-mode-keywords-input"
                type="text"
                value={customKeywords}
                onChange={(e) => onCustomKeywordsChange(e.target.value)}
                placeholder="e.g. Budget, Timeline, Risks"
                aria-label="Custom categories separated by commas"
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
