const LONG_PRESS_MS = 800
const MOVE_TOLERANCE_PX = 12
const HAPTIC_MS = 14

let activeMenuDismiss = null

function isTouchPointer(event) {
  return event.pointerType === "touch" || event.pointerType === "pen"
}

function clearDocumentSelection() {
  const selection = window.getSelection?.()
  if (!selection || selection.rangeCount === 0) return
  selection.removeAllRanges()
}

export function triggerHistoryItemHaptic() {
  try {
    navigator.vibrate?.(HAPTIC_MS)
  } catch {
    // Vibration API unavailable or blocked.
  }
}

export function claimActiveHistoryMobileMenu(dismiss) {
  if (activeMenuDismiss && activeMenuDismiss !== dismiss) {
    activeMenuDismiss()
  }
  activeMenuDismiss = dismiss
}

export function releaseActiveHistoryMobileMenu(dismiss) {
  if (activeMenuDismiss === dismiss) {
    activeMenuDismiss = null
  }
}

export function dismissActiveHistoryMobileMenu() {
  if (!activeMenuDismiss) return
  activeMenuDismiss()
  activeMenuDismiss = null
}

export function createHistoryItemLongPressHandlers({ onLongPress }) {
  const suppressClickRef = { current: false }
  const state = {
    timer: null,
    pointerId: null,
    startX: 0,
    startY: 0,
    scrollParent: null,
    onScroll: null,
    selectionTarget: null,
    onSelectStart: null,
    onSelectionChange: null,
    onContextMenu: null,
  }

  function detachSelectionGuards() {
    if (state.onSelectStart) {
      document.removeEventListener("selectstart", state.onSelectStart, true)
      state.onSelectStart = null
    }
    if (state.onSelectionChange) {
      document.removeEventListener("selectionchange", state.onSelectionChange)
      state.onSelectionChange = null
    }
    if (state.onContextMenu && state.selectionTarget) {
      state.selectionTarget.removeEventListener("contextmenu", state.onContextMenu)
      state.onContextMenu = null
    }
    state.selectionTarget = null
  }

  function attachSelectionGuards(target) {
    detachSelectionGuards()
    state.selectionTarget = target

    state.onSelectStart = (event) => {
      if (state.pointerId == null) return
      if (!target.contains(event.target)) return
      event.preventDefault()
    }

    state.onSelectionChange = () => {
      if (state.pointerId == null) return
      clearDocumentSelection()
    }

    state.onContextMenu = (event) => {
      event.preventDefault()
    }

    document.addEventListener("selectstart", state.onSelectStart, true)
    document.addEventListener("selectionchange", state.onSelectionChange)
    target.addEventListener("contextmenu", state.onContextMenu)
  }

  function clearScrollListener() {
    if (state.scrollParent && state.onScroll) {
      state.scrollParent.removeEventListener("scroll", state.onScroll)
    }
    state.scrollParent = null
    state.onScroll = null
  }

  function clearTimer() {
    if (!state.timer) return
    clearTimeout(state.timer)
    state.timer = null
  }

  function resetPointer() {
    clearTimer()
    clearScrollListener()
    detachSelectionGuards()
    clearDocumentSelection()
    state.pointerId = null
  }

  function isAllowedPressTarget(event) {
    if (event.target.closest("textarea, a, input, select")) return false
    if (event.target.closest(".history-cluster-header")) return true
    if (event.target.closest("button")) return false
    return true
  }

  function handlePointerDown(event) {
    if (!isTouchPointer(event)) return
    if (event.button !== 0) return
    if (!isAllowedPressTarget(event)) return

    resetPointer()
    state.pointerId = event.pointerId
    state.startX = event.clientX
    state.startY = event.clientY

    const target = event.currentTarget
    attachSelectionGuards(target)
    target?.setPointerCapture?.(event.pointerId)

    const scrollParent = target?.closest?.(
      ".history-list, .history-panel-main, .history-starred-list, .history-deleted-list"
    )
    if (scrollParent) {
      state.scrollParent = scrollParent
      state.onScroll = () => {
        clearTimer()
      }
      scrollParent.addEventListener("scroll", state.onScroll, { passive: true })
    }

    state.timer = setTimeout(() => {
      state.timer = null
      suppressClickRef.current = true
      clearDocumentSelection()
      triggerHistoryItemHaptic()
      onLongPress?.(event)
    }, LONG_PRESS_MS)
  }

  function handlePointerMove(event) {
    if (state.pointerId !== event.pointerId) return

    const moved = Math.hypot(event.clientX - state.startX, event.clientY - state.startY)
    if (moved > MOVE_TOLERANCE_PX) {
      clearTimer()
    }
  }

  function handlePointerUp(event) {
    if (state.pointerId !== event.pointerId) return
    event.currentTarget?.releasePointerCapture?.(event.pointerId)
    resetPointer()
  }

  function handlePointerCancel(event) {
    event.currentTarget?.releasePointerCapture?.(event.pointerId)
    resetPointer()
  }

  function handleContextMenu(event) {
    if (!isTouchPointer(event)) return
    event.preventDefault()
  }

  function handleSelectStart(event) {
    if (state.pointerId == null) return
    event.preventDefault()
  }

  return {
    suppressClickRef,
    handlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
      onContextMenu: handleContextMenu,
      onSelectStart: handleSelectStart,
    },
  }
}
