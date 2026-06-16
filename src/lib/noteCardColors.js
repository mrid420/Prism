const NOTE_COLOR_STORAGE_PREFIX = "prism-note-colors:"

export function getNoteColorKey(note, index) {
  return note?.id != null ? String(note.id) : `session-${index}`
}

export function readStoredNoteColors(conversationId) {
  if (!conversationId || typeof localStorage === "undefined") return {}

  try {
    const raw = localStorage.getItem(`${NOTE_COLOR_STORAGE_PREFIX}${conversationId}`)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

export function writeStoredNoteColor(conversationId, noteKey, colorIndex) {
  if (!conversationId || typeof localStorage === "undefined") return

  const current = readStoredNoteColors(conversationId)
  const key = String(noteKey)

  if (colorIndex == null) {
    delete current[key]
  } else {
    current[key] = colorIndex
  }

  localStorage.setItem(`${NOTE_COLOR_STORAGE_PREFIX}${conversationId}`, JSON.stringify(current))
}
