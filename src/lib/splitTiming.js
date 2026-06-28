let splitTimingStart = null

export function startSplitTiming(label = "Split button clicked") {
  splitTimingStart = performance.now()
  logSplitTiming(label)
  return splitTimingStart
}

export function setSplitTimingStart(startMs) {
  splitTimingStart = startMs
}

export function logSplitTiming(label) {
  const elapsed = splitTimingStart != null
    ? (performance.now() - splitTimingStart).toFixed(1)
    : "?"
  const iso = new Date().toISOString()
  const message = `[Split Timing] ${iso} (+${elapsed}ms) ${label}`

  // Styled info + plain warn so logs show even with common DevTools filters.
  console.info("%c[Split Timing]", "color:#00bcd4;font-weight:700", `+${elapsed}ms`, label)
  console.warn(message)
}
