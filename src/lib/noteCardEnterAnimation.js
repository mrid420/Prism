export const NOTE_CARD_ENTER_STAGGER_MS = 90
export const NOTE_CARD_ENTER_INITIAL_DELAY_MS = 80
export const NOTE_CARD_SCROLL_SETTLE_MS = 700
export const NOTE_CARD_ENTER_ANIMATION_MS = 260
export const NOTE_CARD_ENTER_FALLBACK_BUFFER_MS = 120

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

export function getNotesScrollContainer(panel = document.getElementById("notes-panel")) {
  if (!panel) return null
  return panel.closest(".app-mobile-main-column")
}

export function scrollNotesPanelIntoView(panel = document.getElementById("notes-panel")) {
  if (!panel) return null

  const scrollContainer = getNotesScrollContainer(panel)
  if (scrollContainer) {
    const containerRect = scrollContainer.getBoundingClientRect()
    const panelRect = panel.getBoundingClientRect()
    const nextTop = scrollContainer.scrollTop + (panelRect.top - containerRect.top)
    scrollContainer.scrollTo({ top: Math.max(0, nextTop), behavior: "smooth" })
    return scrollContainer
  }

  panel.scrollIntoView({ behavior: "smooth", block: "start" })
  return typeof window !== "undefined" ? window : null
}

export function waitForScrollSettled(callback, {
  timeoutMs = NOTE_CARD_SCROLL_SETTLE_MS,
  scrollTarget = typeof window !== "undefined" ? window : null,
} = {}) {
  let settled = false
  const target = scrollTarget && typeof scrollTarget.addEventListener === "function"
    ? scrollTarget
    : typeof window !== "undefined" ? window : null

  const done = () => {
    if (settled) return
    settled = true
    target?.removeEventListener?.("scrollend", done)
    clearTimeout(fallbackId)
    callback()
  }

  target?.addEventListener("scrollend", done, { once: true })
  const fallbackId = setTimeout(done, timeoutMs)
}

export function getNoteEnterFallbackMs(enterDelay = 0) {
  return Number(enterDelay) + NOTE_CARD_ENTER_ANIMATION_MS + NOTE_CARD_ENTER_FALLBACK_BUFFER_MS
}
