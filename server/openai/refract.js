import { callOpenAI, streamOpenAI } from './client.js'

const notesSchema = {
  type: 'object',
  properties: {
    conversationTitle: { type: 'string' },
    notes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          content: { type: 'string' },
          sourceTurns: {
            type: 'array',
            items: { type: 'integer' },
          },
        },
        required: ['title', 'content', 'sourceTurns'],
        additionalProperties: false,
      },
    },
  },
  required: ['conversationTitle', 'notes'],
  additionalProperties: false,
}

const CONVERSATION_TITLE_RULES =
  'Also set "conversationTitle" to a short thematic label for the whole chat (about 2–6 words) that names the overall subject. Prefer a clear subject label over a section heading, list item, spoiler label, chapter marker, a single question, a single action item, or the first note\'s title unless that phrase genuinely names the entire conversation.'

function getConversationTitleRules(splitMode) {
  const flavor = {
    topic:
      'Slight mode flavor: frame it as the topics/themes discussed (e.g. "Startup Pricing Strategy"), not a single subtopic note title.',
    qa:
      'Slight mode flavor: frame it as the Q&A subject (e.g. "Pricing FAQ" or "Launch Questions"), not one individual question.',
    'action-items':
      'Slight mode flavor: frame it as the work or next-steps subject (e.g. "Launch Checklist"), not one individual task.',
    importance:
      'Slight mode flavor: frame it as the key insights subject (e.g. "Growth Insights"), not one individual takeaway.',
    content:
      'Slight mode flavor: name the document or outline\'s overall subject (e.g. "Product Spec Notes"), not the first heading or list item.',
    custom:
      'Slight mode flavor: frame it as the categories/organization subject (e.g. "Research Categories"), not one category name alone.',
  }[splitMode]

  return flavor ? `${CONVERSATION_TITLE_RULES} ${flavor}` : CONVERSATION_TITLE_RULES
}

// Keep each model request well under gpt-4o-mini's context window after
// instructions + JSON schema + output tokens. ~100k chars ≈ 25k tokens.
const MAX_CHUNK_CHARS = 100_000

const SOURCE_RULES =
  'The transcript is split into numbered turns, each prefixed with a marker like "[T1]", "[T2]". For each note, set "sourceTurns" to an array of the turn numbers (integers only, without the "T" prefix) for every conversation turn — user and assistant — that supports that note. Reference complete turns, not partial quotes, and do not omit relevant back-and-forth exchanges. Do not reference turns about unrelated content. Do not place the same turn number in more than one note unless that turn genuinely spans multiple notes. NEVER output the turn text itself — only the integer turn numbers. Return only the structured JSON that matches the schema.'

// By Content splits inside long turns (bullets, headings, sequential ideas), so
// the default "one turn belongs to one note" rule does not hold. It also must not
// read turn boundaries as authored sections, or every chunk becomes its own note.
const CONTENT_SOURCE_RULES =
  'The transcript is split into numbered turns, each prefixed with a marker like "[T1]", "[T2]". Those markers are mechanical chunk boundaries, not the author\'s own sections — never assume one turn equals one note. Merge consecutive turns that continue the same section or list into a single note, and split within a turn when that turn holds several sections. For each note, set "sourceTurns" to an array of the turn numbers (integers only, without the "T" prefix) that support that note; one note may reference several turns, and several notes may share a turn. NEVER output the turn text itself — only the integer turn numbers. Return only the structured JSON that matches the schema.'

const SPEAKER_LABEL_PATTERN = 'Human|User|You|Claude|ChatGPT|Gemini|Meta AI|Perplexity|Grok|DeepSeek|Kimi AI|Kimi|Assistant|AI'
const SPEAKER_LINE_RE = new RegExp(`^(${SPEAKER_LABEL_PATTERN})\\s*:`, 'i')

const MARKDOWN_HEADING_RE = /^#{1,6}\s+\S/
const BOLD_HEADING_RE = /^\*\*[^*\n]{1,80}\*\*:?$/
const LABEL_HEADING_RE = /^[^\n.!?]{1,70}:$/
const LIST_ITEM_RE = /^\s*(?:[-*+•‣▪]|\(?\d+[.)]|[a-z][.)])\s+\S/i

// Paragraph blocks below this size are grouped into one turn. Splitting a pasted
// document on every blank line hands the model a turn per bullet, which it then
// mirrors back as a note per bullet.
const SECTION_SOFT_MAX_CHARS = 1500

function startsNewSection(block) {
  const firstLine = block.split('\n', 1)[0].trim()
  if (!firstLine || LIST_ITEM_RE.test(firstLine)) return false
  return (
    MARKDOWN_HEADING_RE.test(firstLine) ||
    BOLD_HEADING_RE.test(firstLine) ||
    LABEL_HEADING_RE.test(firstLine)
  )
}

// Reassembles paragraph blocks into heading-led sections so a turn carries a
// whole structural unit (heading + its bullets) rather than one line.
function groupBlocksIntoSections(blocks, maxChars = SECTION_SOFT_MAX_CHARS) {
  const sections = []
  let current = ''

  for (const block of blocks) {
    if (!current) {
      current = block
      continue
    }
    if (startsNewSection(block) || current.length + block.length + 2 > maxChars) {
      sections.push(current)
      current = block
      continue
    }
    current += `\n\n${block}`
  }
  if (current) sections.push(current)

  return sections
}

function splitTranscriptIntoTurns(transcript, { groupSections = false } = {}) {
  const normalized = transcript.replace(/\r\n?/g, '\n').trim()
  if (!normalized) return []

  const lines = normalized.split('\n')
  const hasSpeakerLabels = lines.some(line => SPEAKER_LINE_RE.test(line.trim()))

  // No speaker labels (e.g. pasted prose or a document) — fall back to paragraphs.
  if (!hasSpeakerLabels) {
    const blocks = normalized
      .split(/\n{2,}/)
      .map(part => part.trim())
      .filter(Boolean)
    return groupSections ? groupBlocksIntoSections(blocks) : blocks
  }

  const turns = []
  let current = null
  for (const line of lines) {
    if (SPEAKER_LINE_RE.test(line.trim())) {
      if (current !== null) turns.push(current)
      current = line
    } else if (current === null) {
      if (line.trim()) current = line
    } else {
      current += `\n${line}`
    }
  }
  if (current !== null) turns.push(current)

  return turns.map(turn => turn.trim()).filter(Boolean)
}

function splitOversizedTurn(turn, maxChars) {
  if (turn.length <= maxChars) return [turn]

  const pieces = []
  let remaining = turn
  while (remaining.length > maxChars) {
    let splitAt = remaining.lastIndexOf('\n', maxChars)
    if (splitAt < Math.floor(maxChars * 0.5)) splitAt = maxChars
    pieces.push(remaining.slice(0, splitAt).trim())
    remaining = remaining.slice(splitAt).trim()
  }
  if (remaining) pieces.push(remaining)
  return pieces.filter(Boolean)
}

function prepareTurns(transcript, { maxChars = MAX_CHUNK_CHARS, groupSections = false } = {}) {
  const rawTurns = splitTranscriptIntoTurns(transcript, { groupSections })
  const turns = rawTurns.length > 0 ? rawTurns : [transcript.trim()].filter(Boolean)
  return turns.flatMap(turn => splitOversizedTurn(turn, maxChars))
}

function estimatedTurnSize(turn, turnNumber) {
  // "[Tn] " + turn + "\n\n"
  return turn.length + String(turnNumber).length + 6
}

function chunkTurns(turns, maxChars = MAX_CHUNK_CHARS) {
  if (turns.length === 0) return []

  const chunks = []
  let start = 0
  let size = 0

  for (let i = 0; i < turns.length; i++) {
    const turnNumber = i + 1
    const turnSize = estimatedTurnSize(turns[i], turnNumber)
    if (i > start && size + turnSize > maxChars) {
      chunks.push({ turns: turns.slice(start, i), startTurnNumber: start + 1 })
      start = i
      size = 0
    }
    size += turnSize
  }

  chunks.push({ turns: turns.slice(start), startTurnNumber: start + 1 })
  return chunks
}

function buildNumberedTranscript(turns, startTurnNumber = 1) {
  return turns
    .map((turn, index) => `[T${startTurnNumber + index}] ${turn}`)
    .join('\n\n')
}

function mergeUsage(total, next) {
  if (!next || typeof next !== 'object') return total
  if (!total) {
    return {
      input_tokens: next.input_tokens ?? 0,
      output_tokens: next.output_tokens ?? 0,
      total_tokens: next.total_tokens ?? 0,
    }
  }
  return {
    input_tokens: (total.input_tokens ?? 0) + (next.input_tokens ?? 0),
    output_tokens: (total.output_tokens ?? 0) + (next.output_tokens ?? 0),
    total_tokens: (total.total_tokens ?? 0) + (next.total_tokens ?? 0),
  }
}

function parseNotesResponse(outputText) {
  let parsed
  try {
    parsed = JSON.parse(outputText)
  } catch {
    throw new Error('Could not parse OpenAI response as JSON.')
  }

  const rawNotes = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.notes)
      ? parsed.notes
      : null

  if (!rawNotes) {
    throw new Error('Unexpected response shape: ' + JSON.stringify(parsed).slice(0, 200))
  }

  const conversationTitle = typeof parsed?.conversationTitle === 'string'
    ? parsed.conversationTitle.trim()
    : ''

  return { rawNotes, conversationTitle }
}

function extractConversationTitleFromPartial(text) {
  const match = String(text || '').match(/"conversationTitle"\s*:\s*"((?:\\.|[^"\\])*)"/)
  if (!match) return ''
  try {
    return JSON.parse(`"${match[1]}"`).trim()
  } catch {
    return match[1].trim()
  }
}

function mapNotes(rawNotes, allTurns) {
  return rawNotes.map(note => ({
    title: note?.title ?? '',
    content: note?.content ?? '',
    source: reconstructSource(allTurns, note?.sourceTurns),
  }))
}

const FRAGMENT_MAX_CHARS = 140

// A note has to stay readable on one card. Broad settings earn a longer note;
// granular ones should already be short.
function getMaxNoteChars(detailLevel) {
  const level = normalizeDetailLevel(detailLevel)
  if (level <= 25) return 1800
  if (level <= 50) return 1200
  return 900
}

function toTurnNumbers(sourceTurns) {
  if (!Array.isArray(sourceTurns)) return []
  return sourceTurns.map(Number).filter(Number.isInteger)
}

// Same turn, or the very next one — i.e. the two notes describe one continuous
// stretch of the transcript rather than genuinely separate places in it.
function turnsAreContinuous(left, right) {
  const a = toTurnNumbers(left)
  const b = toTurnNumbers(right)
  if (a.length === 0 || b.length === 0) return false
  const seen = new Set(a)
  if (b.some(turn => seen.has(turn))) return true
  return Math.min(...b) - Math.max(...a) === 1
}

// Safety net for the model ignoring the prompt and emitting a note per line:
// absorbs very short notes into the preceding note from the same stretch of
// transcript. Notes are pushed in order; each push returns the notes that are
// now final. Call flush() once the source is exhausted.
function createFragmentMerger({ emitFirstImmediately = false, maxNoteChars = 1200 } = {}) {
  let pending = null
  let emittedAny = false

  const canAbsorb = (note) => {
    if (!pending) return false
    const content = String(note?.content ?? '').trim()
    if (!content || content.length > FRAGMENT_MAX_CHARS) return false
    if (String(pending.content ?? '').length + content.length > maxNoteChars) return false
    return turnsAreContinuous(pending.sourceTurns, note?.sourceTurns)
  }

  const absorb = (note) => {
    const title = String(note?.title ?? '').trim()
    const content = String(note?.content ?? '').trim()
    const keepsTitle = title && !content.toLowerCase().startsWith(title.toLowerCase())
    pending.content = `${String(pending.content ?? '').trim()}\n\n${keepsTitle ? `${title}: ` : ''}${content}`.trim()
    pending.sourceTurns = Array.from(
      new Set([...toTurnNumbers(pending.sourceTurns), ...toTurnNumbers(note?.sourceTurns)]),
    ).sort((a, b) => a - b)
  }

  return {
    push(note) {
      if (!note) return []
      if (canAbsorb(note)) {
        absorb(note)
        return []
      }
      // Streaming keeps time-to-first-card unchanged by releasing the opening
      // note straight away; merging starts from the second note onwards.
      if (!pending && !emittedAny && emitFirstImmediately) {
        emittedAny = true
        return [note]
      }
      const ready = pending ? [pending] : []
      if (ready.length > 0) emittedAny = true
      pending = { ...note }
      return ready
    },
    flush() {
      const ready = pending ? [pending] : []
      pending = null
      return ready
    },
  }
}

// Fragment merging fights over-splitting; at the most granular setting the user
// is explicitly asking for one-line notes, so leave them alone.
function shouldMergeFragments(splitMode, detailLevel) {
  return splitMode === 'content' && normalizeDetailLevel(detailLevel) <= 75
}

function collapseFragmentNotes(rawNotes, enabled, maxNoteChars) {
  if (!enabled) return rawNotes
  const merger = createFragmentMerger({ maxNoteChars })
  const collapsed = []
  for (const note of rawNotes) collapsed.push(...merger.push(note))
  collapsed.push(...merger.flush())
  return collapsed
}

// A tail this small reads as a leftover rather than a note of its own.
const MIN_NOTE_TAIL_CHARS = 240
const FENCE_RE = /^(`{3,}|~{3,})/

// Paragraph-level blocks, with fenced code kept whole so a split can never
// land inside a code block and break its rendering.
function toContentBlocks(content) {
  const blocks = []
  let buffer = []
  let fence = null

  const flush = () => {
    const text = buffer.join('\n').trim()
    if (text) blocks.push(text)
    buffer = []
  }

  for (const line of content.split('\n')) {
    const fenceMatch = line.trim().match(FENCE_RE)
    if (fence) {
      buffer.push(line)
      if (fenceMatch && line.trim().startsWith(fence)) {
        fence = null
        flush()
      }
      continue
    }
    if (fenceMatch) {
      flush()
      fence = fenceMatch[1]
      buffer.push(line)
      continue
    }
    if (!line.trim()) {
      flush()
      continue
    }
    buffer.push(line)
  }
  flush()

  return blocks
}

// One unbroken wall of text (a long paragraph, or a tight list with no blank
// lines) is still a single block, so break it down by line and then by sentence.
function explodeOversizedBlock(block, maxChars) {
  if (block.length <= maxChars || FENCE_RE.test(block.trim())) return [block]

  const byLine = block.includes('\n')
  const units = byLine ? block.split('\n') : block.split(/(?<=[.!?])\s+/)
  const joiner = byLine ? '\n' : ' '

  const parts = []
  let current = ''
  for (const unit of units) {
    if (!current) {
      current = unit
      continue
    }
    if (current.length + unit.length + joiner.length > maxChars) {
      parts.push(current)
      current = unit
      continue
    }
    current += `${joiner}${unit}`
  }
  if (current) parts.push(current)

  return parts.flatMap(part => (
    part.length > maxChars && part !== block ? explodeOversizedBlock(part, maxChars) : [part]
  ))
}

function splitNoteContent(content, maxChars) {
  const text = String(content ?? '').trim()
  if (text.length <= maxChars) return [text]

  const pieces = []
  let current = ''

  for (const block of toContentBlocks(text).flatMap(b => explodeOversizedBlock(b, maxChars))) {
    if (!current) {
      current = block
      continue
    }
    const tooLong = current.length + block.length + 2 > maxChars
    // Only honour a heading break once the piece already carries its weight,
    // otherwise a heading-dense note shatters into scraps.
    const atSection = startsNewSection(block) && current.length >= maxChars * 0.5
    if (tooLong || atSection) {
      pieces.push(current)
      current = block
      continue
    }
    current += `\n\n${block}`
  }

  if (current) {
    const last = pieces[pieces.length - 1]
    if (last && current.length < MIN_NOTE_TAIL_CHARS) pieces[pieces.length - 1] = `${last}\n\n${current}`
    else pieces.push(current)
  }

  return pieces.length > 0 ? pieces : [text]
}

function derivePieceTitle(baseTitle, piece, index) {
  const firstLine = piece.split('\n', 1)[0].trim()
  if (startsNewSection(firstLine)) {
    const heading = firstLine
      .replace(/^#{1,6}\s+/, '')
      .replace(/^\*\*/, '')
      .replace(/\*\*$/, '')
      .replace(/:$/, '')
      .trim()
    if (heading && heading.length <= 80) return heading
  }
  return baseTitle ? `${baseTitle} (${index + 1})` : `Part ${index + 1}`
}

// Last line of defence against a single note swallowing a whole section and
// rendering as a card thousands of pixels tall.
function splitOversizedNote(note, maxNoteChars) {
  const pieces = splitNoteContent(note?.content, maxNoteChars)
  if (pieces.length <= 1) return [note]

  const baseTitle = String(note?.title ?? '').trim()
  return pieces.map((content, index) => ({
    ...note,
    title: index === 0 ? note?.title ?? '' : derivePieceTitle(baseTitle, content, index),
    content,
  }))
}

// Incrementally extracts complete note objects from a streamed
// `{"notes":[ {...}, {...} ]}` payload. Feed it text chunks via push();
// it returns any note objects that became complete since the last call.
// The scanner is string- and escape-aware so braces/brackets inside note
// text don't confuse the brace-depth tracking.
function createNotesStreamParser() {
  let buffer = ''
  let cursor = 0
  let inString = false
  let escaped = false
  let enteredArray = false
  let depth = 0
  let noteStart = -1

  return function push(chunk) {
    buffer += chunk
    const completedNotes = []

    for (; cursor < buffer.length; cursor++) {
      const char = buffer[cursor]

      if (inString) {
        if (escaped) escaped = false
        else if (char === '\\') escaped = true
        else if (char === '"') inString = false
        continue
      }

      if (char === '"') {
        inString = true
        continue
      }

      if (!enteredArray) {
        if (char === '[') enteredArray = true
        continue
      }

      if (char === '{') {
        if (depth === 0) noteStart = cursor
        depth++
      } else if (char === '}') {
        depth--
        if (depth === 0 && noteStart >= 0) {
          const objectText = buffer.slice(noteStart, cursor + 1)
          noteStart = -1
          try {
            completedNotes.push(JSON.parse(objectText))
          } catch {
            // Incomplete/invalid object — skip; the final non-stream parse
            // (if any) would catch genuine issues.
          }
        }
      }
    }

    return completedNotes
  }
}

function reconstructSource(turns, sourceTurns) {
  if (!Array.isArray(sourceTurns) || turns.length === 0) return ''

  const seen = new Set()
  for (const raw of sourceTurns) {
    const index = Number(raw)
    if (!Number.isInteger(index) || index < 1 || index > turns.length) continue
    seen.add(index)
  }

  return Array.from(seen)
    .sort((a, b) => a - b)
    .map(index => turns[index - 1])
    .join('\n\n')
}

function normalizeDetailLevel(detailLevel) {
  const parsed = Number(detailLevel)
  if (!Number.isFinite(parsed)) return 50
  return Math.max(0, Math.min(100, parsed))
}

function getTopicSplitInstructions(detailLevel) {
  const level = normalizeDetailLevel(detailLevel)

  if (level <= 25) {
    return 'Group the chat transcript into a small number of broad notes covering only the main themes and high-level topics. Merge related subtopics together. Aim for the fewest notes that still capture the conversation\'s key ideas. Each note should summarize a major theme, not individual details.'
  }
  if (level <= 50) {
    return 'Split the chat transcript into topic-based notes at a balanced level of detail. Group closely related points together but keep distinct themes separate.'
  }
  if (level <= 75) {
    return 'Split the chat transcript into detailed topic-based notes. Separate distinct subtopics into their own notes rather than grouping them together. Capture specific points, examples, and nuances.'
  }
  return 'Split the chat transcript into many granular notes. Create a separate note for every specific subtopic, detail, example, and tangent. Err on the side of more notes rather than fewer. Do not merge distinct subtopics.'
}

function getContentSplitInstructions(detailLevel) {
  const level = normalizeDetailLevel(detailLevel)
  const base =
    'Split the transcript along the structure the author already used — preserve their organization rather than regrouping by topic or meaning. ' +
    'A note is one complete structural unit: a heading together with the bullets and paragraphs beneath it, a whole list, or a run of consecutive sentences that finishes one idea. ' +
    'Never emit a note whose content is a single short line or a sentence fragment unless it genuinely stands alone as its own section. ' +
    `Every note must also stay readable on a single card: keep it under about ${Math.round(getMaxNoteChars(level) / 6)} words. ` +
    'When a section runs longer than that, carry it across consecutive notes broken at its subheadings, paragraph groups, or list boundaries, and title each from its own content — never emit one giant note. ' +
    'Title each note from the structural unit itself (its heading, list label, or opening phrase), not from invented topic categories. ' +
    'Never collapse a transcript covering several sections into a single note.'

  if (level <= 25) {
    return `${base} Prefer the largest units that still fit that limit: one note per major heading or top-level section, folding in its subsections and lists where they fit. Plain flowing text becomes a handful of long sequential chunks.`
  }
  if (level <= 50) {
    return `${base} One note per section: a heading keeps the bullets and paragraphs belonging to it together, splitting into consecutive notes only when the section is too long to read on one card. Start a new note where the author started a new heading, section, or a list about a different subject. If the content is plain flowing text with no structure, split it into sequential chunks of several sentences each, breaking where one idea ends and the next begins.`
  }
  if (level <= 75) {
    return `${base} Finer granularity: split each section at its subheadings, or into groups of two to four closely related bullets. A single bullet becomes its own note only when it carries a full self-contained idea.`
  }
  return `${base} Maximum granularity: each bullet, numbered item, subheading, and paragraph-level idea may become its own note. Still fold trivial one-line fragments into the item they belong to rather than emitting them alone.`
}

function getSplitInstructions(splitMode, { detailLevel = 50, customKeywords = '' } = {}) {
  const titleRules = getConversationTitleRules(splitMode)

  switch (splitMode) {
    case 'action-items':
      return `Extract only tasks, decisions, and next steps from the chat transcript. Each task, decision, or next step becomes its own note. Ignore general discussion, explanations, and background context unless they are essential to understanding the action item. Title each note with a concise action-oriented label. ${titleRules} ${SOURCE_RULES}`

    case 'qa':
      return `Split the chat into question-and-answer pairs. Each note represents one question the user asked paired with the AI's answer. Title each note with the user's question (shortened if needed). The content should summarize the AI's answer clearly. Skip greetings, filler, and turns that are not a clear Q&A exchange. ${titleRules} ${SOURCE_RULES}`

    case 'importance':
      return `Read the entire chat and pull out only the most valuable insights, ideas, and conclusions. Ignore filler, small talk, pleasantries, and low-value tangents. Each note should capture a single high-value insight worth remembering. Be selective — fewer, stronger notes are better than many weak ones. ${titleRules} ${SOURCE_RULES}`

    case 'custom': {
      const keywords = customKeywords
        .split(',')
        .map(k => k.trim())
        .filter(Boolean)
      const categoryList = keywords.length > 0 ? keywords.join(', ') : 'the user\'s categories'
      return `Organise the chat transcript around these specific categories: ${categoryList}. Create one note per category that has relevant content in the chat. If a category has no matching content, omit it. Title each note with the category name. Content should capture everything from the chat related to that category. ${titleRules} ${SOURCE_RULES}`
    }

    case 'content':
      return `${getContentSplitInstructions(detailLevel)} ${titleRules} ${CONTENT_SOURCE_RULES}`

    case 'topic':
    default:
      return `${getTopicSplitInstructions(detailLevel)} ${getConversationTitleRules('topic')} ${SOURCE_RULES}`
  }
}

export async function refract(transcript, detailLevel = 50, splitOptions = {}) {
  if (typeof transcript !== 'string' || !transcript.trim()) {
    throw new Error('Transcript must be a non-empty string.')
  }

  const splitMode = splitOptions.mode ?? 'topic'
  const turns = prepareTurns(transcript, { groupSections: splitMode === 'content' })
  const chunks = chunkTurns(turns)
  const instructions = getSplitInstructions(splitMode, {
    detailLevel,
    customKeywords: splitOptions.customKeywords ?? '',
  })
  const mergeFragments = shouldMergeFragments(splitMode, detailLevel)
  const maxNoteChars = getMaxNoteChars(detailLevel)

  const notes = []
  let conversationTitle = ''
  for (const chunk of chunks) {
    const outputText = await callOpenAI({
      instructions,
      input: buildNumberedTranscript(chunk.turns, chunk.startTurnNumber),
      schema: notesSchema,
      schemaName: 'notes_response',
    })
    const { rawNotes, conversationTitle: chunkTitle } = parseNotesResponse(outputText)
    if (!conversationTitle && chunkTitle) conversationTitle = chunkTitle
    const shaped = collapseFragmentNotes(rawNotes, mergeFragments, maxNoteChars)
      .flatMap(note => splitOversizedNote(note, maxNoteChars))
    notes.push(...mapNotes(shaped, turns))
  }

  return { notes, conversationTitle }
}

// Streaming variant of refract(). Invokes onNote(note) as each note finishes
// generating, so the UI can reveal cards progressively. Resolves with
// { count, usage, conversationTitle } once the stream completes.
// Large transcripts are processed in sequential chunks so each request stays
// within the model context window.
export async function streamRefract(
  transcript,
  detailLevel = 50,
  splitOptions = {},
  { onNote, onConversationTitle } = {},
) {
  if (typeof transcript !== 'string' || !transcript.trim()) {
    throw new Error('Transcript must be a non-empty string.')
  }

  const splitMode = splitOptions.mode ?? 'topic'
  const turns = prepareTurns(transcript, { groupSections: splitMode === 'content' })
  const chunks = chunkTurns(turns)
  const instructions = getSplitInstructions(splitMode, {
    detailLevel,
    customKeywords: splitOptions.customKeywords ?? '',
  })
  const mergeFragments = shouldMergeFragments(splitMode, detailLevel)
  const maxNoteChars = getMaxNoteChars(detailLevel)

  let count = 0
  let usage = null
  let conversationTitle = ''
  let conversationTitleEmitted = false

  const emitConversationTitle = (title) => {
    const trimmed = typeof title === 'string' ? title.trim() : ''
    if (!trimmed || conversationTitleEmitted) return
    conversationTitle = trimmed
    conversationTitleEmitted = true
    onConversationTitle?.(trimmed)
  }

  for (const chunk of chunks) {
    const pushChunk = createNotesStreamParser()
    const merger = createFragmentMerger({ emitFirstImmediately: true, maxNoteChars })
    const emitNote = (raw) => {
      for (const piece of splitOversizedNote(raw, maxNoteChars)) {
        count++
        onNote?.({
          title: piece?.title ?? '',
          content: piece?.content ?? '',
          source: reconstructSource(turns, piece?.sourceTurns),
        })
      }
    }

    let outputText = ''
    const result = await streamOpenAI({
      instructions,
      input: buildNumberedTranscript(chunk.turns, chunk.startTurnNumber),
      schema: notesSchema,
      schemaName: 'notes_response',
      onDelta: (delta) => {
        outputText += delta
        if (!conversationTitleEmitted) {
          emitConversationTitle(extractConversationTitleFromPartial(outputText))
        }
        for (const raw of pushChunk(delta)) {
          if (!mergeFragments) {
            emitNote(raw)
            continue
          }
          for (const ready of merger.push(raw)) emitNote(ready)
        }
      },
    })
    if (mergeFragments) {
      for (const ready of merger.flush()) emitNote(ready)
    }
    if (!conversationTitleEmitted) {
      emitConversationTitle(extractConversationTitleFromPartial(outputText))
    }
    usage = mergeUsage(usage, result?.usage)
  }

  return { count, usage, conversationTitle }
}
