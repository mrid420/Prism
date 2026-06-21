const SWIPE_AXIS_LOCK_PX = 8
const SWIPE_CLOSE_THRESHOLD_RATIO = 0.22
const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, label, [contenteditable="true"]'

function getViewportWidth(slideTrackRef) {
  const track = slideTrackRef.current
  return track?.ownerDocument?.documentElement?.clientWidth ?? window.innerWidth
}

function readTranslatePx(track) {
  if (!track?.style.transform) return 0
  const match = track.style.transform.match(/translateX\((-?\d+(?:\.\d+)?)px\)/)
  return match ? Number.parseFloat(match[1]) : 0
}

export function animateMobileSidebarClose({
  slideTrackRef,
  startTranslate = 0,
  onComplete,
}) {
  const track = slideTrackRef.current
  if (!track) {
    onComplete?.()
    return
  }

  const viewportWidth = getViewportWidth(slideTrackRef)
  const fromTranslate = Math.max(-viewportWidth, Math.min(0, startTranslate))

  if (fromTranslate <= -viewportWidth * 0.99) {
    onComplete?.()
    return
  }

  let settled = false
  const settle = () => {
    if (settled) return
    settled = true
    track.removeEventListener("transitionend", onTransitionEnd)
    clearTimeout(fallbackTimer)
    onComplete?.()
  }

  const onTransitionEnd = (transitionEvent) => {
    if (transitionEvent.target !== track || transitionEvent.propertyName !== "transform") return
    settle()
  }

  track.addEventListener("transitionend", onTransitionEnd)
  const fallbackTimer = setTimeout(settle, 450)

  track.style.transition = "none"
  track.style.transform = `translateX(${fromTranslate}px)`

  requestAnimationFrame(() => {
    track.style.transition = "transform var(--mobile-slide-duration-out) var(--mobile-slide-ease-out)"
    track.style.transform = `translateX(${-viewportWidth}px)`
  })
}

function clearTrackInlineStyles(track) {
  if (!track) return
  track.style.transition = ""
  track.style.transform = ""
}

export function createMobileSidebarSwipeHandlers({
  slideTrackRef,
  isEnabledRef,
  onDraggingChange,
  onClose,
}) {
  const stateRef = { current: null }

  function resetState() {
    stateRef.current = null
  }

  function handlePointerDown(event) {
    if (!isEnabledRef.current) return
    if (event.button !== undefined && event.button !== 0) return
    if (event.target.closest(INTERACTIVE_SELECTOR)) return

    stateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
      axis: null,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function handlePointerMove(event) {
    const state = stateRef.current
    if (!state || state.pointerId !== event.pointerId) return

    const dx = event.clientX - state.startX
    const dy = event.clientY - state.startY

    if (!state.axis) {
      if (Math.abs(dx) < SWIPE_AXIS_LOCK_PX && Math.abs(dy) < SWIPE_AXIS_LOCK_PX) return
      state.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y"
      if (state.axis === "y") {
        event.currentTarget.releasePointerCapture?.(event.pointerId)
        resetState()
        return
      }
    }

    if (state.axis !== "x") return

    const track = slideTrackRef.current
    if (!track) return

    if (!state.dragging) {
      state.dragging = true
      onDraggingChange(true)
    }

    event.preventDefault()
    const viewportWidth = getViewportWidth(slideTrackRef)
    const translate = Math.max(-viewportWidth, Math.min(0, dx))
    track.style.transition = "none"
    track.style.transform = `translateX(${translate}px)`
  }

  function finishDrag(event) {
    const state = stateRef.current
    if (!state || state.pointerId !== event.pointerId) return

    const track = slideTrackRef.current
    const wasDragging = state.dragging
    resetState()

    if (wasDragging) {
      event.preventDefault()
    }

    if (!wasDragging || !track) {
      onDraggingChange(false)
      return
    }

    const viewportWidth = getViewportWidth(slideTrackRef)
    const current = readTranslatePx(track)
    const shouldClose = current <= -viewportWidth * SWIPE_CLOSE_THRESHOLD_RATIO

    onDraggingChange(false)

    if (shouldClose) {
      animateMobileSidebarClose({
        slideTrackRef,
        startTranslate: current,
        onComplete: onClose,
      })
      return
    }

    let settled = false
    const settle = () => {
      if (settled) return
      settled = true
      track.removeEventListener("transitionend", onTransitionEnd)
      clearTimeout(fallbackTimer)
      clearTrackInlineStyles(track)
    }

    const onTransitionEnd = (transitionEvent) => {
      if (transitionEvent.target !== track || transitionEvent.propertyName !== "transform") return
      settle()
    }

    track.addEventListener("transitionend", onTransitionEnd)
    const fallbackTimer = setTimeout(settle, 450)

    requestAnimationFrame(() => {
      track.style.transition = "transform var(--mobile-slide-duration-in) var(--mobile-slide-ease-in)"
      track.style.transform = "translateX(0)"
    })
  }

  function handlePointerUp(event) {
    finishDrag(event)
  }

  function handlePointerCancel(event) {
    const state = stateRef.current
    if (!state || state.pointerId !== event.pointerId) return

    const track = slideTrackRef.current
    resetState()
    clearTrackInlineStyles(track)
    onDraggingChange(false)
  }

  return {
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerUp,
    onPointerCancel: handlePointerCancel,
  }
}
