import { useEffect, useMemo, useState } from "react"
import {
  NOTE_FEED_ROW_CAPACITY,
  buildFlatNoteFeedItems,
  packNoteFeedRows,
  resolveNoteFeedRowCapacity,
} from "./lib/noteFeedLayout.js"

export function useNoteFeedRowCapacity() {
  const [rowCapacity, setRowCapacity] = useState(() =>
    resolveNoteFeedRowCapacity(typeof window !== "undefined" ? window.innerWidth : 1280)
  )

  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 1280px)")
    const tabletQuery = window.matchMedia("(min-width: 768px)")

    const update = () => {
      if (desktopQuery.matches) {
        setRowCapacity(NOTE_FEED_ROW_CAPACITY.desktop)
      } else if (tabletQuery.matches) {
        setRowCapacity(NOTE_FEED_ROW_CAPACITY.tablet)
      } else {
        setRowCapacity(NOTE_FEED_ROW_CAPACITY.desktop)
      }
    }

    update()
    desktopQuery.addEventListener("change", update)
    tabletQuery.addEventListener("change", update)
    return () => {
      desktopQuery.removeEventListener("change", update)
      tabletQuery.removeEventListener("change", update)
    }
  }, [])

  return rowCapacity
}

export function NotesFeedGrid({ className = "", children }) {
  return (
    <div className={className ? `notes-feed ${className}` : "notes-feed"}>
      {children}
    </div>
  )
}

export function NotesFeedRows({
  items,
  rowCapacity,
  renderNote,
  renderBatchStart,
  renderBatchDivider,
}) {
  const segments = useMemo(
    () => packNoteFeedRows(items, rowCapacity),
    [items, rowCapacity]
  )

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
}) {
  const flatItems = useMemo(
    () => buildFlatNoteFeedItems(displayedNotes, { includeBatchMarkers }),
    [displayedNotes, includeBatchMarkers]
  )

  return (
    <NotesFeedGrid className={className}>
      <NotesFeedRows
        items={flatItems}
        rowCapacity={rowCapacity}
        renderNote={renderNote}
        renderBatchStart={renderBatchStart}
        renderBatchDivider={renderBatchDivider}
      />
    </NotesFeedGrid>
  )
}
