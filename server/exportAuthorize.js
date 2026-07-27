import { requireAuthUser, sendError } from '../lib/api/auth.js'
import {
  buildAuthenticatedUsageSnapshot,
  enforceUserExport,
  getAccountUsageSnapshot,
  handlePlanLimitError,
} from '../lib/api/planLimits.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    const user = await requireAuthUser(req)
    await enforceUserExport(user)
    const snapshot = await getAccountUsageSnapshot(user)
    return res.status(200).json({
      allowed: true,
      planUsage: buildAuthenticatedUsageSnapshot(snapshot),
    })
  } catch (error) {
    if (handlePlanLimitError(res, error)) return
    return sendError(res, error)
  }
}
