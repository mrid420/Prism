import { buildPrismApiHeaders } from './apiHeaders.js'
import { postOpenAISearchNotes } from './openaiApi.js'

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

export async function searchNotes(question, rawNotes) {
  const cleanQuestion = String(question || '').trim()
  if (!cleanQuestion) {
    throw new Error('Enter a question to search your notes.')
  }

  const notes = normalizeNotesForSearch(rawNotes)
  if (notes.length === 0) {
    throw new Error('You do not have any saved notes to search yet.')
  }

  const headers = await buildPrismApiHeaders()
  return postOpenAISearchNotes({ question: cleanQuestion, notes }, headers)
}

export { normalizeSavedNote }
