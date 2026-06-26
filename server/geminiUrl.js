export function isGeminiShareUrl(url) {
  const normalized = String(url || '').trim().toLowerCase()
  try {
    const host = new URL(normalized).host.toLowerCase()
    return (
      host.includes('gemini.google.com') ||
      host.includes('share.gemini.google') ||
      host.endsWith('.gemini.google') ||
      normalized.includes('g.co/gemini')
    )
  } catch {
    return (
      normalized.includes('gemini.google.com') ||
      normalized.includes('share.gemini.google') ||
      normalized.includes('g.co/gemini')
    )
  }
}
