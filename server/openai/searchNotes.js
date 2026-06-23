import { callOpenAI } from './client.js'

const SEARCH_MODEL = 'gpt-4o-mini'
const MATCH_EXCERPT_MAX_LENGTH = 180
const ANSWER_CONTENT_MAX_LENGTH = 3000
const MATCH_BATCH_MAX_NOTES = 40
const MATCH_BATCH_MAX_CHARS = 14000
const MATCHES_PER_BATCH = 5
const RERANK_CANDIDATE_LIMIT = 20
const FINAL_RELEVANT_NOTE_LIMIT = 5
const MATCH_BATCH_CONCURRENCY = 3

const matchSchema = {
  type: 'object',
  properties: {
    relevantNoteIds: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['relevantNoteIds'],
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
    excerpt: truncateText(note.content, MATCH_EXCERPT_MAX_LENGTH),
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

function chunkNotesForMatching(notes) {
  const chunks = []
  let currentChunk = []
  let currentChars = 0

  for (const note of notes) {
    const catalogEntry = buildNoteCatalog([note])[0]
    const entryChars = JSON.stringify(catalogEntry).length
    const wouldOverflowNoteCount = currentChunk.length >= MATCH_BATCH_MAX_NOTES
    const wouldOverflowChars = currentChunk.length > 0 && currentChars + entryChars > MATCH_BATCH_MAX_CHARS

    if (wouldOverflowNoteCount || wouldOverflowChars) {
      chunks.push(currentChunk)
      currentChunk = []
      currentChars = 0
    }

    currentChunk.push(note)
    currentChars += entryChars
  }

  if (currentChunk.length > 0) chunks.push(currentChunk)
  return chunks
}

function parseMatchedNotes(outputText, notes, limit) {
  let parsed
  try {
    parsed = JSON.parse(outputText)
  } catch {
    throw new Error('Could not parse note matching response as JSON.')
  }

  const ids = Array.isArray(parsed.relevantNoteIds) ? parsed.relevantNoteIds.map(String) : []
  const noteById = new Map(notes.map(note => [String(note.id), note]))

  return ids
    .map(id => noteById.get(id))
    .filter(Boolean)
    .slice(0, limit)
}

async function matchNotesBatch(question, notes, limit) {
  if (notes.length === 0) return []

  const catalog = buildNoteCatalog(notes)
  const outputText = await callOpenAI({
    instructions:
      `You match user questions to saved personal notes. Return the note IDs most likely to help answer the question, ordered from most to least relevant. Include at most ${limit} IDs. Only use IDs from the catalog. If nothing is relevant, return an empty array.`,
    input: JSON.stringify({ question, notes: catalog }),
    schema: matchSchema,
    schemaName: 'note_match_response',
    model: SEARCH_MODEL,
  })

  return parseMatchedNotes(outputText, notes, limit)
}

async function matchNoteChunks(question, chunks, limit) {
  const matches = []
  let nextChunkIndex = 0

  async function worker() {
    while (nextChunkIndex < chunks.length) {
      const chunk = chunks[nextChunkIndex]
      nextChunkIndex += 1
      const chunkMatches = await matchNotesBatch(question, chunk, limit)
      matches.push(...chunkMatches)
    }
  }

  const workerCount = Math.min(MATCH_BATCH_CONCURRENCY, chunks.length)
  await Promise.all(Array.from({ length: workerCount }, worker))

  return matches
}

function dedupeNotes(notes) {
  const seen = new Set()
  const deduped = []

  for (const note of notes) {
    const id = String(note.id)
    if (seen.has(id)) continue
    seen.add(id)
    deduped.push(note)
  }

  return deduped
}

async function matchRelevantNotes(question, notes) {
  if (notes.length === 0) return []

  const chunks = chunkNotesForMatching(notes)
  let candidates = dedupeNotes(
    await matchNoteChunks(question, chunks, MATCHES_PER_BATCH)
  )

  while (candidates.length > RERANK_CANDIDATE_LIMIT) {
    const rerankChunks = chunkNotesForMatching(candidates)
    const nextCandidates = dedupeNotes(
      await matchNoteChunks(question, rerankChunks, MATCHES_PER_BATCH)
    )

    if (nextCandidates.length === 0 || nextCandidates.length >= candidates.length) break
    candidates = nextCandidates
  }

  if (candidates.length <= FINAL_RELEVANT_NOTE_LIMIT) return candidates

  return matchNotesBatch(question, candidates, FINAL_RELEVANT_NOTE_LIMIT)
}

async function generateAnswer(question, relevantNotes) {
  if (relevantNotes.length === 0) {
    return 'I could not find anything in your saved notes that answers that question.'
  }

  const context = relevantNotes.map(note => ({
    title: note.title,
    content: truncateText(note.content, ANSWER_CONTENT_MAX_LENGTH),
  }))

  return callOpenAI({
    instructions:
      'Answer the user\'s question using only the provided notes from their personal knowledge base. Respond directly and conversationally, as if you carefully read everything they saved. Do not list note titles unless helpful. Do not invent facts that are not supported by the notes. If the notes only partially answer the question, answer what you can and briefly mention what is missing.',
    input: JSON.stringify({ question, notes: context }),
  })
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

  const relevantNotes = await matchRelevantNotes(cleanQuestion, notes)
  const answer = await generateAnswer(cleanQuestion, relevantNotes)

  return {
    answer,
    relevantNotes,
  }
}
