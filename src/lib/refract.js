const OPENAI_API_URL = 'https://api.openai.com/v1/responses'

const notesSchema = {
  type: 'object',
  properties: {
    notes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          content: { type: 'string' },
          source: { type: 'string' },
        },
        required: ['title', 'content', 'source'],
        additionalProperties: false,
      },
    },
  },
  required: ['notes'],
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

export async function refract(transcript) {
  if (typeof transcript !== 'string' || !transcript.trim()) {
    throw new Error('Transcript must be a non-empty string.')
  }

  const apiKey = getApiKey()

  const response = await fetch(OPENAI_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      input: transcript,
      instructions: 'Split the chat transcript into topic-based notes. The transcript is speaker-labelled with turns such as "User:" and assistant names. For each note, include a "source" field containing only the smallest relevant contiguous turn excerpts from the original conversation. Do not duplicate turns, do not include repeated UI labels, and do not include the entire conversation unless the entire conversation is truly about that topic. Return only the structured JSON that matches the schema.',
      text: {
        format: {
          type: 'json_schema',
          name: 'notes_response',
          strict: true,
          schema: notesSchema,
        },
      },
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

  let parsed
  try {
    parsed = JSON.parse(outputText)
  } catch {
    throw new Error('Could not parse OpenAI response as JSON.')
  }

  if (Array.isArray(parsed)) return parsed
  if (Array.isArray(parsed.notes)) return parsed.notes

  throw new Error('Unexpected response shape: ' + JSON.stringify(parsed).slice(0, 200))
}