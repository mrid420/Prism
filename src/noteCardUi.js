export const NOTE_CARD_TOUCH_LAYOUT_MQ = "(max-width: 1279px)"
export const NOTE_CARD_DOUBLE_TAP_DELAY_MS = 300
export const NOTE_CARD_DOUBLE_TAP_DISTANCE_PX = 24

/**
 * Topic note card stroke tokens for JS-driven overrides.
 * Static defaults live in index.css :root (--note-card-stroke-*).
 */
export const NOTE_CARD_STROKE = {
  edgeWeight: "0.07px",
  cornerTopLeft: "0px",
  cornerTopRight: "1px",
  cornerBottomRight: "0px",
  cornerBottomLeft: "1px",
  taper: "50%",
  cornerPeak: "100%",
}

export function getNoteCardStrokeStyle(overrides = {}) {
  const stroke = { ...NOTE_CARD_STROKE, ...overrides }
  return {
    "--note-card-stroke-edge-weight": stroke.edgeWeight,
    "--note-card-stroke-corner-tl": stroke.cornerTopLeft,
    "--note-card-stroke-corner-tr": stroke.cornerTopRight,
    "--note-card-stroke-corner-br": stroke.cornerBottomRight,
    "--note-card-stroke-corner-bl": stroke.cornerBottomLeft,
    "--note-card-stroke-taper": stroke.taper,
    "--note-card-stroke-corner-peak": stroke.cornerPeak,
  }
}
