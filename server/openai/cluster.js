import { callOpenAI } from './client.js'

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

export async function clusterAllNotes(notes) {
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

  return Array.isArray(parsed.clusters) ? parsed.clusters : []
}

export async function assignNewNotesWithAI(storedClusters, notes, newNotes) {
  const noteById = new Map(notes.map(note => [String(note.id), note]))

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

  return {
    assignments: Array.isArray(parsed.assignments) ? parsed.assignments : [],
    newClusters: Array.isArray(parsed.newClusters) ? parsed.newClusters : [],
  }
}
