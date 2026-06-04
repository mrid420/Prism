async function postJson(path, body) {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}.`)
  }

  return data
}

export function postOpenAIRefract(body) {
  return postJson('/api/openai/refract', body)
}

export function postOpenAISearchNotes(body) {
  return postJson('/api/openai/searchNotes', body)
}

export function postOpenAICluster(body) {
  return postJson('/api/openai/cluster', body)
}
