import { getNoteFeedSizeUnits, NOTE_FEED_ROW_CAPACITY } from "./noteFeedLayout.js"

const SYNTHESIS_CONCLUSION_TITLE =
  /\b(summary|conclusion|final thoughts?|recommendations?|key insights?|takeaways?|next steps?|wrap[- ]?up|tl;dr|tldr)\b/i

const CONCEPT_SIGNALS =
  /\b(because|therefore|however|additionally|furthermore|moreover|in contrast|key point|important|significant|critical|essential|implication|takeaway|insight|strategy|framework|principle|pattern|approach|should|consider)\b/gi

const POSITION_BONUS_FIRST = 12
const POSITION_BONUS_LAST = 6

function sizeRank(size) {
  if (size === "lg") return 2
  if (size === "md") return 1
  return 0
}

function toSize(rank) {
  if (rank >= 2) return "lg"
  if (rank === 1) return "md"
  return "sm"
}

function demote(size) {
  return toSize(sizeRank(size) - 1)
}

function wordCount(content) {
  return String(content ?? "").trim().split(/\s+/).filter(Boolean).length
}

function countConceptSignals(content) {
  return (String(content ?? "").match(CONCEPT_SIGNALS) || []).length
}

function countKeyPoints(content) {
  const text = String(content ?? "")
  const lines = text.split("\n")
  const bulletLines = lines.filter(
    line => /^[\s]*[-*•]+[\s)]/.test(line) || /^[\s]*\d+[.)]\s/.test(line)
  )
  const sentences = text.split(/[.!?]+/).filter(sentence => sentence.trim().length > 18)
  return Math.max(bulletLines.length, Math.min(sentences.length, 8))
}

function informationDensity(note) {
  const content = String(note?.content ?? "")
  return countKeyPoints(content) + countConceptSignals(content)
}

function positionBonus(index, count) {
  if (index === 0) return POSITION_BONUS_FIRST
  if (count > 1 && index === count - 1) return POSITION_BONUS_LAST
  return 0
}

function layoutRankScore(item, index, count) {
  return (item.score ?? 0) + positionBonus(index, count)
}

function computeLayoutBudget(count) {
  let maxLarge = 1
  if (count <= 6) maxLarge = 1
  else if (count <= 12) maxLarge = 2
  else if (count <= 25) maxLarge = 3
  else maxLarge = 4

  return {
    maxLarge,
    maxMedium: Math.max(3, Math.ceil(count * 0.32)),
  }
}

function percentileScore(scores, ratio) {
  const sorted = [...scores].sort((a, b) => b - a)
  const index = Math.max(0, Math.floor(sorted.length * ratio) - 1)
  return sorted[index] ?? sorted[0] ?? 0
}

function averageContentWords(items) {
  if (!items.length) return 0
  const total = items.reduce((sum, item) => sum + wordCount(item.note?.content), 0)
  return total / items.length
}

function lastCardQualifiesForLarge(item, items, scores) {
  const note = item.note
  const importance = item.score ?? 0
  const topTwentyThreshold = percentileScore(scores, 0.2)

  if (importance >= topTwentyThreshold) return true

  const avgWords = averageContentWords(items)
  const words = wordCount(note?.content)
  if (avgWords > 0 && words >= avgWords * 1.35) return true

  if (SYNTHESIS_CONCLUSION_TITLE.test(String(note?.title ?? ""))) return true

  const densities = items.map(entry => informationDensity(entry.note))
  const avgDensity = densities.reduce((sum, value) => sum + value, 0) / densities.length
  const density = informationDensity(note)
  if (density >= Math.max(4, avgDensity * 1.4)) return true

  return false
}

function countSizes(items) {
  return items.reduce(
    (counts, item) => {
      counts[item.layoutSize] += 1
      return counts
    },
    { sm: 0, md: 0, lg: 0 }
  )
}

function capSizeByBudget(items, maxLarge, maxMedium, count) {
  const sized = items.map(item => ({ ...item }))

  const largeIndices = sized
    .map((item, index) => ({
      index,
      layoutRank: layoutRankScore(item, index, count),
      importance: item.score ?? 0,
      size: item.layoutSize,
    }))
    .filter(entry => entry.size === "lg")
    .sort((a, b) => {
      if (b.layoutRank !== a.layoutRank) return b.layoutRank - a.layoutRank
      return a.index - b.index
    })

  for (const entry of largeIndices.slice(maxLarge)) {
    sized[entry.index].layoutSize = demote(sized[entry.index].layoutSize)
  }

  const mediumIndices = sized
    .map((item, index) => ({
      index,
      layoutRank: layoutRankScore(item, index, count),
      size: item.layoutSize,
    }))
    .filter(entry => entry.size === "md")
    .sort((a, b) => {
      if (b.layoutRank !== a.layoutRank) return b.layoutRank - a.layoutRank
      return a.index - b.index
    })

  for (const entry of mediumIndices.slice(maxMedium)) {
    sized[entry.index].layoutSize = "sm"
  }

  return sized
}

function initializeLayoutSizes(items) {
  return items.map(item => ({
    ...item,
    originalSize: item.size,
    layoutSize: item.size,
  }))
}

function enforceLastCardLargeGate(items) {
  const count = items.length
  if (count <= 1) return items

  const scores = items.map(item => item.score ?? 0)
  const lastIndex = count - 1

  return items.map((item, index) => {
    if (index !== lastIndex || item.layoutSize !== "lg") return item
    if (lastCardQualifiesForLarge(item, items, scores)) return item

    const fallback = sizeRank(item.originalSize) >= 1 ? "md" : item.originalSize
    return { ...item, layoutSize: fallback }
  })
}

function selectLargeCards(items, budget) {
  const count = items.length
  if (!count || budget.maxLarge <= 0) return items

  const scores = items.map(item => item.score ?? 0)
  const sized = items.map(item => ({ ...item }))

  const eligible = sized
    .map((item, index) => ({
      index,
      item,
      layoutRank: layoutRankScore(item, index, count),
      importance: item.score ?? 0,
      eligibleSize: sizeRank(item.originalSize) >= 1,
      lastQualifies: index !== count - 1 || count <= 1 || lastCardQualifiesForLarge(item, sized, scores),
    }))
    .filter(entry => entry.eligibleSize && entry.lastQualifies)
    .sort((a, b) => {
      if (b.layoutRank !== a.layoutRank) return b.layoutRank - a.layoutRank
      return a.index - b.index
    })

  const winners = new Set(eligible.slice(0, budget.maxLarge).map(entry => entry.index))

  return sized.map((item, index) => {
    if (!winners.has(index)) {
      if (item.layoutSize === "lg") {
        return { ...item, layoutSize: sizeRank(item.originalSize) >= 1 ? "md" : item.originalSize }
      }
      return item
    }

    if (sizeRank(item.layoutSize) < 2 && sizeRank(item.originalSize) >= 1) {
      return { ...item, layoutSize: "lg" }
    }

    return item
  })
}

function applyMiddleBias(items, scores) {
  const count = items.length
  if (count <= 2) return items

  const maxScore = Math.max(...scores)
  const minScore = Math.min(...scores)
  const clustered = count >= 5 && maxScore - minScore < 24
  const exceptionalThreshold = percentileScore(scores, 0.12)
  const strongThreshold = percentileScore(scores, 0.28)
  const lastIndex = count - 1
  const lastQualifies = lastCardQualifiesForLarge(items[lastIndex], items, scores)

  return items.map((item, index) => {
    const isFirst = index === 0
    const isProtectedMiddle = !isFirst && !(index === lastIndex && lastQualifies)
    if (!isProtectedMiddle) return item

    let { layoutSize } = item
    const score = item.score ?? 0

    if (layoutSize === "lg" && score < exceptionalThreshold) {
      layoutSize = "md"
    }

    if (layoutSize === "md") {
      const mdThreshold = clustered ? strongThreshold : exceptionalThreshold
      if (score < mdThreshold) layoutSize = "sm"
    }

    return { ...item, layoutSize }
  })
}

function avoidBookendLargePattern(items) {
  const count = items.length
  if (count < 3) return items

  const sized = items.map(item => ({ ...item }))
  if (sized[0].layoutSize !== "lg" || sized[count - 1].layoutSize !== "lg") {
    return sized
  }

  const firstImportance = sized[0].score ?? 0
  const lastImportance = sized[count - 1].score ?? 0
  const scores = sized.map(item => item.score ?? 0)
  const lastQualifies = lastCardQualifiesForLarge(sized[count - 1], sized, scores)

  if (!lastQualifies || lastImportance < firstImportance + 8) {
    sized[count - 1].layoutSize = demote(sized[count - 1].layoutSize)
  } else if (firstImportance + 8 <= lastImportance) {
    sized[0].layoutSize = demote(sized[0].layoutSize)
  }

  return sized
}

function applyRowRhythm(items, rowCapacity) {
  let rowUnits = 0
  let rowLargeCount = 0
  let consecutiveLargeRows = 0

  return items.map(item => {
    let { layoutSize } = item
    let units = getNoteFeedSizeUnits(layoutSize)

    if (rowUnits > 0 && rowUnits + units > rowCapacity) {
      consecutiveLargeRows = rowLargeCount > 0 ? consecutiveLargeRows + 1 : 0
      rowUnits = 0
      rowLargeCount = 0
    }

    if (layoutSize === "lg") {
      if (rowLargeCount >= 1) layoutSize = "md"
      if (consecutiveLargeRows >= 1) layoutSize = "md"
    }

    units = getNoteFeedSizeUnits(layoutSize)

    if (rowUnits > 0 && rowUnits + units > rowCapacity) {
      while (layoutSize !== "sm" && rowUnits + getNoteFeedSizeUnits(layoutSize) > rowCapacity) {
        layoutSize = demote(layoutSize)
      }
      units = getNoteFeedSizeUnits(layoutSize)
    }

    if (rowUnits > 0 && rowUnits + units > rowCapacity) {
      consecutiveLargeRows = rowLargeCount > 0 ? consecutiveLargeRows + 1 : 0
      rowUnits = 0
      rowLargeCount = 0
    }

    if (layoutSize === "lg") rowLargeCount += 1
    rowUnits += units

    return { ...item, layoutSize }
  })
}

/**
 * Feed-level layout balancing after importance-based size assignment.
 * Preserves note order; only adjusts visual width tiers.
 */
export function balanceFeedLayoutSizes(
  items,
  { rowCapacity = NOTE_FEED_ROW_CAPACITY.desktop } = {}
) {
  if (!items.length) return items

  const scores = items.map(item => item.score ?? 0)
  const budget = computeLayoutBudget(items.length)
  const count = items.length

  let sized = initializeLayoutSizes(items)
  sized = enforceLastCardLargeGate(sized)
  sized = selectLargeCards(sized, budget)
  sized = applyMiddleBias(sized, scores)
  sized = capSizeByBudget(sized, budget.maxLarge, budget.maxMedium, count)
  sized = avoidBookendLargePattern(sized)
  sized = capSizeByBudget(sized, budget.maxLarge, budget.maxMedium, count)
  sized = applyRowRhythm(sized, rowCapacity)

  return sized.map(({ layoutSize, originalSize: _originalSize, ...item }) => ({
    ...item,
    size: layoutSize,
  }))
}
