import {
  exchangeGoogleDocsCode,
  getAppOrigin,
  parseGoogleDocsOAuthState,
  saveGoogleDocsIntegration,
} from '../../../lib/api/googleDocs.js'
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
      redirectUrl.searchParams.set('google_docs', 'error')
      redirectUrl.searchParams.set('google_docs_message', String(oauthError))
      res.writeHead(302, { Location: redirectUrl.toString() })
      return res.end()
    }

    if (!code || !state) {
      const error = new Error('Missing Google OAuth response.')
      error.statusCode = 400
      throw error
    }

    const parsedState = parseGoogleDocsOAuthState(String(state))
    returnOrigin = parsedState.returnOrigin || returnOrigin

    const tokenPayload = await exchangeGoogleDocsCode(String(code))
    await saveGoogleDocsIntegration(parsedState.userId, tokenPayload)

    if (parsedState.userId) {
      const posthog = createPostHogClient()
      posthog.capture({ distinctId: parsedState.userId, event: 'google_docs_connected' })
      await posthog.shutdown()
    }

    const redirectUrl = new URL(returnOrigin)
    redirectUrl.searchParams.set('google_docs', 'connected')
    res.writeHead(302, { Location: redirectUrl.toString() })
    res.end()
  } catch (error) {
    const redirectUrl = new URL(returnOrigin)
    redirectUrl.searchParams.set('google_docs', 'error')
    redirectUrl.searchParams.set('google_docs_message', error.message || 'Could not connect Google Docs.')
    res.writeHead(302, { Location: redirectUrl.toString() })
    res.end()
  }
}
