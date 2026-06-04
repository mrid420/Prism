import { callOpenAI } from './client.js'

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
          source: { type: 'string' },
        },
        required: ['title', 'content', 'source'],
        additionalProperties: false,
      },
    },
  },
  required: ['notes'],
  additionalProperties: false,
}

const SOURCE_RULES =
  'The transcript is speaker-labelled with turns such as "User:" and assistant names. For each note, include a "source" field containing every conversation turn (user and assistant) that supports that note. Include complete turns, not partial quotes. Do not omit relevant back-and-forth exchanges. Do not include turns about unrelated content. Do not duplicate the same turn across notes unless it genuinely spans multiple notes. Do not include repeated UI labels. Return only the structured JSON that matches the schema.'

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

    case 'topic':
    default:
      return `${getTopicSplitInstructions(detailLevel)} ${SOURCE_RULES}`
  }
}

export async function refract(transcript, detailLevel = 50, splitOptions = {}) {
  if (typeof transcript !== 'string' || !transcript.trim()) {
    throw new Error('Transcript must be a non-empty string.')
  }

  const outputText = await callOpenAI({
    instructions: getSplitInstructions(splitOptions.mode ?? 'topic', {
      detailLevel,
      customKeywords: splitOptions.customKeywords ?? '',
    }),
    input: transcript,
    schema: notesSchema,
    schemaName: 'notes_response',
  })

  let parsed
  try {
    parsed = JSON.parse(outputText)
  } catch {
    throw new Error('Could not parse OpenAI response as JSON.')
  }

  if (Array.isArray(parsed)) return parsed
  if (Array.isArray(parsed.notes)) return parsed.notes

  throw new Error('Unexpected response shape: ' + JSON.stringify(parsed).slice(0, 200))
}
