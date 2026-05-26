const OPENAI_API_URL = 'https://api.openai.com/v1/responses'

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

function getApiKey() {
  const apiKey = import.meta.env.VITE_OPENAI_API_KEY
  if (!apiKey) {
    throw new Error('Missing VITE_OPENAI_API_KEY environment variable.')
  }
  return apiKey
}

function extractOutputText(response) {
  if (typeof response?.output_text === 'string' && response.output_text.trim()) {
    return response.output_text
  }
  const output = Array.isArray(response?.output) ? response.output : []
  const textParts = []
  for (const item of output) {
    if (item?.type !== 'message' || !Array.isArray(item.content)) continue
    for (const contentItem of item.content) {
      if (contentItem?.type === 'output_text' && typeof contentItem.text === 'string') {
        textParts.push(contentItem.text)
      }
    }
  }
  return textParts.join('').trim()
}

async function callOpenAI({ instructions, input, schema, schemaName }) {
  const response = await fetch(OPENAI_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getApiKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      input,
      instructions,
      ...(schema
        ? {
            text: {
              format: {
                type: 'json_schema',
                name: schemaName,
                strict: true,
                schema,
              },
            },
          }
        : {}),
    }),
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const message =
      data?.error?.message ||
      data?.message ||
      `OpenAI request failed with status ${response.status}.`
    throw new Error(message)
  }

  const outputText = extractOutputText(data)
  if (!outputText) {
    throw new Error('OpenAI response did not include any text output.')
  }

  return outputText
}

function truncateText(text, maxLength = 500) {
  const normalized = String(text || '').trim()
  if (normalized.length <= maxLength) return normalized
  return `${normalized.slice(0, maxLength).trim()}…`
}

function buildNoteCatalog(notes) {
  return notes.map(note => ({
    id: String(note.id),
    title: note.title,
    excerpt: truncateText(note.content, 500),
  }))
}

function normalizeSavedNote(card) {
  return {
    id: card.id,
    title: card.title,
    content: card.content,
    source: card.source ?? '',
    colorIndex: card.color_index ?? 0,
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
    colorIndex: note.colorIndex ?? note.color_index ?? 0,
    createdAt: note.createdAt ?? note.created_at ?? null,
    conversationId: note.conversationId ?? note.conversation_id ?? null,
  }))
}

async function matchRelevantNotes(question, notes) {
  if (notes.length === 0) return []

  const catalog = buildNoteCatalog(notes)
  const outputText = await callOpenAI({
    instructions:
      'You match user questions to saved personal notes. Return the note IDs most likely to help answer the question, ordered from most to least relevant. Include at most 5 IDs. Only use IDs from the catalog. If nothing is relevant, return an empty array.',
    input: JSON.stringify({ question, notes: catalog }),
    schema: matchSchema,
    schemaName: 'note_match_response',
  })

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
    .slice(0, 5)
}

async function generateAnswer(question, relevantNotes) {
  if (relevantNotes.length === 0) {
    return 'I could not find anything in your saved notes that answers that question.'
  }

  const context = relevantNotes.map(note => ({
    title: note.title,
    content: note.content,
    source: note.source ?? '',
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

export { normalizeSavedNote }
