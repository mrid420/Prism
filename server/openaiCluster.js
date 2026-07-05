import { requireAuthUser, sendError } from '../lib/api/auth.js'
import { readJsonBody } from '../lib/api/localApi.js'
import {
  enforceUserClusterCount,
  handlePlanLimitError,
} from '../lib/api/planLimits.js'
import { assignNewNotesWithAI, clusterAllNotes } from './openai/cluster.js'
import { createPostHogClient, resolveSessionId } from '../lib/api/posthog.js'

function activeStoredClusters(storedClusters) {
  return (storedClusters ?? []).filter(cluster => !cluster?.deleted_at)
}

function projectAssignNewClusterCount(storedClusters, result, newNotes) {
  const activeStored = activeStoredClusters(storedClusters)
  const existingIds = new Set(activeStored.map(cluster => String(cluster.id)))
  const newClusterAdds = (result?.newClusters ?? []).filter(
    cluster => !existingIds.has(String(cluster.id ?? '')),
  ).length

  const assignedIds = new Set([
    ...(result?.assignments ?? []).map(assignment => String(assignment.noteId)),
    ...(result?.newClusters ?? []).flatMap(cluster =>
      (cluster.noteIds ?? []).map(noteId => String(noteId)),
    ),
  ])

  const unassignedNewNotes = (newNotes ?? []).filter(
    note => !assignedIds.has(String(note.id)),
  )
  const mayAddOther = unassignedNewNotes.length > 0 && !existingIds.has('cluster-other')

  return activeStored.length + newClusterAdds + (mayAddOther ? 1 : 0)
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const body = req.body && typeof req.body === 'object' ? req.body : await readJsonBody(req)
  const operation = typeof body?.operation === 'string' ? body.operation : ''
  const notes = Array.isArray(body?.notes) ? body.notes : []

  try {
    const user = await requireAuthUser(req)

    if (operation === 'clusterAll') {
      const clusters = await clusterAllNotes(notes)
      await enforceUserClusterCount(user, clusters.length)
      const posthog = createPostHogClient()
      const sessionId = resolveSessionId(req)
      posthog.capture({
        distinctId: user.id,
        event: 'notes_clustered',
        properties: {
          operation: 'clusterAll',
          note_count: notes.length,
          cluster_count: clusters.length,
          ...(sessionId ? { $session_id: sessionId } : {}),
        },
      })
      await posthog.shutdown()
      return res.status(200).json({ clusters })
    }

    if (operation === 'assignNew') {
      const storedClusters = Array.isArray(body?.storedClusters) ? body.storedClusters : []
      const newNotes = Array.isArray(body?.newNotes) ? body.newNotes : []
      const result = await assignNewNotesWithAI(storedClusters, notes, newNotes)
      const projectedCount = projectAssignNewClusterCount(storedClusters, result, newNotes)
      await enforceUserClusterCount(user, projectedCount)
      const posthog = createPostHogClient()
      const sessionId = resolveSessionId(req)
      posthog.capture({
        distinctId: user.id,
        event: 'notes_clustered',
        properties: {
          operation: 'assignNew',
          new_note_count: newNotes.length,
          projected_cluster_count: projectedCount,
          ...(sessionId ? { $session_id: sessionId } : {}),
        },
      })
      await posthog.shutdown()
      return res.status(200).json(result)
    }

    return res.status(400).json({ error: 'Invalid cluster operation.' })
  } catch (error) {
    if (handlePlanLimitError(res, error)) return
    return sendError(res, error, 'Cluster request failed.')
  }
}
