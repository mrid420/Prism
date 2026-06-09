import { useLayoutEffect, useRef } from "react"

function isMasonryItem(element) {
  return element.classList.contains("note-card") ||
    element.classList.contains("note-batch-divider") ||
    element.classList.contains("note-batch-start")
}

function isFullWidthItem(element) {
  return element.classList.contains("note-batch-divider") ||
    element.classList.contains("note-batch-start")
}

function getMasonryOptions(container) {
  const styles = getComputedStyle(container)
  const gap = parseFloat(styles.getPropertyValue("--notes-masonry-gap")) || 16
  const minColumnWidth = parseFloat(styles.getPropertyValue("--notes-masonry-min-col")) || 280
  return { gap, minColumnWidth }
}

function getColumnCount(containerWidth, gap, minColumnWidth) {
  if (containerWidth <= 0) return 1
  return Math.max(1, Math.floor((containerWidth + gap) / (minColumnWidth + gap)))
}

function layoutMasonry(container) {
  const width = container.clientWidth
  if (!width) return

  const { gap, minColumnWidth } = getMasonryOptions(container)
  const columnCount = getColumnCount(width, gap, minColumnWidth)
  const columnWidth = (width - gap * (columnCount - 1)) / columnCount
  const columnHeights = new Array(columnCount).fill(0)

  for (const item of container.children) {
    if (!isMasonryItem(item)) continue

    const fullWidth = isFullWidthItem(item)

    item.style.position = "absolute"
    item.style.boxSizing = "border-box"
    item.style.width = fullWidth ? `${width}px` : `${columnWidth}px`

    const itemHeight = item.offsetHeight

    if (fullWidth) {
      const top = columnHeights.length ? Math.max(...columnHeights) : 0
      item.style.left = "0px"
      item.style.top = `${top}px`
      const nextTop = top + itemHeight + gap
      columnHeights.fill(nextTop)
      continue
    }

    let column = 0
    for (let index = 1; index < columnCount; index += 1) {
      if (columnHeights[index] < columnHeights[column]) column = index
    }

    item.style.left = `${column * (columnWidth + gap)}px`
    item.style.top = `${columnHeights[column]}px`
    columnHeights[column] += itemHeight + gap
  }

  const maxHeight = columnHeights.length ? Math.max(...columnHeights) : 0
  container.style.height = maxHeight > 0 ? `${maxHeight - gap}px` : "0px"
}

function resetMasonryItemStyles(container) {
  for (const item of container.children) {
    if (!isMasonryItem(item)) continue
    item.style.position = ""
    item.style.left = ""
    item.style.top = ""
    item.style.width = ""
    item.style.boxSizing = ""
  }
  container.style.height = ""
}

export function NotesMasonryGrid({ className = "", children }) {
  const gridRef = useRef(null)
  const observedItemsRef = useRef(new WeakSet())

  useLayoutEffect(() => {
    const container = gridRef.current
    if (!container) return

    const runLayout = () => layoutMasonry(container)

    const resizeObserver = new ResizeObserver(runLayout)

    const observeMasonryItems = () => {
      resizeObserver.observe(container)
      for (const child of container.children) {
        if (!isMasonryItem(child) || observedItemsRef.current.has(child)) continue
        resizeObserver.observe(child)
        observedItemsRef.current.add(child)
      }
    }

    runLayout()
    observeMasonryItems()

    const mutationObserver = new MutationObserver(() => {
      observeMasonryItems()
      runLayout()
    })
    mutationObserver.observe(container, { childList: true })

    return () => {
      resizeObserver.disconnect()
      mutationObserver.disconnect()
      observedItemsRef.current = new WeakSet()
      resetMasonryItemStyles(container)
    }
  }, [children])

  return (
    <div ref={gridRef} className={className}>
      {children}
    </div>
  )
}
