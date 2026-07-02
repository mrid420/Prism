import { normalizeNotesForSearch } from './searchNotes'
import { buildPrismApiHeaders } from './apiHeaders.js'
import { postOpenAICluster } from './openaiApi.js'

function countDistinctChats(notes) {
  const ids = new Set(
    notes.map(note => note.conversationId).filter(Boolean)
  )
  return ids.size
}

function nowIso() {
  return new Date().toISOString()
}

function noteSortTime(note) {
  if (!note?.createdAt) return 0
  const time = new Date(note.createdAt).getTime()
  return Number.isNaN(time) ? 0 : time
}

function compareNotesNewestFirst(a, b) {
  const timeDiff = noteSortTime(b) - noteSortTime(a)
  if (timeDiff !== 0) return timeDiff
  return String(b.id).localeCompare(String(a.id))
}

function sortClusterNotesNewestFirst(notes) {
  return [...notes].sort(compareNotesNewestFirst)
}

function inferClusterTimestamps(cluster, clusterNotes) {
  const noteTimes = clusterNotes
    .map(note => note.createdAt)
    .filter(Boolean)
    .map(value => new Date(value).getTime())
    .filter(time => !Number.isNaN(time))

  return {
    createdAt: cluster.createdAt ?? (noteTimes.length ? new Date(Math.min(...noteTimes)).toISOString() : null),
    updatedAt: cluster.updatedAt ?? (noteTimes.length ? new Date(Math.max(...noteTimes)).toISOString() : null),
  }
}

function buildSingleCluster(notes, title) {
  const timestamp = nowIso()
  const orderedNotes = sortClusterNotesNewestFirst(notes)
  return {
    id: 'cluster-0',
    title,
    notes: orderedNotes,
    noteCount: orderedNotes.length,
    chatCount: countDistinctChats(orderedNotes),
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}

function buildClusterView(cluster, clusterNotes, index) {
  const orderedNotes = sortClusterNotesNewestFirst(clusterNotes)
  const timestamps = inferClusterTimestamps(cluster, orderedNotes)

  return {
    id: cluster.id ?? `cluster-${index}`,
    title: cluster.title?.trim() || 'Untitled cluster',
    notes: orderedNotes,
    noteCount: orderedNotes.length,
    chatCount: countDistinctChats(orderedNotes),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
    starred: cluster.starred ?? false,
    deleted_at: cluster.deleted_at ?? null,
  }
}

function collectAssignedNoteIds(storedClusters) {
  const ids = new Set()
  for (const cluster of storedClusters) {
    for (const id of cluster.noteIds ?? []) {
      ids.add(String(id))
    }
  }
  return ids
}

function cloneStoredClusters(storedClusters) {
  return storedClusters.map(cluster => ({
    id: cluster.id,
    title: cluster.title,
    noteIds: [...(cluster.noteIds ?? [])],
    createdAt: cluster.createdAt ?? null,
    updatedAt: cluster.updatedAt ?? null,
    starred: cluster.starred ?? false,
    deleted_at: cluster.deleted_at ?? null,
  }))
}

function dedupeNoteIds(noteIds) {
  const seen = new Set()
  return noteIds.filter(id => {
    const normalized = String(id)
    if (seen.has(normalized)) return false
    seen.add(normalized)
    return true
  })
}

function appendNotesToSingleCluster(storedClusters, newNotes) {
  const stored = cloneStoredClusters(storedClusters)
  const cluster = stored[0]
  const timestamp = nowIso()
  cluster.noteIds = dedupeNoteIds([
    ...newNotes.map(note => String(note.id)),
    ...cluster.noteIds,
  ])
  if (!cluster.createdAt) cluster.createdAt = timestamp
  cluster.updatedAt = timestamp
  return stored
}

function mergeNewNoteAssignments(storedClusters, assignments, newClusters, newNoteIds) {
  const merged = cloneStoredClusters(storedClusters)
  const clusterById = new Map(merged.map(cluster => [cluster.id, cluster]))
  const assigned = new Set()
  const touchedClusterIds = new Set()

  for (const assignment of assignments) {
    const noteId = String(assignment.noteId)
    if (!newNoteIds.has(noteId)) continue

    const cluster = clusterById.get(assignment.clusterId)
    if (!cluster) continue

    if (!cluster.noteIds.includes(noteId)) {
      cluster.noteIds.unshift(noteId)
      touchedClusterIds.add(cluster.id)
    }
    assigned.add(noteId)
  }

  for (const cluster of newClusters) {
    const noteIds = dedupeNoteIds(
      (cluster.noteIds ?? [])
        .map(String)
        .filter(id => newNoteIds.has(id))
    )
    if (noteIds.length === 0) continue

    let id = cluster.id
    if (!id || clusterById.has(id)) {
      id = `cluster-${Date.now()}-${merged.length}`
    }

    const timestamp = nowIso()
    const entry = {
      id,
      title: cluster.title?.trim() || 'Untitled cluster',
      noteIds,
      createdAt: timestamp,
      updatedAt: timestamp,
    }
    merged.push(entry)
    clusterById.set(id, entry)
    noteIds.forEach(noteId => assigned.add(noteId))
  }

  const unassigned = [...newNoteIds].filter(noteId => !assigned.has(noteId))
  if (unassigned.length > 0) {
    const other = clusterById.get('cluster-other')
    if (other) {
      other.noteIds = dedupeNoteIds([...unassigned, ...other.noteIds])
      touchedClusterIds.add(other.id)
    } else {
      const timestamp = nowIso()
      merged.push({
        id: 'cluster-other',
        title: 'Other',
        noteIds: unassigned,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
    }
  }

  const timestamp = nowIso()
  for (const clusterId of touchedClusterIds) {
    const cluster = clusterById.get(clusterId)
    if (!cluster) continue
    if (!cluster.createdAt) cluster.createdAt = timestamp
    cluster.updatedAt = timestamp
  }

  return merged
}

function enrichClusters(rawClusters, notes) {
  const noteById = new Map(notes.map(note => [String(note.id), note]))
  const assigned = new Set()

  const clusters = rawClusters
    .map((cluster, index) => {
      const clusterNotes = (cluster.noteIds ?? [])
        .map(id => noteById.get(String(id)))
        .filter(Boolean)

      clusterNotes.forEach(note => assigned.add(String(note.id)))

      return buildClusterView(cluster, clusterNotes, index)
    })
    .filter(cluster => cluster.noteCount > 0)

  const orphans = notes.filter(note => !assigned.has(String(note.id)))
  if (orphans.length > 0) {
    const orderedOrphans = sortClusterNotesNewestFirst(orphans)
    const timestamp = nowIso()
    clusters.push({
      id: 'cluster-other',
      title: 'Other',
      notes: orderedOrphans,
      noteCount: orderedOrphans.length,
      chatCount: countDistinctChats(orderedOrphans),
      createdAt: timestamp,
      updatedAt: timestamp,
    })
  }

  return clusters
}

export function collectNoteIdsFromStoredClusters(storedClusters) {
  const ids = new Set()
  for (const cluster of storedClusters ?? []) {
    for (const id of cluster.noteIds ?? []) {
      ids.add(String(id))
    }
  }
  return [...ids]
}

export function hydrateStoredClusterSummaries(storedClusters) {
  if (!Array.isArray(storedClusters) || storedClusters.length === 0) return []

  return storedClusters.map((cluster, index) => {
    const noteIds = cluster.noteIds ?? []
    const timestamps = {
      createdAt: cluster.createdAt ?? null,
      updatedAt: cluster.updatedAt ?? null,
    }

    return {
      id: cluster.id ?? `cluster-${index}`,
      title: cluster.title?.trim() || "Untitled cluster",
      notes: [],
      noteCount: noteIds.length,
      chatCount: 0,
      createdAt: timestamps.createdAt,
      updatedAt: timestamps.updatedAt,
      starred: cluster.starred ?? false,
      deleted_at: cluster.deleted_at ?? null,
      hydrating: true,
    }
  })
}

export function hydrateStoredClusters(storedClusters, notes) {
  if (!Array.isArray(storedClusters) || storedClusters.length === 0) return []

  const noteById = new Map(notes.map(note => [String(note.id), note]))

  return storedClusters
    .map((cluster, index) => {
      const clusterNotes = (cluster.noteIds ?? [])
        .map(id => noteById.get(String(id)))
        .filter(Boolean)

      return buildClusterView(cluster, clusterNotes, index)
    })
    .filter(cluster => cluster.noteCount > 0)
}

export function serializeClustersForStorage(clusters) {
  const timestamp = nowIso()

  return clusters.map(cluster => ({
    id: cluster.id,
    title: cluster.title,
    noteIds: cluster.notes.map(note => String(note.id)),
    createdAt: cluster.createdAt ?? timestamp,
    updatedAt: cluster.updatedAt ?? timestamp,
    starred: cluster.starred ?? false,
    deleted_at: cluster.deleted_at ?? null,
  }))
}

const DELETED_CLUSTER_RETENTION_MS = 10 * 24 * 60 * 60 * 1000

export function purgeExpiredDeletedClusters(storedClusters) {
  const stored = Array.isArray(storedClusters) ? storedClusters : []
  const cutoff = Date.now() - DELETED_CLUSTER_RETENTION_MS

  return stored.filter(cluster => {
    if (!cluster.deleted_at) return true
    const deletedAt = new Date(cluster.deleted_at).getTime()
    if (Number.isNaN(deletedAt)) return true
    return deletedAt >= cutoff
  })
}

function storedSnapshotIsStale(storedClusters, notes) {
  if (!storedClusters.length || !notes.length) return false

  const currentIds = new Set(notes.map(note => String(note.id)))
  const assignedIds = collectAssignedNoteIds(storedClusters)
  return ![...assignedIds].some(id => currentIds.has(id))
}

async function clusterAllNotes(notes) {
  if (notes.length === 0) return []

  if (notes.length === 1) {
    return [buildSingleCluster(notes, notes[0].title || 'Untitled note')]
  }

  const headers = await buildPrismApiHeaders()
  const { clusters: rawClusters } = await postOpenAICluster({
    operation: 'clusterAll',
    notes,
  }, headers)

  if (!Array.isArray(rawClusters) || rawClusters.length === 0) {
    return [buildSingleCluster(notes, 'All notes')]
  }

  return enrichClusters(rawClusters, notes)
}

async function assignNewNotesWithAI(storedClusters, notes, newNotes) {
  const newNoteIds = new Set(newNotes.map(note => String(note.id)))

  const headers = await buildPrismApiHeaders()
  const { assignments, newClusters } = await postOpenAICluster({
    operation: 'assignNew',
    storedClusters,
    notes,
    newNotes,
  }, headers)

  return mergeNewNoteAssignments(
    storedClusters,
    Array.isArray(assignments) ? assignments : [],
    Array.isArray(newClusters) ? newClusters : [],
    newNoteIds,
  )
}

export async function clusterNotes(rawNotes) {
  const notes = normalizeNotesForSearch(rawNotes)
  return clusterAllNotes(notes)
}

export async function refreshNoteClusters(storedClusters, rawNotes) {
  const notes = normalizeNotesForSearch(rawNotes)
  const stored = Array.isArray(storedClusters) ? storedClusters : []

  if (notes.length === 0) {
    return { stored: [], clusters: [] }
  }

  if (stored.length === 0 || storedSnapshotIsStale(stored, notes)) {
    const clusters = await clusterAllNotes(notes)
    return {
      stored: serializeClustersForStorage(clusters),
      clusters,
    }
  }

  const assignedIds = collectAssignedNoteIds(stored)
  const newNotes = notes.filter(note => !assignedIds.has(String(note.id)))

  if (newNotes.length === 0) {
    const clusters = hydrateStoredClusters(stored, notes)
    return { stored, clusters }
  }

  if (stored.length === 1) {
    const mergedStored = appendNotesToSingleCluster(stored, newNotes)
    return {
      stored: mergedStored,
      clusters: hydrateStoredClusters(mergedStored, notes),
    }
  }

  const mergedStored = await assignNewNotesWithAI(stored, notes, newNotes)
  return {
    stored: mergedStored,
    clusters: hydrateStoredClusters(mergedStored, notes),
  }
}
