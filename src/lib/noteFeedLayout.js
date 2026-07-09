/** Flex-grow units for sm:md:lg = 1:1.5:2 (scaled ×2 → 2:3:4). */
export const NOTE_FEED_SIZE_UNITS = Object.freeze({
  sm: 2,
  md: 3,
  lg: 4,
})

export const NOTE_FEED_ROW_CAPACITY = Object.freeze({
  desktop: 9,
  tablet: 6,
})

/** Compact density: three equal sm cards (2 units each) fill a row of capacity 6. */
export const NOTE_FEED_COMPACT_ROW_CAPACITY = Object.freeze({
  desktop: 6,
  tablet: 6,
})

export function getNoteFeedSizeUnits(size) {
  return NOTE_FEED_SIZE_UNITS[size] ?? NOTE_FEED_SIZE_UNITS.sm
}

export function resolveNoteFeedCompactRowCapacity(viewportWidth) {
  if (viewportWidth >= 1024) return NOTE_FEED_COMPACT_ROW_CAPACITY.desktop
  return NOTE_FEED_COMPACT_ROW_CAPACITY.tablet
}

export function applyCardDensityToFeedNotes(displayedNotes, density) {
  if (density !== "compact" || !Array.isArray(displayedNotes)) return displayedNotes
  return displayedNotes.map(entry => ({ ...entry, size: "sm" }))
}

function noteBatchKey(note) {
  return note?.createdAt || ""
}

export function shouldShowNoteBatchDivider(items, currentIndex) {
  if (currentIndex === 0) return false

  const currentKey = noteBatchKey(items[currentIndex]?.note)
  const previousKey = noteBatchKey(items[currentIndex - 1]?.note)

  return Boolean(currentKey && currentKey !== previousKey)
}

export function shouldShowNoteBatchStart(items, currentIndex) {
  return currentIndex === 0 && Boolean(noteBatchKey(items[currentIndex]?.note))
}

export function buildFlatNoteFeedItems(displayedNotes, {
  includeBatchMarkers = true,
  includeBatchDividers = true,
} = {}) {
  const items = []

  displayedNotes.forEach((entry, visibleIndex) => {
    if (includeBatchMarkers && shouldShowNoteBatchStart(displayedNotes, visibleIndex)) {
      items.push({
        type: "batch-start",
        key: `batch-start-${visibleIndex}`,
        note: entry.note,
      })
    }

    if (
      includeBatchMarkers &&
      includeBatchDividers &&
      shouldShowNoteBatchDivider(displayedNotes, visibleIndex)
    ) {
      items.push({
        type: "batch-divider",
        key: `batch-divider-${visibleIndex}`,
        note: entry.note,
      })
    }

    items.push({
      type: "note",
      key: entry.note?.id ?? `note-${entry.index}`,
      note: entry.note,
      index: entry.index,
      feedIndex: visibleIndex,
      size: entry.size ?? "sm",
    })
  })

  return items
}

/**
 * Pack feed items into full-width markers and row groups in source order.
 * Only note items consume row capacity; batch markers flush the current row.
 */
export function packNoteFeedRows(items, rowCapacity = NOTE_FEED_ROW_CAPACITY.desktop) {
  const segments = []
  let row = []
  let rowUnits = 0

  const flushRow = () => {
    if (!row.length) return
    segments.push({ type: "row", key: `row-${segments.length}`, items: row })
    row = []
    rowUnits = 0
  }

  for (const item of items) {
    if (item.type === "batch-start" || item.type === "batch-divider") {
      flushRow()
      segments.push(item)
      continue
    }

    if (item.type !== "note") continue

    const units = getNoteFeedSizeUnits(item.size)

    if (row.length > 0 && rowUnits + units > rowCapacity) {
      flushRow()
    }

    row.push(item)
    rowUnits += units
  }

  flushRow()
  return segments
}

export function resolveNoteFeedRowCapacity(viewportWidth) {
  if (viewportWidth >= 1024) return NOTE_FEED_ROW_CAPACITY.desktop
  if (viewportWidth >= 768) return NOTE_FEED_ROW_CAPACITY.tablet
  return NOTE_FEED_ROW_CAPACITY.tablet
}
