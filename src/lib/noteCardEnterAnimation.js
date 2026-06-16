export const NOTE_CARD_ENTER_STAGGER_MS = 90
export const NOTE_CARD_ENTER_INITIAL_DELAY_MS = 80
export const NOTE_CARD_SCROLL_SETTLE_MS = 700

export function getNoteAnimationKey(note) {
  if (note?.id != null) return `id:${note.id}`

  const batch = note?.createdAt ?? ""
  const title = note?.title ?? ""
  const contentSnippet = (note?.content ?? "").slice(0, 48)
  return `local:${batch}:${title}:${contentSnippet}`
}

export function buildNoteEnterDelays(notes, alreadyAnimatedKeys) {
  const delays = {}
  const scheduledKeys = []
  let stagger = NOTE_CARD_ENTER_INITIAL_DELAY_MS

  for (const note of notes) {
    const key = getNoteAnimationKey(note)
    if (alreadyAnimatedKeys.has(key)) continue
    delays[key] = stagger
    scheduledKeys.push(key)
    stagger += NOTE_CARD_ENTER_STAGGER_MS
  }

  return { delays, scheduledKeys }
}

export function waitForScrollSettled(callback, { timeoutMs = NOTE_CARD_SCROLL_SETTLE_MS } = {}) {
  let settled = false

  const done = () => {
    if (settled) return
    settled = true
    window.removeEventListener("scrollend", done)
    clearTimeout(fallbackId)
    callback()
  }

  window.addEventListener("scrollend", done, { once: true })
  const fallbackId = setTimeout(done, timeoutMs)
}
