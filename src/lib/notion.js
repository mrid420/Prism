import { supabase } from './supabase'

async function getAccessToken() {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  const token = data.session?.access_token
  if (!token) throw new Error('Sign in to export to Notion.')
  return token
}

async function notionRequest(path, options = {}) {
  const token = await getAccessToken()
  const response = await fetch(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(payload.error || 'Notion request failed.')
    if (payload.code) error.code = payload.code
    throw error
  }

  return payload
}

export async function fetchNotionStatus() {
  return notionRequest('/api/notion/status')
}

export async function fetchNotionDestinations() {
  return notionRequest('/api/notion/destinations')
}

export async function startNotionOAuth() {
  const token = await getAccessToken()
  const response = await fetch('/api/notion/oauth/start?format=json', {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  })

  const contentType = response.headers.get('content-type') || ''
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => ({}))
    : {}

  if (!response.ok) {
    throw new Error(payload.error || 'Could not start Notion connection.')
  }

  if (!payload.url || typeof payload.url !== 'string') {
    throw new Error(
      'Notion connection failed to start. Restart the dev server and confirm NOTION_CLIENT_ID, NOTION_CLIENT_SECRET, and NOTION_REDIRECT_URI are set in .env.'
    )
  }

  return payload
}

export async function exportNotesToNotion({ mode, destinationId, destinationType, databaseName, notes }) {
  return notionRequest('/api/notion/export', {
    method: 'POST',
    body: JSON.stringify({ mode, destinationId, destinationType, databaseName, notes }),
  })
}
