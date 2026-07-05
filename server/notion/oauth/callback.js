import {
  exchangeNotionCode,
  getAppOrigin,
  parseOAuthState,
  saveNotionIntegration,
} from '../../../lib/api/notion.js'
import { createPostHogClient } from '../../../lib/api/posthog.js'

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const code = req.query?.code
  const state = req.query?.state
  const oauthError = req.query?.error

  let returnOrigin = getAppOrigin()

  try {
    if (oauthError) {
      const redirectUrl = new URL(returnOrigin)
      redirectUrl.searchParams.set('notion', 'error')
      redirectUrl.searchParams.set('notion_message', String(oauthError))
      res.writeHead(302, { Location: redirectUrl.toString() })
      return res.end()
    }

    if (!code || !state) {
      const error = new Error('Missing Notion OAuth response.')
      error.statusCode = 400
      throw error
    }

    const parsedState = parseOAuthState(String(state))
    returnOrigin = parsedState.returnOrigin || returnOrigin

    const tokenPayload = await exchangeNotionCode(String(code))
    await saveNotionIntegration(parsedState.userId, tokenPayload)

    if (parsedState.userId) {
      const posthog = createPostHogClient()
      posthog.capture({ distinctId: parsedState.userId, event: 'notion_connected' })
      await posthog.shutdown()
    }

    const redirectUrl = new URL(returnOrigin)
    redirectUrl.searchParams.set('notion', 'connected')
    res.writeHead(302, { Location: redirectUrl.toString() })
    res.end()
  } catch (error) {
    const redirectUrl = new URL(returnOrigin)
    redirectUrl.searchParams.set('notion', 'error')
    redirectUrl.searchParams.set('notion_message', error.message || 'Could not connect Notion.')
    res.writeHead(302, { Location: redirectUrl.toString() })
    res.end()
  }
}
