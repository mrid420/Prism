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
  if (node.classList.contains("footer-actions") || node.classList.contains("action-btn")) {
    return false
  }
  return true
}

function prepareNoteCardForPngExport(element) {
  const footerActions = element.querySelector(".footer-actions")
  const defaultHint = element.querySelector(".footer-meta-hint:not(.footer-meta-hint-export)")
  const exportHint = element.querySelector(".footer-meta-hint-export")

  const saved = {
    footerActionsDisplay: footerActions?.style.display ?? "",
    defaultHintDisplay: defaultHint?.style.display ?? "",
    exportHintDisplay: exportHint?.style.display ?? "",
    exportHintAriaHidden: exportHint?.getAttribute("aria-hidden"),
  }

  element.classList.add(PNG_EXPORT_CLASS)
  if (footerActions) footerActions.style.display = "none"
  if (defaultHint) defaultHint.style.display = "none"
  if (exportHint) {
    exportHint.style.display = "inline"
    exportHint.removeAttribute("aria-hidden")
  }

  return () => {
    element.classList.remove(PNG_EXPORT_CLASS)
    if (footerActions) footerActions.style.display = saved.footerActionsDisplay
    if (defaultHint) defaultHint.style.display = saved.defaultHintDisplay
    if (exportHint) {
      exportHint.style.display = saved.exportHintDisplay
      if (saved.exportHintAriaHidden != null) {
        exportHint.setAttribute("aria-hidden", saved.exportHintAriaHidden)
      } else {
        exportHint.setAttribute("aria-hidden", "true")
      }
    }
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
      backgroundColor: "#0c0c0c",
      filter: shouldIncludeNodeInPng,
    })

    triggerPngDownload(dataUrl, buildNoteCardFilename({ title, number }))
  } finally {
    restore()
  }
}
