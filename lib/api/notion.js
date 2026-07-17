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
const PRISM_NOTION_DATABASE_NAME = 'Prism Notes'
const NOTION_DATABASE_PROPERTIES = {
  title: 'Title',
  content: 'Content',
  sourceChat: 'Source Chat',
  dateImported: 'Date Imported',
  platform: 'Platform',
  colorLabel: 'Color Label',
  splitMode: 'Split Mode',
  cluster: 'Cluster',
}

const NOTION_PLATFORM_OPTIONS = [
  { name: 'Claude', color: 'purple' },
  { name: 'ChatGPT', color: 'green' },
  { name: 'Gemini', color: 'blue' },
  { name: 'Perplexity', color: 'gray' },
  { name: 'Grok', color: 'gray' },
  { name: 'Meta AI', color: 'blue' },
  { name: 'DeepSeek', color: 'blue' },
  { name: 'Kimi', color: 'yellow' },
  { name: 'Other', color: 'gray' },
]

const NOTION_COLOR_OPTIONS = [
  { name: 'Violet', color: 'purple' },
  { name: 'Indigo', color: 'blue' },
  { name: 'Blue', color: 'blue' },
  { name: 'Green', color: 'green' },
  { name: 'Yellow', color: 'yellow' },
  { name: 'Orange', color: 'orange' },
  { name: 'Red', color: 'red' },
  { name: 'None', color: 'gray' },
]

const NOTION_SPLIT_MODE_OPTIONS = [
  { name: 'By Content', color: 'yellow' },
  { name: 'By Topic', color: 'purple' },
  { name: 'By Action Items', color: 'orange' },
  { name: 'By Q&A', color: 'blue' },
  { name: 'By Importance', color: 'red' },
  { name: 'By Custom Keywords', color: 'green' },
]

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
  const secret = process.env.NOTION_OAUTH_STATE_SECRET ||
    getSupabaseServiceRoleKey() ||
    getNotionClientSecret()

  if (!secret) {
    const error = new Error('Notion OAuth state secret is not configured.')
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

export async function disconnectNotionIntegration(userId) {
  const supabase = getSupabaseAdmin()
  const { error: integrationError } = await supabase
    .from('user_integrations')
    .delete()
    .eq('user_id', userId)
    .eq('provider', NOTION_PROVIDER)

  if (integrationError) throw integrationError

  const { error: settingsError } = await supabase
    .from('user_notion_settings')
    .delete()
    .eq('user_id', userId)

  if (settingsError && !missingNotionSettingsTableError(settingsError)) {
    throw settingsError
  }
}

function missingNotionSettingsTableError(error) {
  const message = String(error?.message ?? '').toLowerCase()
  return message.includes('user_notion_settings') &&
    (message.includes('does not exist') ||
      message.includes('could not find') ||
      message.includes('schema cache'))
}

function missingTopicCardNotionColumnError(error) {
  const message = String(error?.message ?? '').toLowerCase()
  return message.includes('notion_page_id') &&
    (message.includes('does not exist') ||
      message.includes('could not find') ||
      message.includes('schema cache'))
}

function notionSettingsMigrationError() {
  const error = new Error('Notion database export requires a database update. Run supabase/migration-notion-export-modes.sql in Supabase.')
  error.statusCode = 500
  return error
}

export async function getNotionSettings(userId, workspaceId) {
  if (!workspaceId) return null

  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('user_notion_settings')
    .select('*')
    .eq('user_id', userId)
    .eq('notion_workspace_id', workspaceId)
    .maybeSingle()

  if (error) {
    if (missingNotionSettingsTableError(error)) throw notionSettingsMigrationError()
    throw error
  }

  return data
}

export async function upsertNotionSettings(userId, workspaceId, patch) {
  if (!workspaceId) return null

  const supabase = getSupabaseAdmin()
  const row = {
    user_id: userId,
    notion_workspace_id: workspaceId,
    ...patch,
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from('user_notion_settings')
    .upsert(row, { onConflict: 'user_id,notion_workspace_id' })
    .select('*')
    .single()

  if (error) {
    if (missingNotionSettingsTableError(error)) throw notionSettingsMigrationError()
    throw error
  }

  return data
}

export async function updateNotionSettings(userId, workspaceId, patch) {
  if (!workspaceId) return null

  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('user_notion_settings')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('notion_workspace_id', workspaceId)
    .select('*')
    .maybeSingle()

  if (error) {
    if (missingNotionSettingsTableError(error)) throw notionSettingsMigrationError()
    throw error
  }

  return data
}

function notionRequestHeaders(accessToken, includeJson = false) {
  return {
    Authorization: `Bearer ${accessToken}`,
    'Notion-Version': NOTION_VERSION,
    ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
  }
}

async function notionJsonRequest(accessToken, path, options = {}) {
  const response = await fetch(`https://api.notion.com/v1${path}`, {
    ...options,
    headers: {
      ...notionRequestHeaders(accessToken, Boolean(options.body)),
      ...options.headers,
    },
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(payload?.message || payload?.error || 'Notion request failed.')
    error.statusCode = response.status
    error.notionPayload = payload
    throw error
  }

  return payload
}

function isNotionMissingResourceError(error) {
  return error?.statusCode === 404 || error?.statusCode === 403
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
  const payload = await notionJsonRequest(accessToken, `/databases/${databaseId}`)

  const titleEntry = Object.entries(payload.properties ?? {}).find(([, value]) => value.type === 'title')
  if (!titleEntry) {
    const error = new Error('The selected Notion database does not have a title property.')
    error.statusCode = 400
    throw error
  }

  return titleEntry[0]
}

async function readNotionDatabase(accessToken, databaseId) {
  return notionJsonRequest(accessToken, `/databases/${databaseId}`)
}

function buildNotionDatabaseProperties() {
  return {
    [NOTION_DATABASE_PROPERTIES.title]: { title: {} },
    [NOTION_DATABASE_PROPERTIES.content]: { rich_text: {} },
    [NOTION_DATABASE_PROPERTIES.sourceChat]: { rich_text: {} },
    [NOTION_DATABASE_PROPERTIES.dateImported]: { date: {} },
    [NOTION_DATABASE_PROPERTIES.platform]: {
      select: { options: NOTION_PLATFORM_OPTIONS },
    },
    [NOTION_DATABASE_PROPERTIES.colorLabel]: {
      select: { options: NOTION_COLOR_OPTIONS },
    },
    [NOTION_DATABASE_PROPERTIES.splitMode]: {
      select: { options: NOTION_SPLIT_MODE_OPTIONS },
    },
    [NOTION_DATABASE_PROPERTIES.cluster]: { rich_text: {} },
  }
}

function truncateText(value, maxLength) {
  const text = String(value || '').trim()
  if (text.length <= maxLength) return text
  return `${text.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`
}

function richTextValue(value, maxLength = 2000) {
  const text = truncateText(value, maxLength)
  return text ? splitRichText(text) : []
}

function selectValue(name, fallback = 'Other') {
  const clean = String(name || '').trim() || fallback
  return { name: clean }
}

function normalizePlatformLabel(value) {
  const clean = String(value || '').trim().toLowerCase()
  switch (clean) {
    case 'claude':
      return 'Claude'
    case 'chatgpt':
    case 'openai':
      return 'ChatGPT'
    case 'gemini':
      return 'Gemini'
    case 'perplexity':
      return 'Perplexity'
    case 'grok':
      return 'Grok'
    case 'meta':
    case 'meta ai':
      return 'Meta AI'
    case 'deepseek':
      return 'DeepSeek'
    case 'kimi':
    case 'kimi ai':
      return 'Kimi'
    default:
      return 'Other'
  }
}

function normalizeColorLabel(value) {
  if (value == null || value === '') return 'None'
  const numeric = Number(value)
  if (Number.isInteger(numeric)) {
    return NOTION_COLOR_OPTIONS[numeric]?.name || 'None'
  }
  const clean = String(value).trim()
  return NOTION_COLOR_OPTIONS.some(option => option.name.toLowerCase() === clean.toLowerCase())
    ? clean
    : 'None'
}

function normalizeSplitModeLabel(value) {
  switch (String(value || '').trim()) {
    case 'topic':
      return 'By Topic'
    case 'content':
      return 'By Content'
    case 'action-items':
      return 'By Action Items'
    case 'qa':
      return 'By Q&A'
    case 'importance':
      return 'By Importance'
    case 'custom':
      return 'By Custom Keywords'
    default:
      return 'By Content'
  }
}

function getNoteContentExcerpt(content) {
  return truncateText(content, 300)
}

function buildPrismConversationUrl(appOrigin, conversationId) {
  if (!appOrigin || !conversationId) return appOrigin || ''
  const url = new URL(appOrigin)
  url.searchParams.set('conversation', conversationId)
  return url.toString()
}

function buildDatabaseRowChildren(note, prismUrl) {
  const children = []

  if (prismUrl) {
    children.push({
      object: 'block',
      type: 'paragraph',
      paragraph: {
        rich_text: [
          { type: 'text', text: { content: 'Imported from Prism: ' } },
          {
            type: 'text',
            text: { content: prismUrl, link: { url: prismUrl } },
          },
        ],
      },
    })
  }

  return [...children, ...contentToBlocks(note.content)]
}

export async function createPrismNotionDatabase({
  accessToken,
  parentPageId,
  databaseName = PRISM_NOTION_DATABASE_NAME,
}) {
  const cleanName = String(databaseName || '').trim() || PRISM_NOTION_DATABASE_NAME
  return notionJsonRequest(accessToken, '/databases', {
    method: 'POST',
    body: JSON.stringify({
      parent: { page_id: parentPageId },
      title: richTextValue(cleanName, 2000),
      properties: buildNotionDatabaseProperties(),
    }),
  })
}

async function createPrismNotionDatabaseRow({
  accessToken,
  databaseId,
  note,
  importedAt,
  appOrigin,
}) {
  const title = String(note.title || 'Untitled note').trim() || 'Untitled note'
  const conversationTitle = String(note.conversationTitle || 'Prism chat').trim() || 'Prism chat'
  const platform = normalizePlatformLabel(note.platform || note.conversationSourceType)
  const colorLabel = normalizeColorLabel(note.colorLabel ?? note.colorIndex)
  const splitMode = normalizeSplitModeLabel(note.splitMode)
  const clusterTitle = String(note.clusterTitle || 'Unclustered').trim() || 'Unclustered'
  const prismUrl = buildPrismConversationUrl(appOrigin, note.conversationId)

  return notionJsonRequest(accessToken, '/pages', {
    method: 'POST',
    body: JSON.stringify({
      parent: { database_id: databaseId },
      properties: {
        [NOTION_DATABASE_PROPERTIES.title]: {
          title: richTextValue(title, 2000),
        },
        [NOTION_DATABASE_PROPERTIES.content]: {
          rich_text: richTextValue(getNoteContentExcerpt(note.content), 300),
        },
        [NOTION_DATABASE_PROPERTIES.sourceChat]: {
          rich_text: richTextValue(conversationTitle, 2000),
        },
        [NOTION_DATABASE_PROPERTIES.dateImported]: {
          date: { start: importedAt },
        },
        [NOTION_DATABASE_PROPERTIES.platform]: {
          select: selectValue(platform),
        },
        [NOTION_DATABASE_PROPERTIES.colorLabel]: {
          select: selectValue(colorLabel, 'None'),
        },
        [NOTION_DATABASE_PROPERTIES.splitMode]: {
          select: selectValue(splitMode, 'By Content'),
        },
        [NOTION_DATABASE_PROPERTIES.cluster]: {
          rich_text: richTextValue(clusterTitle, 2000),
        },
      },
      children: buildDatabaseRowChildren(note, prismUrl),
    }),
  })
}

async function getExistingExportedNoteMap(userId, notes) {
  const noteIds = notes
    .map(note => String(note.id || '').trim())
    .filter(Boolean)

  if (!noteIds.length) return new Map()

  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('topic_cards')
    .select('id, notion_page_id')
    .eq('user_id', userId)
    .in('id', noteIds)

  if (error) {
    if (missingTopicCardNotionColumnError(error)) throw notionSettingsMigrationError()
    throw error
  }

  return new Map((data ?? []).map(row => [String(row.id), row.notion_page_id || null]))
}

async function saveExportedNotePageId(userId, noteId, notionPageId) {
  if (!noteId || !notionPageId) return

  const supabase = getSupabaseAdmin()
  const { error } = await supabase
    .from('topic_cards')
    .update({ notion_page_id: notionPageId })
    .eq('user_id', userId)
    .eq('id', noteId)

  if (error) {
    if (missingTopicCardNotionColumnError(error)) throw notionSettingsMigrationError()
    throw error
  }
}

async function getClusterTitleMap(userId, notes) {
  const noteIds = new Set(
    notes.map(note => String(note.id || '').trim()).filter(Boolean)
  )
  if (!noteIds.size) return new Map()

  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('note_cluster_snapshots')
    .select('clusters')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) return new Map()

  const titleMap = new Map()
  for (const cluster of data?.clusters ?? []) {
    const title = String(cluster?.title || '').trim()
    if (!title) continue
    for (const noteId of cluster.noteIds ?? []) {
      const key = String(noteId)
      if (noteIds.has(key) && !titleMap.has(key)) {
        titleMap.set(key, title)
      }
    }
  }

  return titleMap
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
  userId,
  workspaceId,
  settings,
  mode = 'pages',
  destinationId,
  destinationType,
  databaseName,
  notes,
  appOrigin,
}) {
  if (mode === 'database') {
    return exportNotesToPrismNotionDatabase({
      accessToken,
      userId,
      workspaceId,
      settings,
      parentPageId: destinationId,
      databaseName,
      notes,
      appOrigin,
    })
  }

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

  if (workspaceId && destinationType === 'page') {
    await upsertNotionSettings(userId, workspaceId, {
      notion_pages_parent_id: destinationId,
    })
  }

  return {
    mode: 'pages',
    exported,
    skipped: [],
    databaseCreated: false,
    databaseId: null,
  }
}

async function resolvePrismDatabase({
  accessToken,
  userId,
  workspaceId,
  settings,
  parentPageId,
  databaseName,
}) {
  if (settings?.notion_database_id) {
    try {
      const database = await readNotionDatabase(accessToken, settings.notion_database_id)
      return {
        databaseId: settings.notion_database_id,
        databaseUrl: database.url || null,
        databaseCreated: false,
      }
    } catch (error) {
      if (!isNotionMissingResourceError(error)) throw error

      await updateNotionSettings(userId, workspaceId, {
        notion_database_id: null,
      })

      const missingError = new Error("We couldn't find your previous Prism database. Choose a Notion page to create a new one.")
      missingError.statusCode = 409
      missingError.code = 'notion_database_missing'
      throw missingError
    }
  }

  if (!parentPageId) {
    const error = new Error('Choose a Notion page where Prism should create its database.')
    error.statusCode = 400
    error.code = 'notion_database_parent_required'
    throw error
  }

  const database = await createPrismNotionDatabase({
    accessToken,
    parentPageId,
    databaseName,
  })

  await upsertNotionSettings(userId, workspaceId, {
    notion_database_id: database.id,
    notion_database_parent_page_id: parentPageId,
  })

  return {
    databaseId: database.id,
    databaseUrl: database.url || null,
    databaseCreated: true,
  }
}

async function exportNotesToPrismNotionDatabase({
  accessToken,
  userId,
  workspaceId,
  settings,
  parentPageId,
  databaseName,
  notes,
  appOrigin,
}) {
  const { databaseId, databaseUrl, databaseCreated } = await resolvePrismDatabase({
    accessToken,
    userId,
    workspaceId,
    settings,
    parentPageId,
    databaseName,
  })
  const existingMap = await getExistingExportedNoteMap(userId, notes)
  const clusterTitleMap = await getClusterTitleMap(userId, notes)
  const exported = []
  const skipped = []
  const importedAt = new Date().toISOString()

  for (const note of notes) {
    const noteId = String(note.id || '').trim()
    const existingPageId = noteId ? existingMap.get(noteId) : null
    if (existingPageId) {
      skipped.push({
        id: noteId,
        title: note.title,
        pageId: existingPageId,
      })
      continue
    }

    const page = await createPrismNotionDatabaseRow({
      accessToken,
      databaseId,
      note: {
        ...note,
        clusterTitle: note.clusterTitle || (noteId ? clusterTitleMap.get(noteId) : null) || 'Unclustered',
      },
      importedAt,
      appOrigin,
    })

    if (noteId) {
      await saveExportedNotePageId(userId, noteId, page.id)
    }

    exported.push({
      id: page.id,
      noteId: noteId || null,
      title: note.title,
      url: page.url,
    })
  }

  return {
    mode: 'database',
    exported,
    skipped,
    databaseCreated,
    databaseId,
    databaseUrl,
  }
}

export function getAppOrigin(fallbackOrigin) {
  if (fallbackOrigin) return fallbackOrigin
  return readAppOrigin()
}
