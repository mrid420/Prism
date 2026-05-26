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

function getDetailInstructions(detailLevel) {
  const level = Math.max(0, Math.min(100, Number(detailLevel) || 50))

  const sourceRules =
    'The transcript is speaker-labelled with turns such as "User:" and assistant names. For each note, include a "source" field containing every conversation turn (user and assistant) that discusses that note\'s topic. Include complete turns, not partial quotes. Do not omit relevant back-and-forth exchanges. Do not include turns about unrelated topics. Do not duplicate the same turn across notes unless it genuinely spans multiple topics. Do not include repeated UI labels. Return only the structured JSON that matches the schema.'

  let splitInstructions
  if (level <= 25) {
    splitInstructions =
      'Group the chat transcript into a small number of broad notes covering only the main themes and high-level topics. Merge related subtopics together. Aim for the fewest notes that still capture the conversation\'s key ideas. Each note should summarize a major theme, not individual details.'
  } else if (level <= 50) {
    splitInstructions =
      'Split the chat transcript into topic-based notes at a balanced level of detail. Group closely related points together but keep distinct themes separate.'
  } else if (level <= 75) {
    splitInstructions =
      'Split the chat transcript into detailed topic-based notes. Separate distinct subtopics into their own notes rather than grouping them together. Capture specific points, examples, and nuances.'
  } else {
    splitInstructions =
      'Split the chat transcript into many granular notes. Create a separate note for every specific subtopic, detail, example, and tangent. Err on the side of more notes rather than fewer. Do not merge distinct subtopics.'
  }

  return `${splitInstructions} ${sourceRules}`
}

export async function refract(transcript, detailLevel = 50) {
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
      instructions: getDetailInstructions(detailLevel),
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