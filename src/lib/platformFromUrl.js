export function isUrl(str) {
  try {
    const url = new URL(str.trim())
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

export function getHostFromUrl(value) {
  try {
    return new URL(String(value).trim()).host.toLowerCase()
  } catch {
    return ""
  }
}

export function getUrlHost(value) {
  try {
    return new URL(value.trim()).host
  } catch {
    return "Chat link"
  }
}

export function platformFromUrl(url) {
  const host = getHostFromUrl(url)
  const normalized = String(url).trim().toLowerCase()
  if (host.includes("claude.ai")) return "claude"
  if (host.includes("chatgpt.com") || host.includes("chat.openai.com")) return "chatgpt"
  if (host.includes("grok.com") || host.includes("x.ai") || host.includes("x.com")) return "grok"
  if (host.includes("perplexity.ai") || host.includes("pplx.ai")) return "perplexity"
  if (host.includes("kimi.com") || host.includes("kimi.moonshot.cn") || host.includes("moonshot.cn")) return "kimi"
  if (
    host.includes("gemini.google.com") ||
    host.includes("share.gemini.google") ||
    host.endsWith(".gemini.google") ||
    normalized.includes("g.co/gemini")
  ) return "gemini"
  if (host.includes("meta.ai") || normalized.includes("artifacts.meta.ai")) return "meta"
  if (host.includes("deepseek.com")) return "deepseek"
  return null
}
