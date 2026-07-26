import * as cheerio from 'cheerio'
import { readJsonBody } from '../lib/api/localApi.js'
import {
  enforceGuestRequestLimits,
  handleGuestLimitError,
  sendError,
} from '../lib/api/guestRequest.js'
import { attachCaptchaSessionHeader } from '../lib/api/guestCaptchaSession.js'
import { isGeminiShareUrl } from './geminiUrl.js'

function normalizeText(text) {
  return String(text || '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

function cleanGeminiText(text) {
  return normalizeText(text)
    .replace(/^You said\s*/i, '')
    .replace(/\bExport to Docs\b/gi, '')
    .replace(/\bDraft in Gmail\b/gi, '')
    .replace(/\bGoogle it\b/gi, '')
    .replace(/\bShare\b/gi, '')
    .replace(/\bMore\b/gi, '')
}

function uniqueMessages(messages) {
  const seen = new Set()
  return messages.filter(line => {
    const key = line.slice(0, 500)
    if (!line || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function transcriptFromMessages(messages) {
  return uniqueMessages(messages).join('\n\n')
}

function roleLabel(role) {
  const normalizedRole = String(role || '').toLowerCase()
  if (normalizedRole === 'user' || normalizedRole === 'human') return 'User'
  return 'Gemini'
}

function extractGeminiMessagesFromJson(value) {
  if (!value || typeof value !== 'object') return []

  if (Array.isArray(value)) {
    const directPairs = value
      .map(item => {
        if (!Array.isArray(item)) return ''
        const role = item.find(part => part === 'user' || part === 'model' || part === 'human' || part === 'assistant')
        const text = item.find(part => typeof part === 'string' && part.trim().length > 12 && part !== role)
        return role && text ? `${roleLabel(role)}: ${cleanGeminiText(text)}` : ''
      })
      .filter(Boolean)

    if (directPairs.length > 1) return uniqueMessages(directPairs)
  }

  if (Array.isArray(value.messages) || Array.isArray(value.turns)) {
    const turns = value.messages || value.turns
    return uniqueMessages(turns.map(turn => {
      const role = turn.role || turn.sender || turn.author?.role
      const text = typeof turn.text === 'string'
        ? turn.text
        : typeof turn.content === 'string'
          ? turn.content
          : Array.isArray(turn.content?.parts)
            ? turn.content.parts.filter(part => typeof part === 'string').join('\n')
            : ''
      if (!role || !text) return ''
      return `${roleLabel(role)}: ${cleanGeminiText(text)}`
    }).filter(Boolean))
  }

  const children = Array.isArray(value) ? value : Object.values(value)
  for (const child of children) {
    const messages = extractGeminiMessagesFromJson(child)
    if (messages.length > 0) return messages
  }

  return []
}

function extractGeminiMessagesFromHtml($) {
  const messages = []
  const userSelectors = 'user-query, [class*="user-query"], [class*="query-text"], [data-test-id*="user"]'
  const modelSelectors = 'model-response, [class*="model-response"], [class*="response-container"], [class*="markdown"], [data-test-id*="response"]'

  $(userSelectors).each((i, el) => {
    const text = cleanGeminiText($(el).text())
    if (text && text.length > 1) messages.push(`User: ${text}`)
  })

  $(modelSelectors).each((i, el) => {
    const text = cleanGeminiText($(el).text())
    if (text && text.length > 1) messages.push(`Gemini: ${text}`)
  })

  return uniqueMessages(messages)
}

function extractGeminiJsonObjectsFromHtml($) {
  const candidates = []

  $('script').each((i, el) => {
    const raw = $(el).html()?.trim()
    if (!raw) return

    for (const match of raw.matchAll(/AF_initDataCallback\((\{.*?\})\);/gs)) {
      candidates.push(match[1])
    }

    if (raw.startsWith('{') || raw.startsWith('[')) {
      candidates.push(raw)
    }
  })

  const wizScript = $('script[data-id="_gd"]').html() || ''
  const wizMatch = wizScript.match(/WIZ_global_data\s*=\s*(\{[\s\S]*?\});/)
  if (wizMatch) candidates.push(wizMatch[1])

  for (const candidate of candidates) {
    try {
      const messages = extractGeminiMessagesFromJson(JSON.parse(candidate))
      if (messages.length > 0) return messages
    } catch {
      // Gemini hydration payloads are not always strict JSON.
    }
  }

  return []
}

function parseGeminiReaderMarkdown(raw) {
  const markdown = raw.includes('Markdown Content:')
    ? raw.split('Markdown Content:').slice(1).join('Markdown Content:').trim()
    : raw.trim()

  if (!markdown) return []

  if (/Link doesn.t exist|Something went wrong|Sign in to start saving your chats/i.test(markdown)) {
    return []
  }

  const messages = []
  const stripChrome = normalizeText(markdown
    .replace(/^Title:[\s\S]*?Markdown Content:\s*/i, '')
    .replace(/\[Sign in\][\s\S]*?(?=\n# |\n## |\n\w)/gi, '')
    .replace(/# Meet Gemini[\s\S]*?(?=\n# Conversation|\n## |\nUser:|\nGemini:)/i, '')
    .replace(/Google Terms[\s\S]*$/i, '')
    .replace(/Use microphone[\s\S]*$/i, '')
    .replace(/!\[[^\]]*]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)]\([^)]+\)/g, '$1'))

  const labeledBlocks = stripChrome.split(/\n(?=(?:User|Gemini|You|Human)\s*:)/i)
  if (labeledBlocks.length > 1) {
    for (const block of labeledBlocks) {
      const match = block.match(/^(User|Gemini|You|Human)\s*:\s*([\s\S]+)/i)
      if (!match) continue
      const text = cleanGeminiText(match[2])
      if (!text || text.length < 2) continue
      const role = /^(gemini|model|assistant|ai)$/i.test(match[1]) ? 'Gemini' : 'User'
      messages.push(`${role}: ${text}`)
    }
    if (messages.length > 0) return uniqueMessages(messages)
  }

  const sectionParts = stripChrome.split(/\n(?=#+\s)/).map(part => normalizeText(part)).filter(Boolean)
  for (const part of sectionParts) {
    if (/^(Conversation with Gemini|Chats|Tools|Flash|New chat)$/i.test(part.replace(/^#+\s*/, '').split('\n')[0])) continue
    const lines = part.split('\n')
    const heading = lines[0]?.replace(/^#+\s*/, '').trim() || ''
    const body = cleanGeminiText(lines.slice(1).join('\n'))
    if (!body || body.length < 4) continue
    if (/^(you|your prompt|question)$/i.test(heading)) {
      messages.push(`User: ${body}`)
    } else if (heading) {
      messages.push(`Gemini: ${body}`)
    }
  }

  if (messages.length > 0) return uniqueMessages(messages)

  const youSaidParts = stripChrome.split(/\nYou said\s*/i).filter(Boolean)
  if (youSaidParts.length > 1) {
    for (const part of youSaidParts) {
      const text = cleanGeminiText(part)
      if (text.length > 2) messages.push(`User: ${text}`)
    }
  }

  return uniqueMessages(messages)
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 20000) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timeout)
  }
}

function chatGptBrowserHeaders(extra = {}) {
  return {
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cache-Control': 'no-cache',
    Pragma: 'no-cache',
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    ...extra,
  }
}

async function normalizeGeminiShareUrl(url) {
  const trimmed = String(url || '').trim()
  if (!trimmed) return trimmed

  if (/g\.co\/gemini/i.test(trimmed)) {
    const response = await fetchWithTimeout(trimmed, {
      method: 'GET',
      redirect: 'follow',
      headers: chatGptBrowserHeaders(),
    }, 10000).catch(() => null)
    return response?.url || trimmed
  }

  return trimmed
}

async function fetchGeminiViaReader(url) {
  const readerUrl = `https://r.jina.ai/${encodeURIComponent(url)}`
  const headers = {
    Accept: 'text/plain',
    'X-Return-Format': 'markdown',
  }
  if (process.env.JINA_API_KEY) {
    headers.Authorization = `Bearer ${process.env.JINA_API_KEY}`
  }

  const response = await fetchWithTimeout(readerUrl, { headers }, 25000).catch(() => null)
  if (!response?.ok) {
    return {
      messages: [],
      debug: {
        readerStatus: response?.status || 0,
        readerFailed: true,
      },
    }
  }

  const markdown = await response.text()
  const messages = parseGeminiReaderMarkdown(markdown)

  return {
    messages,
    debug: {
      readerStatus: response.status,
      markdownLength: markdown.length,
      messageCount: messages.length,
      readerUnavailable: /Link doesn.t exist|Something went wrong/i.test(markdown),
    },
  }
}

async function fetchGeminiFromHtml(url) {
  const response = await fetchWithTimeout(url, {
    headers: chatGptBrowserHeaders(),
    redirect: 'follow',
  }, 12000).catch(() => null)

  if (!response?.ok) {
    return {
      messages: [],
      debug: {
        fetchFailed: true,
        status: response?.status || 0,
      },
    }
  }

  const html = await response.text()
  const $ = cheerio.load(html)
  let messages = extractGeminiMessagesFromHtml($)
  if (messages.length === 0) {
    messages = extractGeminiJsonObjectsFromHtml($)
  }

  return {
    messages,
    debug: {
      finalUrl: response.url,
      userQueryCount: $('user-query, [class*="user-query"], [class*="query-text"]').length,
      modelResponseCount: $('model-response, [class*="model-response"], [class*="response-container"]').length,
      scriptCount: $('script').length,
      messageCount: messages.length,
    },
  }
}

export async function fetchGeminiConversation(url) {
  const normalizedUrl = await normalizeGeminiShareUrl(url)
  const debug = { normalizedUrl }

  const readerResult = await fetchGeminiViaReader(normalizedUrl)
  debug.geminiReaderExtraction = readerResult.debug
  if (readerResult.messages.length > 0) {
    return { messages: readerResult.messages, debug }
  }

  const htmlResult = await fetchGeminiFromHtml(normalizedUrl)
  debug.geminiPageExtraction = htmlResult.debug
  if (htmlResult.messages.length > 0) {
    return { messages: htmlResult.messages, debug }
  }

  return { messages: [], debug }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const body = req.body && typeof req.body === 'object' ? req.body : await readJsonBody(req)
  const url = typeof body?.url === 'string' ? body.url.trim() : ''

  if (!url) {
    return res.status(400).json({ error: 'No URL provided' })
  }

  if (!isGeminiShareUrl(url)) {
    return res.status(400).json({ error: 'Only Gemini share links are supported on this endpoint.' })
  }

  let authResult
  try {
    authResult = await enforceGuestRequestLimits(req, res)
  } catch (error) {
    if (handleGuestLimitError(res, error)) return
    return sendError(res, error)
  }

  attachCaptchaSessionHeader(res, authResult?.captchaSession)

  try {
    const { messages, debug } = await fetchGeminiConversation(url)

    if (messages.length > 0) {
      return res.status(200).json({ transcript: transcriptFromMessages(messages) })
    }

    return res.status(400).json({
      error: 'Could not extract messages from this Gemini link. The conversation may be private, deleted, or unavailable. Try opening the link and pasting the transcript directly.',
      debug,
    })
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch conversation: ' + err.message })
  }
}
