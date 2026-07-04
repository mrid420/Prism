/**
 * Strict share-link host checks. Prefer exact hostname matches over substring
 * includes() so attacker.com/claude.ai and claude.ai.evil.com are rejected.
 */

function parseShareUrl(url) {
  const raw = String(url || '').trim()
  if (!raw) return null

  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '')
    if (!hostname) return null
    return { parsed, hostname, pathname: parsed.pathname || '/' }
  } catch {
    return null
  }
}

function hostEqualsOrSubdomain(hostname, allowedHost) {
  const allowed = String(allowedHost).toLowerCase()
  return hostname === allowed || hostname.endsWith(`.${allowed}`)
}

function hostMatchesAny(hostname, allowedHosts) {
  return allowedHosts.some(host => hostEqualsOrSubdomain(hostname, host))
}

const CLAUDE_HOSTS = ['claude.ai']
const CHATGPT_HOSTS = ['chatgpt.com', 'chat.openai.com']
const META_HOSTS = ['meta.ai', 'artifacts.meta.ai']
const PERPLEXITY_HOSTS = ['perplexity.ai', 'pplx.ai']
const GROK_HOSTS = ['grok.com', 'x.ai']
const DEEPSEEK_HOSTS = ['deepseek.com']
const GEMINI_HOSTS = ['gemini.google.com', 'share.gemini.google']
const X_GROK_HOSTS = ['x.com', 'twitter.com']

export function isClaudeShareUrl(url) {
  const parsed = parseShareUrl(url)
  return Boolean(parsed && hostMatchesAny(parsed.hostname, CLAUDE_HOSTS))
}

export function isChatGptShareUrl(url) {
  const parsed = parseShareUrl(url)
  return Boolean(parsed && hostMatchesAny(parsed.hostname, CHATGPT_HOSTS))
}

export function isMetaShareUrl(url) {
  const parsed = parseShareUrl(url)
  return Boolean(parsed && hostMatchesAny(parsed.hostname, META_HOSTS))
}

export function isPerplexityShareUrl(url) {
  const parsed = parseShareUrl(url)
  return Boolean(parsed && hostMatchesAny(parsed.hostname, PERPLEXITY_HOSTS))
}

export function isGrokShareUrl(url) {
  const parsed = parseShareUrl(url)
  if (!parsed) return false

  if (hostMatchesAny(parsed.hostname, GROK_HOSTS)) return true

  if (hostMatchesAny(parsed.hostname, X_GROK_HOSTS)) {
    return /\/i\/grok(\/|$)/.test(parsed.pathname)
  }

  return false
}

export function isDeepSeekShareUrl(url) {
  const parsed = parseShareUrl(url)
  return Boolean(parsed && hostMatchesAny(parsed.hostname, DEEPSEEK_HOSTS))
}

export function isGeminiShareUrl(url) {
  const parsed = parseShareUrl(url)
  if (!parsed) return false

  if (hostMatchesAny(parsed.hostname, GEMINI_HOSTS)) return true
  if (parsed.hostname.endsWith('.gemini.google')) return true

  if (parsed.hostname === 'g.co' || parsed.hostname === 'www.g.co') {
    return parsed.pathname === '/gemini' || parsed.pathname.startsWith('/gemini/')
  }

  return false
}

export function isSupportedShareUrl(url) {
  return (
    isClaudeShareUrl(url) ||
    isChatGptShareUrl(url) ||
    isGeminiShareUrl(url) ||
    isMetaShareUrl(url) ||
    isPerplexityShareUrl(url) ||
    isGrokShareUrl(url) ||
    isDeepSeekShareUrl(url)
  )
}
