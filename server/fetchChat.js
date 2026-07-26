import * as cheerio from 'cheerio'
import https from 'node:https'
import process from 'node:process'
import { readJsonBody } from '../lib/api/localApi.js'
import {
  enforceGuestRequestLimits,
  handleGuestLimitError,
  sendError,
} from '../lib/api/guestRequest.js'
import { attachCaptchaSessionHeader } from '../lib/api/guestCaptchaSession.js'
import { createPostHogClient, resolveDistinctId, resolveSessionId } from '../lib/api/posthog.js'
import {
  isChatGptShareUrl,
  isClaudeShareUrl,
  isDeepSeekShareUrl,
  isGeminiShareUrl,
  isGrokShareUrl,
  isMetaShareUrl,
  isPerplexityShareUrl,
} from '../lib/api/shareUrls.js'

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
  const normalizedRole = String(role || '').toLowerCase()
  if (normalizedRole === 'user' || normalizedRole === 'human') return 'User'
  if (normalizedRole === 'assistant' || normalizedRole === 'ai' || normalizedRole === 'agent' || normalizedRole === 'bot') {
    if (platform === 'claude') return 'Claude'
    if (platform === 'gemini') return 'Gemini'
    if (platform === 'meta') return 'Meta AI'
    if (platform === 'perplexity') return 'Perplexity'
    if (platform === 'grok') return 'Grok'
    if (platform === 'deepseek') return 'DeepSeek'
    if (platform === 'kimi') return 'Kimi'
    return 'ChatGPT'
  }
  if (normalizedRole === 'model') return platform === 'grok' ? 'Grok' : platform === 'deepseek' ? 'DeepSeek' : platform === 'kimi' ? 'Kimi' : 'Gemini'
  if (normalizedRole === 'gemini') return 'Gemini'
  if (normalizedRole === 'meta' || normalizedRole === 'meta ai') return 'Meta AI'
  if (normalizedRole === 'perplexity') return 'Perplexity'
  if (normalizedRole === 'grok' || normalizedRole === 'xai') return 'Grok'
  if (normalizedRole === 'deepseek') return 'DeepSeek'
  if (normalizedRole === 'kimi' || normalizedRole === 'kimi ai') return 'Kimi'
  if (normalizedRole === 'system') return 'System'
  return role ? String(role).charAt(0).toUpperCase() + String(role).slice(1) : 'Message'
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

const SPEAKER_LABEL_PATTERN = 'Human|User|You|Claude|ChatGPT|Gemini|Meta AI|Perplexity|Grok|DeepSeek|Kimi AI|Kimi|Assistant|AI'

function normalizeSpeakerBoundaries(text) {
  const protectedText = normalizeText(text)
    .replace(/Meta AI\s*:/g, '<<META_AI_LABEL>>:')
    .replace(/Kimi AI\s*:/g, '<<KIMI_AI_LABEL>>:')

  const normalized = protectedText
    .replace(new RegExp(`(^|\\n)\\s*(${SPEAKER_LABEL_PATTERN})\\s*:`, 'g'), '$1$2:')
    .replace(new RegExp(`([^\\n])\\s+((?:${SPEAKER_LABEL_PATTERN})\\s*:)`, 'g'), '$1\n$2')

  return normalized
    .replace(/<<META_AI_LABEL>>:/g, 'Meta AI:')
    .replace(/<<KIMI_AI_LABEL>>:/g, 'Kimi AI:')
}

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
    cleaned = cleaned.replace(new RegExp(`^(?:${SPEAKER_LABEL_PATTERN})\\s*:\\s*`, 'i'), () => {
      matched = true
      return ''
    })
  }

  return normalizeText(cleaned)
}

function splitSpeakerLabelledMessage(message) {
  const normalized = normalizeSpeakerBoundaries(message)
  const speakerMatch = normalized.match(new RegExp(`^(${SPEAKER_LABEL_PATTERN})\\s*:\\s*([\\s\\S]*)$`))
  if (!speakerMatch) return [{ role: '', text: stripLeadingSpeakerLabels(normalized) }]

  const outerRole = speakerMatch[1]
  const body = speakerMatch[2].trim()
  const labelledTurns = normalizeSpeakerBoundaries(body)
    .split(new RegExp(`(?=^(?:${SPEAKER_LABEL_PATTERN})\\s*:)`, 'gm'))
    .map(turn => turn.trim())
    .filter(Boolean)

  if (labelledTurns.length <= 1) {
    const innerMatch = normalizeSpeakerBoundaries(body).match(new RegExp(`^(${SPEAKER_LABEL_PATTERN})\\s*:\\s*([\\s\\S]*)$`))
    if (innerMatch && innerMatch[1] !== outerRole) {
      return [{ role: innerMatch[1], text: stripLeadingSpeakerLabels(innerMatch[2]) }]
    }

    return [{ role: outerRole, text: stripLeadingSpeakerLabels(body) }]
  }

  return labelledTurns.map(turn => {
    const match = turn.match(new RegExp(`^(${SPEAKER_LABEL_PATTERN})\\s*:\\s*([\\s\\S]*)$`))
    return match
      ? { role: match[1], text: normalizeText(match[2]) }
      : { role: outerRole, text: normalizeText(turn) }
  })
}

function isUserRole(role) {
  return /^(Human|User|You)$/i.test(role)
}

function isAssistantRole(role) {
  return /^(Claude|ChatGPT|Gemini|Meta AI|Perplexity|Grok|DeepSeek|Kimi AI|Kimi|Assistant|AI)$/i.test(role)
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

function shouldUseServerlessChromium() {
  if (process.platform !== 'linux') return false
  return Boolean(
    process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_VERSION ||
    process.env.AWS_EXECUTION_ENV
  )
}

async function configureFastBrowserPage(page) {
  await page.setRequestInterception(true)
  page.on('request', request => {
    const type = request.resourceType()
    if (type === 'image' || type === 'stylesheet' || type === 'font' || type === 'media') {
      request.abort()
    } else {
      request.continue()
    }
  })
}

async function launchPuppeteerBrowser() {
  const sandboxArgs = ['--no-sandbox', '--disable-setuid-sandbox']

  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    const puppeteer = await import('puppeteer-core')
    return puppeteer.default.launch({
      headless: true,
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH,
      args: sandboxArgs,
    })
  }

  if (shouldUseServerlessChromium()) {
    const puppeteer = await import('puppeteer-core')
    const chromium = await import('@sparticuz/chromium')
    chromium.default.setGraphicsMode = false

    return puppeteer.default.launch({
      args: [...chromium.default.args, ...sandboxArgs],
      defaultViewport: chromium.default.defaultViewport,
      executablePath: await chromium.default.executablePath(),
      headless: chromium.default.headless,
    })
  }

  const puppeteer = await import('puppeteer')
  return puppeteer.default.launch({
    headless: 'new',
    args: sandboxArgs,
  })
}

async function fetchGeminiConversation(url) {
  const { fetchGeminiConversation: fetchGemini } = await import('./geminiFetch.js')
  const result = await fetchGemini(url)

  if (result.messages.length > 0 || shouldUseServerlessChromium()) {
    return result
  }

  const { messages: browserMessages, debug: browserDebug } = await extractGeminiMessagesWithBrowser(url)
  return {
    messages: browserMessages,
    debug: {
      ...result.debug,
      geminiBrowserExtraction: browserDebug,
    },
  }
}

async function extractGeminiMessagesWithBrowser(url) {
  const browser = await launchPuppeteerBrowser()

  try {
    const page = await browser.newPage()
    await configureFastBrowserPage(page)
    await page.setUserAgent(chatGptBrowserHeaders()['User-Agent'])

    const navigationError = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 })
      .then(() => null)
      .catch(error => error)

    let result = {
      finalUrl: url,
      messageCount: 0,
      userNodeCount: 0,
      responseNodeCount: 0,
      bodyLength: 0,
      messages: [],
      scriptMessageCount: 0,
    }

    for (let attempt = 0; attempt < 8; attempt += 1) {
      result = await page.evaluate(() => {
        const parseScriptMessages = () => {
          const candidates = []
          for (const script of document.querySelectorAll('script')) {
            const raw = script.textContent?.trim()
            if (!raw) continue
            if (raw.startsWith('{') || raw.startsWith('[')) candidates.push(raw)
            for (const match of raw.matchAll(/AF_initDataCallback\((\{.*?\})\);/gs)) {
              candidates.push(match[1])
            }
          }

          const tryParse = value => {
            if (!value || typeof value !== 'object') return []
            if (Array.isArray(value)) {
              const pairs = value
                .map(item => {
                  if (!Array.isArray(item)) return ''
                  const role = item.find(part => part === 'user' || part === 'model' || part === 'human' || part === 'assistant')
                  const text = item.find(part => typeof part === 'string' && part.trim().length > 12 && part !== role)
                  if (!role || !text) return ''
                  const label = role === 'user' || role === 'human' ? 'User' : 'Gemini'
                  return `${label}: ${String(text).trim()}`
                })
                .filter(Boolean)
              if (pairs.length > 1) return pairs
            }

            if (Array.isArray(value.messages) || Array.isArray(value.turns)) {
              const turns = value.messages || value.turns
              return turns.map(turn => {
                const role = turn.role || turn.sender || turn.author?.role
                const text = typeof turn.text === 'string'
                  ? turn.text
                  : typeof turn.content === 'string'
                    ? turn.content
                    : Array.isArray(turn.content?.parts)
                      ? turn.content.parts.filter(part => typeof part === 'string').join('\n')
                      : ''
                if (!role || !text) return ''
                const label = role === 'user' || role === 'human' ? 'User' : 'Gemini'
                return `${label}: ${String(text).trim()}`
              }).filter(Boolean)
            }

            const children = Array.isArray(value) ? value : Object.values(value)
            for (const child of children) {
              const nested = tryParse(child)
              if (nested.length > 0) return nested
            }
            return []
          }

          for (const candidate of candidates) {
            try {
              const messages = tryParse(JSON.parse(candidate))
              if (messages.length > 0) return messages
            } catch {
              // Keep trying other hydration payloads.
            }
          }
          return []
        }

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

        const scriptMessages = parseScriptMessages()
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
        const domMessages = []

        for (const node of nodes) {
          if ([...node.querySelectorAll(selectorUsed)].some(child => child !== node)) continue
          const role = classify(node)
          const text = clean(node.innerText || node.textContent)
          const key = `${role}:${text.slice(0, 500)}`
          if (role && text && !seen.has(key)) {
            seen.add(key)
            domMessages.push(`${role}: ${text}`)
          }
        }

        const messages = scriptMessages.length > 0 ? scriptMessages : domMessages

        return {
          finalUrl: location.href,
          messageCount: messages.length,
          scriptMessageCount: scriptMessages.length,
          userNodeCount: document.querySelectorAll('user-query, [class*="user-query"], [class*="query-text"], [data-test-id*="user"]').length,
          responseNodeCount: document.querySelectorAll('model-response, [class*="model-response"], [class*="response-container"], [data-test-id*="response"]').length,
          bodyLength: document.body?.innerText?.length || 0,
          messages,
        }
      })

      if ((result.messages || []).length > 0) break
      await new Promise(resolve => setTimeout(resolve, 500))
    }

    return {
      messages: uniqueMessages(result.messages || []),
      debug: {
        finalUrl: result.finalUrl,
        navigationTimeout: /timeout/i.test(navigationError?.message || ''),
        browserMessageCount: result.messageCount,
        browserScriptMessageCount: result.scriptMessageCount,
        browserUserNodeCount: result.userNodeCount,
        browserResponseNodeCount: result.responseNodeCount,
        browserBodyLength: result.bodyLength,
      },
    }
  } finally {
    await browser.close()
  }
}

function decodeMetaRscHtml(html) {
  const chunks = [...String(html || '').matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)].map(match => match[1])
  return chunks.map(chunk => chunk
    .replace(/\\n/g, '\n')
    .replace(/\\"/g, '"')
    .replace(/\\u0026/g, '&')
    .replace(/\\'/g, "'")
    .replace(/\\t/g, '\t')
  ).join('\n')
}

function unescapeMetaHtmlText(html) {
  return String(html || '')
    .replace(/\\n/g, '\n')
    .replace(/\\"/g, '"')
    .replace(/\\u0026/g, '&')
    .replace(/\\'/g, "'")
    .replace(/\\t/g, '\t')
}

function buildMetaRscStringTable(text) {
  const table = new Map()
  const matches = [...String(text || '').matchAll(/(\d+):T\d+,/g)]

  for (let index = 0; index < matches.length; index += 1) {
    const key = matches[index][1]
    const start = matches[index].index + matches[index][0].length
    const end = index + 1 < matches.length ? matches[index + 1].index : text.length
    table.set(key, text.slice(start, end).trim())
  }

  return table
}

function metaSnapshotLooksPopulated(text) {
  return /fetch__XABConversationSnapshot[^}]*"messages"/.test(text) &&
    !/fetch__XABConversationSnapshot":null/.test(text) &&
    !/fetch__XABConversationSnapshot\\":null/.test(text)
}

function extractMetaMessageContent(body, type, table) {
  if (type === 'UserMessage') {
    return cleanMetaMessageText(resolveMetaRscValue(
      extractMetaQuotedField(body, 'userContent') || extractMetaQuotedField(body, 'content'),
      table,
    ))
  }

  let content = cleanMetaMessageText(resolveMetaRscValue(extractMetaQuotedField(body, 'content'), table))
  if (!content) {
    const markdownMarker = 'GenAIMarkdownTextUXPrimitive","text":"'
    const markdownStart = body.indexOf(markdownMarker)
    if (markdownStart >= 0) {
      content = cleanMetaMessageText(resolveMetaRscValue(
        extractMetaRawQuotedValue(body, markdownStart + markdownMarker.length),
        table,
      ))
    }
  }

  return content
}

function extractMetaMessagesFromSnapshotText(text) {
  if (!text.includes('fetch__XABConversationSnapshot')) return []

  const table = buildMetaRscStringTable(text)
  const snapshotIndex = text.indexOf('fetch__XABConversationSnapshot')
  const region = text.slice(snapshotIndex, snapshotIndex + 200000)
  const nodePatterns = [
    /\{"node":\{"id":"[^"]+","__typename":"(UserMessage|AssistantMessage)"([\s\S]*?)\},"cursor"/g,
    /\{"node":\{[^}]*"__typename":"(UserMessage|AssistantMessage)"([\s\S]*?)\},"cursor"/g,
    /\{"node":\{"id":"[^"]+","__typename":"(UserMessage|AssistantMessage)"([\s\S]*?)\}\}(?=,\{"node")/g,
  ]
  const messages = []

  for (const nodePattern of nodePatterns) {
    for (const match of region.matchAll(nodePattern)) {
      const type = match[1]
      const body = match[2]
      const content = extractMetaMessageContent(body, type, table)
      if (!content) continue
      messages.push(type === 'UserMessage' ? `User: ${content}` : `Meta AI: ${content}`)
    }
    if (messages.length > 0) break
  }

  return uniqueMessages(messages)
}

function resolveMetaRscValue(value, table) {
  const raw = String(value || '').trim()
  const reference = raw.match(/^\$(\d+)$/)
  if (reference) return table.get(reference[1]) || ''
  return raw
}

function extractMetaRawQuotedValue(body, startIndex) {
  if (startIndex < 0) return ''

  let index = startIndex
  let value = ''

  while (index < body.length) {
    const char = body[index]
    if (char === '"') break

    if (char === '\\') {
      const next = body[index + 1]
      if (next === 'n') {
        value += '\n'
        index += 2
        continue
      }
      if (next === 't') {
        value += '\t'
        index += 2
        continue
      }
      if (next === '"') {
        value += '"'
        index += 2
        continue
      }
      if (next === '\\') {
        value += '\\'
        index += 2
        continue
      }
      if (next === '\n' || next === undefined) {
        index += 1
        continue
      }
      value += next || ''
      index += 2
      continue
    }

    value += char
    index += 1
  }

  return value
}

function extractMetaQuotedField(body, field) {
  const marker = `"${field}":"`
  const start = body.indexOf(marker)
  if (start < 0) return ''
  return extractMetaRawQuotedValue(body, start + marker.length)
}

function cleanMetaMessageText(text) {
  return normalizeText(String(text || '')
    .replace(/\\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\"/g, '"')
    .replace(/\\t/g, '\t'))
}

function extractMetaMessagesFromHtml(html) {
  const sources = [
    decodeMetaRscHtml(html),
    unescapeMetaHtmlText(html),
    String(html || ''),
  ]
  let best = []

  for (const source of sources) {
    const messages = extractMetaMessagesFromSnapshotText(source)
    if (messages.length > best.length) best = messages
  }

  return best
}

function extractMetaMessagesFromVisibleText(text) {
  const cleaned = normalizeText(String(text || ''))
    .replace(/\b(New chat|Log in|Sign up|Meta AI|Share|Copy link|Report)\b/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  if (!cleaned || cleaned.length < 40) return []

  const blocks = cleaned.split(/\n{2,}/).map(block => block.trim()).filter(Boolean)
  if (blocks.length < 2) return []

  const messages = []
  let expectUser = true

  for (const block of blocks) {
    if (/^(today|yesterday)$/i.test(block) || /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i.test(block)) {
      continue
    }

    if (expectUser) {
      messages.push(`User: ${block}`)
      expectUser = false
    } else {
      messages.push(`Meta AI: ${block}`)
      expectUser = true
    }
  }

  return uniqueMessages(messages)
}

function getMetaUrlInfo(url) {
  try {
    const parsedUrl = new URL(url)
    const shareMatch = parsedUrl.pathname.match(/\/share\/(?:c\/)?([^/?#]+)/)
    return {
      shareId: shareMatch?.[1] || '',
      host: parsedUrl.hostname.replace(/^www\./, ''),
    }
  } catch {
    const shareMatch = String(url).match(/meta\.ai\/share\/(?:c\/)?([^/?#]+)/i)
    return {
      shareId: shareMatch?.[1] || '',
      host: 'meta.ai',
    }
  }
}

async function fetchMetaShareSnapshot(url) {
  const { shareId } = getMetaUrlInfo(url)

  if (!shareId) {
    return {
      messages: [],
      debug: {
        urlType: 'unsupported-meta-url',
        detail: 'Expected a public Meta AI share URL like https://www.meta.ai/share/c/{id}.',
      },
    }
  }

  const response = await fetchHtmlWithNodeHttps(url, chatGptBrowserHeaders())
  const html = response.body || ''
  const decodedText = decodeMetaRscHtml(html)
  const pageUnavailable = /This page is unavailable|link may be broken|privacy settings may have changed/i.test(html)
  const messages = extractMetaMessagesFromHtml(html)
  const snapshotPresent = html.includes('fetch__XABConversationSnapshot')
  const snapshotPopulated = metaSnapshotLooksPopulated(decodedText) || metaSnapshotLooksPopulated(unescapeMetaHtmlText(html))

  return {
    messages,
    debug: {
      urlType: 'share',
      shareId,
      shareEndpointStatus: response.status,
      shareEndpointContentType: response.contentType,
      htmlLength: html.length,
      hasConversationSnapshot: snapshotPresent,
      snapshotPopulated,
      pageUnavailable,
      messageCount: messages.length,
    },
  }
}

async function extractMetaMessagesWithBrowser(url) {
  const browser = await launchPuppeteerBrowser()
  const networkPayloads = []

  try {
    const page = await browser.newPage()
    await page.setUserAgent(chatGptBrowserHeaders()['User-Agent'])
    page.on('response', async (response) => {
      const responseUrl = response.url()
      if (!responseUrl.includes('meta.ai')) return

      try {
        const text = await response.text()
        if (text.includes('fetch__XABConversationSnapshot') || text.includes('UserMessage') || text.includes('AssistantMessage')) {
          networkPayloads.push(text)
        }
      } catch {
        // Ignore unreadable network payloads.
      }
    })

    const navigationError = await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 })
      .then(() => null)
      .catch(error => error)
    await page.waitForFunction(
      () => document.body?.innerText?.length > 100,
      { timeout: 20000 }
    ).catch(() => null)

    const html = await page.content()
    const visibleText = await page.evaluate(() => document.body?.innerText || '').catch(() => '')
    const htmlMessages = extractMetaMessagesFromHtml(html)
    const networkMessages = uniqueMessages(networkPayloads.flatMap(payload => extractMetaMessagesFromHtml(payload)))
    const visibleMessages = extractMetaMessagesFromVisibleText(visibleText)
    const messages = htmlMessages.length >= networkMessages.length
      ? (htmlMessages.length >= visibleMessages.length ? htmlMessages : visibleMessages)
      : (networkMessages.length >= visibleMessages.length ? networkMessages : visibleMessages)
    const pageUnavailable = /This page is unavailable|link may be broken|privacy settings may have changed/i.test(html)
    const decodedText = decodeMetaRscHtml(html)

    return {
      messages,
      debug: {
        finalUrl: page.url(),
        navigationTimeout: /timeout/i.test(navigationError?.message || ''),
        pageUnavailable,
        hasConversationSnapshot: html.includes('fetch__XABConversationSnapshot'),
        snapshotPopulated: metaSnapshotLooksPopulated(decodedText) || metaSnapshotLooksPopulated(unescapeMetaHtmlText(html)),
        browserMessageCount: messages.length,
        browserHtmlMessageCount: htmlMessages.length,
        browserNetworkMessageCount: networkMessages.length,
        browserVisibleMessageCount: visibleMessages.length,
        browserNetworkPayloadCount: networkPayloads.length,
        browserBodyLength: html.length,
      },
    }
  } finally {
    await browser.close()
  }
}

async function extractPerplexityMessagesWithBrowser(url) {
  const browser = await launchPuppeteerBrowser()

  try {
    const page = await browser.newPage()
    await page.setUserAgent(chatGptBrowserHeaders()['User-Agent'])
    const navigationError = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 })
      .then(() => null)
      .catch(error => error)
    await page.waitForFunction(
      () => document.body?.innerText?.length > 100,
      { timeout: 20000 }
    ).catch(() => null)

    const result = await page.evaluate(() => {
      const clean = text => String(text || '')
        .split('\n')
        .map(line => line.trim())
        .filter(line => line && !/^(Perplexity|Home|Discover|Spaces|Library|Sign in|Sign up|Share|Rewrite|Sources?|Related|Ask follow-up)$/i.test(line))
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()

      const bodyText = document.body?.innerText || ''
      const securityChallenge = /(403|forbidden|captcha)/i.test(bodyText) &&
        /(security verification|security service|verify you are human|not a bot|confirm the user is not a bot|accessing a url)/i.test(bodyText)
      const pageUnavailable = /page not found|not available|private|sign in to view/i.test(bodyText) || securityChallenge
      const isUiLine = line => /^(Perplexity|Home|Discover|Spaces|Library|Sign in|Sign up|Share|Rewrite|Sources?|Related|Ask follow-up|Follow-ups|Search)$/i.test(line) ||
        /^\d+\s+sources?$/i.test(line) ||
        /^Completed\s+\d+\s+steps?$/i.test(line) ||
        /^Viewing a shared thread/i.test(line) ||
        /^Your follow-ups will be private/i.test(line)
      const cleanLines = text => String(text || '')
        .split('\n')
        .map(line => line.trim())
        .filter(line => line && !isUiLine(line))
      const selectors = [
        '[data-testid*="query"]',
        '[data-testid*="question"]',
        '[data-testid*="answer"]',
        '[data-testid*="response"]',
        '[class*="query"]',
        '[class*="question"]',
        '[class*="answer"]',
        '[class*="response"]',
        '[class*="prose"]',
        '[role="article"]',
        'article',
        'main h1',
      ].join(',')

      const classify = node => {
        const tag = node.tagName?.toLowerCase() || ''
        const hint = `${node.getAttribute('data-testid') || ''} ${node.getAttribute('aria-label') || ''} ${String(node.className || '')}`.toLowerCase()
        if (tag === 'h1' || hint.includes('query') || hint.includes('question') || hint.includes('prompt')) return 'User'
        if (hint.includes('answer') || hint.includes('response') || hint.includes('prose') || tag === 'article') return 'Perplexity'
        return ''
      }

      const nodes = securityChallenge ? [] : [...document.querySelectorAll(selectors)]
      const seen = new Set()
      const messages = []

      for (const node of nodes) {
        if ([...node.querySelectorAll(selectors)].some(child => child !== node)) continue
        const role = classify(node)
        const text = clean(node.innerText || node.textContent)
        if (!role || !text || text.length < 2) continue
        if (/page not found|not available|private|sign in to view/i.test(text)) continue

        const key = `${role}:${text.slice(0, 500)}`
        if (!seen.has(key)) {
          seen.add(key)
          messages.push(`${role}: ${text}`)
        }
      }

      if (messages.length === 0) {
        const title = clean(document.querySelector('main h1')?.innerText || document.querySelector('h1')?.innerText || document.title)
        const answer = clean(document.querySelector('main article')?.innerText || document.querySelector('article')?.innerText || document.querySelector('main')?.innerText)
        if (title && answer && answer.length > title.length + 20) {
          messages.push(`User: ${title}`)
          messages.push(`Perplexity: ${answer}`)
        }
      }

      if (messages.length === 0) {
        const rawLines = String(document.body?.innerText || '')
          .split('\n')
          .map(line => line.trim())
          .filter(Boolean)
        const stepIndices = rawLines
          .map((line, index) => (/^Completed\s+\d+\s+steps?$/i.test(line) ? index : -1))
          .filter(index => index >= 0)

        for (let i = 0; i < stepIndices.length; i += 1) {
          const stepIndex = stepIndices[i]
          const terminalIndex = rawLines.findIndex((line, index) =>
            index > stepIndex && /^(Follow-ups|Viewing a shared thread|Search)$/i.test(line)
          )
          const nextStepIndex = stepIndices[i + 1] ?? (terminalIndex >= 0 ? terminalIndex : rawLines.length)
          let questionIndex = -1

          for (let index = stepIndex - 1; index >= 0; index -= 1) {
            if (!isUiLine(rawLines[index])) {
              questionIndex = index
              break
            }
          }

          if (questionIndex < 0) continue

          let nextQuestionIndex = nextStepIndex
          if (stepIndices[i + 1] !== undefined) {
            for (let index = nextStepIndex - 1; index > stepIndex; index -= 1) {
              if (!isUiLine(rawLines[index])) {
                nextQuestionIndex = index
                break
              }
            }
          }

          const question = clean(rawLines[questionIndex])
          const answer = cleanLines(rawLines.slice(stepIndex + 1, nextQuestionIndex).join('\n')).join('\n')

          if (question) messages.push(`User: ${question}`)
          if (answer) messages.push(`Perplexity: ${answer}`)
        }
      }

      return {
        finalUrl: location.href,
        title: document.title,
        pageUnavailable,
        securityChallenge,
        bodyLength: document.body?.innerText?.length || 0,
        candidateNodeCount: nodes.length,
        messageCount: messages.length,
        messages,
      }
    })

    return {
      messages: result.securityChallenge ? [] : uniqueMessages(result.messages || []),
      debug: {
        finalUrl: result.finalUrl,
        navigationTimeout: /timeout/i.test(navigationError?.message || ''),
        title: result.title,
        pageUnavailable: result.pageUnavailable,
        securityChallenge: result.securityChallenge,
        browserCandidateNodeCount: result.candidateNodeCount,
        browserMessageCount: result.messageCount,
        browserBodyLength: result.bodyLength,
      },
    }
  } finally {
    await browser.close()
  }
}

function isPerplexityUiLine(line) {
  return /^(Perplexity|New|Computer|Spaces|Artifacts|Customize|Connectors|Skills|Workflows|History|Discover|Library|Home|Sign In|Sign in|Sign up|Share|Rewrite|Sources?|Related|Ask follow-up|Follow-ups|Search|Show more|No pinned tasks|No pinned Spaces|No pinned artifacts|No recent threads|⌘K)$/i.test(line) ||
    /^(Answer|Model|Ask a follow-up|Instant answers at your fingertips|Continue with Google Continue with Apple|Continue with email|Single sign-on \(SSO\)|Close|Allow all Only necessary)$/i.test(line) ||
    /^\d+\s+sources?$/i.test(line) ||
    /^Completed\s+\d+\s+steps?$/i.test(line) ||
    /^Prepared using\s+/i.test(line) ||
    /^!?\[?Image\s+\d+/i.test(line) ||
    /^Viewing a shared thread/i.test(line) ||
    /^Your follow-ups will be private/i.test(line) ||
    /^By continuing, you agree to our/i.test(line) ||
    /^Title:\s*/i.test(line) ||
    /^Published Time:\s*/i.test(line) ||
    /^URL Source:\s*/i.test(line) ||
    /^Markdown Content:\s*/i.test(line) ||
    /^Cookie Policy$/i.test(line) ||
    /^We use cookies, pixels, SDKs, APIs/i.test(line)
}

function cleanPerplexityMarkdownLine(line) {
  const trimmed = line.trim()

  if (trimmed && !/[\s()]/.test(trimmed) && (/^[a-z]/.test(trimmed) || /\+\d/.test(trimmed))) return ''

  return trimmed
    .replace(/^#+\s*/, '')
    .replace(/^\[[^\]]*\]\([^)]+\)\s*/, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/^([*-])\s+/, '• ')
    .replace(/^(\d+)\.\s{2,}/, '$1. ')
    .replace(/\+\d+\b/g, '')
    .replace(/([.!?,;]["”]?)([A-Z]?[a-z][a-zA-Z\d]*)$/, '$1')
    .trim()
}

function isPerplexityCookiePolicyText(text) {
  const normalized = normalizeText(text).toLowerCase()
  return normalized.includes('cookie policy') &&
    normalized.includes('cookies, pixels, sdks, apis') &&
    normalized.includes('perplexity') &&
    (
      normalized.includes('sell third party ads') ||
      normalized.includes('consenting to these technologies')
    )
}

function isSecurityChallengeText(text) {
  const normalized = normalizeText(text).toLowerCase()
  return (
    (
      normalized.includes('403') ||
      normalized.includes('forbidden') ||
      normalized.includes('captcha')
    ) &&
    (
      normalized.includes('security verification') ||
      normalized.includes('security service') ||
      normalized.includes('verify you are human') ||
      normalized.includes('not a bot') ||
      normalized.includes('confirm the user is not a bot') ||
      normalized.includes('accessing a url')
    )
  )
}

function extractPerplexityMessagesFromText(text) {
  const hasConversationMarkers = /^Markdown Content:\s*/im.test(text) ||
    /^Completed\s+\d+\s+steps?/im.test(text) ||
    /^\d+\s+sources?$/im.test(text) ||
    /^Viewing a shared thread/im.test(text)

  if ((!hasConversationMarkers && isPerplexityCookiePolicyText(text)) || isSecurityChallengeText(text)) return []

  const rawLines = String(text || '')
    .split('\n')
    .map(cleanPerplexityMarkdownLine)
    .filter(line => line && !/^!\[[^\]]*\]\([^)]+\)/.test(line) && !isPerplexityUiLine(line))

  const allLines = String(text || '')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)

  const stepIndices = allLines
    .map((line, index) => (/^Completed\s+\d+\s+steps?$/i.test(line) ? index : -1))
    .filter(index => index >= 0)
  const sourceIndices = allLines
    .map((line, index) => (/^\d+\s+sources?$/i.test(line) ? index : -1))
    .filter(index => index >= 0)

  const isContentLine = line => {
    const cleaned = cleanPerplexityMarkdownLine(line)
    return cleaned && !/^!\[[^\]]*\]\([^)]+\)/.test(line.trim()) && !isPerplexityUiLine(line)
  }
  const contentIndicesBetween = (startIndex, endIndex) => allLines
    .map((line, index) => (index >= startIndex && index < endIndex && isContentLine(line) ? index : -1))
    .filter(index => index >= 0)
  const appendIndexedQuestionAndAnswer = (turns, order, questionIndex, answerIndices) => {
    const question = cleanPerplexityMarkdownLine(allLines[questionIndex])
    const answer = answerIndices
      .map(index => cleanPerplexityMarkdownLine(allLines[index]))
      .filter(Boolean)
      .join('\n')

    if (question) turns.push({ order: questionIndex, message: `User: ${question}` })
    if (answer) turns.push({ order, message: `Perplexity: ${answer}` })
  }

  if (sourceIndices.length > 0) {
    const turns = []
    const stepQuestionIndices = stepIndices
      .map(stepIndex => {
        for (let index = stepIndex - 1; index >= 0; index -= 1) {
          if (isContentLine(allLines[index])) return index
        }
        return -1
      })
      .filter(index => index >= 0)

    const appendSegment = (startIndex, endIndex) => {
      const indices = contentIndicesBetween(startIndex, endIndex)
      if (indices.length < 2) return

      let firstQuestionIndex = indices[0]
      const firstQuestion = cleanPerplexityMarkdownLine(allLines[firstQuestionIndex])
      const expandedQuestionIndex = indices.slice(1).find(index => {
        const candidate = cleanPerplexityMarkdownLine(allLines[index])
        const prefix = firstQuestion.replace(/\.\.\.$/, '').trim()
        return firstQuestion.endsWith('...') && candidate.length > firstQuestion.length && candidate.startsWith(prefix)
      })

      if (expandedQuestionIndex !== undefined) firstQuestionIndex = expandedQuestionIndex

      const question = cleanPerplexityMarkdownLine(allLines[firstQuestionIndex])
      let lastQuestionIndex = firstQuestionIndex

      for (const index of indices.slice(1)) {
        if (cleanPerplexityMarkdownLine(allLines[index]) === question) {
          lastQuestionIndex = index
        }
      }

      appendIndexedQuestionAndAnswer(
        turns,
        lastQuestionIndex + 1,
        firstQuestionIndex,
        indices.filter(index => index > lastQuestionIndex)
      )
    }

    appendSegment(0, sourceIndices[0])

    sourceIndices.forEach((sourceIndex, index) => {
      const nextSourceIndex = sourceIndices[index + 1] ?? allLines.length
      const nextStepQuestionIndex = stepQuestionIndices.find(questionIndex =>
        questionIndex > sourceIndex && questionIndex < nextSourceIndex
      )
      appendSegment(sourceIndex + 1, nextStepQuestionIndex ?? nextSourceIndex)
    })

    stepIndices.forEach((stepIndex, index) => {
      const questionIndex = stepQuestionIndices[index]
      if (questionIndex === undefined) return

      const nextSourceIndex = sourceIndices.find(sourceIndex => sourceIndex > stepIndex) ?? allLines.length
      appendIndexedQuestionAndAnswer(
        turns,
        stepIndex + 1,
        questionIndex,
        contentIndicesBetween(stepIndex + 1, nextSourceIndex)
      )
    })

    const messages = turns
      .sort((a, b) => a.order - b.order)
      .map(turn => turn.message)

    if (messages.length > 0) return uniqueMessages(messages)
  }

  if (stepIndices.length === 0) {
    const cleanContentLines = lines => lines
      .map(cleanPerplexityMarkdownLine)
      .filter(line => line && !/^!\[[^\]]*\]\([^)]+\)/.test(line) && !isPerplexityUiLine(line))
    const appendQuestionAndAnswer = (lines, targetMessages) => {
      const contentLines = cleanContentLines(lines)
      const question = contentLines[0] || ''
      const answer = contentLines.slice(1).join('\n')

      if (question) targetMessages.push(`User: ${question}`)
      if (answer) targetMessages.push(`Perplexity: ${answer}`)
    }
    const imageIndices = allLines
      .map((line, index) => (/^!?\[?Image\s+\d+/i.test(line) ? index : -1))
      .filter(index => index >= 0)
    const messages = []

    if (imageIndices.length === 0) {
      appendQuestionAndAnswer(rawLines, messages)
      return uniqueMessages(messages)
    }

    appendQuestionAndAnswer(allLines.slice(0, imageIndices[0]), messages)
    imageIndices.forEach((imageIndex, index) => {
      const nextImageIndex = imageIndices[index + 1] ?? allLines.length
      appendQuestionAndAnswer(allLines.slice(imageIndex + 1, nextImageIndex), messages)
    })
    return uniqueMessages(messages)
  }

  const turns = stepIndices
    .map(stepIndex => {
      const terminalIndex = allLines.findIndex((line, index) =>
        index > stepIndex && /^(Follow-ups|Viewing a shared thread|Search)$/i.test(line)
      )
      const endIndex = terminalIndex >= 0 ? terminalIndex : allLines.length
      return { stepIndex, endIndex, questionIndex: -1 }
    })

  for (const turn of turns) {
    const { stepIndex } = turn
    let questionIndex = -1

    for (let index = stepIndex - 1; index >= 0; index -= 1) {
      const line = cleanPerplexityMarkdownLine(allLines[index])
      if (line && !/^!\[[^\]]*\]\([^)]+\)/.test(line) && !isPerplexityUiLine(line)) {
        questionIndex = index
        break
      }
    }

    turn.questionIndex = questionIndex
  }

  const messages = []

  turns.forEach((turn, index) => {
    if (turn.questionIndex < 0) return

    const nextTurn = turns[index + 1]
    const answerEndIndex = nextTurn?.questionIndex >= 0 ? nextTurn.questionIndex : turn.endIndex

    const question = cleanPerplexityMarkdownLine(allLines[turn.questionIndex])
    const answer = allLines
      .slice(turn.stepIndex + 1, answerEndIndex)
      .map(cleanPerplexityMarkdownLine)
      .filter(line => line && !/^!\[[^\]]*\]\([^)]+\)/.test(line) && !isPerplexityUiLine(line))
      .join('\n')

    if (question) messages.push(`User: ${question}`)
    if (answer) messages.push(`Perplexity: ${answer}`)
  })

  return uniqueMessages(messages)
}

async function fetchPerplexityReaderMessages(url) {
  const readerUrl = `https://r.jina.ai/${url}`
  const response = await fetchWithTimeout(readerUrl, {
    headers: {
      Accept: 'text/plain',
      'User-Agent': 'Mozilla/5.0 (compatible; Prism/1.0)',
    },
  }, 30000)
  const text = await response.text().catch(() => '')
  const blockedBySecurity = isSecurityChallengeText(text)
  const messages = response.ok && !blockedBySecurity
    ? extractPerplexityMessagesFromText(text)
    : []

  return {
    messages,
    debug: {
      readerStatus: response.status,
      readerContentType: response.headers.get('content-type') || '',
      readerTextLength: text.length,
      readerSecurityChallenge: blockedBySecurity,
      readerMessageCount: messages.length,
    },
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

function getGrokUrlInfo(url) {
  try {
    const parsedUrl = new URL(url)
    const shareMatch = parsedUrl.pathname.match(/\/share\/([^/?#]+)/)

    return {
      path: parsedUrl.pathname,
      shareId: shareMatch?.[1] || '',
      prompt: parsedUrl.searchParams.get('q') || '',
      host: parsedUrl.hostname.replace(/^www\./, ''),
    }
  } catch {
    return { path: '', shareId: '', prompt: '', host: '' }
  }
}

function isXGrokShareUrl(url) {
  try {
    const parsedUrl = new URL(url)
    const host = parsedUrl.hostname.replace(/^www\./, '')
    return (host === 'x.com' || host === 'twitter.com') && /\/i\/grok\/share\//.test(parsedUrl.pathname)
  } catch {
    return /x\.com\/i\/grok\/share\//.test(url) || /twitter\.com\/i\/grok\/share\//.test(url)
  }
}

function extractXGrokShareMessagesFromPayload(payload) {
  const items = payload?.data?.grokShare?.items
  if (!Array.isArray(items)) return []

  return items
    .map(item => {
      if (!item || typeof item !== 'object') return ''
      const text = normalizeText(String(item.message || ''))
      if (!text) return ''
      const sender = String(item.sender || '').toLowerCase()
      const role = sender === 'user' ? 'User' : 'Grok'
      return `${role}: ${text}`
    })
    .filter(Boolean)
}

async function fetchXGrokShareWithBrowser(url) {
  const browser = await launchPuppeteerBrowser()

  try {
    const page = await browser.newPage()
    await page.setUserAgent(chatGptBrowserHeaders()['User-Agent'])

    let grokSharePayload = null
    let grokShareStatus = null
    let grokShareEndpoint = null

    page.on('response', async (response) => {
      const responseUrl = response.url()
      if (!responseUrl.includes('GrokShare')) return

      grokShareEndpoint = responseUrl.split('?')[0]
      grokShareStatus = response.status()

      try {
        grokSharePayload = await response.json()
      } catch {
        // Ignore malformed GrokShare payloads and keep trying fallbacks.
      }
    })

    const navigationError = await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 })
      .then(() => null)
      .catch(error => error)

    await page.waitForFunction(
      () => document.body?.innerText?.length > 100,
      { timeout: 20000 }
    ).catch(() => null)

    if (!grokSharePayload) {
      await new Promise(resolve => setTimeout(resolve, 2500))
    }

    let messages = uniqueMessages(extractXGrokShareMessagesFromPayload(grokSharePayload))
    let domFallback = null

    if (messages.length === 0) {
      domFallback = await page.evaluate(() => {
        const clean = text => String(text || '')
          .replace(/\bDon’t miss what’s happening\b/gi, '')
          .replace(/\bPeople on X are the first to know\b/gi, '')
          .replace(/\bLog in\b/gi, '')
          .replace(/\bSign up\b/gi, '')
          .replace(/\bGrok Conversation\b/gi, '')
          .replace(/\bSee new posts\b/gi, '')
          .replace(/\n{3,}/g, '\n\n')
          .trim()

        const columnText = clean(
          document.querySelector('[data-testid="primaryColumn"]')?.innerText
          || document.body?.innerText
          || ''
        )

        return {
          finalUrl: location.href,
          bodyLength: columnText.length,
          bodyPreview: columnText.slice(0, 300),
        }
      })

      if (domFallback.bodyLength > 80) {
        messages = [`User: ${domFallback.bodyPreview}`]
      }
    }

    return {
      messages,
      debug: {
        urlType: 'x-share',
        shareEndpoint: grokShareEndpoint,
        shareEndpointStatus: grokShareStatus,
        topLevelKeys: grokSharePayload && typeof grokSharePayload === 'object' ? Object.keys(grokSharePayload).slice(0, 12) : [],
        itemCount: Array.isArray(grokSharePayload?.data?.grokShare?.items) ? grokSharePayload.data.grokShare.items.length : 0,
        messageCount: messages.length,
        navigationTimeout: /timeout/i.test(navigationError?.message || ''),
        finalUrl: domFallback?.finalUrl || page.url(),
        usedDomFallback: Boolean(domFallback && messages.length > 0 && !grokSharePayload),
        domBodyLength: domFallback?.bodyLength || 0,
      },
    }
  } finally {
    await browser.close()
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

function fetchHtmlWithNodeHttps(url, headers = {}, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url)
    const request = https.get({
      protocol: parsedUrl.protocol,
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || undefined,
      path: `${parsedUrl.pathname}${parsedUrl.search}`,
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'identity',
        Connection: 'close',
        ...headers,
      },
      timeout: timeoutMs,
    }, (response) => {
      const { statusCode = 0, headers: responseHeaders } = response
      const location = responseHeaders.location

      if ([301, 302, 303, 307, 308].includes(statusCode) && location) {
        response.resume()
        const nextUrl = new URL(location, url).toString()
        fetchHtmlWithNodeHttps(nextUrl, headers, timeoutMs).then(resolve).catch(reject)
        return
      }

      let body = ''
      response.setEncoding('utf8')
      response.on('data', chunk => { body += chunk })
      response.on('end', () => {
        resolve({
          status: statusCode,
          contentType: responseHeaders['content-type'] || '',
          body,
          finalUrl: url,
        })
      })
    })

    request.on('timeout', () => {
      request.destroy()
      reject(new Error(`Meta AI request timed out after ${timeoutMs}ms`))
    })
    request.on('error', reject)
  })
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

function extractGrokMessagesFromJson(value) {
  const messages = extractMessagesFromJson(value, 'grok')
  if (messages.length > 0) return messages

  if (!value || typeof value !== 'object') return []

  if (Array.isArray(value)) {
    const directMessages = value
      .map(item => {
        if (!item || typeof item !== 'object') return ''
        const role = item.role || item.sender || item.author?.role || item.messageType || item.type
        const text = normalizeText(contentPartsToText(item.content || item.text || item.message || item.response || item.answer))
        return role && text ? `${roleLabel(role, 'grok')}: ${text}` : ''
      })
      .filter(Boolean)

    if (directMessages.length > 0) return directMessages

    for (const child of value) {
      const childMessages = extractGrokMessagesFromJson(child)
      if (childMessages.length > 0) return childMessages
    }
  }

  for (const child of Object.values(value)) {
    const childMessages = extractGrokMessagesFromJson(child)
    if (childMessages.length > 0) return childMessages
  }

  return []
}

async function fetchGrokShareJson(url) {
  const { shareId, prompt } = getGrokUrlInfo(url)

  if (!shareId) {
    return {
      messages: [],
      debug: {
        urlType: prompt ? 'prompt-link' : 'unsupported-grok-url',
        detail: prompt
          ? 'Grok prompt links prefill a new chat but do not contain a saved conversation. Use a public Grok share URL like https://grok.com/share/{id} or https://x.com/i/grok/share/{id}.'
          : 'Expected a public Grok share URL like https://grok.com/share/{id} or https://x.com/i/grok/share/{id}.',
      },
    }
  }

  if (isXGrokShareUrl(url)) {
    return fetchXGrokShareWithBrowser(url)
  }

  const headers = chatGptBrowserHeaders({
    Accept: 'application/json',
    Referer: url,
    Origin: 'https://grok.com',
  })
  let response = await fetchWithTimeout(`https://grok.com/rest/app-chat/share_links/${encodeURIComponent(shareId)}`, {
    headers,
  })
  if (!response.ok) {
    response = await fetchWithTimeout(`https://grok.com/rest/app-chat/share_links/${encodeURIComponent(shareId)}/`, {
      headers,
    })
  }
  const contentType = response.headers.get('content-type') || ''
  const data = await response.json().catch(() => null)
  const messages = response.ok && data ? extractGrokMessagesFromJson(data) : []

  return {
    messages,
    debug: {
      urlType: 'share',
      shareEndpointStatus: response.status,
      shareEndpointContentType: contentType,
      topLevelKeys: data && typeof data === 'object' ? Object.keys(data).slice(0, 12) : [],
      messageCount: messages.length,
    },
  }
}

function extractGrokMessagesFromHtml($) {
  const embeddedMessages = extractJsonObjectsFromHtml($, 'grok')
  if (embeddedMessages.length > 0) return embeddedMessages

  const selectors = [
    '[data-testid*="message"]',
    '[data-testid*="prompt"]',
    '[data-testid*="response"]',
    '[class*="message"]',
    '[class*="prompt"]',
    '[class*="response"]',
    '[class*="prose"]',
    '[role="article"]',
    'article',
  ].join(',')
  const messages = []
  const seen = new Set()

  $(selectors).each((i, el) => {
    const node = $(el)
    if (node.find(selectors).length > 0) return

    const hint = `${node.attr('data-testid') || ''} ${node.attr('aria-label') || ''} ${node.attr('class') || ''}`.toLowerCase()
    const text = normalizeText(node.text())
      .replace(/\bShare\b/gi, '')
      .replace(/\bSign in\b/gi, '')
      .replace(/\bNew chat\b/gi, '')
      .trim()
    if (!text || text.length < 2) return

    const role = hint.includes('user') || hint.includes('prompt') || hint.includes('human') ? 'User' : 'Grok'
    const key = `${role}:${text.slice(0, 500)}`
    if (!seen.has(key)) {
      seen.add(key)
      messages.push(`${role}: ${text}`)
    }
  })

  return uniqueMessages(messages)
}

function getDeepSeekUrlInfo(url) {
  try {
    const parsedUrl = new URL(url)
    const shareMatch = parsedUrl.pathname.match(/\/share\/([^/?#]+)/)
    return {
      shareId: shareMatch?.[1] || '',
      host: parsedUrl.hostname.replace(/^www\./, ''),
    }
  } catch {
    const shareMatch = String(url).match(/deepseek\.com\/share\/([^/?#]+)/i)
    return {
      shareId: shareMatch?.[1] || '',
      host: 'chat.deepseek.com',
    }
  }
}

function cleanDeepSeekMessageText(message) {
  const content = normalizeText(String(message?.content || ''))
  if (content) return content

  return normalizeText(String(message?.thinking_content || ''))
}

function extractDeepSeekMessagesFromShareJson(data) {
  const messages = Array.isArray(data?.data?.biz_data?.messages)
    ? data.data.biz_data.messages
    : []

  return uniqueMessages(messages.map((message) => {
    const role = String(message?.role || '').toUpperCase()
    const text = cleanDeepSeekMessageText(message)
    if (!text) return ''

    if (role === 'USER') return `User: ${text}`
    if (role === 'ASSISTANT') return `DeepSeek: ${text}`
    return ''
  }).filter(Boolean))
}

async function fetchDeepSeekShareContent(url) {
  const { shareId } = getDeepSeekUrlInfo(url)

  if (!shareId) {
    return {
      messages: [],
      debug: {
        urlType: 'unsupported-deepseek-url',
        detail: 'Expected a public DeepSeek share URL like https://chat.deepseek.com/share/{id}.',
      },
    }
  }

  const response = await fetchWithTimeout(
    `https://chat.deepseek.com/api/v0/share/content?share_id=${encodeURIComponent(shareId)}`,
    {
      headers: chatGptBrowserHeaders({
        Accept: 'application/json',
        Referer: url,
        Origin: 'https://chat.deepseek.com',
      }),
    },
  )
  const contentType = response.headers.get('content-type') || ''
  const data = await response.json().catch(() => null)
  const messages = data?.code === 0 ? extractDeepSeekMessagesFromShareJson(data) : []

  return {
    messages,
    debug: {
      urlType: 'share',
      shareId,
      shareEndpointStatus: response.status,
      shareEndpointContentType: contentType,
      apiCode: data?.code,
      apiMsg: data?.msg || '',
      messageCount: messages.length,
    },
  }
}

async function extractDeepSeekMessagesWithBrowser(url) {
  const browser = await launchPuppeteerBrowser()

  try {
    const page = await browser.newPage()
    await page.setUserAgent(chatGptBrowserHeaders()['User-Agent'])
    const navigationError = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 })
      .then(() => null)
      .catch(error => error)
    await page.waitForFunction(
      () => document.body?.innerText?.length > 100,
      { timeout: 20000 }
    ).catch(() => null)

    const result = await page.evaluate(() => {
      const clean = text => String(text || '')
        .split('\n')
        .map(line => line.trim())
        .filter(line => line && !/^(DeepSeek|New chat|Sign in|Log in|Sign up|Share|Copy|Regenerate|Thinking|Search|Settings|My profile|Get app)$/i.test(line))
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
      const attributeHint = node => {
        const parts = []
        let current = node
        let depth = 0

        while (current && depth < 5) {
          parts.push(
            current.tagName || '',
            current.id || '',
            current.getAttribute?.('data-testid') || '',
            current.getAttribute?.('data-test-id') || '',
            current.getAttribute?.('data-role') || '',
            current.getAttribute?.('role') || '',
            current.getAttribute?.('aria-label') || '',
            String(current.className || '')
          )
          current = current.parentElement
          depth += 1
        }

        return parts.join(' ').toLowerCase()
      }
      const roleFromNode = node => {
        const hint = attributeHint(node)
        if (/\b(user|human|prompt|question|query)\b/.test(hint)) return 'User'
        if (/\b(assistant|answer|response|markdown|prose|model|bot|ai)\b/.test(hint)) return 'DeepSeek'

        const rect = node.getBoundingClientRect()
        const center = rect.left + (rect.width / 2)
        const viewportMid = window.innerWidth / 2

        if (rect.width > 0 && center > viewportMid && rect.width < window.innerWidth * 0.85) return 'User'
        return ''
      }
      const normalizeCandidateRole = (candidate, index, candidates) => {
        if (candidate.role) return candidate.role

        const previousKnown = [...candidates.slice(0, index)].reverse().find(item => item.role)
        const nextKnown = candidates.slice(index + 1).find(item => item.role)
        if (previousKnown && nextKnown && previousKnown.role === nextKnown.role) {
          return previousKnown.role === 'User' ? 'DeepSeek' : 'User'
        }

        return index % 2 === 0 ? 'User' : 'DeepSeek'
      }

      const bodyText = document.body?.innerText || ''
      const pageUnavailable = /not found|not available|private|sign in to view|log in to view/i.test(bodyText)
      const selectors = [
        '[data-testid*="message"]',
        '[data-testid*="prompt"]',
        '[data-testid*="response"]',
        '[class*="message"]',
        '[class*="prompt"]',
        '[class*="question"]',
        '[class*="answer"]',
        '[class*="response"]',
        '[class*="markdown"]',
        '[class*="prose"]',
        '[class*="bubble"]',
        '[class*="content"]',
        '[role="article"]',
        'article',
      ].join(',')

      const nodes = [...document.querySelectorAll(selectors)]
        .filter(node => !node.closest('textarea, input, button, nav, header, footer'))
        .sort((a, b) => {
          const aRect = a.getBoundingClientRect()
          const bRect = b.getBoundingClientRect()
          return (aRect.top - bRect.top) || (aRect.left - bRect.left)
        })
      const seen = new Set()
      const candidates = []

      for (const node of nodes) {
        if ([...node.querySelectorAll(selectors)].some(child => child !== node)) continue
        const text = clean(node.innerText || node.textContent)
        if (!text || text.length < 2) continue
        if (/not found|not available|private|sign in to view|log in to view/i.test(text)) continue

        const rect = node.getBoundingClientRect()
        const role = roleFromNode(node)
        const key = text.toLowerCase().replace(/\s+/g, ' ').slice(0, 500)
        if (!seen.has(key)) {
          seen.add(key)
          candidates.push({
            role,
            text,
            top: rect.top,
            left: rect.left,
          })
        }
      }

      const withoutContainers = candidates.filter((candidate, index) => {
        const normalizedText = candidate.text.toLowerCase().replace(/\s+/g, ' ')
        if (normalizedText.length < 160) return true

        const containedTurnCount = candidates.filter((other, otherIndex) => {
          if (index === otherIndex || other.text.length < 40) return false
          return normalizedText.includes(other.text.toLowerCase().replace(/\s+/g, ' '))
        }).length

        return containedTurnCount < 2
      })
      const messages = withoutContainers
        .map((candidate, index) => `${normalizeCandidateRole(candidate, index, withoutContainers)}: ${candidate.text}`)

      return {
        finalUrl: location.href,
        title: document.title,
        pageUnavailable,
        bodyLength: document.body?.innerText?.length || 0,
        candidateNodeCount: nodes.length,
        ambiguousRoleCount: withoutContainers.filter(candidate => !candidate.role).length,
        messageCount: messages.length,
        messages,
      }
    })

    return {
      messages: uniqueMessages(result.messages || []),
      debug: {
        finalUrl: result.finalUrl,
        navigationTimeout: /timeout/i.test(navigationError?.message || ''),
        title: result.title,
        pageUnavailable: result.pageUnavailable,
        browserCandidateNodeCount: result.candidateNodeCount,
        browserAmbiguousRoleCount: result.ambiguousRoleCount,
        browserMessageCount: result.messageCount,
        browserBodyLength: result.bodyLength,
      },
    }
  } finally {
    await browser.close()
  }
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

  // Detect platform via exact hostname allowlists (not substring includes).
  const isClaude = isClaudeShareUrl(url)
  const isChatGPT = isChatGptShareUrl(url)
  const isGemini = isGeminiShareUrl(url)
  const isMeta = isMetaShareUrl(url)
  const isPerplexity = isPerplexityShareUrl(url)
  const isGrok = isGrokShareUrl(url)
  const isDeepSeek = isDeepSeekShareUrl(url)

  if (!isClaude && !isChatGPT && !isGemini && !isMeta && !isPerplexity && !isGrok && !isDeepSeek) {
    return res.status(400).json({ error: 'Only Claude.ai, ChatGPT, Gemini, Meta AI, Perplexity, Grok, and DeepSeek share links are supported right now.' })
  }

  let _authResult
  try {
    _authResult = await enforceGuestRequestLimits(req, res)
  } catch (error) {
    if (handleGuestLimitError(res, error)) return
    return sendError(res, error)
  }

  attachCaptchaSessionHeader(res, _authResult?.captchaSession)

  const _distinctId = resolveDistinctId(req, _authResult?.user, _authResult?.fingerprintHash)
  const _sessionId = resolveSessionId(req)
  const _platform = isChatGPT ? 'chatgpt' : isClaude ? 'claude' : isGemini ? 'gemini' : isMeta ? 'meta' : isPerplexity ? 'perplexity' : isGrok ? 'grok' : isDeepSeek ? 'deepseek' : 'unknown'

  async function captureImport(messages) {
    if (_distinctId) {
      const posthog = createPostHogClient()
      posthog.capture({
        distinctId: _distinctId,
        event: 'transcript_imported',
        properties: {
          platform: _platform,
          message_count: messages.length,
          ...(_sessionId ? { $session_id: _sessionId } : {}),
        },
      })
      await posthog.shutdown()
    }
  }

  try {
    let debug = {}

    if (isChatGPT) {
      const { messages: shareMessages, debug: shareDebug } = await fetchChatGptShareJson(url)
      debug = { ...debug, chatgptShare: shareDebug }
      if (shareMessages.length > 0) {
        await captureImport(shareMessages)
        return res.status(200).json({ transcript: transcriptFromMessages(shareMessages) })
      }
    }

    if (isClaude) {
      const { messages: snapshotMessages, debug: snapshotDebug } = await fetchClaudeSnapshotJson(url)
      debug = { ...debug, claudeSnapshot: snapshotDebug }
      if (snapshotMessages.length > 0) {
        await captureImport(snapshotMessages)
        return res.status(200).json({ transcript: transcriptFromMessages(snapshotMessages) })
      }
    }

    if (isGrok) {
      const { messages: shareMessages, debug: shareDebug } = await fetchGrokShareJson(url)
      debug = { ...debug, grokShare: shareDebug }
      if (shareMessages.length > 0) {
        await captureImport(shareMessages)
        return res.status(200).json({ transcript: transcriptFromMessages(shareMessages) })
      }

      if (isXGrokShareUrl(url)) {
        return res.status(400).json({
          error: 'Could not extract messages from this X.com Grok share link. The conversation may be private or unavailable. Try pasting the transcript directly instead.',
          debug,
        })
      }

      if (shareDebug.detail) {
        return res.status(400).json({
          error: shareDebug.detail,
          debug,
        })
      }
    }

    if (isMeta) {
      const { messages: snapshotMessages, debug: snapshotDebug } = await fetchMetaShareSnapshot(url)
      debug = { ...debug, metaShare: snapshotDebug }
      if (snapshotMessages.length > 0) {
        await captureImport(snapshotMessages)
        return res.status(200).json({ transcript: transcriptFromMessages(snapshotMessages) })
      }

      let browserMessages = []
      let browserDebug = null
      try {
        const browserResult = await extractMetaMessagesWithBrowser(url)
        browserMessages = browserResult.messages
        browserDebug = browserResult.debug
      } catch (browserError) {
        browserDebug = {
          browserLaunchFailed: true,
          browserError: browserError?.message || String(browserError),
        }
      }

      debug = { ...debug, metaBrowserExtraction: browserDebug }
      if (browserMessages.length > 0) {
        await captureImport(browserMessages)
        return res.status(200).json({ transcript: transcriptFromMessages(browserMessages) })
      }

      const snapshotPresent = snapshotDebug?.hasConversationSnapshot || browserDebug?.hasConversationSnapshot
      const snapshotPopulated = snapshotDebug?.snapshotPopulated || browserDebug?.snapshotPopulated
      const error = snapshotPresent && !snapshotPopulated
        ? 'Meta AI returned an empty share snapshot for this link. The conversation may be private, deleted, or no longer shared. Try pasting the transcript directly instead.'
        : 'Could not extract messages from this Meta AI link. The conversation may be private, deleted, or unavailable. Try pasting the transcript directly instead.'

      return res.status(400).json({
        error,
        debug,
      })
    }

    if (isPerplexity) {
      const { messages: readerMessages, debug: readerDebug } = await fetchPerplexityReaderMessages(url)
      if (readerMessages.length > 0 && !isPerplexityCookiePolicyText(readerMessages.join('\n\n'))) {
        await captureImport(readerMessages)
        return res.status(200).json({ transcript: transcriptFromMessages(readerMessages) })
      }

      const { messages: browserMessages, debug: browserDebug } = await extractPerplexityMessagesWithBrowser(url)
      if (browserMessages.length > 0 && !isPerplexityCookiePolicyText(browserMessages.join('\n\n'))) {
        await captureImport(browserMessages)
        return res.status(200).json({ transcript: transcriptFromMessages(browserMessages) })
      }

      const blockedBySecurity = readerDebug.readerSecurityChallenge || browserDebug.securityChallenge
      return res.status(400).json({
        error: blockedBySecurity
          ? 'Perplexity blocked this link with a CAPTCHA/security verification page, so Prism could not import it automatically. Open the link in your browser and paste or upload the transcript instead.'
          : 'Could not extract messages from this Perplexity link. The conversation may be private, deleted, or unavailable. Try pasting the transcript directly instead.',
        debug: {
          perplexityReaderExtraction: readerDebug,
          perplexityBrowserExtraction: browserDebug,
        },
      })
    }

    if (isDeepSeek) {
      const { messages: shareMessages, debug: shareDebug } = await fetchDeepSeekShareContent(url)
      if (shareDebug.detail) {
        return res.status(400).json({
          error: shareDebug.detail,
          debug: { deepseekShare: shareDebug },
        })
      }
      if (shareMessages.length > 0) {
        await captureImport(shareMessages)
        return res.status(200).json({ transcript: transcriptFromMessages(shareMessages) })
      }

      let browserMessages = []
      let browserDebug = null
      try {
        const browserResult = await extractDeepSeekMessagesWithBrowser(url)
        browserMessages = browserResult.messages
        browserDebug = browserResult.debug
      } catch (browserError) {
        browserDebug = {
          browserLaunchFailed: true,
          browserError: browserError?.message || String(browserError),
        }
      }

      if (browserMessages.length > 0) {
        await captureImport(browserMessages)
        return res.status(200).json({ transcript: transcriptFromMessages(browserMessages) })
      }

      return res.status(400).json({
        error: 'Could not extract messages from this DeepSeek link. The conversation may be private, deleted, or unavailable. Try pasting the transcript directly instead.',
        debug: { deepseekShare: shareDebug, deepseekBrowserExtraction: browserDebug },
      })
    }

    if (isGemini) {
      const { fetchGeminiConversation: fetchGemini } = await import('./geminiFetch.js')
      const { messages, debug: geminiDebug } = await fetchGemini(url)
      debug = { ...debug, ...geminiDebug }

      if (messages.length > 0) {
        await captureImport(messages)
        return res.status(200).json({ transcript: transcriptFromMessages(messages) })
      }

      return res.status(400).json({
        error: 'Could not extract messages from this Gemini link. The conversation may be private, deleted, or unavailable. Try opening the link and pasting the transcript directly.',
        debug,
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

    if (isGrok) {
      messages = extractGrokMessagesFromHtml($)
      debug.grokPageExtraction = {
        finalUrl: response.url,
        scriptCount: $('script').length,
        candidateNodeCount: $('[data-testid*="message"], [data-testid*="prompt"], [data-testid*="response"], [class*="message"], [class*="prompt"], [class*="response"], [class*="prose"], [role="article"], article').length,
        messageCount: messages.length,
      }
    }

    if (messages.length === 0) {
      return res.status(400).json({
        error: 'Could not extract messages from this link. The conversation may be private or the format has changed. Try pasting the transcript directly instead.',
        debug,
      })
    }

    const transcript = transcriptFromMessages(messages)
    await captureImport(messages)
    return res.status(200).json({ transcript })

  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch conversation: ' + err.message })
  }
}
