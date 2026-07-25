import { useEffect, useMemo, useState } from "react"
import {
  NOTE_FEED_COMPACT_ROW_CAPACITY,
  NOTE_FEED_ROW_CAPACITY,
  buildFlatNoteFeedItems,
  packNoteFeedRows,
  resolveNoteFeedCompactRowCapacity,
  resolveNoteFeedRowCapacity,
} from "./lib/noteFeedLayout.js"

const NOTES_FEED_MASONRY_COLUMN_COUNT = 2

const PROGRESSIVE_FEED_DESKTOP = {
  initialCount: 36,
  chunkSize: 20,
  threshold: 40,
}

const PROGRESSIVE_FEED_MOBILE = {
  initialCount: 10,
  chunkSize: 8,
  threshold: 12,
}

function readProgressiveFeedConfig() {
  if (typeof window === "undefined") return PROGRESSIVE_FEED_DESKTOP
  return window.matchMedia("(max-width: 767px)").matches
    ? PROGRESSIVE_FEED_MOBILE
    : PROGRESSIVE_FEED_DESKTOP
}

/**
 * Mount large note lists in chunks so history/cluster opens stay responsive.
 * Remount (via parent `key={revealKey}`) to restart from the initial window.
 *
 * Streaming-safe: when notes arrive one-by-one, keep every new note visible
 * immediately instead of freezing at the first mounted count and dumping later.
 */
function useProgressiveFeedNotes(items, overrides = {}) {
  const [config] = useState(readProgressiveFeedConfig)
  const initialCount = overrides.initialCount ?? config.initialCount
  const chunkSize = overrides.chunkSize ?? config.chunkSize
  const threshold = overrides.threshold ?? config.threshold

  const length = Array.isArray(items) ? items.length : 0
  const [visibleCount, setVisibleCount] = useState(() => (
    length <= threshold ? length : Math.min(initialCount, length)
  ))

  useEffect(() => {
    setVisibleCount(current => {
      if (length <= 0) return 0
      // Small lists — always show everything.
      if (length <= threshold) return length
      // Incremental growth (streaming): stay caught up so each new note mounts now.
      if (current >= length - 1) return length
      // Already showing a window — don't shrink when the list grows.
      if (current > 0) return Math.min(Math.max(current, initialCount), length)
      return Math.min(initialCount, length)
    })
  }, [length, threshold, initialCount])

  useEffect(() => {
    if (length <= threshold || visibleCount >= length) return undefined

    let cancelled = false
    let raf1 = 0
    let raf2 = 0

    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        if (cancelled) return
        setVisibleCount(current => Math.min(current + chunkSize, length))
      })
    })

    return () => {
      cancelled = true
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [visibleCount, length, chunkSize, threshold])

  const cappedCount = Math.min(visibleCount, length)

  return useMemo(
    () => (Array.isArray(items) ? items.slice(0, cappedCount) : []),
    [items, cappedCount]
  )
}

export function useNoteFeedRowCapacity(density = "comfortable") {
  const [rowCapacity, setRowCapacity] = useState(() => {
    const width = typeof window !== "undefined" ? window.innerWidth : 1024
    return density === "compact"
      ? resolveNoteFeedCompactRowCapacity(width)
      : resolveNoteFeedRowCapacity(width)
  })

  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 1024px)")
    const tabletQuery = window.matchMedia("(min-width: 768px)")

    const update = () => {
      if (density === "compact") {
        setRowCapacity(
          desktopQuery.matches
            ? NOTE_FEED_COMPACT_ROW_CAPACITY.desktop
            : NOTE_FEED_COMPACT_ROW_CAPACITY.tablet
        )
        return
      }

      if (desktopQuery.matches) {
        setRowCapacity(NOTE_FEED_ROW_CAPACITY.desktop)
      } else if (tabletQuery.matches) {
        setRowCapacity(NOTE_FEED_ROW_CAPACITY.tablet)
      } else {
        setRowCapacity(NOTE_FEED_ROW_CAPACITY.tablet)
      }
    }

    update()
    desktopQuery.addEventListener("change", update)
    tabletQuery.addEventListener("change", update)
    return () => {
      desktopQuery.removeEventListener("change", update)
      tabletQuery.removeEventListener("change", update)
    }
  }, [density])

  return rowCapacity
}

export function NotesFeedGrid({ className = "", children }) {
  return (
    <div className={className ? `notes-feed ${className}` : "notes-feed"}>
      {children}
    </div>
  )
}

function packByFeedOrder(items, columnCount = NOTES_FEED_MASONRY_COLUMN_COUNT) {
  const columns = Array.from({ length: columnCount }, () => [])

  for (let i = 0; i < items.length; i += 1) {
    columns[i % columnCount].push(items[i])
  }

  return columns
}

function groupFeedItemsForMasonry(items) {
  const groups = []
  let currentNotes = []

  const flushNotes = () => {
    if (!currentNotes.length) return
    groups.push({
      type: "notes",
      key: `notes-${currentNotes[0].key}-${currentNotes.length}`,
      items: currentNotes,
    })
    currentNotes = []
  }

  for (const item of items) {
    if (item.type === "batch-start" || item.type === "batch-divider") {
      flushNotes()
      groups.push(item)
      continue
    }

    if (item.type === "note") {
      currentNotes.push(item)
    }
  }

  flushNotes()
  return groups
}

function MasonryNotesBlock({ items, renderNote, columnCount = NOTES_FEED_MASONRY_COLUMN_COUNT }) {
  const columns = useMemo(
    () => packByFeedOrder(items, columnCount),
    [items, columnCount]
  )

  return (
    <div className="notes-feed-masonry">
      {columns.map((columnItems, columnIndex) => (
        <div key={`masonry-column-${columnIndex}`} className="notes-feed-masonry-column">
          {columnItems.map(item => (
            <div key={item.key} className="notes-feed-masonry-item">
              {renderNote(item)}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

export function NotesFeedRows({
  items,
  rowCapacity,
  renderNote,
  renderBatchStart,
  renderBatchDivider,
  masonry = false,
}) {
  const masonryGroups = useMemo(
    () => (masonry ? groupFeedItemsForMasonry(items) : null),
    [items, masonry]
  )

  const segments = useMemo(
    () => (masonry ? null : packNoteFeedRows(items, rowCapacity)),
    [items, rowCapacity, masonry]
  )

  if (masonry && masonryGroups) {
    return masonryGroups.map(group => {
      if (group.type === "batch-start") {
        return (
          <div key={group.key} className="note-batch-start">
            {renderBatchStart?.(group.note)}
          </div>
        )
      }

      if (group.type === "batch-divider") {
        return (
          <div key={group.key} className="note-batch-divider">
            {renderBatchDivider?.(group.note)}
          </div>
        )
      }

      return (
        <MasonryNotesBlock
          key={group.key}
          items={group.items}
          renderNote={renderNote}
        />
      )
    })
  }

  return segments.map(segment => {
    if (segment.type === "batch-start") {
      return (
        <div key={segment.key} className="note-batch-start">
          {renderBatchStart?.(segment.note)}
        </div>
      )
    }

    if (segment.type === "batch-divider") {
      return (
        <div key={segment.key} className="note-batch-divider">
          {renderBatchDivider?.(segment.note)}
        </div>
      )
    }

    return (
      <div key={segment.key} className="notes-feed-row">
        {segment.items.map(item => renderNote(item))}
      </div>
    )
  })
}

export function NotesFeedFromDisplayed({
  className = "",
  displayedNotes,
  rowCapacity,
  renderNote,
  renderBatchStart,
  renderBatchDivider,
  includeBatchMarkers = true,
  includeBatchDividers = true,
  masonry = false,
  progressiveRevealKey = "default",
}) {
  return (
    <NotesFeedFromDisplayedInner
      key={progressiveRevealKey}
      className={className}
      displayedNotes={displayedNotes}
      rowCapacity={rowCapacity}
      renderNote={renderNote}
      renderBatchStart={renderBatchStart}
      renderBatchDivider={renderBatchDivider}
      includeBatchMarkers={includeBatchMarkers}
      includeBatchDividers={includeBatchDividers}
      masonry={masonry}
    />
  )
}

function NotesFeedFromDisplayedInner({
  className = "",
  displayedNotes,
  rowCapacity,
  renderNote,
  renderBatchStart,
  renderBatchDivider,
  includeBatchMarkers = true,
  includeBatchDividers = true,
  masonry = false,
}) {
  const progressiveNotes = useProgressiveFeedNotes(displayedNotes)

  const flatItems = useMemo(
    () => buildFlatNoteFeedItems(progressiveNotes, { includeBatchMarkers, includeBatchDividers }),
    [progressiveNotes, includeBatchMarkers, includeBatchDividers]
  )

  return (
    <NotesFeedGrid className={className}>
      <NotesFeedRows
        items={flatItems}
        rowCapacity={rowCapacity}
        renderNote={renderNote}
        renderBatchStart={renderBatchStart}
        renderBatchDivider={renderBatchDivider}
        masonry={masonry}
      />
    </NotesFeedGrid>
  )
}
