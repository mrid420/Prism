import * as cheerio from 'cheerio'
import process from 'node:process'

function normalizeText(text) {
  return String(text || '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

function contentPartsToText(content) {
  if (!content) return ''
  if (typeof content === 'string') return content
  if (Array.isArray(content.parts)) return content.parts.filter(part => typeof part === 'string').join('\n')
  if (Array.isArray(content)) return content.map(contentPartsToText).filter(Boolean).join('\n')
  if (typeof content.text === 'string') return content.text
  if (typeof content.result === 'string') return content.result
  return ''
}

function roleLabel(role, platform) {
  if (role === 'user' || role === 'human') return 'User'
  if (role === 'assistant' || role === 'ai') {
    if (platform === 'claude') return 'Claude'
    if (platform === 'gemini') return 'Gemini'
    if (platform === 'meta') return 'Meta AI'
    return 'ChatGPT'
  }
  if (role === 'model' || role === 'gemini') return 'Gemini'
  if (role === 'meta' || role === 'meta ai') return 'Meta AI'
  if (role === 'system') return 'System'
  return role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Message'
}

function messageToTranscriptLine(message, platform) {
  const role = message?.author?.role || message?.role || message?.sender
  if (!role || role === 'system') return ''
  if (message?.metadata?.is_visually_hidden_from_conversation) return ''

  const text = normalizeText(contentPartsToText(message.content || message.text || message.message))
  return text ? `${roleLabel(role, platform)}: ${text}` : ''
}

function extractMessagesFromJson(value, platform = 'chatgpt') {
  if (!value || typeof value !== 'object') return []

  if (Array.isArray(value.linear_conversation)) {
    return value.linear_conversation
      .map(item => messageToTranscriptLine(item?.message || item, platform))
      .filter(Boolean)
  }

  if (value.mapping && typeof value.mapping === 'object') {
    return Object.values(value.mapping)
      .map(node => node?.message)
      .filter(Boolean)
      .sort((a, b) => (a.create_time || 0) - (b.create_time || 0))
      .map(message => messageToTranscriptLine(message, platform))
      .filter(Boolean)
  }

  if (Array.isArray(value.messages)) {
    return value.messages
      .map(message => messageToTranscriptLine(message, platform))
      .filter(Boolean)
  }

  const children = Array.isArray(value) ? value : Object.values(value)
  for (const child of children) {
    const messages = extractMessagesFromJson(child, platform)
    if (messages.length > 0) return messages
  }

  return []
}

function extractJsonObjectsFromHtml($, platform) {
  const candidates = []

  $('script').each((i, el) => {
    const raw = $(el).html()?.trim()
    if (!raw) return

    if (raw.startsWith('{') || raw.startsWith('[')) {
      candidates.push(raw)
    }

    const nextPushMatches = raw.matchAll(/self\.__next_f\.push\((\[.*?\])\)/gs)
    for (const match of nextPushMatches) {
      candidates.push(match[1])
    }
  })

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate)
      const messages = extractMessagesFromJson(parsed, platform)
      if (messages.length > 0) return messages
    } catch {
      // Some hydration chunks are not standalone JSON. Keep trying other scripts.
    }
  }

  return []
}

function cleanGeminiText(text) {
  return normalizeText(text)
    .replace(/^You said\s*/i, '')
    .replace(/\bExport to Docs\b/gi, '')
    .replace(/\bDraft in Gmail\b/gi, '')
    .replace(/\bGoogle it\b/gi, '')
    .replace(/\bShare\b/gi, '')
    .replace(/\bMore\b/gi, '')
    .trim()
}

const SPEAKER_LABEL_PATTERN = '(Human|User|You|Claude|ChatGPT|Gemini|Meta AI|Assistant|AI)'

function isConversationDateSeparator(text) {
  const normalized = normalizeText(text)
  return /^(today|yesterday)$/i.test(normalized) ||
    /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i.test(normalized) ||
    /^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(,\s*\d{4})?$/i.test(normalized)
}

function stripLeadingSpeakerLabels(text) {
  let cleaned = normalizeText(text)
  let matched = true

  while (matched) {
    matched = false
    cleaned = cleaned.replace(new RegExp(`^${SPEAKER_LABEL_PATTERN}\\s*:\\s*`, 'i'), () => {
      matched = true
      return ''
    })
  }

  return normalizeText(cleaned)
}

function splitSpeakerLabelledMessage(message) {
  const normalized = normalizeText(message)
  const speakerMatch = normalized.match(new RegExp(`^${SPEAKER_LABEL_PATTERN}\\s*:\\s*([\\s\\S]*)$`))
  if (!speakerMatch) return [{ role: '', text: stripLeadingSpeakerLabels(normalized) }]

  const outerRole = speakerMatch[1]
  const body = speakerMatch[2].trim()
  const labelledTurns = body.split(new RegExp(`(?=^${SPEAKER_LABEL_PATTERN}\\s*:)`, 'gm'))
    .map(turn => turn.trim())
    .filter(Boolean)

  if (labelledTurns.length <= 1) {
    const innerMatch = body.match(new RegExp(`^${SPEAKER_LABEL_PATTERN}\\s*:\\s*([\\s\\S]*)$`))
    if (innerMatch && innerMatch[1] !== outerRole) {
      return [{ role: innerMatch[1], text: stripLeadingSpeakerLabels(innerMatch[2]) }]
    }

    return [{ role: outerRole, text: stripLeadingSpeakerLabels(body) }]
  }

  return labelledTurns.map(turn => {
    const match = turn.match(new RegExp(`^${SPEAKER_LABEL_PATTERN}\\s*:\\s*([\\s\\S]*)$`))
    return match
      ? { role: match[1], text: normalizeText(match[2]) }
      : { role: outerRole, text: normalizeText(turn) }
  })
}

function isUserRole(role) {
  return /^(Human|User|You)$/i.test(role)
}

function isAssistantRole(role) {
  return /^(Claude|ChatGPT|Gemini|Meta AI|Assistant|AI)$/i.test(role)
}

function rebalanceAllAssistantMessages(messages) {
  if (messages.length <= 1 || messages.some(message => isUserRole(message.role))) return messages
  if (!messages.every(message => isAssistantRole(message.role))) return messages

  const assistantRole = messages.find(message => isAssistantRole(message.role))?.role || 'AI'
  return messages.map((message, index) => ({
    ...message,
    role: index % 2 === 0 ? 'User' : assistantRole,
  }))
}

function uniqueMessages(messages) {
  const parsed = messages
    .flatMap(splitSpeakerLabelledMessage)
    .filter(message => message.text && !isConversationDateSeparator(message.text))

  const deduped = []

  for (const message of parsed) {
    const key = `${message.role}:${message.text.toLowerCase().replace(/\s+/g, ' ')}`
    const exactIndex = deduped.findIndex(item => item.key === key)
    if (exactIndex >= 0) continue

    const normalizedText = message.text.toLowerCase().replace(/\s+/g, ' ')
    const containedIndex = deduped.findIndex(item => {
      const itemText = item.text.toLowerCase().replace(/\s+/g, ' ')
      return item.role === message.role &&
        itemText.length > 80 &&
        normalizedText.length > 80 &&
        (itemText.includes(normalizedText) || normalizedText.includes(itemText))
    })

    if (containedIndex >= 0) {
      if (message.text.length > deduped[containedIndex].text.length) {
        deduped[containedIndex] = { ...message, key }
      }
      continue
    }

    deduped.push({ ...message, key })
  }

  const withoutContainers = deduped.filter((message, index) => {
    const normalizedText = message.text.toLowerCase().replace(/\s+/g, ' ')
    if (normalizedText.length < 160) return true

    const containedTurnCount = deduped.filter((other, otherIndex) => {
      if (index === otherIndex || other.text.length < 40) return false
      return normalizedText.includes(other.text.toLowerCase().replace(/\s+/g, ' '))
    }).length

    return containedTurnCount < 2
  })

  return rebalanceAllAssistantMessages(withoutContainers)
    .map(message => message.role ? `${message.role}: ${message.text}` : message.text)
}

function transcriptFromMessages(messages) {
  return uniqueMessages(messages).join('\n\n')
}

function extractGeminiMessagesFromHtml($) {
  const messages = []

  const userSelectors = [
    'user-query',
    '[class*="user-query"]',
    '[class*="query-text"]',
    '[data-test-id*="user"]',
  ].join(',')

  const modelSelectors = [
    'model-response',
    '[class*="model-response"]',
    '[class*="response-container"]',
    '[class*="markdown"]',
    '[data-test-id*="response"]',
  ].join(',')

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

function extractGeminiMessagesFromJson(value) {
  if (!value || typeof value !== 'object') return []

  if (Array.isArray(value)) {
    const directPairs = value
      .map(item => {
        if (!Array.isArray(item)) return ''
        const role = item.find(part => part === 'user' || part === 'model' || part === 'human' || part === 'assistant')
        const text = item.find(part => typeof part === 'string' && part.trim().length > 12 && part !== role)
        return role && text ? `${roleLabel(role, 'gemini')}: ${cleanGeminiText(text)}` : ''
      })
      .filter(Boolean)

    if (directPairs.length > 1) return uniqueMessages(directPairs)
  }

  if (Array.isArray(value.messages) || Array.isArray(value.turns)) {
    const messages = value.messages || value.turns
    return uniqueMessages(messages
      .map(message => messageToTranscriptLine({
        ...message,
        author: { role: message.role || message.sender || message.author?.role },
      }, 'gemini'))
      .filter(Boolean))
  }

  const children = Array.isArray(value) ? value : Object.values(value)
  for (const child of children) {
    const messages = extractGeminiMessagesFromJson(child)
    if (messages.length > 0) return messages
  }

  return []
}

function extractGeminiJsonObjectsFromHtml($) {
  const candidates = []

  $('script').each((i, el) => {
    const raw = $(el).html()?.trim()
    if (!raw) return

    const initMatches = raw.matchAll(/AF_initDataCallback\((\{.*?\})\);/gs)
    for (const match of initMatches) {
      candidates.push(match[1])
    }

    if (raw.startsWith('{') || raw.startsWith('[')) {
      candidates.push(raw)
    }
  })

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate)
      const messages = extractGeminiMessagesFromJson(parsed)
      if (messages.length > 0) return messages
    } catch {
      // Gemini scripts often contain JS object literals rather than strict JSON.
    }
  }

  return []
}

async function getPuppeteerExecutablePath() {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) return process.env.PUPPETEER_EXECUTABLE_PATH
  return undefined
}

async function extractGeminiMessagesWithBrowser(url) {
  const puppeteer = await import('puppeteer')
  const browser = await puppeteer.default.launch({
    headless: 'new',
    executablePath: await getPuppeteerExecutablePath(),
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  try {
    const page = await browser.newPage()
    await page.setUserAgent(chatGptBrowserHeaders()['User-Agent'])
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 })
    await page.waitForFunction(
      () => document.querySelector('user-query, model-response, [class*="user-query"], [class*="model-response"], [class*="response-container"]'),
      { timeout: 15000 }
    ).catch(() => null)

    const result = await page.evaluate(() => {
      const clean = text => String(text || '')
        .replace(/^You said\s*/i, '')
        .replace(/\bExport to Docs\b/gi, '')
        .replace(/\bDraft in Gmail\b/gi, '')
        .replace(/\bGoogle it\b/gi, '')
        .replace(/\bShare\b/gi, '')
        .replace(/\bMore\b/gi, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim()

      const classify = node => {
        const tag = node.tagName?.toLowerCase() || ''
        const className = String(node.className || '').toLowerCase()
        const testId = String(node.getAttribute?.('data-test-id') || '').toLowerCase()

        if (tag.includes('user') || className.includes('user') || className.includes('query') || testId.includes('user')) return 'User'
        if (tag.includes('model') || className.includes('model') || className.includes('response') || testId.includes('response')) return 'Gemini'
        return ''
      }

      const primarySelectors = 'user-query, model-response, response-container'
      const fallbackSelectors = [
        '[class*="user-query"]',
        '[class*="query-text"]',
        '[class*="model-response"]',
        '[class*="response-container"]',
        '[data-test-id*="user"]',
        '[data-test-id*="response"]',
      ].join(',')
      const nodes = document.querySelectorAll(primarySelectors).length > 0
        ? document.querySelectorAll(primarySelectors)
        : document.querySelectorAll(fallbackSelectors)
      const selectorUsed = document.querySelectorAll(primarySelectors).length > 0 ? primarySelectors : fallbackSelectors

      const seen = new Set()
      const messages = []

      for (const node of nodes) {
        if ([...node.querySelectorAll(selectorUsed)].some(child => child !== node)) continue
        const role = classify(node)
        const text = clean(node.innerText || node.textContent)
        const key = `${role}:${text.slice(0, 500)}`
        if (role && text && !seen.has(key)) {
          seen.add(key)
          messages.push(`${role}: ${text}`)
        }
      }

      return {
        finalUrl: location.href,
        messageCount: messages.length,
        userNodeCount: document.querySelectorAll('user-query, [class*="user-query"], [class*="query-text"], [data-test-id*="user"]').length,
        responseNodeCount: document.querySelectorAll('model-response, [class*="model-response"], [class*="response-container"], [data-test-id*="response"]').length,
        bodyLength: document.body?.innerText?.length || 0,
        messages,
      }
    })

    return {
      messages: uniqueMessages(result.messages || []),
      debug: {
        finalUrl: result.finalUrl,
        browserMessageCount: result.messageCount,
        browserUserNodeCount: result.userNodeCount,
        browserResponseNodeCount: result.responseNodeCount,
        browserBodyLength: result.bodyLength,
      },
    }
  } finally {
    await browser.close()
  }
}

async function extractMetaMessagesWithBrowser(url) {
  const puppeteer = await import('puppeteer')
  const browser = await puppeteer.default.launch({
    headless: 'new',
    executablePath: await getPuppeteerExecutablePath(),
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  try {
    const page = await browser.newPage()
    await page.setUserAgent(chatGptBrowserHeaders()['User-Agent'])
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 })
    await page.waitForFunction(
      () => document.body?.innerText?.length > 100,
      { timeout: 15000 }
    ).catch(() => null)

    const result = await page.evaluate(() => {
      const clean = text => String(text || '')
        .replace(/\bNew chat\b/gi, '')
        .replace(/\bCreate\b/gi, '')
        .replace(/\bLog in\b/gi, '')
        .replace(/\bSign up\b/gi, '')
        .replace(/\bGo home\b/gi, '')
        .replace(/\bRefresh\b/gi, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim()

      const pageUnavailable = /This page is unavailable|link may be broken|privacy settings may have changed/i.test(document.body?.innerText || '')
      const selectors = [
        '[data-testid*="message"]',
        '[data-testid*="prompt"]',
        '[data-testid*="response"]',
        '[class*="message"]',
        '[class*="prompt"]',
        '[class*="response"]',
        '[role="article"]',
      ].join(',')

      const nodes = [...document.querySelectorAll(selectors)]
      const seen = new Set()
      const messages = []

      for (const node of nodes) {
        if ([...node.querySelectorAll(selectors)].some(child => child !== node)) continue
        const hint = `${node.getAttribute('data-testid') || ''} ${node.getAttribute('aria-label') || ''} ${String(node.className || '')}`.toLowerCase()
        const text = clean(node.innerText || node.textContent)
        if (!text || text.length < 2) continue
        if (/This page is unavailable|link may be broken|privacy settings may have changed/i.test(text)) continue

        const role = hint.includes('user') || hint.includes('prompt') || hint.includes('human') ? 'User' : 'Meta AI'
        const key = `${role}:${text.slice(0, 500)}`
        if (!seen.has(key)) {
          seen.add(key)
          messages.push(`${role}: ${text}`)
        }
      }

      return {
        finalUrl: location.href,
        title: document.title,
        pageUnavailable,
        bodyLength: document.body?.innerText?.length || 0,
        candidateNodeCount: nodes.length,
        messageCount: messages.length,
        messages,
      }
    })

    return {
      messages: uniqueMessages(result.messages || []),
      debug: {
        finalUrl: result.finalUrl,
        title: result.title,
        pageUnavailable: result.pageUnavailable,
        browserCandidateNodeCount: result.candidateNodeCount,
        browserMessageCount: result.messageCount,
        browserBodyLength: result.bodyLength,
      },
    }
  } finally {
    await browser.close()
  }
}

function getChatGptUrlInfo(url) {
  try {
    const parsedUrl = new URL(url)
    const shareMatch = parsedUrl.pathname.match(/\/share\/([^/?#]+)/)
    const privateMatch = parsedUrl.pathname.match(/\/c\/([^/?#]+)/)

    return {
      path: parsedUrl.pathname,
      shareId: shareMatch?.[1] || '',
      privateConversationId: privateMatch?.[1] || '',
    }
  } catch {
    return { path: '', shareId: '', privateConversationId: '' }
  }
}

function getClaudeUrlInfo(url) {
  try {
    const parsedUrl = new URL(url)
    const shareMatch = parsedUrl.pathname.match(/\/share\/([^/?#]+)/)

    return {
      path: parsedUrl.pathname,
      shareId: shareMatch?.[1] || '',
    }
  } catch {
    return { path: '', shareId: '' }
  }
}

function getSetCookieValues(headers) {
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie()
  }

  const setCookie = headers.get('set-cookie')
  if (!setCookie) return []

  return setCookie.split(/,(?=\s*[^;,=\s]+=[^;,]+)/g)
}

function cookiesFromHeaders(headers) {
  return getSetCookieValues(headers)
    .map(cookie => cookie.split(';')[0]?.trim())
    .filter(Boolean)
    .join('; ')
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

async function fetchWithTimeout(url, options = {}, timeoutMs = 30000) {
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

async function fetchChatGptShareJson(url) {
  const { shareId, privateConversationId } = getChatGptUrlInfo(url)

  if (privateConversationId && !shareId) {
    return {
      messages: [],
      debug: {
        urlType: 'private-conversation',
        detail: 'ChatGPT /c/ links require the owner session. Create a public share link or upload/paste the transcript.',
      },
    }
  }

  if (!shareId) {
    return {
      messages: [],
      debug: {
        urlType: 'unsupported-chatgpt-url',
        detail: 'Expected a public ChatGPT share URL like https://chatgpt.com/share/{id}.',
      },
    }
  }

  const warmupResponse = await fetchWithTimeout(url, {
    headers: chatGptBrowserHeaders(),
  })
  const cookieHeader = cookiesFromHeaders(warmupResponse.headers)

  const response = await fetchWithTimeout(`https://chatgpt.com/backend-api/share/${shareId}`, {
    headers: chatGptBrowserHeaders({
      Accept: 'application/json',
      Referer: url,
      Origin: 'https://chatgpt.com',
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
    }),
  })

  const contentType = response.headers.get('content-type') || ''

  if (!response.ok) {
    return {
      messages: [],
      debug: {
        urlType: 'share',
        warmupStatus: warmupResponse.status,
        warmupCookieCount: cookieHeader ? cookieHeader.split('; ').length : 0,
        shareEndpointStatus: response.status,
        shareEndpointContentType: contentType,
      },
    }
  }

  const data = await response.json().catch(() => null)
  const messages = extractMessagesFromJson(data, 'chatgpt')

  return {
    messages,
    debug: {
      urlType: 'share',
      warmupStatus: warmupResponse.status,
      warmupCookieCount: cookieHeader ? cookieHeader.split('; ').length : 0,
      shareEndpointStatus: response.status,
      shareEndpointContentType: contentType,
      topLevelKeys: data && typeof data === 'object' ? Object.keys(data).slice(0, 12) : [],
      messageCount: messages.length,
    },
  }
}

function extractClaudeSnapshotMessages(data) {
  const messages = Array.isArray(data?.chat_messages)
    ? data.chat_messages
    : Array.isArray(data?.messages)
      ? data.messages
      : []

  return messages
    .map(message => messageToTranscriptLine({
      ...message,
      author: { role: message.sender || message.role || message.author?.role },
    }, 'claude'))
    .filter(Boolean)
}

async function fetchClaudeSnapshotJson(url) {
  const { shareId } = getClaudeUrlInfo(url)

  if (!shareId) {
    return {
      messages: [],
      debug: {
        urlType: 'unsupported-claude-url',
        detail: 'Expected a public Claude share URL like https://claude.ai/share/{id}.',
      },
    }
  }

  const response = await fetchWithTimeout(`https://claude.ai/api/chat_snapshots/${shareId}`, {
    headers: chatGptBrowserHeaders({
      Accept: 'application/json',
      Referer: url,
      Origin: 'https://claude.ai',
    }),
  })

  const contentType = response.headers.get('content-type') || ''

  if (!response.ok) {
    return {
      messages: [],
      debug: {
        urlType: 'share',
        snapshotEndpointStatus: response.status,
        snapshotEndpointContentType: contentType,
      },
    }
  }

  const data = await response.json().catch(() => null)
  const messages = extractClaudeSnapshotMessages(data)

  return {
    messages,
    debug: {
      urlType: 'share',
      snapshotEndpointStatus: response.status,
      snapshotEndpointContentType: contentType,
      topLevelKeys: data && typeof data === 'object' ? Object.keys(data).slice(0, 12) : [],
      messageCount: messages.length,
    },
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { url } = req.body

  if (!url) {
    return res.status(400).json({ error: 'No URL provided' })
  }

  // Detect platform
  const isClaude = url.includes('claude.ai')
  const isChatGPT = url.includes('chatgpt.com') || url.includes('chat.openai.com')
  const isGemini = url.includes('gemini.google.com') || url.includes('g.co/gemini')
  const isMeta = url.includes('meta.ai') || url.includes('artifacts.meta.ai')

  if (!isClaude && !isChatGPT && !isGemini && !isMeta) {
    return res.status(400).json({ error: 'Only Claude.ai, ChatGPT, Gemini, and Meta AI share links are supported right now.' })
  }

  try {
    let debug = {}

    if (isChatGPT) {
      const { messages: shareMessages, debug: shareDebug } = await fetchChatGptShareJson(url)
      debug = { ...debug, chatgptShare: shareDebug }
      if (shareMessages.length > 0) {
        return res.status(200).json({ transcript: transcriptFromMessages(shareMessages) })
      }
    }

    if (isClaude) {
      const { messages: snapshotMessages, debug: snapshotDebug } = await fetchClaudeSnapshotJson(url)
      debug = { ...debug, claudeSnapshot: snapshotDebug }
      if (snapshotMessages.length > 0) {
        return res.status(200).json({ transcript: transcriptFromMessages(snapshotMessages) })
      }
    }

    if (isMeta) {
      const { messages: browserMessages, debug: browserDebug } = await extractMetaMessagesWithBrowser(url)
      if (browserMessages.length > 0) {
        return res.status(200).json({ transcript: transcriptFromMessages(browserMessages) })
      }

      return res.status(400).json({
        error: 'Could not extract messages from this Meta AI link. The conversation may be private, deleted, or unavailable. Try pasting the transcript directly instead.',
        debug: { metaBrowserExtraction: browserDebug },
      })
    }

    const response = await fetchWithTimeout(url, {
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'User-Agent': 'Mozilla/5.0 (compatible; Prism/1.0)'
      }
    })

    if (!response.ok) {
      return res.status(400).json({ error: 'Could not fetch the conversation. Make sure the link is public.' })
    }

    const html = await response.text()
    const $ = cheerio.load(html)
    let messages = []
    debug = {
      ...debug,
      pageFetch: {
        status: response.status,
        contentType: response.headers.get('content-type') || '',
        htmlLength: html.length,
      },
    }

    if (isClaude) {
      // Claude.ai share page structure
      $('[data-testid="human-turn"], [data-testid="ai-turn"]').each((i, el) => {
        const role = $(el).attr('data-testid') === 'human-turn' ? 'Human' : 'Claude'
        const text = $(el).text().trim()
        if (text) messages.push(`${role}: ${text}`)
      })

      // Fallback — try generic message containers
      if (messages.length === 0) {
        $('div[class*="human"], div[class*="assistant"], div[class*="message"]').each((i, el) => {
          const text = $(el).text().trim()
          if (text && text.length > 20) messages.push(text)
        })
        debug.claudePageExtraction = {
          humanTurnCount: $('[data-testid="human-turn"]').length,
          aiTurnCount: $('[data-testid="ai-turn"]').length,
          genericMessageCount: messages.length,
        }
      }
    }

    if (isChatGPT) {
      // ChatGPT share page structure
      $('[data-message-author-role]').each((i, el) => {
        const role = $(el).attr('data-message-author-role') === 'user' ? 'User' : 'ChatGPT'
        const text = normalizeText($(el).text())
        if (text) messages.push(`${role}: ${text}`)
      })

      // Fallback — ChatGPT often stores share data in embedded JSON/hydration scripts.
      if (messages.length === 0) {
        messages = extractJsonObjectsFromHtml($, 'chatgpt')
        debug.chatgptPageExtraction = {
          dataMessageAuthorRoleCount: $('[data-message-author-role]').length,
          scriptCount: $('script').length,
          embeddedJsonMessageCount: messages.length,
        }
      }
    }

    if (isGemini) {
      messages = extractGeminiMessagesFromHtml($)

      if (messages.length === 0) {
        messages = extractGeminiJsonObjectsFromHtml($)
      }

      debug.geminiPageExtraction = {
        finalUrl: response.url,
        userQueryCount: $('user-query, [class*="user-query"], [class*="query-text"]').length,
        modelResponseCount: $('model-response, [class*="model-response"], [class*="response-container"]').length,
        scriptCount: $('script').length,
        messageCount: messages.length,
      }

      if (messages.length === 0) {
        const { messages: browserMessages, debug: browserDebug } = await extractGeminiMessagesWithBrowser(url)
        messages = browserMessages
        debug.geminiBrowserExtraction = browserDebug
      }
    }

    if (messages.length === 0) {
      return res.status(400).json({
        error: 'Could not extract messages from this link. The conversation may be private or the format has changed. Try pasting the transcript directly instead.',
        debug,
      })
    }

    const transcript = transcriptFromMessages(messages)
    return res.status(200).json({ transcript })

  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch conversation: ' + err.message })
  }
}
