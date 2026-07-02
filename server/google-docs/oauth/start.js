import { requireAuthUser, sendError } from '../../../lib/api/auth.js'
import {
  buildGoogleDocsAuthorizeUrl,
  createGoogleDocsOAuthState,
  getAppOrigin,
} from '../../../lib/api/googleDocs.js'

function getRequestOrigin(req) {
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host
  const protocol = req.headers?.['x-forwarded-proto'] || 'http'
  if (host) return `${protocol}://${host}`
  return getAppOrigin()
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const user = await requireAuthUser(req)
    const returnOrigin = getRequestOrigin(req)
    const state = createGoogleDocsOAuthState(user.id, returnOrigin)
    const url = buildGoogleDocsAuthorizeUrl(state)

    const accept = String(req.headers?.accept || '')
    if (accept.includes('application/json') || req.query?.format === 'json') {
      return res.status(200).json({ url })
    }

    res.writeHead(302, { Location: url })
    res.end()
  } catch (error) {
    sendError(res, error)
  }
}
