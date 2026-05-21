import * as cheerio from 'cheerio'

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

  if (!isClaude && !isChatGPT) {
    return res.status(400).json({ error: 'Only Claude.ai and ChatGPT share links are supported right now.' })
  }

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Prism/1.0)'
      }
    })

    if (!response.ok) {
      return res.status(400).json({ error: 'Could not fetch the conversation. Make sure the link is public.' })
    }

    const html = await response.text()
    const $ = cheerio.load(html)
    let messages = []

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
      }
    }

    if (isChatGPT) {
      // ChatGPT share page structure
      $('[data-message-author-role]').each((i, el) => {
        const role = $(el).attr('data-message-author-role') === 'user' ? 'User' : 'ChatGPT'
        const text = $(el).text().trim()
        if (text) messages.push(`${role}: ${text}`)
      })

      // Fallback
      if (messages.length === 0) {
        $('div[class*="markdown"], div[class*="message"]').each((i, el) => {
          const text = $(el).text().trim()
          if (text && text.length > 20) messages.push(text)
        })
      }
    }

    if (messages.length === 0) {
      return res.status(400).json({
        error: 'Could not extract messages from this link. The conversation may be private or the format has changed. Try pasting the transcript directly instead.'
      })
    }

    const transcript = messages.join('\n\n')
    return res.status(200).json({ transcript })

  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch conversation: ' + err.message })
  }
}
