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

// By Content often splits inside a single long assistant/document turn (bullets,
// headings, sequential ideas). The default SOURCE_RULES discourage reuse of a
// turn across notes, which collapses those splits into one note — override here.
const CONTENT_SOURCE_RULES =
  'The transcript is split into numbered turns, each prefixed with a marker like "[T1]", "[T2]". For each note, set "sourceTurns" to an array of the turn numbers (integers only, without the "T" prefix) that support that note. In By Content mode it is normal and expected for several notes to share the same turn number when one turn contains multiple list items, headings, sections, or sequential ideas — prefer that over merging them. NEVER output the turn text itself — only the integer turn numbers. Return only the structured JSON that matches the schema.'

const SPEAKER_LABEL_PATTERN = 'Human|User|You|Claude|ChatGPT|Gemini|Meta AI|Perplexity|Grok|DeepSeek|Kimi AI|Kimi|Assistant|AI'
const SPEAKER_LINE_RE = new RegExp(`^(${SPEAKER_LABEL_PATTERN})\\s*:`, 'i')

function splitTranscriptIntoTurns(transcript) {
  const normalized = transcript.replace(/\r\n?/g, '\n').trim()
  if (!normalized) return []

  const lines = normalized.split('\n')
  const hasSpeakerLabels = lines.some(line => SPEAKER_LINE_RE.test(line.trim()))

  // No speaker labels (e.g. pasted prose or a document) — fall back to paragraphs.
  if (!hasSpeakerLabels) {
    return normalized
      .split(/\n{2,}/)
      .map(part => part.trim())
      .filter(Boolean)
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

function prepareTurns(transcript, maxChars = MAX_CHUNK_CHARS) {
  const rawTurns = splitTranscriptIntoTurns(transcript)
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

function getTopicSplitInstructions(detailLevel) {
  const level = Math.max(0, Math.min(100, Number(detailLevel) || 50))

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
  const level = Math.max(0, Math.min(100, Number(detailLevel) || 50))
  const base =
    'Split the transcript based on its existing structure — preserve the author\'s own organization rather than regrouping by topic or meaning. ' +
    'Look inside each turn for bullets, numbered items, headings, markdown sections, and paragraph breaks; do not treat a whole long turn as one note just because it shares one speaker label. ' +
    'Title each note from the structural unit itself (list item, section heading, or opening phrase of the idea), not from invented topic categories. ' +
    'Never collapse a multi-idea transcript into a single note.'

  if (level <= 25) {
    return `${base} Prefer larger structural units: major headings or clear section breaks. Closely related consecutive bullets under one heading may stay together, but distinct sections must still become separate notes.`
  }
  if (level <= 50) {
    return `${base} If the content has bullet points, numbered lists, headings, or clear sections, each meaningful unit becomes its own note. If the content is plain flowing text with no structure, split it into natural sequential chunks where one idea ends and the next begins.`
  }
  if (level <= 75) {
    return `${base} Split aggressively by structure: each bullet, numbered item, heading block, or short sequential idea gets its own note. Keep notes focused; do not merge adjacent items just because they share a theme.`
  }
  return `${base} Maximum granularity: create a separate note for every bullet, numbered item, subheading, paragraph-level idea, and distinct sequential point. Err on the side of more notes rather than fewer.`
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

  const turns = prepareTurns(transcript)
  const chunks = chunkTurns(turns)
  const instructions = getSplitInstructions(splitOptions.mode ?? 'topic', {
    detailLevel,
    customKeywords: splitOptions.customKeywords ?? '',
  })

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
    notes.push(...mapNotes(rawNotes, turns))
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

  const turns = prepareTurns(transcript)
  const chunks = chunkTurns(turns)
  const instructions = getSplitInstructions(splitOptions.mode ?? 'topic', {
    detailLevel,
    customKeywords: splitOptions.customKeywords ?? '',
  })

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
          count++
          onNote?.({
            title: raw?.title ?? '',
            content: raw?.content ?? '',
            source: reconstructSource(turns, raw?.sourceTurns),
          })
        }
      },
    })
    if (!conversationTitleEmitted) {
      emitConversationTitle(extractConversationTitleFromPartial(outputText))
    }
    usage = mergeUsage(usage, result?.usage)
  }

  return { count, usage, conversationTitle }
}
