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

export async function exportNoteCardAsPng(element, { title, number } = {}) {
  if (!element) {
    throw new Error("Nothing to export.")
  }

  if (document.fonts?.ready) {
    await document.fonts.ready
  }

  const dataUrl = await toPng(element, {
    pixelRatio: 2,
    cacheBust: true,
  })

  triggerPngDownload(dataUrl, buildNoteCardFilename({ title, number }))
}
