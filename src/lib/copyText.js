function copyWithExecCommand(text) {
  const textarea = document.createElement("textarea")
  textarea.value = text
  textarea.setAttribute("readonly", "")
  textarea.style.position = "fixed"
  textarea.style.top = "0"
  textarea.style.left = "0"
  textarea.style.width = "1px"
  textarea.style.height = "1px"
  textarea.style.opacity = "0"
  textarea.style.pointerEvents = "none"

  document.body.appendChild(textarea)

  const selection = document.getSelection?.()
  const savedRanges = selection
    ? Array.from({ length: selection.rangeCount }, (_, index) => selection.getRangeAt(index))
    : []

  let copied = false
  try {
    textarea.focus({ preventScroll: true })
    textarea.select()
    textarea.setSelectionRange(0, text.length)
    copied = document.execCommand("copy")
  } catch {
    copied = false
  } finally {
    document.body.removeChild(textarea)
    if (selection) {
      selection.removeAllRanges()
      for (const range of savedRanges) {
        selection.addRange(range)
      }
    }
  }

  return copied
}

export async function copyTextToClipboard(text) {
  const value = String(text ?? "")
  if (!value.trim()) return false

  if (copyWithExecCommand(value)) return true

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value)
      return true
    } catch {
      return false
    }
  }

  return false
}

export function buildNotesCopyText(notes) {
  return (Array.isArray(notes) ? notes : [])
    .map(note => `${note?.title ?? ""}\n\n${note?.content ?? ""}`.trim())
    .filter(Boolean)
    .join("\n\n---\n\n")
}
