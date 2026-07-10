import { callOpenAI } from './client.js'

const SEARCH_MODEL = 'gpt-4o-mini'
const NOTE_EXCERPT_MAX_LENGTH = 500
const PREFILTER_CANDIDATE_LIMIT = 12
const FINAL_RELEVANT_NOTE_LIMIT = 5
const MAX_OUTPUT_TOKENS = 700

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
  'any', 'did', 'does', 'tell', 'show', 'find', 'give', 'get', 'know', 'notes',
  'note', 'please', 'help',
])

const searchResponseSchema = {
  type: 'object',
  properties: {
    answer: { type: 'string' },
    relevantNoteIds: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['answer', 'relevantNoteIds'],
  additionalProperties: false,
}

function truncateText(text, maxLength) {
  const normalized = String(text || '').trim()
  if (normalized.length <= maxLength) return normalized
  return `${normalized.slice(0, maxLength).trim()}…`
}

function buildNoteCatalog(notes) {
  return notes.map(note => ({
    id: String(note.id),
    title: note.title,
    excerpt: truncateText(note.content, NOTE_EXCERPT_MAX_LENGTH),
  }))
}

function normalizeNotesForSearch(notes) {
  return notes.map(note => ({
    id: note.id ?? note.title,
    title: note.title,
    content: note.content,
    source: note.source ?? '',
    colorIndex: note.colorIndex ?? note.color_index ?? 0,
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

function prefilterNotes(question, notes, limit = PREFILTER_CANDIDATE_LIMIT) {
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

function parseSearchResponse(outputText, candidates, limit) {
  let parsed
  try {
    parsed = JSON.parse(outputText)
  } catch {
    throw new Error('Could not parse note search response as JSON.')
  }

  const answer = typeof parsed.answer === 'string' && parsed.answer.trim()
    ? parsed.answer.trim()
    : 'I could not find anything in your saved notes that answers that question.'

  const ids = Array.isArray(parsed.relevantNoteIds)
    ? parsed.relevantNoteIds.map(String)
    : []
  const noteById = new Map(candidates.map(note => [String(note.id), note]))
  const relevantNotes = ids
    .map(id => noteById.get(id))
    .filter(Boolean)
    .slice(0, limit)

  return { answer, relevantNotes }
}

async function generateSearchResponse(question, notes) {
  const candidates = prefilterNotes(question, notes, PREFILTER_CANDIDATE_LIMIT)
  if (candidates.length === 0) {
    return {
      answer: 'I could not find anything in your saved notes that answers that question.',
      relevantNotes: [],
    }
  }

  const catalog = buildNoteCatalog(candidates)
  const outputText = await callOpenAI({
    instructions:
      'Answer the user\'s question using only the provided saved notes. Return a direct, conversational answer and the note IDs you relied on (most relevant first, at most 5). Only use IDs from the catalog. If nothing is relevant, explain that briefly and return an empty relevantNoteIds array. Keep the answer concise.',
    input: JSON.stringify({ question, notes: catalog }),
    schema: searchResponseSchema,
    schemaName: 'note_search_response',
    model: SEARCH_MODEL,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
  })

  return parseSearchResponse(outputText, candidates, FINAL_RELEVANT_NOTE_LIMIT)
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

  return generateSearchResponse(cleanQuestion, notes)
}
