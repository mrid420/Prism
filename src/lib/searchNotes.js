import { buildPrismApiHeaders } from './apiHeaders.js'
import { postOpenAISearchNotes } from './openaiApi.js'

const PREFILTER_CANDIDATE_LIMIT = 12
const NOTE_UPLOAD_EXCERPT_MAX_LENGTH = 500

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'where', 'what',
  'which', 'who', 'whom', 'whose', 'why', 'how', 'is', 'are', 'was', 'were', 'be',
  'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
  'could', 'should', 'may', 'might', 'must', 'shall', 'can', 'to', 'of', 'in',
  'on', 'at', 'for', 'from', 'by', 'with', 'about', 'into', 'through', 'during',
  'before', 'after', 'above', 'below', 'between', 'under', 'again', 'further',
  'once', 'here', 'there', 'all', 'each', 'few', 'more', 'most', 'other', 'some',
  'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very',
  'just', 'also', 'my', 'your', 'our', 'their', 'this', 'that', 'these', 'those',
  'i', 'me', 'we', 'you', 'he', 'she', 'it', 'they', 'them', 'as', 'up', 'out',
  'any', 'tell', 'show', 'find', 'give', 'get', 'know', 'notes', 'note', 'please',
  'help',
])

function normalizeSavedNote(card) {
  return {
    id: card.id,
    title: card.title,
    content: card.content,
    source: card.source ?? '',
    colorIndex: card.color_index ?? null,
    createdAt: card.created_at,
    conversationId: card.conversation_id,
  }
}

export function normalizeNotesForSearch(notes) {
  return notes.map(note => ({
    id: note.id ?? note.title,
    title: note.title,
    content: note.content,
    source: note.source ?? '',
    colorIndex: note.colorIndex ?? note.color_index ?? null,
    createdAt: note.createdAt ?? note.created_at ?? null,
    conversationId: note.conversationId ?? note.conversation_id ?? null,
  }))
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(token => token.length > 1 && !STOP_WORDS.has(token))
}

function scoreNoteAgainstQuestion(note, questionTokens, questionLower, now) {
  const title = String(note.title || '').toLowerCase()
  const content = String(note.content || '').toLowerCase()
  const haystack = `${title}\n${content}`

  let keywordScore = 0
  for (const token of questionTokens) {
    if (title.includes(token)) keywordScore += 4
    else if (content.includes(token)) keywordScore += 1
  }

  if (questionLower.length > 4 && haystack.includes(questionLower)) {
    keywordScore += 12
  }

  const createdAt = note.createdAt ? Date.parse(note.createdAt) : NaN
  const ageDays = Number.isFinite(createdAt) ? (now - createdAt) / 86_400_000 : 365
  const recencyScore = Math.max(0, 45 - ageDays) / 45

  return keywordScore * 10 + recencyScore
}

/** Shrink the corpus before the network/LLM round-trip. */
export function prefilterNotesForSearch(question, notes, limit = PREFILTER_CANDIDATE_LIMIT) {
  if (notes.length <= limit) return notes

  const questionLower = String(question || '').trim().toLowerCase()
  const questionTokens = tokenize(questionLower)
  const now = Date.now()

  const scored = notes.map(note => ({
    note,
    score: scoreNoteAgainstQuestion(note, questionTokens, questionLower, now),
  }))

  scored.sort((a, b) => b.score - a.score)

  const keywordHits = scored.filter(entry => entry.score >= 10)
  if (keywordHits.length >= Math.min(5, limit)) {
    return keywordHits.slice(0, limit).map(entry => entry.note)
  }

  const selected = []
  const seen = new Set()

  for (const entry of keywordHits) {
    if (selected.length >= limit) break
    const id = String(entry.note.id)
    if (seen.has(id)) continue
    seen.add(id)
    selected.push(entry.note)
  }

  const byRecency = [...notes].sort((a, b) => {
    const aTime = a.createdAt ? Date.parse(a.createdAt) : 0
    const bTime = b.createdAt ? Date.parse(b.createdAt) : 0
    return bTime - aTime
  })

  for (const note of byRecency) {
    if (selected.length >= limit) break
    const id = String(note.id)
    if (seen.has(id)) continue
    seen.add(id)
    selected.push(note)
  }

  return selected
}

function truncateText(text, maxLength) {
  const normalized = String(text || '').trim()
  if (normalized.length <= maxLength) return normalized
  return `${normalized.slice(0, maxLength).trim()}…`
}

function slimNotesForUpload(notes) {
  return notes.map(note => ({
    id: note.id,
    title: note.title,
    content: truncateText(note.content, NOTE_UPLOAD_EXCERPT_MAX_LENGTH),
    source: note.source ?? '',
    colorIndex: note.colorIndex ?? null,
    createdAt: note.createdAt ?? null,
    conversationId: note.conversationId ?? null,
  }))
}

export async function searchNotes(question, rawNotes) {
  const cleanQuestion = String(question || '').trim()
  if (!cleanQuestion) {
    throw new Error('Enter a question to search your notes.')
  }

  const notes = normalizeNotesForSearch(rawNotes)
  if (notes.length === 0) {
    throw new Error('You do not have any saved notes to search yet.')
  }

  const candidates = prefilterNotesForSearch(cleanQuestion, notes)
  const headers = await buildPrismApiHeaders()
  return postOpenAISearchNotes(
    { question: cleanQuestion, notes: slimNotesForUpload(candidates) },
    headers
  )
}

export { normalizeSavedNote }
