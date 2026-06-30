import { supabase } from './supabase'

async function getAccessToken() {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  const token = data.session?.access_token
  if (!token) throw new Error('Sign in to export to Google Docs.')
  return token
}

async function googleDocsRequest(path, options = {}) {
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
    const error = new Error(payload.error || 'Google Docs request failed.')
    if (payload.code) error.code = payload.code
    throw error
  }

  return payload
}

export async function fetchGoogleDocsStatus() {
  return googleDocsRequest('/api/google-docs/status')
}

export async function startGoogleDocsOAuth() {
  const token = await getAccessToken()
  const response = await fetch('/api/google-docs/oauth/start?format=json', {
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
    throw new Error(payload.error || 'Could not start Google Docs connection.')
  }

  if (!payload.url || typeof payload.url !== 'string') {
    throw new Error(
      'Google Docs connection failed to start. Restart the dev server and confirm GOOGLE_DOCS_CLIENT_ID, GOOGLE_DOCS_CLIENT_SECRET, and GOOGLE_DOCS_REDIRECT_URI are set in .env.'
    )
  }

  return payload
}

export async function exportNotesToGoogleDocs({ notes }) {
  return googleDocsRequest('/api/google-docs/export', {
    method: 'POST',
    body: JSON.stringify({ notes }),
  })
}

export async function disconnectGoogleDocs() {
  return googleDocsRequest('/api/google-docs/disconnect', { method: 'POST' })
}
