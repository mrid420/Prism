import { postOpenAIRefract } from './openaiApi.js'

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
