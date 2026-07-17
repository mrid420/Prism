import { callOpenAI, streamOpenAI } from './client.js'

const notesSchema = {
  type: 'object',
  properties: {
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
  required: ['notes'],
  additionalProperties: false,
}

// Keep each model request well under gpt-4o-mini's context window after
// instructions + JSON schema + output tokens. ~100k chars ≈ 25k tokens.
const MAX_CHUNK_CHARS = 100_000

const SOURCE_RULES =
  'The transcript is split into numbered turns, each prefixed with a marker like "[T1]", "[T2]". For each note, set "sourceTurns" to an array of the turn numbers (integers only, without the "T" prefix) for every conversation turn — user and assistant — that supports that note. Reference complete turns, not partial quotes, and do not omit relevant back-and-forth exchanges. Do not reference turns about unrelated content. Do not place the same turn number in more than one note unless that turn genuinely spans multiple notes. NEVER output the turn text itself — only the integer turn numbers. Return only the structured JSON that matches the schema.'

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

  return rawNotes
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

function getSplitInstructions(splitMode, { detailLevel = 50, customKeywords = '' } = {}) {
  switch (splitMode) {
    case 'action-items':
      return `Extract only tasks, decisions, and next steps from the chat transcript. Each task, decision, or next step becomes its own note. Ignore general discussion, explanations, and background context unless they are essential to understanding the action item. Title each note with a concise action-oriented label. ${SOURCE_RULES}`

    case 'qa':
      return `Split the chat into question-and-answer pairs. Each note represents one question the user asked paired with the AI's answer. Title each note with the user's question (shortened if needed). The content should summarize the AI's answer clearly. Skip greetings, filler, and turns that are not a clear Q&A exchange. ${SOURCE_RULES}`

    case 'importance':
      return `Read the entire chat and pull out only the most valuable insights, ideas, and conclusions. Ignore filler, small talk, pleasantries, and low-value tangents. Each note should capture a single high-value insight worth remembering. Be selective — fewer, stronger notes are better than many weak ones. ${SOURCE_RULES}`

    case 'custom': {
      const keywords = customKeywords
        .split(',')
        .map(k => k.trim())
        .filter(Boolean)
      const categoryList = keywords.length > 0 ? keywords.join(', ') : 'the user\'s categories'
      return `Organise the chat transcript around these specific categories: ${categoryList}. Create one note per category that has relevant content in the chat. If a category has no matching content, omit it. Title each note with the category name. Content should capture everything from the chat related to that category. ${SOURCE_RULES}`
    }

    case 'content':
      return `Split the transcript based on its existing structure — preserve the user's own organization rather than reinterpreting or regrouping by topic or meaning. If the content has bullet points, numbered lists, headings, or clear sections, each one becomes its own note. If the content is plain flowing text with no structure, split it into natural sequential chunks based on where one idea ends and the next begins, without trying to categorize or group by subject matter. Title each note from the structural unit itself (list item, section heading, or opening phrase of the idea), not from invented topic categories. ${SOURCE_RULES}`

    case 'topic':
    default:
      return `${getTopicSplitInstructions(detailLevel)} ${SOURCE_RULES}`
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
  for (const chunk of chunks) {
    const outputText = await callOpenAI({
      instructions,
      input: buildNumberedTranscript(chunk.turns, chunk.startTurnNumber),
      schema: notesSchema,
      schemaName: 'notes_response',
    })
    notes.push(...mapNotes(parseNotesResponse(outputText), turns))
  }

  return notes
}

// Streaming variant of refract(). Invokes onNote(note) as each note finishes
// generating, so the UI can reveal cards progressively. Resolves with
// { count, usage } once the stream completes.
// Large transcripts are processed in sequential chunks so each request stays
// within the model context window.
export async function streamRefract(transcript, detailLevel = 50, splitOptions = {}, { onNote } = {}) {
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

  for (const chunk of chunks) {
    const pushChunk = createNotesStreamParser()
    const result = await streamOpenAI({
      instructions,
      input: buildNumberedTranscript(chunk.turns, chunk.startTurnNumber),
      schema: notesSchema,
      schemaName: 'notes_response',
      onDelta: (delta) => {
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
    usage = mergeUsage(usage, result?.usage)
  }

  return { count, usage }
}
