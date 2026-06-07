import {
  NOTE_CARD_DOUBLE_TAP_DELAY_MS,
  NOTE_CARD_DOUBLE_TAP_DISTANCE_PX,
} from "../noteCardUi.js"

const TAP_MOVE_TOLERANCE_PX = 12

let singleTapTimer = null
let singleTapToken = 0
let suppressSingleTapUntil = 0
let lastGlobalTap = { time: 0, x: 0, y: 0, cardId: null }

function isTouchPointer(event) {
  return event.pointerType === "touch" || event.pointerType === "pen"
}

export function clearNoteCardSingleTap() {
  if (singleTapTimer) {
    clearTimeout(singleTapTimer)
    singleTapTimer = null
  }
  singleTapToken += 1
}

export function scheduleNoteCardSingleTap(callback) {
  clearNoteCardSingleTap()
  const token = singleTapToken
  singleTapTimer = setTimeout(() => {
    if (token !== singleTapToken) return
    if (Date.now() < suppressSingleTapUntil) return
    singleTapTimer = null
    callback()
  }, NOTE_CARD_DOUBLE_TAP_DELAY_MS)
}

export function createNoteCardTouchHandlers({
  cardId,
  onSingleTap,
  onDoubleTap,
}) {
  const activePointerRef = { current: null }

  function resetPointer() {
    activePointerRef.current = null
  }

  function handlePointerDown(event) {
    if (!isTouchPointer(event)) return
    if (event.target.closest("button")) return

    const now = Date.now()
    if (
      lastGlobalTap.cardId === cardId &&
      now - lastGlobalTap.time < NOTE_CARD_DOUBLE_TAP_DELAY_MS &&
      Math.hypot(event.clientX - lastGlobalTap.x, event.clientY - lastGlobalTap.y) <
        NOTE_CARD_DOUBLE_TAP_DISTANCE_PX
    ) {
      clearNoteCardSingleTap()
    }

    activePointerRef.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    }
  }

  function handlePointerCancel() {
    resetPointer()
    clearNoteCardSingleTap()
  }

  function handlePointerUp(event) {
    if (!isTouchPointer(event)) return
    if (event.target.closest("button")) return

    const activePointer = activePointerRef.current
    resetPointer()

    if (!activePointer || activePointer.id !== event.pointerId) return

    const moved = Math.hypot(
      event.clientX - activePointer.x,
      event.clientY - activePointer.y
    )
    if (moved > TAP_MOVE_TOLERANCE_PX) return

    event.preventDefault()
    event.stopPropagation()

    const now = Date.now()
    const isDoubleTap =
      lastGlobalTap.cardId === cardId &&
      now - lastGlobalTap.time < NOTE_CARD_DOUBLE_TAP_DELAY_MS &&
      Math.hypot(event.clientX - lastGlobalTap.x, event.clientY - lastGlobalTap.y) <
        NOTE_CARD_DOUBLE_TAP_DISTANCE_PX

    if (isDoubleTap) {
      clearNoteCardSingleTap()
      suppressSingleTapUntil = now + NOTE_CARD_DOUBLE_TAP_DELAY_MS
      lastGlobalTap = { time: 0, x: 0, y: 0, cardId: null }
      onDoubleTap(event.clientX, event.clientY)
      return
    }

    lastGlobalTap = {
      time: now,
      x: event.clientX,
      y: event.clientY,
      cardId,
    }

    scheduleNoteCardSingleTap(() => {
      if (Date.now() < suppressSingleTapUntil) return
      if (lastGlobalTap.cardId !== cardId || lastGlobalTap.time !== now) return
      lastGlobalTap = { time: 0, x: 0, y: 0, cardId: null }
      onSingleTap()
    })
  }

  return {
    onPointerDown: handlePointerDown,
    onPointerUp: handlePointerUp,
    onPointerCancel: handlePointerCancel,
  }
}
