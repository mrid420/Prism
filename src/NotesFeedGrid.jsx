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

export function useNoteFeedRowCapacity(density = "compact") {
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

function getNoteDisplayNumber(item) {
  return (item.index ?? 0) + 1
}

function packByNoteNumber(items, columnCount = NOTES_FEED_MASONRY_COLUMN_COUNT) {
  const columns = Array.from({ length: columnCount }, () => [])

  for (let i = 0; i < items.length; i += columnCount) {
    const rowItems = items.slice(i, i + columnCount)

    if (rowItems.length === 1) {
      columns[0].push(rowItems[0])
      continue
    }

    const [first, second] = rowItems
    const firstNumber = getNoteDisplayNumber(first)
    const secondNumber = getNoteDisplayNumber(second)

    if (firstNumber <= secondNumber) {
      columns[0].push(first)
      columns[1].push(second)
    } else {
      columns[0].push(second)
      columns[1].push(first)
    }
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
    () => packByNoteNumber(items, columnCount),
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
}) {
  const flatItems = useMemo(
    () => buildFlatNoteFeedItems(displayedNotes, { includeBatchMarkers, includeBatchDividers }),
    [displayedNotes, includeBatchMarkers, includeBatchDividers]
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
