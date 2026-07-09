import { useEffect } from "react"

export function useHorizontalDragScroll(ref, enabled = true) {
  useEffect(() => {
    const element = ref.current
    if (!element || !enabled) return undefined

    const state = {
      active: false,
      moved: false,
      startX: 0,
      scrollLeft: 0,
    }

    function onPointerDown(event) {
      if (event.pointerType === "mouse" && event.button !== 0) return

      state.active = true
      state.moved = false
      state.startX = event.clientX
      state.scrollLeft = element.scrollLeft
      element.classList.add("settings-modal-nav--dragging")
      element.setPointerCapture(event.pointerId)
    }

    function onPointerMove(event) {
      if (!state.active) return

      const delta = event.clientX - state.startX
      if (Math.abs(delta) > 4) state.moved = true
      element.scrollLeft = state.scrollLeft - delta
    }

    function endDrag(event) {
      if (!state.active) return

      state.active = false
      element.classList.remove("settings-modal-nav--dragging")
      if (element.hasPointerCapture?.(event.pointerId)) {
        element.releasePointerCapture(event.pointerId)
      }
    }

    function onClick(event) {
      if (!state.moved) return

      event.preventDefault()
      event.stopPropagation()
      state.moved = false
    }

    element.addEventListener("pointerdown", onPointerDown)
    element.addEventListener("pointermove", onPointerMove)
    element.addEventListener("pointerup", endDrag)
    element.addEventListener("pointercancel", endDrag)
    element.addEventListener("click", onClick, true)

    return () => {
      element.removeEventListener("pointerdown", onPointerDown)
      element.removeEventListener("pointermove", onPointerMove)
      element.removeEventListener("pointerup", endDrag)
      element.removeEventListener("pointercancel", endDrag)
      element.removeEventListener("click", onClick, true)
      element.classList.remove("settings-modal-nav--dragging")
    }
  }, [ref, enabled])
}
