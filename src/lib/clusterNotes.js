import { normalizeNotesForSearch } from './searchNotes'

const OPENAI_API_URL = 'https://api.openai.com/v1/responses'

const clusterSchema = {
  type: 'object',
  properties: {
    clusters: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          noteIds: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['title', 'noteIds'],
        additionalProperties: false,
      },
    },
  },
  required: ['clusters'],
  additionalProperties: false,
}

const assignNewNotesSchema = {
  type: 'object',
  properties: {
    assignments: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          noteId: { type: 'string' },
          clusterId: { type: 'string' },
        },
        required: ['noteId', 'clusterId'],
        additionalProperties: false,
      },
    },
    newClusters: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          noteIds: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['id', 'title', 'noteIds'],
        additionalProperties: false,
      },
    },
  },
  required: ['assignments', 'newClusters'],
  additionalProperties: false,
}

function getApiKey() {
  const apiKey = import.meta.env.VITE_OPENAI_API_KEY
  if (!apiKey) {
    throw new Error('Missing VITE_OPENAI_API_KEY environment variable.')
  }
  return apiKey
}

function extractOutputText(response) {
  if (typeof response?.output_text === 'string' && response.output_text.trim()) {
    return response.output_text
  }
  const output = Array.isArray(response?.output) ? response.output : []
  const textParts = []
  for (const item of output) {
    if (item?.type !== 'message' || !Array.isArray(item.content)) continue
    for (const contentItem of item.content) {
      if (contentItem?.type === 'output_text' && typeof contentItem.text === 'string') {
        textParts.push(contentItem.text)
      }
    }
  }
  return textParts.join('').trim()
}

async function callOpenAI({ instructions, input, schema, schemaName }) {
  const response = await fetch(OPENAI_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getApiKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      input,
      instructions,
      text: {
        format: {
          type: 'json_schema',
          name: schemaName,
          strict: true,
          schema,
        },
      },
    }),
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const message =
      data?.error?.message ||
      data?.message ||
      `OpenAI request failed with status ${response.status}.`
    throw new Error(message)
  }

  const outputText = extractOutputText(data)
  if (!outputText) {
    throw new Error('OpenAI response did not include any text output.')
  }

  return outputText
}

function truncateText(text, maxLength = 320) {
  const normalized = String(text || '').trim()
  if (normalized.length <= maxLength) return normalized
  return `${normalized.slice(0, maxLength).trim()}…`
}

function buildNoteCatalog(notes) {
  return notes.map(note => ({
    id: String(note.id),
    title: note.title,
    excerpt: truncateText(note.content),
  }))
}

function countDistinctChats(notes) {
  const ids = new Set(
    notes.map(note => note.conversationId).filter(Boolean)
  )
  return ids.size
}

function nowIso() {
  return new Date().toISOString()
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
  return {
    id: 'cluster-0',
    title,
    notes,
    noteCount: notes.length,
    chatCount: countDistinctChats(notes),
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}

function buildClusterView(cluster, clusterNotes, index) {
  const timestamps = inferClusterTimestamps(cluster, clusterNotes)

  return {
    id: cluster.id ?? `cluster-${index}`,
    title: cluster.title?.trim() || 'Untitled cluster',
    notes: clusterNotes,
    noteCount: clusterNotes.length,
    chatCount: countDistinctChats(clusterNotes),
    createdAt: timestamps.createdAt,
    updatedAt: timestamps.updatedAt,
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
    ...cluster.noteIds,
    ...newNotes.map(note => String(note.id)),
  ])
  if (!cluster.createdAt) cluster.createdAt = timestamp
  cluster.updatedAt = timestamp
  return stored
}

function buildExistingClusterSummaries(storedClusters, noteById) {
  return storedClusters.map(cluster => ({
    id: cluster.id,
    title: cluster.title,
    sampleNotes: (cluster.noteIds ?? [])
      .slice(0, 3)
      .map(id => noteById.get(String(id)))
      .filter(Boolean)
      .map(note => note.title),
  }))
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
      cluster.noteIds.push(noteId)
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
      other.noteIds = dedupeNoteIds([...other.noteIds, ...unassigned])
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
    const timestamp = nowIso()
    clusters.push({
      id: 'cluster-other',
      title: 'Other',
      notes: orphans,
      noteCount: orphans.length,
      chatCount: countDistinctChats(orphans),
      createdAt: timestamp,
      updatedAt: timestamp,
    })
  }

  return clusters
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
  }))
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

  const catalog = buildNoteCatalog(notes)
  const outputText = await callOpenAI({
    instructions:
      'Group saved personal notes into topic clusters. Notes about the same or closely related topics must share one cluster, even when they come from different chats. Every note ID must appear in exactly one cluster. Give each cluster a short, specific title that describes the shared topic. Prefer fewer, broader clusters over many tiny ones when topics genuinely overlap. Do not invent note IDs.',
    input: JSON.stringify({ notes: catalog }),
    schema: clusterSchema,
    schemaName: 'note_cluster_response',
  })

  let parsed
  try {
    parsed = JSON.parse(outputText)
  } catch {
    throw new Error('Could not parse cluster response as JSON.')
  }

  const rawClusters = Array.isArray(parsed.clusters) ? parsed.clusters : []
  if (rawClusters.length === 0) {
    return [buildSingleCluster(notes, 'All notes')]
  }

  return enrichClusters(rawClusters, notes)
}

async function assignNewNotesWithAI(storedClusters, notes, newNotes) {
  const noteById = new Map(notes.map(note => [String(note.id), note]))
  const newNoteIds = new Set(newNotes.map(note => String(note.id)))

  const outputText = await callOpenAI({
    instructions:
      'Assign each new note to the best matching existing cluster using clusterId, or create one or more new clusters in newClusters when no existing cluster fits. Do not reassign or move existing notes. Every new note ID must appear exactly once, either in assignments or in a newClusters noteIds array. Use only cluster IDs from existingClusters and only note IDs from newNotes.',
    input: JSON.stringify({
      existingClusters: buildExistingClusterSummaries(storedClusters, noteById),
      newNotes: buildNoteCatalog(newNotes),
    }),
    schema: assignNewNotesSchema,
    schemaName: 'note_assign_response',
  })

  let parsed
  try {
    parsed = JSON.parse(outputText)
  } catch {
    throw new Error('Could not parse note assignment response as JSON.')
  }

  const assignments = Array.isArray(parsed.assignments) ? parsed.assignments : []
  const createdClusters = Array.isArray(parsed.newClusters) ? parsed.newClusters : []

  return mergeNewNoteAssignments(storedClusters, assignments, createdClusters, newNoteIds)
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
