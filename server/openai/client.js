import { getOpenAIApiKey } from '../../lib/api/serverEnv.js'

const OPENAI_API_URL = 'https://api.openai.com/v1/responses'

function formatOpenAIError(message) {
  const text = typeof message === 'string' ? message : ''
  if (/context window|maximum context length|too many tokens/i.test(text)) {
    return 'This transcript is too long for the model to process. Try splitting it into smaller sections and importing them separately.'
  }
  return text || 'OpenAI request failed.'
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

export async function callOpenAI({
  instructions,
  input,
  schema,
  schemaName,
  model = 'gpt-4o-mini-2024-07-18',
  maxOutputTokens,
}) {
  const response = await fetch(OPENAI_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getOpenAIApiKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      input,
      instructions,
      ...(typeof maxOutputTokens === 'number'
        ? { max_output_tokens: maxOutputTokens }
        : {}),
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
    throw new Error(formatOpenAIError(message))
  }

  const outputText = extractOutputText(data)
  if (!outputText) {
    throw new Error('OpenAI response did not include any text output.')
  }

  return outputText
}

// Streaming variant of callOpenAI. Invokes onDelta(textChunk) for each
// incremental piece of the model's text output and resolves with { usage }
// once the stream completes.
export async function streamOpenAI({
  instructions,
  input,
  schema,
  schemaName,
  model = 'gpt-4o-mini-2024-07-18',
  onDelta,
}) {
  const response = await fetch(OPENAI_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getOpenAIApiKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      input,
      instructions,
      stream: true,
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

  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => null)
    const message =
      data?.error?.message ||
      data?.message ||
      `OpenAI request failed with status ${response.status}.`
    throw new Error(formatOpenAIError(message))
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let usage = null

  const handleEvent = (rawEvent) => {
    const dataLines = rawEvent
      .split('\n')
      .filter(line => line.startsWith('data:'))
    if (dataLines.length === 0) return

    const json = dataLines.map(line => line.slice(5).trimStart()).join('\n')
    if (!json || json === '[DONE]') return

    let event
    try {
      event = JSON.parse(json)
    } catch {
      return
    }

    if (event.type === 'response.output_text.delta' && typeof event.delta === 'string') {
      onDelta?.(event.delta)
    } else if (event.type === 'response.completed' || event.type === 'response.incomplete') {
      usage = event.response?.usage ?? usage
    } else if (event.type === 'error') {
      throw new Error(
        formatOpenAIError(event.error?.message || event.message || 'OpenAI streaming error.')
      )
    }
  }

  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    let separatorIndex
    while ((separatorIndex = buffer.indexOf('\n\n')) !== -1) {
      const rawEvent = buffer.slice(0, separatorIndex)
      buffer = buffer.slice(separatorIndex + 2)
      handleEvent(rawEvent)
    }
  }

  if (buffer.trim()) handleEvent(buffer)

  return { usage }
}
