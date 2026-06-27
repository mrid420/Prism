import { NOTE_CARD_LONG_PRESS_MS } from "../noteCardUi.js"

const TAP_MOVE_TOLERANCE_PX = 18
const HOLD_MOVE_TOLERANCE_PX = 24
const HAPTIC_MS = 14

function isTouchPointer(event) {
  return event.pointerType === "touch" || event.pointerType === "pen"
}

function clearDocumentSelection() {
  const selection = window.getSelection?.()
  if (!selection || selection.rangeCount === 0) return
  selection.removeAllRanges()
}

function safelySetPointerCapture(target, pointerId) {
  try {
    target?.setPointerCapture?.(pointerId)
  } catch {
    // iOS Safari can reject capture during interrupted touch sequences.
  }
}

function safelyReleasePointerCapture(target, pointerId) {
  try {
    target?.releasePointerCapture?.(pointerId)
  } catch {
    // Capture may already be gone after pointercancel/context gestures.
  }
}

export function triggerNoteCardHaptic() {
  try {
    navigator.vibrate?.(HAPTIC_MS)
  } catch {
    // Vibration API unavailable or blocked.
  }
}

export function createNoteCardPressHandlers({
  onSingleTap,
  onLongPressRelease,
  onHoldReady,
  onPressEnd,
}) {
  const state = {
    timer: null,
    pointerId: null,
    startX: 0,
    startY: 0,
    holdReady: false,
    pressVisualActive: false,
    cancelled: false,
    pressTarget: null,
    selectionTarget: null,
    onSelectStart: null,
    onSelectionChange: null,
    onContextMenu: null,
    onDocumentPointerUp: null,
    onDocumentPointerCancel: null,
  }

  function detachReleaseGuards() {
    if (state.onDocumentPointerUp) {
      document.removeEventListener("pointerup", state.onDocumentPointerUp, true)
      state.onDocumentPointerUp = null
    }
    if (state.onDocumentPointerCancel) {
      document.removeEventListener("pointercancel", state.onDocumentPointerCancel, true)
      state.onDocumentPointerCancel = null
    }
  }

  function attachReleaseGuards() {
    detachReleaseGuards()
    state.onDocumentPointerUp = (event) => {
      handlePointerUp(event)
    }
    state.onDocumentPointerCancel = (event) => {
      handlePointerCancel(event)
    }
    document.addEventListener("pointerup", state.onDocumentPointerUp, true)
    document.addEventListener("pointercancel", state.onDocumentPointerCancel, true)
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
      event.stopPropagation()
    }

    document.addEventListener("selectstart", state.onSelectStart, true)
    document.addEventListener("selectionchange", state.onSelectionChange)
    target.addEventListener("contextmenu", state.onContextMenu)
  }

  function clearTimer() {
    if (!state.timer) return
    clearTimeout(state.timer)
    state.timer = null
  }

  function endPressVisual() {
    if (!state.pressVisualActive) return
    state.pressVisualActive = false
    onPressEnd?.()
  }

  function resetPointer() {
    clearTimer()
    endPressVisual()
    detachReleaseGuards()
    detachSelectionGuards()
    clearDocumentSelection()
    state.pointerId = null
    state.holdReady = false
    state.cancelled = false
    state.pressTarget = null
  }

  function handlePointerDown(event) {
    if (!isTouchPointer(event)) return
    if (event.target instanceof Element && event.target.closest("button")) return

    resetPointer()
    state.pointerId = event.pointerId
    state.startX = event.clientX
    state.startY = event.clientY
    state.holdReady = false
    state.cancelled = false
    state.pressTarget = event.currentTarget

    attachSelectionGuards(event.currentTarget)
    attachReleaseGuards()
    safelySetPointerCapture(event.currentTarget, event.pointerId)

    state.timer = setTimeout(() => {
      state.timer = null
      state.holdReady = true
      state.pressVisualActive = true
      triggerNoteCardHaptic()
      onHoldReady?.()
    }, NOTE_CARD_LONG_PRESS_MS)
  }

  function handlePointerMove(event) {
    if (state.pointerId !== event.pointerId) return

    const moved = Math.hypot(event.clientX - state.startX, event.clientY - state.startY)
    if (!state.holdReady && moved > HOLD_MOVE_TOLERANCE_PX) {
      state.cancelled = true
      clearTimer()
      endPressVisual()
    }
  }

  function handlePointerUp(event) {
    if (state.pointerId !== event.pointerId) return

    const target = state.pressTarget ?? event.currentTarget
    safelyReleasePointerCapture(target, event.pointerId)
    clearTimer()

    const moved = Math.hypot(event.clientX - state.startX, event.clientY - state.startY)
    const moveTolerance = state.holdReady ? HOLD_MOVE_TOLERANCE_PX : TAP_MOVE_TOLERANCE_PX

    if (state.cancelled || moved > moveTolerance) {
      resetPointer()
      return
    }

    event.preventDefault()
    event.stopPropagation()

    if (state.holdReady) {
      onLongPressRelease?.()
    } else {
      onSingleTap?.()
    }

    resetPointer()
  }

  function handlePointerCancel(event) {
    if (state.pointerId !== event.pointerId) return
    const target = state.pressTarget ?? event.currentTarget
    safelyReleasePointerCapture(target, event.pointerId)
    resetPointer()
  }

  return {
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerUp,
    onPointerCancel: handlePointerCancel,
  }
}
