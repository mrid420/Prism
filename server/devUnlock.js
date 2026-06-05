import { readJsonBody } from '../api/lib/localApi.js'
import { buildGateCookie, gateToken } from '../api/lib/siteGate.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const expected = process.env.DEV_SITE_PASSWORD?.trim()
  if (!expected) {
    return res.status(503).json({ error: 'Site gate is not configured.' })
  }

  const body = req.body && typeof req.body === 'object' ? req.body : await readJsonBody(req)
  const password = typeof body?.password === 'string' ? body.password : ''

  if (password !== expected) {
    return res.status(401).json({ error: 'Incorrect password.' })
  }

  const token = await gateToken(expected)
  res.setHeader('Set-Cookie', buildGateCookie(token))
  return res.status(200).json({ ok: true })
}
