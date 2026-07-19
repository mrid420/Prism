import { createPrismApiError } from './apiHeaders.js'

async function parseErrorResponse(response) {
  const data = await response.json().catch(() => ({}))
  throw createPrismApiError(
    data.error || `Request failed with status ${response.status}.`,
    {
      code: data.code,
      status: response.status,
      guestUsage: data.guestUsage ?? null,
      planUsage: data.planUsage ?? null,
      limitKey: data.limitKey ?? null,
      limits: data.limits ?? null,
    },
  )
}

async function postJson(path, body, requestHeaders = {}) {
  const response = await fetch(path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...requestHeaders,
    },
    body: JSON.stringify(body),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw createPrismApiError(
      data.error || `Request failed with status ${response.status}.`,
      {
        code: data.code,
        status: response.status,
        guestUsage: data.guestUsage ?? null,
        planUsage: data.planUsage ?? null,
        limitKey: data.limitKey ?? null,
        limits: data.limits ?? null,
      },
    )
  }

  return data
}

export function postOpenAIRefract(body, requestHeaders = {}) {
  return postJson('/api/openai/refract', body, requestHeaders)
}

// Streams the split from /api/openai/refract via Server-Sent Events, invoking
// onNote(note) as each note arrives. Falls back to a plain JSON response if the
// server doesn't support streaming. Resolves with the full notes array.
export async function streamOpenAIRefract(
  body,
  { onNote, onConversationTitle, onDone, requestHeaders = {} } = {},
) {
  const response = await fetch('/api/openai/refract', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...requestHeaders,
    },
    body: JSON.stringify({ ...body, stream: true }),
  })

  const contentType = response.headers.get('content-type') || ''

  // Fallback: server returned a non-streaming JSON response.
  if (!response.body || contentType.includes('application/json')) {
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw createPrismApiError(
        data.error || `Request failed with status ${response.status}.`,
        {
          code: data.code,
          status: response.status,
          guestUsage: data.guestUsage ?? null,
          planUsage: data.planUsage ?? null,
          limitKey: data.limitKey ?? null,
          limits: data.limits ?? null,
        },
      )
    }
    const notes = Array.isArray(data.notes) ? data.notes : []
    const conversationTitle = typeof data.conversationTitle === 'string'
      ? data.conversationTitle.trim()
      : ''
    if (conversationTitle) onConversationTitle?.(conversationTitle)
    notes.forEach(note => onNote?.(note))
    onDone?.({
      ...data,
      ...(conversationTitle ? { conversationTitle } : {}),
    })
    return notes
  }

  if (!response.ok) {
    await parseErrorResponse(response)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  const notes = []

  const handleEvent = (rawEvent) => {
    const dataLines = rawEvent
      .split('\n')
      .filter(line => line.startsWith('data:'))
    if (dataLines.length === 0) return

    const json = dataLines.map(line => line.slice(5).trimStart()).join('\n')
    if (!json) return

    let event
    try {
      event = JSON.parse(json)
    } catch {
      return
    }

    if (event.type === 'conversationTitle' && typeof event.conversationTitle === 'string') {
      const title = event.conversationTitle.trim()
      if (title) onConversationTitle?.(title)
    } else if (event.type === 'note' && event.note) {
      notes.push(event.note)
      onNote?.(event.note)
    } else if (event.type === 'done') {
      onDone?.(event)
    } else if (event.type === 'error') {
      throw new Error(event.error || 'Split stream failed.')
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

  return notes
}

export function postOpenAISearchNotes(body, requestHeaders = {}) {
  return postJson('/api/openai/searchNotes', body, requestHeaders)
}

export function postOpenAICluster(body, requestHeaders = {}) {
  return postJson('/api/openai/cluster', body, requestHeaders)
}
