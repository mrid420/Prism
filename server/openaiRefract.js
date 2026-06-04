import { readJsonBody } from '../api/lib/localApi.js'
import { refract } from './openai/refract.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const body = req.body && typeof req.body === 'object' ? req.body : await readJsonBody(req)
  const transcript = typeof body?.transcript === 'string' ? body.transcript : ''
  const detailLevel = body?.detailLevel ?? 50
  const splitOptions = body?.splitOptions && typeof body.splitOptions === 'object'
    ? body.splitOptions
    : {}

  try {
    const notes = await refract(transcript, detailLevel, splitOptions)
    return res.status(200).json({ notes })
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Refract request failed.' })
  }
}
