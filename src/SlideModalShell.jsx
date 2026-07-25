import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

const EXIT_FALLBACK_MS = 450

function prefersReducedMotion() {
  return typeof window !== "undefined"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

export default function SlideModalShell({
  open,
  onClose,
  onCloseStart,
  overlayClassName = "",
  panelClassName = "",
  dialogLabelledBy,
  dialogDescribedBy,
  children,
}) {
  const [mounted, setMounted] = useState(open)
  const [exiting, setExiting] = useState(false)
  const onCloseRef = useRef(onClose)
  const onCloseStartRef = useRef(onCloseStart)
  const prevOpenRef = useRef(open)
  const finishedExitRef = useRef(false)
  const panelRef = useRef(null)
  const previousFocusRef = useRef(null)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    onCloseStartRef.current = onCloseStart
  }, [onCloseStart])

  const finishExit = useCallback(() => {
    if (finishedExitRef.current) return
    finishedExitRef.current = true
    setMounted(false)
    setExiting(false)
    onCloseRef.current?.()
  }, [])

  useEffect(() => {
    const wasOpen = prevOpenRef.current

    if (open && !wasOpen) {
      finishedExitRef.current = false
      setMounted(true)
      setExiting(false)
    }

    if (!open && wasOpen && mounted) {
      setExiting(true)
    }

    prevOpenRef.current = open
  }, [open, mounted])

  const beginClose = useCallback(() => {
    if (exiting) return
    onCloseStartRef.current?.()
    setExiting(true)
  }, [exiting])

  useEffect(() => {
    if (!exiting) return

    if (prefersReducedMotion()) {
      finishExit()
      return
    }

    const timeout = window.setTimeout(finishExit, EXIT_FALLBACK_MS)
    return () => window.clearTimeout(timeout)
  }, [exiting, finishExit])

  useEffect(() => {
    if (!mounted || exiting) return

    function handleKey(event) {
      if (event.key === "Escape") beginClose()
    }

    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [mounted, exiting, beginClose])

  useEffect(() => {
    if (!mounted) return

    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null

    const frame = window.requestAnimationFrame(() => {
      if (!panelRef.current) return
      if (panelRef.current.contains(document.activeElement)) return
      panelRef.current.focus({ preventScroll: true })
    })

    return () => {
      window.cancelAnimationFrame(frame)

      const previousFocus = previousFocusRef.current
      previousFocusRef.current = null
      if (previousFocus && document.contains(previousFocus)) {
        previousFocus.focus({ preventScroll: true })
      }
    }
  }, [mounted])

  function handlePanelAnimationEnd(event) {
    if (event.target !== event.currentTarget) return
    if (!exiting) return
    if (event.animationName !== "modal-slide-up-out") return
    finishExit()
  }

  if (!mounted || typeof document === "undefined") return null

  const overlayClass = [
    "modal-overlay",
    "modal-overlay--slide",
    exiting ? "modal-overlay--slide-exit" : "modal-overlay--slide-enter",
    overlayClassName,
  ].filter(Boolean).join(" ")

  const panelClass = [
    "modal",
    "modal--slide",
    exiting ? "modal--slide-exit" : "modal--slide-enter",
    panelClassName,
  ].filter(Boolean).join(" ")

  function handleDismissFromBackdrop(event) {
    if (event.target === event.currentTarget) beginClose()
  }

  return createPortal(
    <div
      className={overlayClass}
      onMouseDown={handleDismissFromBackdrop}
      onTouchStart={handleDismissFromBackdrop}
    >
      <div
        ref={panelRef}
        className={panelClass}
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogLabelledBy}
        aria-describedby={dialogDescribedBy}
        tabIndex={-1}
        onAnimationEnd={handlePanelAnimationEnd}
        onMouseDown={handleDismissFromBackdrop}
        onTouchStart={handleDismissFromBackdrop}
      >
        {typeof children === "function" ? children({ requestClose: beginClose }) : children}
      </div>
    </div>,
    document.body,
  )
}
