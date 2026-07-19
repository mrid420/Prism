import { postOpenAIRefract, streamOpenAIRefract } from './openaiApi.js'

export async function refract(transcript, detailLevel = 50, splitOptions = {}) {
  if (typeof transcript !== 'string' || !transcript.trim()) {
    throw new Error('Transcript must be a non-empty string.')
  }

  const { notes } = await postOpenAIRefract({
    transcript,
    detailLevel,
    splitOptions,
  })

  if (!Array.isArray(notes)) {
    throw new Error('Unexpected response shape from refract API.')
  }

  return notes
}

// Streaming split: onNote(note) fires as each note arrives. Resolves with the
// full notes array once the stream completes.
export async function refractStream(
  transcript,
  detailLevel = 50,
  splitOptions = {},
  { onNote, onConversationTitle, onDone, requestHeaders } = {},
) {
  if (typeof transcript !== 'string' || !transcript.trim()) {
    throw new Error('Transcript must be a non-empty string.')
  }

  const notes = await streamOpenAIRefract(
    { transcript, detailLevel, splitOptions },
    { onNote, onConversationTitle, onDone, requestHeaders },
  )

  if (!Array.isArray(notes)) {
    throw new Error('Unexpected response shape from refract API.')
  }

  return notes
}
