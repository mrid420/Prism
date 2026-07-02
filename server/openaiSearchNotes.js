import { readJsonBody } from '../lib/api/localApi.js'
import { searchNotes } from './openai/searchNotes.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const body = req.body && typeof req.body === 'object' ? req.body : await readJsonBody(req)
  const question = typeof body?.question === 'string' ? body.question : ''
  const notes = Array.isArray(body?.notes) ? body.notes : []

  try {
    const result = await searchNotes(question, notes)
    return res.status(200).json(result)
  } catch (error) {
    const statusCode = error.message?.includes('Enter a question') ||
      error.message?.includes('do not have any saved notes')
      ? 400
      : 500
    return res.status(statusCode).json({ error: error.message || 'Search request failed.' })
  }
}
