import { balanceFeedLayoutSizes } from "./noteFeedBalance.js"

export const NOTE_CARD_SIZES = ["sm", "md", "lg"]

const SYNTHESIS_TITLE =
  /\b(summary|overview|synthesis|synthesized|insight|advice|recommendation|key takeaway|takeaways?|conclusion|big picture|in summary|tl;dr|tldr|recap|theme|main idea|core idea|key finding|lesson learned|executive summary)\b/i
const ACTION_TITLE =
  /\b(todo|to-do|action item|action:|task|next step|follow[- ]?up|reminder|deadline|checklist)\b/i
const IDEA_TITLE =
  /\b(idea|thought|observation|quote|remark|aside|snippet|one[- ]liner|note)\b/i
const CONCEPT_SIGNALS =
  /\b(because|therefore|however|additionally|furthermore|moreover|in contrast|key point|important|significant|critical|essential|implication|takeaway|insight|strategy|framework|principle|pattern|approach|should|consider)\b/gi

function countSourceTurns(source) {
  if (!source?.trim()) return 0
  return (source.match(/^(User|Human|Assistant|AI|[A-Z][a-zA-Z ]{1,24}):/gm) || []).length
}

function countConceptSignals(content) {
  return (content.match(CONCEPT_SIGNALS) || []).length
}

function countKeyPoints(content) {
  const lines = content.split("\n")
  const bulletLines = lines.filter(
    line => /^[\s]*[-*•]+[\s)]/.test(line) || /^[\s]*\d+[.)]\s/.test(line)
  )
  const sentences = content.split(/[.!?]+/).filter(sentence => sentence.trim().length > 18)
  return Math.max(bulletLines.length, Math.min(sentences.length, 8))
}

function wordCount(content) {
  return content.trim().split(/\s+/).filter(Boolean).length
}

export function scoreNoteImportance(note, context = {}) {
  if (!note) return 0

  let score = 0
  const title = String(note.title || "")
  const content = String(note.content || "")
  const source = String(note.source || "")

  if (note.splitMode === "importance") score += 38
  if (note.splitMode === "action-items") score -= 26
  if (note.splitMode === "qa") score -= 10

  if (note.detailLevel != null) {
    if (note.detailLevel <= 25) score += 30
    else if (note.detailLevel <= 40) score += 14
    else if (note.detailLevel >= 75) score -= 20
    else if (note.detailLevel >= 60) score -= 8
  }

  if (SYNTHESIS_TITLE.test(title)) score += 28
  if (ACTION_TITLE.test(title)) score -= 24
  if (IDEA_TITLE.test(title)) score -= 14

  const sourceTurns = countSourceTurns(source)
  if (sourceTurns >= 6) score += 22
  else if (sourceTurns >= 3) score += 12
  else if (sourceTurns >= 1) score += 5

  const keyPoints = countKeyPoints(content)
  const conceptSignals = countConceptSignals(content)

  if (keyPoints >= 4) score += 18
  else if (keyPoints >= 2) score += 8

  if (conceptSignals >= 5) score += 14
  else if (conceptSignals >= 2) score += 6

  const words = wordCount(content)
  if (words <= 14 && keyPoints <= 1 && conceptSignals <= 1) score -= 28
  if (words <= 28 && sourceTurns === 0 && keyPoints <= 1) score -= 12

  if (context.totalNotes === 1) score += 14

  if (context.searchRank === 0) score += 34
  else if (context.searchRank === 1) score += 22
  else if (context.searchRank === 2) score += 14
  else if (context.searchRank != null) score += 6

  if (context.userRecolored) score += 10
  if (context.pinned) score += 42

  return score
}

export function getNoteCardSize(note, context = {}) {
  const score = scoreNoteImportance(note, context)
  if (score >= 44) return "lg"
  if (score >= 16) return "md"
  return "sm"
}

export function getNoteCardSizeClass(size) {
  if (size === "lg") return "note-card--size-lg"
  if (size === "md") return "note-card--size-md"
  return "note-card--size-sm"
}

export function buildNoteSizeContext({
  searchRelevantNotes = [],
  noteColors = {},
  totalNotes = 0,
} = {}) {
  const searchRankById = new Map(
    searchRelevantNotes.map((note, rank) => [String(note.id), rank])
  )

  return function getContextForNote(note, index) {
    return {
      searchRank: searchRankById.get(String(note.id ?? index)),
      userRecolored: noteColors[index] !== undefined,
      pinned: Boolean(note.pinned),
      totalNotes,
    }
  }
}

export function sortNotesByVisualImportance(items, getContextForNote) {
  if (!items.length) return items

  const grouped = []
  let batch = []
  let batchKey = null

  for (const item of items) {
    const key = item.note?.createdAt || ""
    if (batchKey !== null && key !== batchKey) {
      grouped.push(batch)
      batch = []
    }
    batchKey = key
    batch.push(item)
  }

  if (batch.length) grouped.push(batch)

  return grouped.flatMap(batchItems =>
    [...batchItems].sort((a, b) =>
      scoreNoteImportance(b.note, getContextForNote(b.note, b.index)) -
      scoreNoteImportance(a.note, getContextForNote(a.note, a.index))
    )
  )
}

function assignBalancedSizes(items, getContextForNote) {
  if (!items.length) return items

  const scored = items.map(item => ({
    ...item,
    score: scoreNoteImportance(item.note, getContextForNote(item.note, item.index)),
  }))

  const scoresDesc = [...scored.map(item => item.score)].sort((a, b) => b - a)
  const topTier = scoresDesc[Math.max(0, Math.floor(scoresDesc.length * 0.2))] ?? scoresDesc[0]
  const lowerTier = scoresDesc[Math.min(
    scoresDesc.length - 1,
    Math.floor(scoresDesc.length * 0.7)
  )] ?? scoresDesc[scoresDesc.length - 1]

  return scored.map(item => {
    const context = getContextForNote(item.note, item.index)
    let size = getNoteCardSize(item.note, context)

    if (size === "md" && item.score >= topTier) size = "lg"
    if (size === "md" && item.score <= lowerTier) size = "sm"

    return { ...item, size }
  })
}

export function prepareNotesFeed(items, getContextForNote) {
  const sized = assignBalancedSizes(items, getContextForNote)
  return balanceFeedLayoutSizes(sized)
}
