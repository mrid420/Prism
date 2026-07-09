import { toPng } from "html-to-image"

function slugifyFilename(value) {
  const slug = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug || "note"
}

function buildNoteCardFilename({ title, number }) {
  const slug = slugifyFilename(title)
  const prefix = number != null ? `note-${number}` : "note"
  return `${prefix}-${slug}.png`
}

function triggerPngDownload(dataUrl, filename) {
  const link = document.createElement("a")
  link.download = filename
  link.href = dataUrl
  link.click()
}

function waitForPaint() {
  return new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  })
}

const PNG_EXPORT_CLASS = "note-card-png-export"

function shouldIncludeNodeInPng(node) {
  if (!(node instanceof Element)) return true
  if (
    node.classList.contains("footer-actions")
    || node.classList.contains("action-btn")
    || node.classList.contains("note-card-footer-dropdown")
    || node.classList.contains("note-card-modal-nav-slot")
    || node.classList.contains("note-card-modal-nav")
    || node.classList.contains("note-card-modal-nav-icon")
  ) {
    return false
  }
  return true
}

function isLightTheme() {
  return document.documentElement.getAttribute("data-theme") === "light"
}

function resolvePngBackgroundColor(element) {
  if (!isLightTheme()) return "#0c0c0c"

  const { backgroundColor } = getComputedStyle(element)
  if (
    backgroundColor
    && backgroundColor !== "transparent"
    && backgroundColor !== "rgba(0, 0, 0, 0)"
  ) {
    return backgroundColor
  }

  return "#ffffff"
}

function prepareNoteCardForPngExport(element) {
  const footerActions = element.querySelector(".footer-actions")
  const modalNavSlots = [...element.querySelectorAll(".note-card-modal-nav-slot")]

  const saved = {
    footerActionsDisplay: footerActions?.style.display ?? "",
    modalNavSlotDisplays: modalNavSlots.map(slot => slot.style.display ?? ""),
  }

  element.classList.add(PNG_EXPORT_CLASS)
  if (footerActions) footerActions.style.display = "none"
  modalNavSlots.forEach(slot => {
    slot.style.display = "none"
  })

  return () => {
    element.classList.remove(PNG_EXPORT_CLASS)
    if (footerActions) footerActions.style.display = saved.footerActionsDisplay
    modalNavSlots.forEach((slot, index) => {
      slot.style.display = saved.modalNavSlotDisplays[index]
    })
  }
}

export async function exportNoteCardAsPng(element, { title, number } = {}) {
  if (!element) {
    throw new Error("Nothing to export.")
  }

  if (document.fonts?.ready) {
    await document.fonts.ready
  }

  const restore = prepareNoteCardForPngExport(element)
  try {
    await waitForPaint()

    const dataUrl = await toPng(element, {
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor: resolvePngBackgroundColor(element),
      filter: shouldIncludeNodeInPng,
    })

    triggerPngDownload(dataUrl, buildNoteCardFilename({ title, number }))
  } finally {
    restore()
  }
}
