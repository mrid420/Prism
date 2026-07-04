/* global Buffer, process */
import crypto from 'crypto'
import { getSupabaseAdmin } from './supabaseAdmin.js'
import {
  getAppOrigin as readAppOrigin,
  getGoogleDocsClientId,
  getGoogleDocsClientSecret,
  getGoogleDocsRedirectUri,
  getSupabaseServiceRoleKey,
} from './serverEnv.js'

const GOOGLE_DOCS_PROVIDER = 'google_docs'
const GOOGLE_DOCS_SCOPE = 'https://www.googleapis.com/auth/drive.file'
const PRISM_GOOGLE_DOC_TITLE = 'Prism Notes'
const GOOGLE_DOCS_SETTINGS_TABLE = 'user_google_docs_settings'
const GOOGLE_DOCS_EXPORTED_COLUMN = 'exported_to_google_docs'
const GOOGLE_COLOR_DOTS = [
  { name: 'Violet', emoji: '🟣' },
  { name: 'Indigo', emoji: '🔵' },
  { name: 'Blue', emoji: '🔵' },
  { name: 'Green', emoji: '🟢' },
  { name: 'Yellow', emoji: '🟡' },
  { name: 'Orange', emoji: '🟠' },
  { name: 'Red', emoji: '🔴' },
]

function getGoogleDocsConfig() {
  const clientId = getGoogleDocsClientId()
  const clientSecret = getGoogleDocsClientSecret()
  const redirectUri = getGoogleDocsRedirectUri()

  if (!clientId || !clientSecret || !redirectUri) {
    const error = new Error('Google Docs integration is not configured on the server.')
    error.statusCode = 500
    throw error
  }

  return { clientId, clientSecret, redirectUri }
}

function getStateSecret() {
  const secret = process.env.GOOGLE_DOCS_OAUTH_STATE_SECRET ||
    process.env.GOOGLE_OAUTH_STATE_SECRET ||
    getSupabaseServiceRoleKey() ||
    getGoogleDocsClientSecret()

  if (!secret) {
    const error = new Error('Google Docs OAuth state secret is not configured.')
    error.statusCode = 500
    throw error
  }

  return secret
}

function encodeBase64Url(value) {
  return Buffer.from(value).toString('base64url')
}

function decodeBase64Url(value) {
  return Buffer.from(value, 'base64url').toString('utf8')
}

export function createGoogleDocsOAuthState(userId, returnOrigin) {
  const payload = {
    userId,
    returnOrigin,
    nonce: crypto.randomBytes(16).toString('hex'),
    exp: Date.now() + 10 * 60 * 1000,
  }
  const encoded = encodeBase64Url(JSON.stringify(payload))
  const signature = crypto
    .createHmac('sha256', getStateSecret())
    .update(encoded)
    .digest('base64url')

  return `${encoded}.${signature}`
}

export function parseGoogleDocsOAuthState(state) {
  if (!state || !state.includes('.')) {
    const error = new Error('Invalid Google OAuth state.')
    error.statusCode = 400
    throw error
  }

  const [encoded, signature] = state.split('.')
  const expected = crypto
    .createHmac('sha256', getStateSecret())
    .update(encoded)
    .digest('base64url')

  if (signature !== expected) {
    const error = new Error('Invalid Google OAuth state signature.')
    error.statusCode = 400
    throw error
  }

  const payload = JSON.parse(decodeBase64Url(encoded))
  if (!payload.userId || !payload.exp || Date.now() > payload.exp) {
    const error = new Error('Google OAuth state expired. Try connecting again.')
    error.statusCode = 400
    throw error
  }

  return payload
}

export function buildGoogleDocsAuthorizeUrl(state) {
  const { clientId, redirectUri } = getGoogleDocsConfig()
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: GOOGLE_DOCS_SCOPE,
    access_type: 'offline',
    include_granted_scopes: 'true',
    prompt: 'consent',
    state,
  })

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
}

async function exchangeGoogleToken(params, fallbackMessage) {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(payload?.error_description || payload?.error || fallbackMessage)
    error.statusCode = response.status
    throw error
  }

  return payload
}

export async function exchangeGoogleDocsCode(code) {
  const { clientId, clientSecret, redirectUri } = getGoogleDocsConfig()
  return exchangeGoogleToken({
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    code,
    grant_type: 'authorization_code',
  }, 'Could not connect Google Docs.')
}

function tokenExpiresAt(expiresIn) {
  const seconds = Number(expiresIn)
  if (!Number.isFinite(seconds) || seconds <= 0) return null
  return new Date(Date.now() + seconds * 1000).toISOString()
}

function missingUserIntegrationsTableError(error) {
  const message = String(error?.message ?? '').toLowerCase()
  return message.includes('user_integrations') &&
    (message.includes('does not exist') ||
      message.includes('could not find') ||
      message.includes('schema cache'))
}

function missingGoogleDocsSettingsTableError(error) {
  const message = String(error?.message ?? '').toLowerCase()
  return message.includes(GOOGLE_DOCS_SETTINGS_TABLE) &&
    (message.includes('does not exist') ||
      message.includes('could not find') ||
      message.includes('schema cache'))
}

function missingGoogleDocsMigrationError() {
  const error = new Error('Google Docs export requires a database update. Run supabase/migration-google-docs-export.sql in Supabase.')
  error.statusCode = 500
  return error
}

function missingGoogleDocsColumnError(error) {
  const message = String(error?.message ?? '').toLowerCase()
  return (
    message.includes(GOOGLE_DOCS_EXPORTED_COLUMN) ||
    message.includes('refresh_token') ||
    message.includes('token_expires_at')
  ) && (
    message.includes('does not exist') ||
    message.includes('could not find') ||
    message.includes('schema cache')
  )
}

export async function getGoogleDocsIntegration(userId) {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('user_integrations')
    .select('*')
    .eq('user_id', userId)
    .eq('provider', GOOGLE_DOCS_PROVIDER)
    .maybeSingle()

  if (error) {
    if (missingUserIntegrationsTableError(error)) throw missingGoogleDocsMigrationError()
    throw error
  }

  return data
}

export async function saveGoogleDocsIntegration(userId, tokenPayload) {
  const existing = await getGoogleDocsIntegration(userId)
  const supabase = getSupabaseAdmin()
  const row = {
    user_id: userId,
    provider: GOOGLE_DOCS_PROVIDER,
    access_token: tokenPayload.access_token,
    refresh_token: tokenPayload.refresh_token || existing?.refresh_token || null,
    token_expires_at: tokenExpiresAt(tokenPayload.expires_in),
    workspace_id: tokenPayload.scope || GOOGLE_DOCS_SCOPE,
    workspace_name: 'Google Docs',
    updated_at: new Date().toISOString(),
  }

  const { error } = await supabase
    .from('user_integrations')
    .upsert(row, { onConflict: 'user_id,provider' })

  if (error) {
    if (missingGoogleDocsColumnError(error)) throw missingGoogleDocsMigrationError()
    throw error
  }

  return row
}

async function refreshGoogleDocsAccessToken(userId, integration) {
  if (!integration?.refresh_token) {
    const error = new Error('Reconnect Google Docs before exporting.')
    error.statusCode = 401
    throw error
  }

  const { clientId, clientSecret } = getGoogleDocsConfig()
  const payload = await exchangeGoogleToken({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: integration.refresh_token,
    grant_type: 'refresh_token',
  }, 'Could not refresh Google Docs access.')

  const saved = await saveGoogleDocsIntegration(userId, {
    ...payload,
    refresh_token: integration.refresh_token,
  })

  return saved.access_token
}

export async function getValidGoogleDocsAccessToken(userId) {
  const integration = await getGoogleDocsIntegration(userId)
  if (!integration?.access_token) {
    const error = new Error('Connect Google Docs before exporting.')
    error.statusCode = 401
    throw error
  }

  const expiresAt = integration.token_expires_at ? new Date(integration.token_expires_at).getTime() : null
  if (!expiresAt || expiresAt - Date.now() > 60 * 1000) {
    return integration.access_token
  }

  return refreshGoogleDocsAccessToken(userId, integration)
}

export async function getGoogleDocsSettings(userId) {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from(GOOGLE_DOCS_SETTINGS_TABLE)
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    if (missingGoogleDocsSettingsTableError(error)) throw missingGoogleDocsMigrationError()
    throw error
  }

  return data
}

async function upsertGoogleDocsSettings(userId, values) {
  const supabase = getSupabaseAdmin()
  const row = {
    user_id: userId,
    google_document_id: values.google_document_id,
    google_document_url: values.google_document_url,
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from(GOOGLE_DOCS_SETTINGS_TABLE)
    .upsert(row, { onConflict: 'user_id' })
    .select('*')
    .single()

  if (error) {
    if (missingGoogleDocsSettingsTableError(error)) throw missingGoogleDocsMigrationError()
    throw error
  }

  return data
}

async function deleteGoogleDocsSettings(userId) {
  const supabase = getSupabaseAdmin()
  const { error } = await supabase
    .from(GOOGLE_DOCS_SETTINGS_TABLE)
    .delete()
    .eq('user_id', userId)

  if (error && !missingGoogleDocsSettingsTableError(error)) throw error
}

export async function disconnectGoogleDocsIntegration(userId) {
  const supabase = getSupabaseAdmin()
  const { error: integrationError } = await supabase
    .from('user_integrations')
    .delete()
    .eq('user_id', userId)
    .eq('provider', GOOGLE_DOCS_PROVIDER)

  if (integrationError) throw integrationError

  await deleteGoogleDocsSettings(userId)
}

async function googleJsonRequest(accessToken, url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(payload?.error?.message || payload?.error_description || payload?.error || 'Google request failed.')
    error.statusCode = response.status
    error.googleError = payload
    throw error
  }

  return payload
}

function isGoogleMissingResourceError(error) {
  return error?.statusCode === 404
}

async function createPrismGoogleDoc(accessToken) {
  const file = await googleJsonRequest(
    accessToken,
    'https://www.googleapis.com/drive/v3/files?fields=id,webViewLink',
    {
      method: 'POST',
      body: JSON.stringify({
        name: PRISM_GOOGLE_DOC_TITLE,
        mimeType: 'application/vnd.google-apps.document',
      }),
    }
  )

  return {
    id: file.id,
    url: file.webViewLink || `https://docs.google.com/document/d/${file.id}/edit`,
  }
}

async function readGoogleDocument(accessToken, documentId) {
  return googleJsonRequest(
    accessToken,
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`
  )
}

async function resolvePrismGoogleDoc({ accessToken, userId, settings }) {
  if (settings?.google_document_id) {
    try {
      await readGoogleDocument(accessToken, settings.google_document_id)
      return {
        documentId: settings.google_document_id,
        documentUrl: settings.google_document_url,
        documentCreated: false,
      }
    } catch (error) {
      if (!isGoogleMissingResourceError(error)) throw error
      await deleteGoogleDocsSettings(userId)
    }
  }

  const doc = await createPrismGoogleDoc(accessToken)
  await upsertGoogleDocsSettings(userId, {
    google_document_id: doc.id,
    google_document_url: doc.url,
  })

  return {
    documentId: doc.id,
    documentUrl: doc.url,
    documentCreated: true,
  }
}

function normalizeColorLabel(value) {
  if (value == null || value === '') return ''
  const numeric = Number(value)
  if (Number.isInteger(numeric)) {
    return GOOGLE_COLOR_DOTS[numeric]?.name || ''
  }
  const clean = String(value).trim()
  return GOOGLE_COLOR_DOTS.some(option => option.name.toLowerCase() === clean.toLowerCase())
    ? clean
    : ''
}

function colorDotForNote(note) {
  const label = normalizeColorLabel(note.colorLabel ?? note.colorIndex)
  if (!label) return ''
  return GOOGLE_COLOR_DOTS.find(option => option.name.toLowerCase() === label.toLowerCase())?.emoji || ''
}

function normalizeDate(value) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function buildMetadataLine(note, exportedAt) {
  const sourceChat = String(note.conversationTitle || note.sourceChat || 'Prism chat').trim() || 'Prism chat'
  const platform = String(note.platform || note.conversationSourceType || 'Other').trim() || 'Other'
  const date = normalizeDate(note.createdAt || note.created_at || exportedAt)
  return `${sourceChat} · ${platform} · ${date}`
}

function buildNoteParts(note, exportedAt) {
  const title = String(note.title || 'Untitled note').trim() || 'Untitled note'
  const dot = colorDotForNote(note)
  return {
    titleLine: `${dot ? `${dot} ` : ''}${title}`,
    metadataLine: buildMetadataLine(note, exportedAt),
    content: String(note.content || '').trim() || '(No content)',
  }
}

function buildNoteInsertText(note, exportedAt, isFirstInsert) {
  const { titleLine, metadataLine, content } = buildNoteParts(note, exportedAt)
  const leadingBreak = isFirstInsert ? '' : '\n'
  return `${leadingBreak}${titleLine}\n${metadataLine}\n${content}\n \n\n`
}

function buildGoogleDocsAppendRequests(notes, insertIndex, exportedAt) {
  let text = ''
  const ranges = []

  for (const note of notes) {
    const isFirstInsert = text.length === 0
    const { titleLine, metadataLine } = buildNoteParts(note, exportedAt)
    const noteText = buildNoteInsertText(note, exportedAt, isFirstInsert)
    const start = insertIndex + text.length
    const titleStart = start + (isFirstInsert ? 0 : 1)
    const titleEnd = titleStart + titleLine.length
    const metadataStart = titleEnd + 1
    const metadataEnd = metadataStart + metadataLine.length
    const dividerStart = start + noteText.length - 3
    const dividerEnd = dividerStart + 1

    ranges.push({
      title: { startIndex: titleStart, endIndex: titleEnd },
      metadata: { startIndex: metadataStart, endIndex: metadataEnd },
      divider: { startIndex: dividerStart, endIndex: dividerEnd },
    })
    text += noteText
  }

  const requests = [
    {
      insertText: {
        location: { index: insertIndex },
        text,
      },
    },
  ]

  for (const range of ranges) {
    requests.push(
      {
        updateParagraphStyle: {
          range: range.title,
          paragraphStyle: { namedStyleType: 'HEADING_2' },
          fields: 'namedStyleType',
        },
      },
      {
        updateTextStyle: {
          range: range.metadata,
          textStyle: {
            fontSize: { magnitude: 9, unit: 'PT' },
            foregroundColor: {
              color: {
                rgbColor: { red: 0.45, green: 0.45, blue: 0.45 },
              },
            },
          },
          fields: 'fontSize,foregroundColor',
        },
      },
      {
        updateParagraphStyle: {
          range: range.divider,
          paragraphStyle: {
            borderBottom: {
              color: {
                color: {
                  rgbColor: { red: 0.8, green: 0.8, blue: 0.8 },
                },
              },
              width: { magnitude: 1, unit: 'PT' },
              padding: { magnitude: 6, unit: 'PT' },
              dashStyle: 'SOLID',
            },
          },
          fields: 'borderBottom',
        },
      }
    )
  }

  return requests
}

async function appendNotesToGoogleDoc(accessToken, documentId, notes, exportedAt) {
  const doc = await readGoogleDocument(accessToken, documentId)
  const bodyContent = Array.isArray(doc?.body?.content) ? doc.body.content : []
  const endIndex = bodyContent.at(-1)?.endIndex || 1
  const insertIndex = Math.max(1, endIndex - 1)
  const requests = buildGoogleDocsAppendRequests(notes, insertIndex, exportedAt)

  await googleJsonRequest(
    accessToken,
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    {
      method: 'POST',
      body: JSON.stringify({ requests }),
    }
  )
}

async function getGoogleDocsExportState(userId, notes) {
  const noteIds = notes
    .map(note => String(note.id || '').trim())
    .filter(Boolean)

  if (!noteIds.length) return new Map()

  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('topic_cards')
    .select(`id, ${GOOGLE_DOCS_EXPORTED_COLUMN}`)
    .eq('user_id', userId)
    .in('id', noteIds)

  if (error) {
    if (missingGoogleDocsColumnError(error)) throw missingGoogleDocsMigrationError()
    throw error
  }

  return new Map((data ?? []).map(row => [String(row.id), Boolean(row[GOOGLE_DOCS_EXPORTED_COLUMN])]))
}

async function markNotesExportedToGoogleDocs(userId, notes) {
  const noteIds = notes
    .map(note => String(note.id || '').trim())
    .filter(Boolean)

  if (!noteIds.length) return

  const supabase = getSupabaseAdmin()
  const { error } = await supabase
    .from('topic_cards')
    .update({ [GOOGLE_DOCS_EXPORTED_COLUMN]: true })
    .eq('user_id', userId)
    .in('id', noteIds)

  if (error) {
    if (missingGoogleDocsColumnError(error)) throw missingGoogleDocsMigrationError()
    throw error
  }
}

export async function exportNotesToGoogleDocs({ userId, notes }) {
  const preparedNotes = Array.isArray(notes)
    ? notes.filter(note => String(note.id || '').trim())
    : []

  if (!preparedNotes.length) {
    const error = new Error('Save notes before exporting to Google Docs.')
    error.statusCode = 400
    throw error
  }

  const exportState = await getGoogleDocsExportState(userId, preparedNotes)
  const skipped = []
  const toExport = []

  for (const note of preparedNotes) {
    const noteId = String(note.id || '').trim()
    if (exportState.get(noteId)) {
      skipped.push({ id: noteId, title: note.title })
    } else {
      toExport.push(note)
    }
  }

  const settings = await getGoogleDocsSettings(userId)
  const accessToken = await getValidGoogleDocsAccessToken(userId)

  if (!toExport.length) {
    return {
      exported: [],
      skipped,
      documentCreated: false,
      documentId: settings?.google_document_id || null,
      documentUrl: settings?.google_document_url || null,
    }
  }

  let document = await resolvePrismGoogleDoc({ accessToken, userId, settings })
  const exportedAt = new Date().toISOString()

  try {
    await appendNotesToGoogleDoc(accessToken, document.documentId, toExport, exportedAt)
  } catch (error) {
    if (!isGoogleMissingResourceError(error)) throw error
    await deleteGoogleDocsSettings(userId)
    document = await resolvePrismGoogleDoc({ accessToken, userId, settings: null })
    await appendNotesToGoogleDoc(accessToken, document.documentId, toExport, exportedAt)
  }

  await markNotesExportedToGoogleDocs(userId, toExport)

  return {
    exported: toExport.map(note => ({
      noteId: String(note.id || '').trim(),
      title: note.title,
    })),
    skipped,
    documentCreated: document.documentCreated,
    documentId: document.documentId,
    documentUrl: document.documentUrl,
  }
}

export function getAppOrigin(fallbackOrigin) {
  if (fallbackOrigin) return fallbackOrigin
  return readAppOrigin()
}
