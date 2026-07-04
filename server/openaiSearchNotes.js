import { readJsonBody } from '../lib/api/localApi.js'
import {
  enforceGuestRequestLimits,
  handleGuestLimitError,
  sendError,
} from '../lib/api/guestRequest.js'
import {
  enforceUserSearch,
  handlePlanLimitError,
} from '../lib/api/planLimits.js'
import { searchNotes } from './openai/searchNotes.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const body = req.body && typeof req.body === 'object' ? req.body : await readJsonBody(req)
  const question = typeof body?.question === 'string' ? body.question : ''
  const notes = Array.isArray(body?.notes) ? body.notes : []

  let planUsage = null

  try {
    const guestResult = await enforceGuestRequestLimits(req, res, { consumeSplit: false })

    if (guestResult.user) {
      const searchResult = await enforceUserSearch(guestResult.user)
      planUsage = searchResult.usage
    }
  } catch (error) {
    if (handleGuestLimitError(res, error)) return
    if (handlePlanLimitError(res, error)) return
    return sendError(res, error)
  }

  try {
    const result = await searchNotes(question, notes)
    return res.status(200).json({
      ...result,
      ...(planUsage ? { planUsage } : {}),
    })
  } catch (error) {
    if (handlePlanLimitError(res, error)) return
    const statusCode = error.message?.includes('Enter a question') ||
      error.message?.includes('do not have any saved notes')
      ? 400
      : 500
    return res.status(statusCode).json({ error: error.message || 'Search request failed.' })
  }
}
