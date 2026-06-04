import { readJsonBody } from '../api/lib/localApi.js'
import { assignNewNotesWithAI, clusterAllNotes } from './openai/cluster.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const body = req.body && typeof req.body === 'object' ? req.body : await readJsonBody(req)
  const operation = typeof body?.operation === 'string' ? body.operation : ''
  const notes = Array.isArray(body?.notes) ? body.notes : []

  try {
    if (operation === 'clusterAll') {
      const clusters = await clusterAllNotes(notes)
      return res.status(200).json({ clusters })
    }

    if (operation === 'assignNew') {
      const storedClusters = Array.isArray(body?.storedClusters) ? body.storedClusters : []
      const newNotes = Array.isArray(body?.newNotes) ? body.newNotes : []
      const result = await assignNewNotesWithAI(storedClusters, notes, newNotes)
      return res.status(200).json(result)
    }

    return res.status(400).json({ error: 'Invalid cluster operation.' })
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Cluster request failed.' })
  }
}
