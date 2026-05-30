import crypto from 'crypto'
import { getSupabaseAdmin } from './supabaseAdmin.js'
import {
  getAppOrigin as readAppOrigin,
  getNotionClientId,
  getNotionClientSecret,
  getNotionRedirectUri,
  getSupabaseServiceRoleKey,
} from './serverEnv.js'

const NOTION_VERSION = '2022-06-28'
const NOTION_PROVIDER = 'notion'

export function getNotionConfig() {
  const clientId = getNotionClientId()
  const clientSecret = getNotionClientSecret()
  const redirectUri = getNotionRedirectUri()

  if (!clientId || !clientSecret || !redirectUri) {
    const error = new Error('Notion integration is not configured on the server.')
    error.statusCode = 500
    throw error
  }

  return { clientId, clientSecret, redirectUri }
}

function getStateSecret() {
  return process.env.NOTION_OAUTH_STATE_SECRET ||
    getSupabaseServiceRoleKey() ||
    getNotionClientSecret() ||
    'prism-notion-state'
}

function encodeBase64Url(value) {
  return Buffer.from(value).toString('base64url')
}

function decodeBase64Url(value) {
  return Buffer.from(value, 'base64url').toString('utf8')
}

export function createOAuthState(userId, returnOrigin) {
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

export function parseOAuthState(state) {
  if (!state || !state.includes('.')) {
    const error = new Error('Invalid OAuth state.')
    error.statusCode = 400
    throw error
  }

  const [encoded, signature] = state.split('.')
  const expected = crypto
    .createHmac('sha256', getStateSecret())
    .update(encoded)
    .digest('base64url')

  if (signature !== expected) {
    const error = new Error('Invalid OAuth state signature.')
    error.statusCode = 400
    throw error
  }

  const payload = JSON.parse(decodeBase64Url(encoded))
  if (!payload.userId || !payload.exp || Date.now() > payload.exp) {
    const error = new Error('OAuth state expired. Try connecting again.')
    error.statusCode = 400
    throw error
  }

  return payload
}

export function buildNotionAuthorizeUrl(state) {
  const { clientId, redirectUri } = getNotionConfig()
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    owner: 'user',
    redirect_uri: redirectUri,
    state,
  })

  return `https://api.notion.com/v1/oauth/authorize?${params.toString()}`
}

export async function exchangeNotionCode(code) {
  const { clientId, clientSecret, redirectUri } = getNotionConfig()
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')

  const response = await fetch('https://api.notion.com/v1/oauth/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
    }),
  })

  const payload = await response.json()
  if (!response.ok) {
    const error = new Error(payload?.error_description || payload?.error || 'Could not connect Notion.')
    error.statusCode = response.status
    throw error
  }

  return payload
}

export async function getNotionIntegration(userId) {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('user_integrations')
    .select('*')
    .eq('user_id', userId)
    .eq('provider', NOTION_PROVIDER)
    .maybeSingle()

  if (error) {
    const message = String(error.message ?? '').toLowerCase()
    const missingTable = message.includes('does not exist') ||
      message.includes('could not find') ||
      message.includes('schema cache')
    if (missingTable && message.includes('user_integrations')) {
      const migrationError = new Error('Notion integration requires a database update. Run supabase/migration-notion-integration.sql in Supabase.')
      migrationError.statusCode = 500
      throw migrationError
    }
    throw error
  }

  return data
}

export async function saveNotionIntegration(userId, tokenPayload) {
  const supabase = getSupabaseAdmin()
  const row = {
    user_id: userId,
    provider: NOTION_PROVIDER,
    access_token: tokenPayload.access_token,
    workspace_id: tokenPayload.workspace_id || tokenPayload.workspace?.id || null,
    workspace_name: tokenPayload.workspace_name || tokenPayload.workspace?.name || null,
    bot_id: tokenPayload.bot_id || null,
    updated_at: new Date().toISOString(),
  }

  const { error } = await supabase
    .from('user_integrations')
    .upsert(row, { onConflict: 'user_id,provider' })

  if (error) throw error
  return row
}

function getObjectTitle(item) {
  if (item.object === 'database') {
    return item.title?.map(part => part.plain_text).join('').trim() || 'Untitled database'
  }

  const titleProp = item.properties?.title || item.properties?.Name
  if (titleProp?.title) {
    return titleProp.title.map(part => part.plain_text).join('').trim() || 'Untitled page'
  }

  return 'Untitled page'
}

export async function listNotionDestinations(accessToken) {
  const destinations = []
  let startCursor = undefined
  let hasMore = true

  while (hasMore) {
    const response = await fetch('https://api.notion.com/v1/search', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Notion-Version': NOTION_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        page_size: 100,
        start_cursor: startCursor,
        sort: { direction: 'descending', timestamp: 'last_edited_time' },
      }),
    })

    const payload = await response.json()
    if (!response.ok) {
      const error = new Error(payload?.message || 'Could not load Notion pages.')
      error.statusCode = response.status
      throw error
    }

    for (const item of payload.results ?? []) {
      if (item.object !== 'page' && item.object !== 'database') continue
      destinations.push({
        id: item.id,
        type: item.object,
        title: getObjectTitle(item),
      })
    }

    hasMore = Boolean(payload.has_more)
    startCursor = payload.next_cursor || undefined
  }

  return destinations.sort((a, b) => a.title.localeCompare(b.title))
}

function splitRichText(content) {
  const text = String(content || '')
  if (!text) return [{ type: 'text', text: { content: '' } }]

  const chunks = []
  for (let index = 0; index < text.length; index += 2000) {
    chunks.push({
      type: 'text',
      text: { content: text.slice(index, index + 2000) },
    })
  }
  return chunks
}

export function contentToBlocks(content) {
  const paragraphs = String(content || '').split(/\n{2,}/)
  const blocks = []

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim()
    if (!trimmed) continue

    for (const line of trimmed.split('\n')) {
      blocks.push({
        object: 'block',
        type: 'paragraph',
        paragraph: {
          rich_text: splitRichText(line),
        },
      })
    }
  }

  if (blocks.length === 0) {
    blocks.push({
      object: 'block',
      type: 'paragraph',
      paragraph: { rich_text: [{ type: 'text', text: { content: '' } }] },
    })
  }

  return blocks.slice(0, 100)
}

async function getDatabaseTitleProperty(accessToken, databaseId) {
  const response = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Notion-Version': NOTION_VERSION,
    },
  })

  const payload = await response.json()
  if (!response.ok) {
    const error = new Error(payload?.message || 'Could not read the selected Notion database.')
    error.statusCode = response.status
    throw error
  }

  const titleEntry = Object.entries(payload.properties ?? {}).find(([, value]) => value.type === 'title')
  if (!titleEntry) {
    const error = new Error('The selected Notion database does not have a title property.')
    error.statusCode = 400
    throw error
  }

  return titleEntry[0]
}

export async function createNotionNotePage({
  accessToken,
  destinationId,
  destinationType,
  title,
  content,
}) {
  const parent = destinationType === 'database'
    ? { database_id: destinationId }
    : { page_id: destinationId }

  const properties = {}

  if (destinationType === 'database') {
    const titleProperty = await getDatabaseTitleProperty(accessToken, destinationId)
    properties[titleProperty] = {
      title: splitRichText(String(title || 'Untitled note').slice(0, 2000)),
    }
  } else {
    properties.title = {
      title: splitRichText(String(title || 'Untitled note').slice(0, 2000)),
    }
  }

  const response = await fetch('https://api.notion.com/v1/pages', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      parent,
      properties,
      children: contentToBlocks(content),
    }),
  })

  const payload = await response.json()
  if (!response.ok) {
    const error = new Error(payload?.message || `Could not export "${title}" to Notion.`)
    error.statusCode = response.status
    throw error
  }

  return payload
}

export async function exportNotesToNotion({
  accessToken,
  destinationId,
  destinationType,
  notes,
}) {
  const exported = []

  for (const note of notes) {
    const page = await createNotionNotePage({
      accessToken,
      destinationId,
      destinationType,
      title: note.title,
      content: note.content,
    })
    exported.push({
      id: page.id,
      title: note.title,
      url: page.url,
    })
  }

  return exported
}

export function getAppOrigin(fallbackOrigin) {
  if (fallbackOrigin) return fallbackOrigin
  return readAppOrigin()
}
