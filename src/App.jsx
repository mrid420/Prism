import { Fragment, useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from "react"
import prismLogo from "../assets/prism copy.png"
import chatGptLogo from "../assets/AI_logos/chatGPT_logo.svg"
import claudeLogo from "../assets/AI_logos/claude_logo.svg"
import grokLogo from "../assets/AI_logos/grok_logo.svg"
import perplexityLogo from "../assets/AI_logos/perplexity_logo.svg"
import kimiLogo from "../assets/AI_logos/kimi_logo.svg"
import geminiLogo from "../assets/AI_logos/gemini_logo.svg"
import metaLogo from "../assets/AI_logos/meta_logo.svg"
import deepseekLogo from "../assets/AI_logos/deepseek_logo.svg"
import shareIcon from "../assets/share_icon.svg"
import infoIcon from "../assets/info_icon.svg"
import { refract } from "./lib/refract"
import { searchNotes, normalizeSavedNote, normalizeNotesForSearch } from "./lib/searchNotes"
import { hydrateStoredClusters, refreshNoteClusters } from "./lib/clusterNotes"
import {
  supabase,
  signUpWithProfile,
  signInWithPassword,
  loadProfile,
  saveConversationWithCards,
  appendConversationWithCards,
  updateConversationWithCards,
  loadConversations,
  loadConversation,
  loadSavedCards,
  loadSavedCardsWithConversations,
  loadNoteClusterSnapshot,
  saveNoteClusterSnapshot,
  deleteConversation,
  toggleConversationStar,
  markConversationViewed,
} from "./lib/supabase"
import { MessageMarkdown } from "./lib/messageMarkdown"
import {
  exportNotesToNotion,
  fetchNotionDestinations,
  fetchNotionStatus,
  startNotionOAuth,
} from "./lib/notion"

function reindexNoteColors(noteColors, deletedIndex) {
  return Object.entries(noteColors).reduce((acc, [key, value]) => {
    const index = Number(key)
    if (index < deletedIndex) acc[index] = value
    else if (index > deletedIndex) acc[index - 1] = value
    return acc
  }, {})
}

const TOPIC_COLORS = [
  { name: "Violet", colorClass: "color-violet", tagClass: "tag-violet", dot: "#8b6ad4" },
  { name: "Indigo", colorClass: "color-indigo", tagClass: "tag-indigo", dot: "#6b6fd8" },
  { name: "Blue",   colorClass: "color-blue",   tagClass: "tag-blue",   dot: "#4a7fd4" },
  { name: "Green",  colorClass: "color-green",  tagClass: "tag-green",  dot: "#4a9c5a" },
  { name: "Yellow", colorClass: "color-yellow", tagClass: "tag-yellow", dot: "#c4a840" },
  { name: "Orange", colorClass: "color-orange", tagClass: "tag-orange", dot: "#d08048" },
  { name: "Red",    colorClass: "color-red",    tagClass: "tag-red",    dot: "#d45a5a" },
]

function PrismLogo() {
  return (
    <img className="nav-logo-image" src={prismLogo} alt="Prism" />
  )
}

function CopyIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )
}

function ContextMenu({ x, y, onSelectColor, onClose }) {
  const menuRef = useRef(null)

  useEffect(() => {
    function handleClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) onClose()
    }
    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [onClose])

  return (
    <div ref={menuRef} className="context-menu" style={{ top: y, left: x }}>
      <p className="context-menu-label">Labels</p>
      {TOPIC_COLORS.map((color, i) => (
        <button
          key={i}
          className="context-menu-item"
          onClick={() => { onSelectColor(i); onClose() }}
        >
          <span className="context-menu-dot" style={{ background: color.dot }} />
          <span className="context-menu-item-text">{color.name}</span>
        </button>
      ))}
    </div>
  )
}

function dedupeConversationMessages(messages) {
  const deduped = []

  for (const message of messages) {
    const text = message.text.trim()
    if (!text || isConversationDateSeparator(text)) continue

    const key = `${message.role}:${text.toLowerCase().replace(/\s+/g, " ")}`
    const exactMatch = deduped.some(item => item.key === key)
    if (exactMatch) continue

    const normalizedText = text.toLowerCase().replace(/\s+/g, " ")
    const containedIndex = deduped.findIndex(item => {
      const itemText = item.text.toLowerCase().replace(/\s+/g, " ")
      return item.role === message.role &&
        itemText.length > 80 &&
        normalizedText.length > 80 &&
        (itemText.includes(normalizedText) || normalizedText.includes(itemText))
    })

    if (containedIndex >= 0) {
      if (text.length > deduped[containedIndex].text.length) {
        deduped[containedIndex] = { ...message, text, key }
      }
      continue
    }

    deduped.push({ ...message, text, key })
  }

  return deduped
    .filter((message, index) => {
      const normalizedText = message.text.toLowerCase().replace(/\s+/g, " ")
      if (normalizedText.length < 160) return true

      const containedTurnCount = deduped.filter((other, otherIndex) => {
        if (index === otherIndex || other.text.length < 40) return false
        return normalizedText.includes(other.text.toLowerCase().replace(/\s+/g, " "))
      }).length

      return containedTurnCount < 2
    })
    .map(item => ({ role: item.role, text: item.text }))
}

function rebalanceAllAiConversation(messages) {
  if (messages.length <= 1 || messages.some(message => message.role === "human")) return messages

  return messages.map((message, index) => ({
    ...message,
    role: index % 2 === 0 ? "human" : "ai",
  }))
}

function isPerplexityUiLine(line) {
  const trimmed = line.trim()
  return /^(Perplexity|New|Computer|Spaces|Artifacts|Customize|Connectors|Skills|Workflows|History|Discover|Library|Home|Sign In|Sign in|Sign up|Share|Rewrite|Sources?|Related|Ask follow-up|Follow-ups|Search|Show more|No pinned tasks|No pinned Spaces|No pinned artifacts|No recent threads|⌘K)$/i.test(trimmed) ||
    /^(Answer|Model|Ask a follow-up|Instant answers at your fingertips|Continue with Google Continue with Apple|Continue with email|Single sign-on \(SSO\)|Close|Allow all Only necessary)$/i.test(trimmed) ||
    /^\d+\s+sources?$/i.test(trimmed) ||
    /^Completed\s+\d+\s+steps?$/i.test(trimmed) ||
    /^Prepared using\s+/i.test(trimmed) ||
    /^!?\[?Image\s+\d+/i.test(trimmed) ||
    /^Viewing a shared thread/i.test(trimmed) ||
    /^Your follow-ups will be private/i.test(trimmed) ||
    /^By continuing, you agree to our/i.test(trimmed) ||
    /^Title:\s*/i.test(trimmed) ||
    /^Published Time:\s*/i.test(trimmed) ||
    /^URL Source:\s*/i.test(trimmed) ||
    /^Markdown Content:\s*/i.test(trimmed) ||
    /^Cookie Policy$/i.test(trimmed) ||
    /^We use cookies, pixels, SDKs, APIs/i.test(trimmed)
}

function prepareConversationDisplayText(text) {
  return String(text || "")
    .split("\n")
    .filter(line => {
      const trimmed = line.trim()
      return trimmed && !isPerplexityUiLine(line)
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

function repairPerplexityDisplayMessages(messages) {
  const repaired = []
  let skippedPerplexityMetadata = false

  const appendCleanedAiText = (message, lines) => {
    const cleaned = prepareConversationDisplayText(lines.join("\n"))
    if (cleaned) repaired.push({ ...message, text: cleaned })
  }

  const appendQuestionAndAnswer = (message, lines) => {
    const contentLines = lines.filter(line => line?.trim() && !isPerplexityUiLine(line))
    const question = contentLines[0]?.trim()
    const answer = prepareConversationDisplayText(contentLines.slice(1).join("\n"))

    if (question) repaired.push({ role: "human", text: question })
    if (answer) repaired.push({ ...message, text: answer })
  }

  for (const message of messages) {
    const text = message.text.trim()
    if (!text || isPerplexityUiLine(text)) {
      if (message.role !== "ai") skippedPerplexityMetadata = true
      continue
    }

    if (message.role !== "ai") {
      repaired.push(message)
      skippedPerplexityMetadata = false
      continue
    }

    const lines = text.split("\n").map(line => line.trim())

    if (skippedPerplexityMetadata) {
      appendQuestionAndAnswer(message, lines)
      skippedPerplexityMetadata = false
      continue
    }

    skippedPerplexityMetadata = false

    const imageIndices = lines
      .map((line, index) => (/^!?\[?Image\s+\d+/i.test(line) ? index : -1))
      .filter(index => index >= 0)

    if (imageIndices.length === 0) {
      appendCleanedAiText(message, lines)
      continue
    }

    appendCleanedAiText(message, lines.slice(0, imageIndices[0]))

    imageIndices.forEach((imageIndex, index) => {
      const nextImageIndex = imageIndices[index + 1] ?? lines.length
      appendQuestionAndAnswer(message, lines.slice(imageIndex + 1, nextImageIndex))
    })
  }

  return repaired
}

function hasPerplexityTranscriptMarkers(transcript) {
  return /^Markdown Content:\s*/im.test(transcript) ||
    /^URL Source:\s*https?:\/\/(?:www\.)?perplexity\.ai/im.test(transcript) ||
    /^Completed\s+\d+\s+steps?/im.test(transcript) ||
    /^\d+\s+sources?$/im.test(transcript) ||
    /^Viewing a shared thread/im.test(transcript) ||
    /^Your follow-ups will be private/im.test(transcript) ||
    /^Follow-ups$/im.test(transcript)
}

function parsePerplexityRawTranscript(transcript) {
  if (!hasPerplexityTranscriptMarkers(transcript)) return []
  if (new RegExp(`^(?:${CONVERSATION_SPEAKER_PATTERN})\\s*:`, "m").test(normalizeConversationSpeakerBoundaries(transcript))) return []

  const allLines = String(transcript || "")
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean)

  const displayLine = line => line.trim()
  const isContentLine = line => {
    const trimmed = line.trim()
    return trimmed && !/^!\[[^\]]*\]\([^)]+\)/.test(trimmed) && !isPerplexityUiLine(line)
  }

  const stepIndices = allLines
    .map((line, index) => (/^Completed\s+\d+\s+steps?$/i.test(line) ? index : -1))
    .filter(index => index >= 0)
  const sourceIndices = allLines
    .map((line, index) => (/^\d+\s+sources?$/i.test(line) ? index : -1))
    .filter(index => index >= 0)

  const appendRawQuestionAndAnswer = (lines, targetMessages) => {
    const contentLines = lines.filter(isContentLine).map(displayLine)
    const question = contentLines[0]
    const answer = prepareConversationDisplayText(contentLines.slice(1).join("\n"))

    if (question) targetMessages.push({ role: "human", text: question })
    if (answer) targetMessages.push({ role: "ai", text: answer })
  }

  if (sourceIndices.length > 0) {
    const turns = []
    const contentIndicesBetween = (startIndex, endIndex) => allLines
      .map((line, index) => (index >= startIndex && index < endIndex && isContentLine(line) ? index : -1))
      .filter(index => index >= 0)
    const stepQuestionIndices = stepIndices
      .map(stepIndex => {
        for (let index = stepIndex - 1; index >= 0; index -= 1) {
          if (isContentLine(allLines[index])) return index
        }
        return -1
      })
      .filter(index => index >= 0)
    const appendIndexedQuestionAndAnswer = (order, questionIndex, answerIndices) => {
      const question = displayLine(allLines[questionIndex])
      const answer = prepareConversationDisplayText(answerIndices.map(index => allLines[index]).join("\n"))

      if (question) turns.push({ order: questionIndex, message: { role: "human", text: question } })
      if (answer) turns.push({ order, message: { role: "ai", text: answer } })
    }
    const appendSegment = (startIndex, endIndex) => {
      const indices = contentIndicesBetween(startIndex, endIndex)
      if (indices.length < 2) return

      let firstQuestionIndex = indices[0]
      const firstQuestion = displayLine(allLines[firstQuestionIndex])
      const expandedQuestionIndex = indices.slice(1).find(index => {
        const candidate = displayLine(allLines[index])
        const prefix = firstQuestion.replace(/\.\.\.$/, "").trim()
        return firstQuestion.endsWith("...") && candidate.length > firstQuestion.length && candidate.startsWith(prefix)
      })

      if (expandedQuestionIndex !== undefined) firstQuestionIndex = expandedQuestionIndex

      const question = displayLine(allLines[firstQuestionIndex])
      let lastQuestionIndex = firstQuestionIndex

      for (const index of indices.slice(1)) {
        if (displayLine(allLines[index]) === question) lastQuestionIndex = index
      }

      appendIndexedQuestionAndAnswer(
        lastQuestionIndex + 1,
        firstQuestionIndex,
        indices.filter(index => index > lastQuestionIndex)
      )
    }

    appendSegment(0, sourceIndices[0])
    sourceIndices.forEach((sourceIndex, index) => {
      const nextSourceIndex = sourceIndices[index + 1] ?? allLines.length
      const nextStepQuestionIndex = stepQuestionIndices.find(questionIndex =>
        questionIndex > sourceIndex && questionIndex < nextSourceIndex
      )
      appendSegment(sourceIndex + 1, nextStepQuestionIndex ?? nextSourceIndex)
    })
    stepIndices.forEach((stepIndex, index) => {
      const questionIndex = stepQuestionIndices[index]
      if (questionIndex === undefined) return

      const nextSourceIndex = sourceIndices.find(sourceIndex => sourceIndex > stepIndex) ?? allLines.length
      appendIndexedQuestionAndAnswer(
        stepIndex + 1,
        questionIndex,
        contentIndicesBetween(stepIndex + 1, nextSourceIndex)
      )
    })

    return turns.sort((a, b) => a.order - b.order).map(turn => turn.message)
  }

  if (stepIndices.length === 0) {
    const imageIndices = allLines
      .map((line, index) => (/^!?\[?Image\s+\d+/i.test(line) ? index : -1))
      .filter(index => index >= 0)
    const messages = []

    if (imageIndices.length === 0) {
      appendRawQuestionAndAnswer(allLines, messages)
      return messages
    }

    appendRawQuestionAndAnswer(allLines.slice(0, imageIndices[0]), messages)
    imageIndices.forEach((imageIndex, index) => {
      const nextImageIndex = imageIndices[index + 1] ?? allLines.length
      appendRawQuestionAndAnswer(allLines.slice(imageIndex + 1, nextImageIndex), messages)
    })
    return messages
  }

  const messages = []

  stepIndices.forEach((stepIndex, index) => {
    let questionIndex = -1

    for (let lineIndex = stepIndex - 1; lineIndex >= 0; lineIndex -= 1) {
      if (isContentLine(allLines[lineIndex])) {
        questionIndex = lineIndex
        break
      }
    }

    if (questionIndex < 0) return

    const nextStepIndex = stepIndices[index + 1] ?? allLines.length
    let endIndex = nextStepIndex

    for (let lineIndex = stepIndex + 1; lineIndex < nextStepIndex; lineIndex += 1) {
      if (/^(Follow-ups|Viewing a shared thread|Search)$/i.test(allLines[lineIndex])) {
        endIndex = lineIndex
        break
      }
    }

    const question = displayLine(allLines[questionIndex])
    const answer = prepareConversationDisplayText(
      allLines.slice(stepIndex + 1, endIndex).filter(isContentLine).join("\n")
    )

    if (question) messages.push({ role: "human", text: question })
    if (answer) messages.push({ role: "ai", text: answer })
  })

  return messages
}

function isConversationDateSeparator(text) {
  const normalized = text.trim()
  return /^(today|yesterday)$/i.test(normalized) ||
    /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i.test(normalized) ||
    /^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(,\s*\d{4})?$/i.test(normalized)
}

function stripLeadingConversationLabels(text) {
  let cleaned = text.trim()
  let matched = true

  while (matched) {
    matched = false
    cleaned = cleaned.replace(new RegExp(`^(?:${CONVERSATION_SPEAKER_PATTERN})\\s*:\\s*`, "i"), () => {
      matched = true
      return ""
    })
  }

  return cleaned.trim()
}

function cleanConversationMessageText(text) {
  const cleaned = stripLeadingConversationLabels(text
    .replace(/^You said\s*/i, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim())

  return isConversationDateSeparator(cleaned) ? "" : cleaned
}

const CONVERSATION_SPEAKER_PATTERN = "Human|User|You|Claude|ChatGPT|Gemini|Meta AI|Perplexity|Grok|DeepSeek|Kimi AI|Kimi|Assistant|AI"

function normalizeConversationSpeakerBoundaries(transcript) {
  return String(transcript || '')
    .replace(new RegExp(`(^|\\n)\\s*(${CONVERSATION_SPEAKER_PATTERN})\\s*:`, "g"), "$1$2:")
    .replace(new RegExp(`([^\\n])\\s+((?:${CONVERSATION_SPEAKER_PATTERN})\\s*:)`, "g"), "$1\n$2")
}

function parseSpeakerLabelledTranscript(transcript) {
  const normalizedTranscript = normalizeConversationSpeakerBoundaries(transcript)
  const turns = normalizedTranscript
    .split(new RegExp(`(?=^(?:${CONVERSATION_SPEAKER_PATTERN})\\s*:)`, "gm"))
    .map(turn => turn.trim())
    .filter(Boolean)

  return turns.flatMap(turn => {
    const match = turn.match(new RegExp(`^(${CONVERSATION_SPEAKER_PATTERN})\\s*:\\s*([\\s\\S]*)$`))
    if (!match) return []

    const speaker = match[1]
    const rawBody = match[2].trim()
    const nestedTurns = normalizeConversationSpeakerBoundaries(rawBody)
      .split(new RegExp(`(?=^(?:${CONVERSATION_SPEAKER_PATTERN})\\s*:)`, "gm"))
      .map(turn => turn.trim())
      .filter(Boolean)
    const innerMatch = normalizeConversationSpeakerBoundaries(rawBody).match(new RegExp(`^(${CONVERSATION_SPEAKER_PATTERN})\\s*:`))

    if (innerMatch && (nestedTurns.length > 1 || innerMatch[1] !== speaker)) {
      return parseSpeakerLabelledTranscript(rawBody)
    }

    const text = cleanConversationMessageText(rawBody)
    if (!text) return []

    if (/^(Human|User|You)$/.test(speaker)) {
      return [{ role: "human", text }]
    }

    return [{ role: "ai", text }]
  })
}

function parseTranscriptToMessages(transcript) {
  const messages = []
  const perplexityMessages = parsePerplexityRawTranscript(transcript)

  if (perplexityMessages.length > 0) {
    messages.push(...perplexityMessages)
  }
  // Speaker-labelled format: "User:" / "Claude:" / "ChatGPT:" / "Gemini:" / "Meta AI:" / "Perplexity:" etc
  else if (new RegExp(`^(?:${CONVERSATION_SPEAKER_PATTERN})\\s*:`, "m").test(normalizeConversationSpeakerBoundaries(transcript))) {
    messages.push(...parseSpeakerLabelledTranscript(transcript))
  }
  // Claude format: "Claude responded:" and "You said:"
  else if (/^(Claude responded:|You said:)/m.test(transcript)) {
    const turns = transcript.split(/(?=Claude responded:|You said:)/)
    for (const turn of turns) {
      const trimmed = turn.trim()
      if (!trimmed) continue
      if (trimmed.startsWith("Claude responded:")) {
        const text = cleanConversationMessageText(trimmed.replace(/^Claude responded:\s*/, ""))
        if (text) messages.push({ role: "ai", text })
      } else if (trimmed.startsWith("You said:")) {
        const text = cleanConversationMessageText(trimmed.replace(/^You said:\s*/, ""))
        if (text) messages.push({ role: "human", text })
      }
    }
  }
  // ChatGPT / plain format: alternate paragraphs
  else {
    const blocks = transcript.split(/\n{2,}/).filter(b => b.trim())
    blocks.forEach((block, i) => {
      messages.push({ role: i % 2 === 0 ? "human" : "ai", text: block.trim() })
    })
  }

  return rebalanceAllAiConversation(dedupeConversationMessages(repairPerplexityDisplayMessages(messages)))
}

function ConversationModal({ segments = [], onClose }) {
  useEffect(() => {
    const handleKey = (e) => { if (e.key === "Escape") onClose() }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose])

  const visibleSegments = segments.filter(segment => segment?.transcript?.trim())
  if (visibleSegments.length === 0) return null

  return (
    <div className="modal-overlay modal-overlay-front" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal">
        <div className="modal-header">
          <span className="modal-title">Original Conversation</span>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          {visibleSegments.map((segment, segmentIndex) => {
            const displayMessages = parseTranscriptToMessages(segment.transcript)

            return (
              <Fragment key={segmentIndex}>
                {segmentIndex > 0 && <div className="conversation-segment-divider" />}
                {segment.timestamp && (
                  <div className="conversation-segment-header">
                    <span className="conversation-time-stamp">{formatHistoryTimestamp(segment.timestamp)}</span>
                  </div>
                )}
                {displayMessages.length > 0 ? displayMessages.map((msg, i) => (
                  <div key={i} className={msg.role === "human" ? "msg-row-human" : "msg-row-ai"}>
                    <div className={`msg-bubble ${msg.role === "human" ? "msg-bubble-human" : "msg-bubble-ai"}`}>
                      <span className={`msg-role ${msg.role === "human" ? "msg-role-human" : "msg-role-ai"}`}>
                        {msg.role === "human" ? "You" : "AI"}
                      </span>
                      <MessageMarkdown text={msg.text} />
                    </div>
                  </div>
                )) : (
                  <MessageMarkdown text={segment.transcript} className="modal-plain-text" />
                )}
              </Fragment>
            )
          })}
        </div>

        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}

const CHAT_LINK_PLATFORM_BRANDING = {
  chatgpt: {
    label: "ChatGPT",
    logo: chatGptLogo,
    className: "chat-link-card--chatgpt",
  },
  claude: {
    label: "Claude",
    logo: claudeLogo,
    className: "chat-link-card--claude",
  },
  grok: {
    label: "Grok",
    logo: grokLogo,
    className: "chat-link-card--grok",
  },
  perplexity: {
    label: "Perplexity",
    logo: perplexityLogo,
    className: "chat-link-card--perplexity",
  },
  kimi: {
    label: "Kimi",
    logo: kimiLogo,
    className: "chat-link-card--kimi",
  },
  gemini: {
    label: "Gemini",
    logo: geminiLogo,
    className: "chat-link-card--gemini",
  },
  meta: {
    label: "Meta AI",
    logo: metaLogo,
    className: "chat-link-card--meta",
  },
  deepseek: {
    label: "DeepSeek",
    logo: deepseekLogo,
    className: "chat-link-card--deepseek",
  },
}

function ChatLinkCard({ url, host, copied, order, compact = false, onOpen, onCopy, onRemove, onViewConversation }) {
  const platform = platformFromUrl(url)
  const branding = platform ? CHAT_LINK_PLATFORM_BRANDING[platform] : null

  return (
    <div
      className={`chat-link-card${branding ? ` ${branding.className}` : ""}${compact ? " chat-link-card-compact" : ""}`}
      title={branding ? `Open ${branding.label} link` : "Open chat link"}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onOpen()
        }
      }}
    >
      {onRemove && (
        <button
          className="chat-link-card-close"
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          type="button"
          aria-label="Remove chat link"
          title="Remove chat link"
        >
          ×
        </button>
      )}
      <div className="chat-link-topline">
        <div className="chat-link-icon" aria-hidden="true">URL</div>
        {order !== undefined && <div className="chat-link-order">#{order}</div>}
      </div>
      {branding && (
        <img className="chat-link-platform-logo" src={branding.logo} alt="" aria-hidden="true" />
      )}
      <div className="chat-link-title">
        {compact ? "Original chat link" : branding ? branding.label : "Chat link"}
      </div>
      <div className="chat-link-host">{host}</div>
      <div className="chat-link-url">{url}</div>
      <button
        className="chat-link-copy"
        onClick={onCopy}
        type="button"
        aria-label={copied ? "Copied link address" : "Copy link address"}
        title={copied ? "Copied" : "Copy link address"}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      </button>
      {onViewConversation && (
        <button
          className="chat-link-view"
          onClick={(e) => {
            e.stopPropagation()
            onViewConversation()
          }}
          type="button"
          aria-label="View imported conversation"
          title="View imported conversation"
        >
          View chat
        </button>
      )}
    </div>
  )
}

function TextAttachmentCard({ text, order, timestamp, onViewConversation }) {
  return (
    <div className="chat-text-card">
      <div className="chat-link-topline">
        <div className="chat-text-icon" aria-hidden="true">TXT</div>
        {order !== undefined && <div className="chat-link-order">#{order}</div>}
      </div>
      <div className="chat-link-title">Text addition</div>
      {timestamp && <div className="chat-text-meta">{formatHistoryTimestamp(timestamp)}</div>}
      <div className="chat-text-preview">{text}</div>
      {onViewConversation && (
        <button
          className="chat-link-view"
          onClick={onViewConversation}
          type="button"
          aria-label="View conversation"
          title="View conversation"
        >
          View chat
        </button>
      )}
    </div>
  )
}

function SearchIcon() {
  return (
    <svg className="nav-search-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M13 13L17 17" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function SearchMenuModal({ onClose, previousSearch, onSelectPrevious, onSelectNew }) {
  const ref = useRef(null)

  useEffect(() => {
    const handleKey = (e) => { if (e.key === "Escape") onClose() }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose])

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal modal-search-menu" ref={ref}>
        <div className="modal-header">
          <span className="modal-title">Search notes</span>
          <button className="modal-close" onClick={onClose} aria-label="Close search">×</button>
        </div>
        <div className="modal-body search-menu-body">
          <p className="notes-search-subtitle">Continue a previous search or start a new one.</p>
          <div className="search-menu-options">
            <button
              className="search-menu-option"
              type="button"
              disabled={!previousSearch}
              onClick={onSelectPrevious}
            >
              <span className="search-menu-option-label">Previous search</span>
              {previousSearch ? (
                <span className="search-menu-option-preview">{previousSearch.query}</span>
              ) : (
                <span className="search-menu-option-preview search-menu-option-preview-muted">No previous search yet</span>
              )}
            </button>
            <button className="search-menu-option search-menu-option-accent" type="button" onClick={onSelectNew}>
              <span className="search-menu-option-label">New search</span>
              <span className="search-menu-option-preview">Ask a new question about your notes</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function NotesSearchModal({
  onClose,
  onBack,
  query,
  onQueryChange,
  onSubmit,
  loading,
  error,
  result,
  signedIn,
  onSignIn,
  onViewConversation,
}) {
  const ref = useRef(null)

  useEffect(() => {
    const handleKey = (e) => { if (e.key === "Escape") onClose() }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose])

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal modal-search" ref={ref}>
        <div className="modal-header">
          <div className="modal-header-start">
            {onBack && (
              <button className="modal-back" type="button" onClick={onBack} aria-label="Back to search options">
                ‹
              </button>
            )}
            <span className="modal-title">Ask your notes</span>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close search">×</button>
        </div>
        <div className="modal-body notes-search-modal-body">
          <p className="notes-search-subtitle">
            {signedIn
              ? "Search across everything you have saved in Prism."
              : "Sign in to search all saved notes, or ask about the notes in your current chat."}
          </p>

          <form className="notes-search-form" onSubmit={onSubmit}>
            <input
              className="notes-search-input"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="What did I learn about deployment strategies?"
              disabled={loading}
              autoFocus
            />
            <button className="btn-accent notes-search-button" type="submit" disabled={loading || !query.trim()}>
              {loading && <span className="spinner" />}
              {loading ? "Searching..." : "Ask"}
            </button>
          </form>

          {!signedIn && (
            <p className="notes-search-hint">
              <button className="notes-search-link" type="button" onClick={onSignIn}>
                Sign in
              </button>
              {" "}to search notes saved across all your chats.
            </p>
          )}

          {error && <div className="error-box notes-search-error">{error}</div>}

          {result && (
            <div className="notes-search-results">
              <div className="notes-search-answer">
                <p className="notes-search-answer-label">Answer</p>
                <p className="notes-search-answer-text">{result.answer}</p>
              </div>

              {result.relevantNotes.length > 0 && (
                <div className="notes-search-relevant">
                  <p className="notes-search-relevant-label">
                    {result.relevantNotes.length} relevant note{result.relevantNotes.length === 1 ? "" : "s"}
                  </p>
                  <div className="notes-grid notes-search-grid">
                    {result.relevantNotes.map((note, index) => (
                      <NoteCard
                        key={note.id}
                        number={index + 1}
                        title={note.title}
                        content={note.content}
                        source={note.source}
                        colorIndex={note.colorIndex ?? index}
                        onColorChange={() => {}}
                        onViewConversation={() => handleViewNoteConversation(note)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function CardCloseButton({ onClick, label, title = "Delete" }) {
  return (
    <button
      type="button"
      className="card-close-button"
      onClick={onClick}
      aria-label={label}
      title={title}
    >
      ×
    </button>
  )
}

function NoteCard({ number, title, content, source, colorIndex, onColorChange, onViewConversation, onDelete }) {
  const [copied, setCopied] = useState(false)
  const [contextMenu, setContextMenu] = useState(null)
  const color = TOPIC_COLORS[colorIndex % TOPIC_COLORS.length]

  function handleCopy() {
    navigator.clipboard.writeText(`${title}\n\n${content}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleRightClick(e) {
    e.preventDefault()
    setContextMenu({ x: e.clientX, y: e.clientY })
  }

  return (
    <>
      <div className={`note-card ${color.colorClass}`} onContextMenu={handleRightClick}>
        {onDelete && (
          <CardCloseButton
            onClick={(e) => {
              e.stopPropagation()
              onDelete()
            }}
            label={`Delete ${title}`}
            title="Delete note"
          />
        )}
        <span className={`note-tag ${color.tagClass}`}>{number}</span>
        <h2 className="note-title">{title}</h2>
        <p className="note-content">{content}</p>
        <div className="note-footer">
          <span className="note-hint">Right click to label</span>
          <div className="note-actions">
            {source?.trim() && (
              <button className="btn-card" onClick={onViewConversation}>View chat</button>
            )}
            <button
              className="btn-card"
              style={copied ? { color: color.dot } : {}}
              onClick={handleCopy}
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      </div>

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onSelectColor={onColorChange}
          onClose={() => setContextMenu(null)}
        />
      )}
    </>
  )
}

function AuthModal({ onClose }) {
  const [mode, setMode] = useState("signin")
  const [username, setUsername] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState("")
  const ref = useRef(null)

  useEffect(() => {
    const handleKey = (e) => { if (e.key === "Escape") onClose() }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose])

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setErr("")

    try {
      if (mode === "signup") {
        await signUpWithProfile({ username, email, password })
      } else {
        await signInWithPassword({ email, password })
      }
      onClose()
    } catch (error) {
      setErr(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal" ref={ref} style={{ maxWidth: 400 }}>
        <div className="modal-header">
          <span className="modal-title">{mode === "signup" ? "Create your Prism account" : "Sign in to Prism"}</span>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <p style={{ color: "rgba(255,255,255,0.45)", margin: 0, lineHeight: 1.6 }}>
                {mode === "signup"
                  ? "Choose a username and password. Your chats and cards will save to this account automatically."
                  : "Use your email and password to reopen your saved chats."}
              </p>
              {mode === "signup" && (
                <input
                  className="search-input"
                  type="text"
                  required
                  minLength={3}
                  placeholder="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  style={{ width: "100%", boxSizing: "border-box" }}
                />
              )}
              <input
                className="search-input"
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ width: "100%", boxSizing: "border-box" }}
              />
              <input
                className="search-input"
                type="password"
                required
                minLength={6}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: "100%", boxSizing: "border-box" }}
              />
              {err && <p style={{ color: "#c07070", margin: 0, fontSize: 13 }}>{err}</p>}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <button
                  className="btn-ghost"
                  type="button"
                  onClick={() => {
                    setMode(mode === "signup" ? "signin" : "signup")
                    setErr("")
                  }}
                >
                  {mode === "signup" ? "I already have an account" : "Create account"}
                </button>
                <button className="btn-accent" type="submit" disabled={loading}>
                  {loading ? "Working…" : mode === "signup" ? "Create account" : "Sign in"}
                </button>
              </div>
            </form>
        </div>
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}

const NOTION_RETURN_STORAGE_KEY = "prism-notion-return"
const NOTION_DEFAULT_DESTINATION_KEY = "prism-notion-default-destination"

function readStoredNotionDestination() {
  try {
    const raw = localStorage.getItem(NOTION_DEFAULT_DESTINATION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed?.id || !parsed?.type) return null
    return parsed
  } catch {
    return null
  }
}

function storeNotionDestination(destination) {
  try {
    localStorage.setItem(
      NOTION_DEFAULT_DESTINATION_KEY,
      JSON.stringify({
        id: destination.id,
        type: destination.type,
        title: destination.title,
      })
    )
  } catch {}
}

function pickNotionDestination(destinations) {
  if (!destinations.length) return null
  const stored = readStoredNotionDestination()
  if (stored) {
    const match = destinations.find(item => item.id === stored.id)
    if (match) return match
  }
  return destinations[0]
}

function NotionExportModal({ exportContext, onClose }) {
  const [loading, setLoading] = useState(true)
  const [connected, setConnected] = useState(false)
  const [workspaceName, setWorkspaceName] = useState("")
  const [destinations, setDestinations] = useState([])
  const [selectedDestinationId, setSelectedDestinationId] = useState("")
  const [connecting, setConnecting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [successMessage, setSuccessMessage] = useState("")
  const [err, setErr] = useState("")
  const [awaitingDestinationPick, setAwaitingDestinationPick] = useState(false)
  const autoExportAttemptedRef = useRef(false)

  useEffect(() => {
    const handleKey = (event) => { if (event.key === "Escape") onClose() }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose])

  async function runExport(destination) {
    if (!destination) {
      setErr("Choose a Notion page or database.")
      return false
    }

    setExporting(true)
    setErr("")
    setSuccessMessage("")
    setSelectedDestinationId(destination.id)

    try {
      const result = await exportNotesToNotion({
        destinationId: destination.id,
        destinationType: destination.type,
        notes: exportContext.notes,
      })
      storeNotionDestination(destination)
      setSuccessMessage(
        `Exported ${result.exportedCount} note${result.exportedCount === 1 ? "" : "s"} to Notion.`
      )
      setAwaitingDestinationPick(false)
      return true
    } catch (error) {
      setErr(error.message)
      setAwaitingDestinationPick(true)
      return false
    } finally {
      setExporting(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    autoExportAttemptedRef.current = false

    async function loadNotionState() {
      setLoading(true)
      setErr("")
      setSuccessMessage("")
      setAwaitingDestinationPick(false)

      try {
        const status = await fetchNotionStatus()
        if (cancelled) return

        setConnected(Boolean(status.connected))
        setWorkspaceName(status.workspaceName || "")

        if (!status.connected) {
          setDestinations([])
          setSelectedDestinationId("")
          return
        }

        const destinationData = await fetchNotionDestinations()
        if (cancelled) return

        const items = destinationData.destinations || []
        setDestinations(items)

        if (items.length === 0) {
          setSelectedDestinationId("")
          setAwaitingDestinationPick(true)
          setErr("No Notion pages found. Open a page in Notion, add your Prism integration under Connections, then try again.")
          return
        }

        const preferred = pickNotionDestination(items)
        setSelectedDestinationId(preferred?.id || items[0].id)

        if (preferred && !autoExportAttemptedRef.current) {
          autoExportAttemptedRef.current = true
          await runExport(preferred)
          if (cancelled) return
          return
        }

        setAwaitingDestinationPick(true)
      } catch (error) {
        if (!cancelled) setErr(error.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadNotionState()
    return () => { cancelled = true }
  }, [exportContext.conversation.id, exportContext.autoExportAfterConnect])

  async function handleConnect() {
    setConnecting(true)
    setErr("")
    try {
      sessionStorage.setItem(
        NOTION_RETURN_STORAGE_KEY,
        JSON.stringify({ conversationId: exportContext.conversation.id })
      )
      const { url } = await startNotionOAuth()
      if (!url) {
        throw new Error('Notion did not return an authorization URL.')
      }
      window.location.assign(url)
    } catch (error) {
      setErr(error.message)
      setConnecting(false)
    }
  }

  async function handleExport() {
    const destination = destinations.find(item => item.id === selectedDestinationId)
    await runExport(destination)
  }

  async function handleDestinationChange(event) {
    const nextId = event.target.value
    setSelectedDestinationId(nextId)
    if (exporting || successMessage) return

    const destination = destinations.find(item => item.id === nextId)
    if (destination && awaitingDestinationPick) {
      await runExport(destination)
    }
  }

  const noteCount = exportContext.notes.length
  const selectedDestination = destinations.find(item => item.id === selectedDestinationId)
  const showDestinationPicker = connected && !loading && (awaitingDestinationPick || exporting) && !successMessage

  return (
    <div className="modal-overlay" onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="modal notion-export-modal">
        <div className="modal-header">
          <span className="modal-title">Export to Notion</span>
          <button className="modal-close" type="button" onClick={onClose}>×</button>
        </div>

        <div className="modal-body notion-export-body">
          <p className="notion-export-lead">
            {connected
              ? exporting
                ? `Exporting ${noteCount} note${noteCount === 1 ? "" : "s"} from "${exportContext.title}" to Notion…`
                : successMessage
                  ? `Your notes from "${exportContext.title}" are in Notion.`
                  : `Choose where to send ${noteCount} note${noteCount === 1 ? "" : "s"} from "${exportContext.title}". Each note becomes its own Notion page.`
              : "Connect your Notion account to export each note as a separate page with its title and content."}
          </p>

          {loading && <p className="notion-export-muted">Checking Notion connection…</p>}
          {exporting && !loading && <p className="notion-export-muted">Creating pages in Notion…</p>}

          {showDestinationPicker && (
            <div className="notion-export-connected">
              <p className="notion-export-workspace">
                Connected to {workspaceName || "Notion"}
              </p>

              <label className="notion-export-label" htmlFor="notion-destination">
                Destination page or database
              </label>
              <select
                id="notion-destination"
                className="notion-export-select"
                value={selectedDestinationId}
                onChange={handleDestinationChange}
                disabled={exporting || destinations.length === 0}
              >
                {destinations.length === 0 && (
                  <option value="">No pages or databases found</option>
                )}
                {destinations.map(destination => (
                  <option key={destination.id} value={destination.id}>
                    {destination.type === "database" ? "Database" : "Page"} · {destination.title}
                  </option>
                ))}
              </select>

              {selectedDestination && (
                <p className="notion-export-hint">
                  Notes will be created inside{" "}
                  {selectedDestination.type === "database" ? "this database" : "this page"}.
                </p>
              )}
            </div>
          )}

          {err && <p className="notion-export-error">{err}</p>}
          {successMessage && <p className="notion-export-success">{successMessage}</p>}
        </div>

        <div className="modal-footer notion-export-footer">
          <button className="btn-ghost" type="button" onClick={onClose}>
            {successMessage ? "Close" : "Cancel"}
          </button>

          {!loading && !connected && (
            <button
              className="btn-accent"
              type="button"
              onClick={handleConnect}
              disabled={connecting}
            >
              {connecting ? "Redirecting…" : "Connect Notion"}
            </button>
          )}

          {!loading && connected && awaitingDestinationPick && !successMessage && !exporting && (
            <button
              className="btn-accent"
              type="button"
              onClick={handleExport}
              disabled={!selectedDestinationId || destinations.length === 0}
            >
              Export
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function formatHistoryTimestamp(value) {
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value))
}

const DETAIL_SLIDER_SEGMENT_COUNT = 12

const SPLIT_MODE_LABELS = {
  topic: "By Topic",
  "action-items": "By Action Items",
  qa: "By Q&A",
  importance: "By Importance",
  custom: "By Custom Keywords",
}

function getSplitModeLabel(mode) {
  return SPLIT_MODE_LABELS[mode] ?? null
}

function getSplitButtonLabel(loading, loadingMessage) {
  if (!loading) return "Split"
  switch (loadingMessage) {
    case "Fetching conversation...":
      return "Fetching..."
    case "Extracting topics...":
      return "Extracting..."
    default:
      return loadingMessage || "Splitting..."
  }
}

function DetailSlider({ value, onChange, disabled = false, readOnly = false }) {
  const segmentsRef = useRef(null)
  const trackWrapRef = useRef(null)

  const syncTrackMetrics = useCallback(() => {
    const segments = segmentsRef.current
    const trackWrap = trackWrapRef.current
    if (!segments || !trackWrap) return

    const segmentEls = segments.querySelectorAll(".detail-slider-segment")
    if (!segmentEls.length) return

    const thumbSize = parseFloat(getComputedStyle(trackWrap).getPropertyValue("--detail-slider-thumb-size")) || 10
    const thumbInset = thumbSize / 2
    const first = segmentEls[0]
    const last = segmentEls[segmentEls.length - 1]
    const lineStart = segments.offsetLeft + first.offsetLeft + first.offsetWidth / 2
    const lastDashRight = segments.offsetLeft + last.offsetLeft + last.offsetWidth
    const lineEnd = lastDashRight - thumbInset
    const travel = lineEnd - lineStart

    trackWrap.style.setProperty("--detail-slider-input-width", `${travel + thumbSize}px`)
    trackWrap.style.setProperty("--detail-slider-input-offset", `${lineStart - thumbInset}px`)
    trackWrap.style.setProperty("--detail-slider-track-measured-width", `${lastDashRight}px`)
    segments.style.width = `${segments.scrollWidth}px`
  }, [])

  useLayoutEffect(() => {
    syncTrackMetrics()
    const observer = new ResizeObserver(syncTrackMetrics)
    const segments = segmentsRef.current
    const trackWrap = trackWrapRef.current
    const slider = trackWrap?.closest(".detail-slider")
    if (segments) observer.observe(segments)
    if (slider) observer.observe(slider)
    window.addEventListener("resize", syncTrackMetrics)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", syncTrackMetrics)
    }
  }, [syncTrackMetrics])

  return (
    <div className={`detail-slider${readOnly ? " detail-slider-readonly" : ""}`}>
      <span className="detail-slider-label detail-slider-label--broad">Broad</span>
      <div className="detail-slider-track-wrap" ref={trackWrapRef}>
        <div className="detail-slider-segments" ref={segmentsRef} aria-hidden="true">
          {Array.from({ length: DETAIL_SLIDER_SEGMENT_COUNT }, (_, index) => {
            const progress = index === 0 ? 0 : (index - 1) / (DETAIL_SLIDER_SEGMENT_COUNT - 1)
            return (
              <span
                key={index}
                className="detail-slider-segment"
                style={
                  index === 0
                    ? undefined
                    : {
                        marginLeft: `calc(var(--detail-slider-dash-gap-broad) - ${progress} * (var(--detail-slider-dash-gap-broad) - var(--detail-slider-dash-gap-granular)))`,
                      }
                }
              />
            )
          })}
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={value}
          onChange={readOnly ? undefined : (e) => onChange?.(Number(e.target.value))}
          className="detail-slider-input"
          disabled={disabled || readOnly}
          aria-label={readOnly ? `Detail level: ${value}` : "Note detail level"}
          tabIndex={readOnly ? -1 : 0}
        />
      </div>
      <span className="detail-slider-label detail-slider-label--granular">Granular</span>
    </div>
  )
}

function NoteBatchMeta({ note }) {
  const hasTimestamp = Boolean(note.createdAt)
  const hasDetailLevel = note.detailLevel != null
  const splitModeLabel = getSplitModeLabel(note.splitMode)

  if (!hasTimestamp && !hasDetailLevel && !splitModeLabel) return null

  return (
    <div className="note-batch-meta">
      {hasTimestamp && <span className="note-batch-timestamp">{formatHistoryTimestamp(note.createdAt)}</span>}
      {(hasDetailLevel || splitModeLabel) && (
        <div className="note-batch-split-settings">
          {hasDetailLevel && <DetailSlider value={note.detailLevel} readOnly />}
          {splitModeLabel && <span className="note-batch-split-mode">{splitModeLabel}</span>}
        </div>
      )}
    </div>
  )
}

function noteBatchKey(note) {
  return note.createdAt || ""
}

function shouldShowNoteBatchDivider(items, currentIndex) {
  if (currentIndex === 0) return false

  const currentKey = noteBatchKey(items[currentIndex].note)
  const previousKey = noteBatchKey(items[currentIndex - 1].note)

  return Boolean(currentKey && currentKey !== previousKey)
}

function shouldShowNoteBatchStart(items, currentIndex) {
  return currentIndex === 0 && Boolean(noteBatchKey(items[currentIndex]?.note))
}

const DEFAULT_HISTORY_SORT = "newest"

const DEFAULT_CLUSTER_SORT = "most-notes"
const CLUSTER_SORT_STORAGE_KEY = "prism-cluster-sort"
const CLUSTER_VIEWS_STORAGE_KEY = "prism-cluster-views"

const CLUSTER_SORT_OPTIONS = [
  { id: "most-notes", label: "Most notes" },
  { id: "most-chats", label: "Most chats" },
  { id: "newest", label: "Newest" },
  { id: "oldest", label: "Oldest" },
  { id: "alphabetical", label: "Alphabetical" },
  { id: "most-viewed", label: "Most viewed" },
]

function readStoredClusterSort() {
  if (typeof localStorage === "undefined") return DEFAULT_CLUSTER_SORT

  const saved = localStorage.getItem(CLUSTER_SORT_STORAGE_KEY)
  if (!saved || !CLUSTER_SORT_OPTIONS.some(option => option.id === saved)) {
    return DEFAULT_CLUSTER_SORT
  }
  return saved
}

function readStoredClusterViews() {
  if (typeof localStorage === "undefined") return {}

  try {
    const saved = localStorage.getItem(CLUSTER_VIEWS_STORAGE_KEY)
    if (!saved) return {}
    const parsed = JSON.parse(saved)
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

function compareClusterTitles(a, b) {
  return a.title.localeCompare(b.title, undefined, { sensitivity: "base" })
}

function sortClustersByMode(clusters, sortMode, viewCounts) {
  const items = [...clusters]

  switch (sortMode) {
    case "most-chats":
      return items.sort((a, b) =>
        b.chatCount - a.chatCount ||
        b.noteCount - a.noteCount ||
        compareClusterTitles(a, b)
      )
    case "newest":
      return items.sort((a, b) => {
        const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0
        const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0
        if (bTime !== aTime) return bTime - aTime
        return compareClusterTitles(a, b)
      })
    case "oldest":
      return items.sort((a, b) => {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : Number.MAX_SAFE_INTEGER
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : Number.MAX_SAFE_INTEGER
        if (aTime !== bTime) return aTime - bTime
        return compareClusterTitles(a, b)
      })
    case "alphabetical":
      return items.sort(compareClusterTitles)
    case "most-viewed":
      return items.sort((a, b) => {
        const aViews = viewCounts[a.id] ?? 0
        const bViews = viewCounts[b.id] ?? 0
        if (bViews !== aViews) return bViews - aViews
        return b.noteCount - a.noteCount || compareClusterTitles(a, b)
      })
    case "most-notes":
    default:
      return items.sort((a, b) =>
        b.noteCount - a.noteCount ||
        b.chatCount - a.chatCount ||
        compareClusterTitles(a, b)
      )
  }
}

const HISTORY_SORT_OPTIONS = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "recently-viewed", label: "Most recently viewed" },
  { id: "most-topics", label: "Most topics" },
  { id: "starred", label: "Starred first" },
  { id: "platform", label: "By platform" },
]

const PLATFORM_LABELS = {
  claude: "Claude",
  chatgpt: "ChatGPT",
  upload: "Uploaded files",
  paste: "Pasted chats",
  other: "Other",
}

const PLATFORM_ORDER = ["claude", "chatgpt", "upload", "paste", "other"]

function getHostFromUrl(value) {
  try {
    return new URL(String(value).trim()).host.toLowerCase()
  } catch {
    return ""
  }
}

function platformFromUrl(url) {
  const host = getHostFromUrl(url)
  const normalized = String(url).trim().toLowerCase()
  if (host.includes("claude.ai")) return "claude"
  if (host.includes("chatgpt.com") || host.includes("chat.openai.com")) return "chatgpt"
  if (host.includes("grok.com") || host.includes("x.ai") || host.includes("x.com")) return "grok"
  if (host.includes("perplexity.ai") || host.includes("pplx.ai")) return "perplexity"
  if (host.includes("kimi.com") || host.includes("kimi.moonshot.cn") || host.includes("moonshot.cn")) return "kimi"
  if (host.includes("gemini.google.com") || normalized.includes("g.co/gemini")) return "gemini"
  if (host.includes("meta.ai") || normalized.includes("artifacts.meta.ai")) return "meta"
  if (host.includes("deepseek.com")) return "deepseek"
  return null
}

function getConversationPlatform(conversation) {
  const sourceUrl = conversation.source_url || ""

  if (sourceUrl.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(sourceUrl)
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === "string") {
            const platform = platformFromUrl(item)
            if (platform) return platform
          }
          if (item?.type === "link" && item.url) {
            const platform = platformFromUrl(item.url)
            if (platform) return platform
          }
        }
      }
    } catch { /* ignore */ }
  }

  const directPlatform = platformFromUrl(sourceUrl)
  if (directPlatform) return directPlatform

  if (conversation.source_type === "file") return "upload"
  if (conversation.source_type === "paste") return "paste"
  return "other"
}

function sortConversations(conversations, sortMode) {
  const items = [...conversations]

  switch (sortMode) {
    case "oldest":
      return items.sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    case "recently-viewed":
      return items.sort((a, b) => {
        const aViewed = a.last_viewed_at ? new Date(a.last_viewed_at).getTime() : 0
        const bViewed = b.last_viewed_at ? new Date(b.last_viewed_at).getTime() : 0
        if (bViewed !== aViewed) return bViewed - aViewed
        return new Date(b.created_at) - new Date(a.created_at)
      })
    case "most-topics":
      return items.sort((a, b) => {
        const diff = (b.topic_count ?? 0) - (a.topic_count ?? 0)
        if (diff !== 0) return diff
        return new Date(b.created_at) - new Date(a.created_at)
      })
    case "starred":
      return items.sort((a, b) => {
        if (Boolean(a.starred) !== Boolean(b.starred)) return a.starred ? -1 : 1
        return new Date(b.created_at) - new Date(a.created_at)
      })
    case "platform":
      return items.sort((a, b) => {
        const aPlatform = PLATFORM_ORDER.indexOf(getConversationPlatform(a))
        const bPlatform = PLATFORM_ORDER.indexOf(getConversationPlatform(b))
        if (aPlatform !== bPlatform) return aPlatform - bPlatform
        return new Date(b.created_at) - new Date(a.created_at)
      })
    case "newest":
    default:
      return items.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
  }
}

function buildHistoryListEntries(conversations, sortMode) {
  const sorted = sortConversations(conversations, sortMode)
  if (sortMode !== "platform") {
    return sorted.map(conversation => ({ type: "item", conversation }))
  }

  const entries = []
  let currentPlatform = null

  for (const conversation of sorted) {
    const platform = getConversationPlatform(conversation)
    if (platform !== currentPlatform) {
      currentPlatform = platform
      entries.push({ type: "divider", platform, label: PLATFORM_LABELS[platform] || "Other" })
    }
    entries.push({ type: "item", conversation })
  }

  return entries
}

const HISTORY_PANEL_DEFAULT_WIDTH = 280
const HISTORY_PANEL_MIN_WIDTH = 200
const HISTORY_PANEL_MAX_WIDTH = 520
const HISTORY_PANEL_COLLAPSED_WIDTH = 52
const HISTORY_PANEL_WIDTH_KEY = "prism-history-panel-width"

function clampHistoryPanelWidth(width) {
  return Math.min(HISTORY_PANEL_MAX_WIDTH, Math.max(HISTORY_PANEL_MIN_WIDTH, width))
}

function readStoredHistoryPanelWidth() {
  if (typeof localStorage === "undefined") return HISTORY_PANEL_DEFAULT_WIDTH

  const saved = localStorage.getItem(HISTORY_PANEL_WIDTH_KEY)
  if (!saved) return HISTORY_PANEL_DEFAULT_WIDTH

  const parsed = Number(saved)
  if (Number.isNaN(parsed)) return HISTORY_PANEL_DEFAULT_WIDTH

  return clampHistoryPanelWidth(parsed)
}

function HistoryStarButton({ starred, onToggle }) {
  return (
    <button
      type="button"
      className={`history-star-button ${starred ? "history-star-button-starred" : ""}`}
      onClick={onToggle}
      aria-label={starred ? "Unstar chat" : "Star chat"}
      title={starred ? "Unstar chat" : "Star chat"}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill={starred ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      >
        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 6.91-1.01L12 2z" />
      </svg>
    </button>
  )
}

const SHARE_DESTINATIONS = [
  { id: "notion", label: "Notion" },
  { id: "obsidian", label: "Obsidian" },
  { id: "google-docs", label: "Google Docs" },
  { id: "logseq", label: "Logseq" },
  { id: "markdown", label: "Markdown file" },
]

function sanitizeShareFilename(title) {
  return String(title || "prism-chat")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80) || "prism-chat"
}

function escapeYamlString(value) {
  return String(value || "").replace(/"/g, '\\"')
}

function buildShareNotesMarkdown(title, notes) {
  const body = notes.map(note => `## ${note.title}\n\n${note.content}`).join("\n\n---\n\n")
  return `# ${title}\n\n${body}`
}

function buildObsidianShareMarkdown(title, notes, createdAt) {
  const date = createdAt ? createdAt.split("T")[0] : ""
  const frontmatter = [
    "---",
    `title: "${escapeYamlString(title)}"`,
    date ? `date: ${date}` : null,
    "tags: [prism]",
    "---",
    "",
  ].filter(Boolean).join("\n")

  const body = notes.map(note => `## ${note.title}\n\n${note.content}`).join("\n\n")
  return `${frontmatter}${body}`
}

function buildLogseqShareMarkdown(title, notes, createdAt) {
  const date = createdAt ? createdAt.split("T")[0] : ""
  const properties = [
    `- title:: ${title}`,
    date ? `- created:: [[${date}]]` : null,
    "",
  ].filter(item => item !== null).join("\n")

  const body = notes.map(note => `- ## ${note.title}\n  ${note.content.replace(/\n/g, "\n  ")}`).join("\n\n")
  return `${properties}${body}`
}

function buildGoogleDocsShareText(title, notes) {
  const sections = notes.map(note => `${note.title}\n\n${note.content}`)
  return `${title}\n\n${sections.join("\n\n")}`
}

function downloadShareFile(filename, content, mimeType = "text/markdown") {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

async function exportConversationShare({ title, notes, createdAt, destination }) {
  const markdown = buildShareNotesMarkdown(title, notes)
  const filename = `${sanitizeShareFilename(title)}.md`

  switch (destination) {
    case "google-docs":
      await navigator.clipboard.writeText(buildGoogleDocsShareText(title, notes))
      return
    case "obsidian":
      downloadShareFile(filename, buildObsidianShareMarkdown(title, notes, createdAt))
      return
    case "logseq":
      downloadShareFile(filename, buildLogseqShareMarkdown(title, notes, createdAt))
      return
    case "markdown":
      downloadShareFile(filename, markdown)
      return
    default:
      throw new Error("Unknown share destination.")
  }
}

function getShareSuccessMessage(destination) {
  switch (destination) {
    case "google-docs":
      return "Copied for Google Docs"
    case "obsidian":
      return "Downloaded for Obsidian"
    case "logseq":
      return "Downloaded for Logseq"
    case "markdown":
      return "Markdown file downloaded"
    default:
      return "Shared"
  }
}

function ShareIcon() {
  return (
    <img className="share-icon-image" src={shareIcon} alt="" aria-hidden="true" />
  )
}

function ShareMenu({ conversation, onShare, onOpenNotionExport, shareStatus, variant = "history" }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const isActive = shareStatus?.id === conversation.id
  const isCanvas = variant === "canvas"

  useEffect(() => {
    if (!open) return
    function handleClick(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [open])

  async function handleSelect(destination) {
    setOpen(false)
    if (destination === "notion") {
      onOpenNotionExport(conversation)
      return
    }
    await onShare(conversation, destination)
  }

  return (
    <div
      className={isCanvas ? "canvas-share-menu" : "history-share-menu"}
      ref={containerRef}
    >
      <button
        type="button"
        className={`${isCanvas ? "canvas-share-button" : "history-share-button"}${open ? ` ${isCanvas ? "canvas-share-button-open" : "history-share-button-open"}` : ""}`}
        onClick={(event) => {
          event.stopPropagation()
          setOpen(prev => !prev)
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Share ${conversation.title}`}
        title="Share chat"
      >
        <ShareIcon />
      </button>

      {open && (
        <div
          className={isCanvas ? "canvas-share-dropdown" : "history-share-dropdown"}
          role="menu"
          aria-label="Share destination"
        >
          {SHARE_DESTINATIONS.map(option => (
            <button
              key={option.id}
              type="button"
              role="menuitem"
              className={isCanvas ? "canvas-share-option" : "history-share-option"}
              onClick={(event) => {
                event.stopPropagation()
                handleSelect(option.id)
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      {isActive && shareStatus.message && (
        <span className={isCanvas ? "canvas-share-status" : "history-share-status"}>
          {shareStatus.message}
        </span>
      )}
    </div>
  )
}

function HistoryRefreshButton({ loading, onClick }) {
  return (
    <button
      type="button"
      className="history-refresh-button"
      onClick={onClick}
      disabled={loading}
      aria-label="Refresh clusters"
      title="Refresh clusters"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={loading ? "history-refresh-icon-spinning" : ""}
      >
        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
        <path d="M21 3v6h-6" />
      </svg>
    </button>
  )
}

function HistoryClusterNote({ note, onSelectConversation }) {
  const chatTitle = note.conversationTitle || "Untitled chat"

  return (
    <button
      type="button"
      className="history-cluster-note"
      onClick={() => note.conversationId && onSelectConversation(note.conversationId)}
      disabled={!note.conversationId}
    >
      <span className="history-cluster-note-title">{note.title}</span>
      <span className="history-cluster-note-meta">{chatTitle}</span>
      <p className="history-cluster-note-excerpt">{note.content}</p>
    </button>
  )
}

function HistoryPanel({
  user,
  profile,
  conversations,
  activeId,
  loading,
  error,
  collapsed,
  onToggleCollapsed,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onToggleStar,
  onShareConversation,
  onOpenNotionExport,
}) {
  const [activeTab, setActiveTab] = useState("chats")
  const [shareStatus, setShareStatus] = useState(null)
  const [sortMode, setSortMode] = useState(DEFAULT_HISTORY_SORT)
  const [clusterSortMode, setClusterSortMode] = useState(readStoredClusterSort)
  const [clusterViewCounts, setClusterViewCounts] = useState(readStoredClusterViews)
  const [panelWidth, setPanelWidth] = useState(readStoredHistoryPanelWidth)
  const [isResizing, setIsResizing] = useState(false)
  const [clusters, setClusters] = useState(null)
  const [clustersLoading, setClustersLoading] = useState(false)
  const [clustersRefreshing, setClustersRefreshing] = useState(false)
  const [clustersError, setClustersError] = useState("")
  const [expandedClusterIds, setExpandedClusterIds] = useState(() => new Set())
  const [clustersLoaded, setClustersLoaded] = useState(false)
  const resizeStartRef = useRef({ x: 0, width: HISTORY_PANEL_DEFAULT_WIDTH })
  const clustersRequestRef = useRef(0)

  const historyEntries = useMemo(
    () => buildHistoryListEntries(conversations, sortMode),
    [conversations, sortMode]
  )

  const totalNotes = useMemo(
    () => conversations.reduce((sum, conversation) => sum + (conversation.topic_count ?? 0), 0),
    [conversations]
  )

  const sortedClusters = useMemo(
    () => sortClustersByMode(clusters ?? [], clusterSortMode, clusterViewCounts),
    [clusters, clusterSortMode, clusterViewCounts]
  )

  const panelStyle = collapsed
    ? { width: HISTORY_PANEL_COLLAPSED_WIDTH, flexBasis: HISTORY_PANEL_COLLAPSED_WIDTH }
    : { width: panelWidth, flexBasis: panelWidth }

  useEffect(() => {
    if (typeof localStorage === "undefined") return
    localStorage.setItem(HISTORY_PANEL_WIDTH_KEY, String(panelWidth))
  }, [panelWidth])

  useEffect(() => {
    try {
      localStorage.setItem(CLUSTER_SORT_STORAGE_KEY, clusterSortMode)
    } catch {}
  }, [clusterSortMode])

  useEffect(() => {
    if (!isResizing) return undefined

    function handlePointerMove(event) {
      const delta = event.clientX - resizeStartRef.current.x
      setPanelWidth(clampHistoryPanelWidth(resizeStartRef.current.width + delta))
    }

    function handlePointerUp() {
      setIsResizing(false)
    }

    document.addEventListener("pointermove", handlePointerMove)
    document.addEventListener("pointerup", handlePointerUp)
    return () => {
      document.removeEventListener("pointermove", handlePointerMove)
      document.removeEventListener("pointerup", handlePointerUp)
    }
  }, [isResizing])

  useEffect(() => {
    if (!isResizing) return undefined
    document.body.classList.add("history-panel-resizing")
    return () => document.body.classList.remove("history-panel-resizing")
  }, [isResizing])

  useEffect(() => {
    if (!user) {
      setClusters(null)
      setClustersLoaded(false)
      setExpandedClusterIds(new Set())
      setClustersError("")
    }
  }, [user])

  function mapSavedCardsToNotes(cards) {
    return cards.map(card => ({
      ...normalizeSavedNote(card),
      conversationTitle: card.conversations?.title ?? "Untitled chat",
    }))
  }

  async function loadStoredClusters() {
    if (!user) return
    if (clustersLoading) return

    const requestId = clustersRequestRef.current + 1
    clustersRequestRef.current = requestId
    setClustersLoading(true)
    setClustersError("")

    try {
      const [snapshot, cards] = await Promise.all([
        loadNoteClusterSnapshot(),
        loadSavedCardsWithConversations(),
      ])
      if (clustersRequestRef.current !== requestId) return

      const notes = mapSavedCardsToNotes(cards)
      if (!snapshot?.clusters?.length) {
        setClusters([])
        setExpandedClusterIds(new Set())
        return
      }

      setClusters(hydrateStoredClusters(snapshot.clusters, notes))
      setExpandedClusterIds(new Set())
    } catch (loadError) {
      if (clustersRequestRef.current !== requestId) return
      setClusters([])
      setClustersError(loadError.message)
    } finally {
      if (clustersRequestRef.current === requestId) {
        setClustersLoading(false)
        setClustersLoaded(true)
      }
    }
  }

  async function refreshClusters() {
    if (!user) return
    if (clustersRefreshing) return

    const requestId = clustersRequestRef.current + 1
    clustersRequestRef.current = requestId
    setClustersRefreshing(true)
    setClustersError("")

    try {
      const cards = await loadSavedCardsWithConversations()
      if (clustersRequestRef.current !== requestId) return

      const notes = mapSavedCardsToNotes(cards)
      if (notes.length === 0) {
        await saveNoteClusterSnapshot([])
        if (clustersRequestRef.current !== requestId) return
        setClusters([])
        setExpandedClusterIds(new Set())
        return
      }

      const snapshot = await loadNoteClusterSnapshot()
      if (clustersRequestRef.current !== requestId) return

      const existingStored = snapshot?.clusters ?? []
      const { stored, clusters: grouped } = await refreshNoteClusters(existingStored, notes)
      if (clustersRequestRef.current !== requestId) return

      await saveNoteClusterSnapshot(stored)
      if (clustersRequestRef.current !== requestId) return

      setClusters(grouped)
      setExpandedClusterIds(new Set())
      setClustersLoaded(true)
    } catch (refreshError) {
      if (clustersRequestRef.current !== requestId) return
      setClustersError(refreshError.message)
    } finally {
      if (clustersRequestRef.current === requestId) {
        setClustersRefreshing(false)
      }
    }
  }

  useEffect(() => {
    if (activeTab !== "clusters" || !user || clustersLoaded) return
    loadStoredClusters()
  }, [activeTab, user, clustersLoaded])

  function beginResize(event) {
    if (collapsed) return
    event.preventDefault()
    resizeStartRef.current = { x: event.clientX, width: panelWidth }
    setIsResizing(true)
  }

  function recordClusterView(clusterId) {
    setClusterViewCounts(prev => {
      const updated = {
        ...prev,
        [clusterId]: (prev[clusterId] ?? 0) + 1,
      }
      try {
        localStorage.setItem(CLUSTER_VIEWS_STORAGE_KEY, JSON.stringify(updated))
      } catch {}
      return updated
    })
  }

  function toggleClusterExpanded(clusterId) {
    let willExpand = false
    setExpandedClusterIds(prev => {
      const next = new Set(prev)
      if (next.has(clusterId)) {
        next.delete(clusterId)
      } else {
        next.add(clusterId)
        willExpand = true
      }
      return next
    })
    if (willExpand) recordClusterView(clusterId)
  }

  const panelTitle = activeTab === "clusters" ? "Topic clusters" : "Your chats"
  const panelSubtext = activeTab === "clusters"
    ? `${clusters?.length ?? 0} cluster${clusters?.length === 1 ? "" : "s"} · ${totalNotes} note${totalNotes === 1 ? "" : "s"}`
    : `${conversations.length} saved chat${conversations.length !== 1 ? "s" : ""}`

  if (collapsed) {
    return (
      <aside className="history-panel history-panel-collapsed" style={panelStyle}>
        <button
          className="history-arrow-button"
          onClick={onToggleCollapsed}
          aria-expanded="false"
          aria-label="Open history panel"
          title="Open history panel"
        >
          ›
        </button>
      </aside>
    )
  }

  return (
    <aside className={`history-panel ${isResizing ? "history-panel-resizing" : ""}`} style={panelStyle}>
      <div
        className="history-panel-resize-handle"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize history panel"
        onPointerDown={beginResize}
      />
      <div className="history-header">
        <div>
          <p className="history-eyebrow">History</p>
          <h2 className="history-title">{panelTitle}</h2>
        </div>
        <div className="history-header-actions">
          {user && activeTab === "chats" && (
            <button className="btn-card" onClick={onNewChat}>
              New
            </button>
          )}
          {user && activeTab === "clusters" && (
            <HistoryRefreshButton
              loading={clustersRefreshing}
              onClick={refreshClusters}
            />
          )}
          <button
            className="history-arrow-button"
            onClick={onToggleCollapsed}
            aria-expanded="true"
            aria-label="Collapse history panel"
            title="Collapse history panel"
          >
            ‹
          </button>
        </div>
      </div>

      {user ? (
        <>
          <div className="history-user">
            <span className="history-avatar">{(profile?.username || user.email || "?").slice(0, 1).toUpperCase()}</span>
            <div>
              <p className="history-username">{profile?.username || user.email?.split("@")[0]}</p>
              <p className="history-subtext">{panelSubtext}</p>
            </div>
          </div>

          <div className="history-tabs" role="tablist" aria-label="History views">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "chats"}
              className={`history-tab ${activeTab === "chats" ? "history-tab-active" : ""}`}
              onClick={() => setActiveTab("chats")}
            >
              Chats
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "clusters"}
              className={`history-tab ${activeTab === "clusters" ? "history-tab-active" : ""}`}
              onClick={() => setActiveTab("clusters")}
            >
              Clusters
            </button>
          </div>

          {activeTab === "chats" ? (
            <>
              <div className="history-toolbar">
                <label className="history-sort-label" htmlFor="history-sort">Sort</label>
                <select
                  id="history-sort"
                  className="history-sort-select"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value)}
                >
                  {HISTORY_SORT_OPTIONS.map(option => (
                    <option key={option.id} value={option.id}>{option.label}</option>
                  ))}
                </select>
              </div>

              {error && <p className="history-error">{error}</p>}
              {loading && <p className="history-empty">Loading chats...</p>}
              {!loading && conversations.length === 0 && (
                <p className="history-empty">Refract a chat and it will appear here automatically.</p>
              )}

              <div className="history-list">
                {historyEntries.map(entry => {
                  if (entry.type === "divider") {
                    return (
                      <div key={`divider-${entry.platform}`} className="history-platform-divider">
                        {entry.label}
                      </div>
                    )
                  }

                  const conversation = entry.conversation
                  return (
                    <div
                      key={conversation.id}
                      className={`history-item ${conversation.id === activeId ? "history-item-active" : ""}`}
                    >
                      <HistoryStarButton
                        starred={conversation.starred}
                        onToggle={(e) => {
                          e.stopPropagation()
                          onToggleStar(conversation)
                        }}
                      />
                      <button className="history-item-main" onClick={() => onSelectConversation(conversation.id)}>
                        <span className="history-item-title">{conversation.title}</span>
                        <span className="history-item-meta">
                          {conversation.source_type === "url" ? "Imported link" : conversation.source_type === "file" ? "Uploaded file" : "Pasted chat"} ·{" "}
                          {formatHistoryTimestamp(conversation.created_at)}
                        </span>
                      </button>
                      <ShareMenu
                        conversation={conversation}
                        onOpenNotionExport={onOpenNotionExport}
                        onShare={async (item, destination) => {
                          const message = await onShareConversation(item, destination)
                          if (message) {
                            setShareStatus({ id: item.id, message })
                            window.setTimeout(() => {
                              setShareStatus(current => (
                                current?.id === item.id ? null : current
                              ))
                            }, 2200)
                          }
                        }}
                        shareStatus={shareStatus}
                      />
                      <CardCloseButton
                        onClick={() => onDeleteConversation(conversation)}
                        label={`Delete ${conversation.title}`}
                        title="Delete chat"
                      />
                    </div>
                  )
                })}
              </div>
            </>
          ) : (
            <>
              <div className="history-toolbar">
                <label className="history-sort-label" htmlFor="cluster-sort">Sort</label>
                <select
                  id="cluster-sort"
                  className="history-sort-select"
                  value={clusterSortMode}
                  onChange={(e) => setClusterSortMode(e.target.value)}
                >
                  {CLUSTER_SORT_OPTIONS.map(option => (
                    <option key={option.id} value={option.id}>{option.label}</option>
                  ))}
                </select>
              </div>

              {clustersError && <p className="history-error">{clustersError}</p>}
              {clustersLoading && !clustersLoaded && (
                <p className="history-empty">Loading clusters...</p>
              )}
              {!clustersLoading && clustersLoaded && clusters && clusters.length === 0 && totalNotes > 0 && (
                <p className="history-empty">Click refresh to group your notes by topic.</p>
              )}
              {!clustersLoading && clustersLoaded && clusters && clusters.length === 0 && totalNotes === 0 && (
                <p className="history-empty">Refract a chat to create notes, then clusters will appear here.</p>
              )}

              <div className="history-list history-cluster-list">
                {sortedClusters.map(cluster => {
                  const expanded = expandedClusterIds.has(cluster.id)
                  return (
                    <div key={cluster.id} className={`history-cluster ${expanded ? "history-cluster-expanded" : ""}`}>
                      <button
                        type="button"
                        className="history-cluster-header"
                        onClick={(e) => {
                          e.stopPropagation()
                          toggleClusterExpanded(cluster.id)
                        }}
                        aria-expanded={expanded}
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="history-cluster-chevron"
                        >
                          <path d="M9 6l6 6-6 6" />
                        </svg>
                        <span className="history-cluster-title">{cluster.title}</span>
                        <span className="history-cluster-meta">
                          {cluster.noteCount} note{cluster.noteCount !== 1 ? "s" : ""} · {cluster.chatCount} chat{cluster.chatCount !== 1 ? "s" : ""}
                        </span>
                      </button>

                      {expanded && (
                        <div className="history-cluster-notes">
                          {cluster.notes.map(note => (
                            <HistoryClusterNote
                              key={note.id}
                              note={note}
                              onSelectConversation={onSelectConversation}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </>
      ) : (
        <p className="history-empty">Sign in to save chats and see your personal history.</p>
      )}
    </aside>
  )
}

function isUrl(str) {
  try {
    const url = new URL(str.trim())
    return url.protocol === "http:" || url.protocol === "https:"
  } catch { return false }
}

const SUPPORTED_UPLOAD_EXTENSIONS = ["txt", "rtf", "docx", "sdoc", "json", "md", "doc"]
const CHAT_UPLOAD_ACCEPT = SUPPORTED_UPLOAD_EXTENSIONS.map(ext => `.${ext}`).join(",")

function getFileExtension(filename) {
  return filename.split(".").pop()?.toLowerCase() || ""
}

function getUrlHost(value) {
  try {
    return new URL(value.trim()).host
  } catch {
    return "Chat link"
  }
}

function parseConversationSourceAttachments(value) {
  if (!value) return []
  const trimmed = String(value).trim()

  try {
    const parsed = JSON.parse(trimmed)
    if (Array.isArray(parsed)) {
      return parsed.flatMap(item => {
        if (typeof item === "string" && isUrl(item)) return [{ type: "link", url: item }]
        if (item?.type === "link" && typeof item.url === "string" && isUrl(item.url)) {
          const linkAttachment = { type: "link", url: item.url }
          if (typeof item.transcript === "string" && item.transcript.trim()) {
            linkAttachment.transcript = normalizeImportedText(item.transcript)
          }
          if (typeof item.createdAt === "string" && item.createdAt) {
            linkAttachment.createdAt = item.createdAt
          }
          return [linkAttachment]
        }
        if (item?.type === "text" && typeof item.text === "string" && item.text.trim()) {
          return [{
            type: "text",
            text: normalizeImportedText(item.text),
            createdAt: typeof item.createdAt === "string" ? item.createdAt : "",
          }]
        }
        return []
      })
    }
  } catch {
    // Older saved conversations store a single raw URL.
  }

  return isUrl(trimmed) ? [{ type: "link", url: trimmed }] : []
}

function serializeConversationSourceAttachments(attachments) {
  const seenLinks = new Set()
  const normalizedAttachments = attachments.flatMap(item => {
    if (item?.type === "link" && item.url && isUrl(item.url)) {
      if (seenLinks.has(item.url)) return []
      seenLinks.add(item.url)
      const linkAttachment = { type: "link", url: item.url }
      if (item.transcript?.trim()) {
        linkAttachment.transcript = normalizeImportedText(item.transcript)
      }
      if (item.createdAt) {
        linkAttachment.createdAt = item.createdAt
      }
      return [linkAttachment]
    }

    if (item?.type === "text" && item.text?.trim()) {
      return [{
        type: "text",
        text: normalizeImportedText(item.text),
        createdAt: item.createdAt || "",
      }]
    }

    return []
  })

  if (normalizedAttachments.length === 0) return null
  if (normalizedAttachments.length === 1 && normalizedAttachments[0].type === "link") {
    const link = normalizedAttachments[0]
    if (!link.transcript && !link.createdAt) {
      return link.url
    }
  }

  return JSON.stringify(normalizedAttachments)
}

function normalizeImportedText(text) {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim()
}

function normalizeTranscriptForComparison(text) {
  return normalizeImportedText(text).replace(/\s+/g, " ").trim()
}

function prepareContinuedTranscript(existingTranscript, nextText) {
  const existing = normalizeImportedText(existingTranscript)
  const next = normalizeImportedText(nextText)
  if (!existing) return { transcript: next, refractText: next, hasNewContent: Boolean(next) }
  if (!next) return { transcript: existing, refractText: existing, hasNewContent: false }

  if (next === existing) return { transcript: existing, refractText: existing, hasNewContent: false }

  if (next.startsWith(existing)) {
    const addition = normalizeImportedText(next.slice(existing.length))
    return {
      transcript: next,
      refractText: addition || next,
      hasNewContent: Boolean(addition),
    }
  }

  const existingComparable = normalizeTranscriptForComparison(existing)
  const nextComparable = normalizeTranscriptForComparison(next)

  if (nextComparable === existingComparable) return { transcript: existing, refractText: existing, hasNewContent: false }
  if (existingComparable.includes(nextComparable)) return { transcript: existing, refractText: next, hasNewContent: true }

  return {
    transcript: `${existing}\n\n${next}`,
    refractText: next,
    hasNewContent: true,
  }
}

function getAttachmentKnownText(attachment) {
  if (attachment?.type === "text") {
    return normalizeImportedText(attachment.text)
  }
  if (attachment?.type === "link" && attachment.transcript) {
    return normalizeImportedText(attachment.transcript)
  }
  return ""
}

function peelSegmentFromEnd(remaining, knownText) {
  const text = normalizeImportedText(knownText)
  if (!text || !remaining) return null

  if (remaining === text) {
    return { segment: text, remaining: "" }
  }

  const suffix = `\n\n${text}`
  if (remaining.endsWith(suffix)) {
    return {
      segment: text,
      remaining: remaining.slice(0, remaining.length - suffix.length).trim(),
    }
  }

  if (remaining.endsWith(text) && remaining.length > text.length) {
    return {
      segment: text,
      remaining: remaining.slice(0, remaining.length - text.length).replace(/\n\n$/, "").trim(),
    }
  }

  return null
}

function splitMergedTranscripts(text, expectedParts) {
  const normalized = normalizeImportedText(text)
  if (expectedParts <= 1) return [normalized]

  const speakerSplit = normalized
    .split(new RegExp(`\\n\\n(?=(?:${CONVERSATION_SPEAKER_PATTERN})\\s*:)`))
    .map(part => part.trim())
    .filter(Boolean)

  if (speakerSplit.length === expectedParts) return speakerSplit

  const blankSplit = normalized.split(/\n\n/).filter(part => part.trim())
  if (blankSplit.length === expectedParts) {
    return blankSplit.map(part => normalizeImportedText(part))
  }

  return [normalized, ...Array(expectedParts - 1).fill("")]
}

function backfillAttachmentTranscripts(transcript, attachments = []) {
  if (!attachments.length || !transcript?.trim()) return attachments

  const full = normalizeImportedText(transcript)
  const result = attachments.map(attachment => ({ ...attachment }))
  let remaining = full

  for (let i = result.length - 1; i >= 0; i -= 1) {
    const knownText = getAttachmentKnownText(result[i])
    if (!knownText) continue

    const peeled = peelSegmentFromEnd(remaining, knownText)
    if (!peeled) continue

    if (result[i].type === "link" && !result[i].transcript) {
      result[i].transcript = peeled.segment
    }
    remaining = peeled.remaining
  }

  const unresolvedLinkIndices = result
    .map((attachment, index) => (
      !getAttachmentKnownText(attachment) && attachment.type === "link" ? index : -1
    ))
    .filter(index => index >= 0)

  if (unresolvedLinkIndices.length === 1) {
    const index = unresolvedLinkIndices[0]
    result[index] = {
      ...result[index],
      transcript: normalizeImportedText(remaining || full),
    }
  } else if (unresolvedLinkIndices.length > 1 && remaining.trim()) {
    const parts = splitMergedTranscripts(remaining, unresolvedLinkIndices.length)
    unresolvedLinkIndices.forEach((index, partIndex) => {
      if (parts[partIndex]?.trim()) {
        result[index] = {
          ...result[index],
          transcript: normalizeImportedText(parts[partIndex]),
        }
      }
    })
  }

  if (result.length === 1 && result[0].type === "link" && !getAttachmentKnownText(result[0])) {
    result[0] = { ...result[0], transcript: full }
  }

  return result
}

function buildConversationSegments(transcript, attachments = []) {
  const full = normalizeImportedText(transcript || "")
  if (!full) return []

  if (!attachments.length) {
    return [{ transcript: full }]
  }

  const filledAttachments = backfillAttachmentTranscripts(full, attachments)
  return filledAttachments.map(attachment => ({
    transcript: getAttachmentKnownText(attachment),
    timestamp: attachment.createdAt || null,
  }))
}

function getVisibleConversationSegments(segments) {
  return segments.filter(segment => segment?.transcript?.trim())
}

function enrichSegmentTimestamps(segments, notes = [], attachments = []) {
  const batchTimestamps = [...new Set(notes.map(note => note.createdAt).filter(Boolean))]

  return segments.map((segment, index) => {
    if (!segment?.transcript?.trim()) return segment
    const timestamp = segment.timestamp
      || attachments[index]?.createdAt
      || batchTimestamps[index]
      || null
    return { ...segment, timestamp }
  })
}

function getConversationSegmentsForView(transcript, attachments = [], notes = []) {
  const filledAttachments = backfillAttachmentTranscripts(transcript, attachments)
  const segments = enrichSegmentTimestamps(
    buildConversationSegments(transcript, filledAttachments),
    notes,
    filledAttachments,
  )
  const visible = getVisibleConversationSegments(segments)
  if (visible.length === 0 && transcript?.trim()) {
    return enrichSegmentTimestamps([{ transcript }], notes, filledAttachments)
  }
  return visible
}

function stripRtf(text) {
  return normalizeImportedText(
    text
      .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
      .replace(/\\par[d]?|\\line/g, "\n")
      .replace(/\{\\\*[^{}]*\}/g, "")
      .replace(/[{}]/g, "")
      .replace(/\\[a-zA-Z]+-?\d* ?/g, "")
      .replace(/\\./g, "")
  )
}

function contentPartsToText(content) {
  if (!content) return ""
  if (typeof content === "string") return content
  if (Array.isArray(content.parts)) return content.parts.filter(part => typeof part === "string").join("\n")
  if (Array.isArray(content)) return content.map(contentPartsToText).filter(Boolean).join("\n")
  if (typeof content.text === "string") return content.text
  return ""
}

function roleLabel(role) {
  const normalizedRole = String(role || "").toLowerCase()
  if (normalizedRole === "user" || normalizedRole === "human") return "User"
  if (normalizedRole === "assistant" || normalizedRole === "ai" || normalizedRole === "system") return normalizedRole === "system" ? "System" : "ChatGPT"
  if (normalizedRole === "grok" || normalizedRole === "xai") return "Grok"
  if (normalizedRole === "deepseek") return "DeepSeek"
  return role ? String(role).charAt(0).toUpperCase() + String(role).slice(1) : "Message"
}

function extractMessagesFromJson(value) {
  if (value?.mapping && typeof value.mapping === "object") {
    return Object.values(value.mapping)
      .map(node => node?.message)
      .filter(Boolean)
      .sort((a, b) => (a.create_time || 0) - (b.create_time || 0))
      .map(message => {
        const text = contentPartsToText(message.content).trim()
        return text ? `${roleLabel(message.author?.role)}: ${text}` : ""
      })
      .filter(Boolean)
      .join("\n\n")
  }

  if (Array.isArray(value?.messages)) {
    return value.messages
      .map(message => {
        const role = message.role || message.author?.role || message.sender
        const text = contentPartsToText(message.content || message.text || message.message).trim()
        return text ? `${roleLabel(role)}: ${text}` : ""
      })
      .filter(Boolean)
      .join("\n\n")
  }

  if (Array.isArray(value)) {
    return value.map(extractMessagesFromJson).filter(Boolean).join("\n\n")
  }

  return ""
}

function flattenJsonStrings(value, seen = new WeakSet()) {
  if (typeof value === "string") return [value]
  if (!value || typeof value !== "object") return []
  if (seen.has(value)) return []
  seen.add(value)

  const children = Array.isArray(value) ? value : Object.values(value)
  return children.flatMap(child => flattenJsonStrings(child, seen))
}

async function extractJsonText(file) {
  const raw = await file.text()
  const parsed = JSON.parse(raw)
  const messages = extractMessagesFromJson(parsed)
  if (messages) return normalizeImportedText(messages)

  return normalizeImportedText(flattenJsonStrings(parsed).join("\n\n"))
}

function extractPrintableText(buffer) {
  const bytes = new Uint8Array(buffer)
  let text = ""
  let chunk = ""

  for (const byte of bytes) {
    if (byte === 9 || byte === 10 || byte === 13 || (byte >= 32 && byte <= 126)) {
      chunk += String.fromCharCode(byte)
    } else {
      if (chunk.length > 3) text += `${chunk}\n`
      chunk = ""
    }
  }
  if (chunk.length > 3) text += chunk

  return normalizeImportedText(text)
}

async function extractDocxText(file) {
  const mammoth = await import("mammoth")
  const extractRawText = mammoth.default?.extractRawText || mammoth.extractRawText
  const result = await extractRawText({ arrayBuffer: await file.arrayBuffer() })
  return normalizeImportedText(result.value)
}

async function extractTextFromUpload(file) {
  const extension = getFileExtension(file.name)

  if (!SUPPORTED_UPLOAD_EXTENSIONS.includes(extension)) {
    throw new Error(`Unsupported file type. Upload one of: ${SUPPORTED_UPLOAD_EXTENSIONS.join(", ")}.`)
  }

  if (extension === "docx") {
    return extractDocxText(file)
  }

  if (extension === "json") return extractJsonText(file)

  if (extension === "rtf") return stripRtf(await file.text())

  if (extension === "doc" || extension === "sdoc") {
    return extractPrintableText(await file.arrayBuffer())
  }

  return normalizeImportedText(await file.text())
}

function fetchChatApiPath(url) {
  return platformFromUrl(url) === "gemini" ? "/api/fetchGemini" : "/api/fetchChat"
}

async function readJsonResponse(response) {
  const text = await response.text()
  if (!text.trim()) return null

  try {
    return JSON.parse(text)
  } catch {
    if (/FUNCTION_INVOCATION_TIMEOUT|An error occurred with your deployment/i.test(text)) {
      throw new Error("Fetching this chat link timed out on the server. Try again, or paste the transcript directly.")
    }
    throw new Error(`Expected JSON but received: ${text.slice(0, 120)}`)
  }
}

function formatFetchChatDebug(debug) {
  if (!debug) return ""

  const details = []
  const share = debug.chatgptShare
  const claudeSnapshot = debug.claudeSnapshot
  const page = debug.pageFetch
  const pageExtraction = debug.chatgptPageExtraction
  const claudePageExtraction = debug.claudePageExtraction
  const geminiPageExtraction = debug.geminiPageExtraction
  const geminiBrowserExtraction = debug.geminiBrowserExtraction
  const metaPageExtraction = debug.metaPageExtraction
  const metaBrowserExtraction = debug.metaBrowserExtraction
  const perplexityReaderExtraction = debug.perplexityReaderExtraction
  const perplexityBrowserExtraction = debug.perplexityBrowserExtraction
  const grokShare = debug.grokShare
  const grokPageExtraction = debug.grokPageExtraction
  const deepseekPageExtraction = debug.deepseekPageExtraction
  const deepseekBrowserExtraction = debug.deepseekBrowserExtraction

  if (share?.urlType) details.push(`URL type: ${share.urlType}`)
  if (share?.detail) details.push(share.detail)
  if (share?.warmupStatus) details.push(`Warmup page: ${share.warmupStatus}`)
  if (share?.warmupCookieCount !== undefined) details.push(`Cookies: ${share.warmupCookieCount}`)
  if (share?.shareEndpointStatus) details.push(`Share endpoint: ${share.shareEndpointStatus}`)
  if (share?.topLevelKeys?.length) details.push(`Response keys: ${share.topLevelKeys.join(", ")}`)
  if (claudeSnapshot?.urlType) details.push(`URL type: ${claudeSnapshot.urlType}`)
  if (claudeSnapshot?.detail) details.push(claudeSnapshot.detail)
  if (claudeSnapshot?.snapshotEndpointStatus) details.push(`Claude snapshot endpoint: ${claudeSnapshot.snapshotEndpointStatus}`)
  if (claudeSnapshot?.topLevelKeys?.length) details.push(`Response keys: ${claudeSnapshot.topLevelKeys.join(", ")}`)
  if (page?.status) details.push(`Page fetch: ${page.status}`)
  if (page?.contentType) details.push(`Page content: ${page.contentType}`)
  if (pageExtraction) {
    details.push(`DOM role nodes: ${pageExtraction.dataMessageAuthorRoleCount}`)
    details.push(`Embedded JSON messages: ${pageExtraction.embeddedJsonMessageCount}`)
  }
  if (claudePageExtraction) {
    details.push(`Claude human turns: ${claudePageExtraction.humanTurnCount}`)
    details.push(`Claude AI turns: ${claudePageExtraction.aiTurnCount}`)
    details.push(`Generic messages: ${claudePageExtraction.genericMessageCount}`)
  }
  if (geminiPageExtraction) {
    if (geminiPageExtraction.finalUrl) details.push(`Final URL: ${geminiPageExtraction.finalUrl}`)
    details.push(`Gemini user nodes: ${geminiPageExtraction.userQueryCount}`)
    details.push(`Gemini response nodes: ${geminiPageExtraction.modelResponseCount}`)
    details.push(`Gemini scripts: ${geminiPageExtraction.scriptCount}`)
    details.push(`Gemini messages: ${geminiPageExtraction.messageCount}`)
  }
  if (geminiBrowserExtraction) {
    if (geminiBrowserExtraction.finalUrl) details.push(`Browser final URL: ${geminiBrowserExtraction.finalUrl}`)
    details.push(`Browser user nodes: ${geminiBrowserExtraction.browserUserNodeCount}`)
    details.push(`Browser response nodes: ${geminiBrowserExtraction.browserResponseNodeCount}`)
    details.push(`Browser messages: ${geminiBrowserExtraction.browserMessageCount}`)
  }
  if (metaPageExtraction) {
    if (metaPageExtraction.finalUrl) details.push(`Final URL: ${metaPageExtraction.finalUrl}`)
    details.push(`Meta candidate nodes: ${metaPageExtraction.candidateNodeCount}`)
    details.push(`Meta messages: ${metaPageExtraction.messageCount}`)
  }
  if (metaBrowserExtraction) {
    if (metaBrowserExtraction.finalUrl) details.push(`Browser final URL: ${metaBrowserExtraction.finalUrl}`)
    if (metaBrowserExtraction.pageUnavailable) details.push("Meta page unavailable")
    details.push(`Browser candidates: ${metaBrowserExtraction.browserCandidateNodeCount}`)
    details.push(`Browser messages: ${metaBrowserExtraction.browserMessageCount}`)
  }
  if (perplexityReaderExtraction) {
    details.push(`Perplexity reader: ${perplexityReaderExtraction.readerStatus}`)
    if (perplexityReaderExtraction.readerSecurityChallenge) details.push("Perplexity reader blocked by security verification")
    details.push(`Perplexity reader text: ${perplexityReaderExtraction.readerTextLength}`)
    details.push(`Perplexity reader messages: ${perplexityReaderExtraction.readerMessageCount}`)
  }
  if (perplexityBrowserExtraction) {
    if (perplexityBrowserExtraction.finalUrl) details.push(`Browser final URL: ${perplexityBrowserExtraction.finalUrl}`)
    if (perplexityBrowserExtraction.pageUnavailable) details.push("Perplexity page unavailable")
    if (perplexityBrowserExtraction.securityChallenge) details.push("Perplexity browser blocked by CAPTCHA/security verification")
    details.push(`Perplexity candidates: ${perplexityBrowserExtraction.browserCandidateNodeCount}`)
    details.push(`Perplexity messages: ${perplexityBrowserExtraction.browserMessageCount}`)
  }
  if (grokShare) {
    if (grokShare.urlType) details.push(`Grok URL type: ${grokShare.urlType}`)
    if (grokShare.detail) details.push(grokShare.detail)
    if (grokShare.shareEndpoint) details.push(`Grok share API: ${grokShare.shareEndpoint}`)
    if (grokShare.shareEndpointStatus !== undefined) details.push(`Grok share endpoint: ${grokShare.shareEndpointStatus}`)
    if (grokShare.itemCount !== undefined) details.push(`Grok share items: ${grokShare.itemCount}`)
    if (grokShare.topLevelKeys?.length) details.push(`Grok response keys: ${grokShare.topLevelKeys.join(", ")}`)
    if (grokShare.messageCount !== undefined) details.push(`Grok messages: ${grokShare.messageCount}`)
    if (grokShare.usedDomFallback) details.push("Grok used DOM fallback")
  }
  if (grokPageExtraction) {
    if (grokPageExtraction.finalUrl) details.push(`Grok final URL: ${grokPageExtraction.finalUrl}`)
    details.push(`Grok candidates: ${grokPageExtraction.candidateNodeCount}`)
    details.push(`Grok page messages: ${grokPageExtraction.messageCount}`)
  }
  if (deepseekPageExtraction) {
    if (deepseekPageExtraction.finalUrl) details.push(`DeepSeek final URL: ${deepseekPageExtraction.finalUrl}`)
    details.push(`DeepSeek candidates: ${deepseekPageExtraction.candidateNodeCount}`)
    details.push(`DeepSeek page messages: ${deepseekPageExtraction.messageCount}`)
  }
  if (deepseekBrowserExtraction) {
    if (deepseekBrowserExtraction.finalUrl) details.push(`DeepSeek browser final URL: ${deepseekBrowserExtraction.finalUrl}`)
    if (deepseekBrowserExtraction.pageUnavailable) details.push("DeepSeek page unavailable")
    details.push(`DeepSeek browser candidates: ${deepseekBrowserExtraction.browserCandidateNodeCount}`)
    if (deepseekBrowserExtraction.browserAmbiguousRoleCount !== undefined) details.push(`DeepSeek ambiguous roles: ${deepseekBrowserExtraction.browserAmbiguousRoleCount}`)
    details.push(`DeepSeek browser messages: ${deepseekBrowserExtraction.browserMessageCount}`)
  }

  return details.length ? `\n\nDebug: ${details.join(" · ")}` : ""
}

const CUSTOM_KEYWORDS_STORAGE_KEY = "prism-custom-keywords"

const SPLIT_MODES = [
  { id: "topic", label: SPLIT_MODE_LABELS.topic, description: "Split by different subjects discussed", default: true },
  { id: "action-items", label: SPLIT_MODE_LABELS["action-items"], description: "Tasks, decisions, and next steps only" },
  { id: "qa", label: SPLIT_MODE_LABELS.qa, description: "Each question paired with the AI's answer" },
  { id: "importance", label: SPLIT_MODE_LABELS.importance, description: "Only the most valuable insights" },
  { id: "custom", label: SPLIT_MODE_LABELS.custom, description: "Organise around your own categories" },
]

function readStoredCustomKeywords() {
  try {
    return localStorage.getItem(CUSTOM_KEYWORDS_STORAGE_KEY) || ""
  } catch {}
  return ""
}

function HamburgerIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M5 7h14M5 12h14M5 17h14" />
    </svg>
  )
}

function SplitModeMenu({ mode, customKeywords, onModeChange, onCustomKeywordsChange, disabled }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return
    function handleClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [open])

  const activeMode = SPLIT_MODES.find(item => item.id === mode) || SPLIT_MODES[0]

  return (
    <div className="split-mode-menu" ref={containerRef}>
      <button
        className={`split-mode-trigger${open ? " split-mode-trigger-open" : ""}`}
        type="button"
        onClick={() => setOpen(prev => !prev)}
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`Split mode: ${activeMode.label}`}
        title={`Split mode: ${activeMode.label}`}
      >
        <HamburgerIcon />
      </button>

      {open && (
        <div className="split-mode-dropdown" role="listbox" aria-label="Split mode">
          <p className="split-mode-dropdown-label">Split mode</p>
          <div className="split-mode-options">
            {SPLIT_MODES.map(option => (
              <button
                key={option.id}
                className={`split-mode-option${mode === option.id ? " split-mode-option-active" : ""}`}
                type="button"
                role="option"
                aria-selected={mode === option.id}
                onClick={() => {
                  onModeChange(option.id)
                  if (option.id !== "custom") setOpen(false)
                }}
              >
                <span className="split-mode-option-label-row">
                  <span className="split-mode-option-label">{option.label}</span>
                  {option.default && (
                    <span className="split-mode-option-default">default</span>
                  )}
                </span>
                <span className="split-mode-option-desc">{option.description}</span>
              </button>
            ))}
          </div>

          {mode === "custom" && (
            <div className="split-mode-keywords">
              <input
                className="split-mode-keywords-input"
                type="text"
                value={customKeywords}
                onChange={(e) => onCustomKeywordsChange(e.target.value)}
                placeholder="e.g. Budget, Timeline, Risks"
                aria-label="Custom categories separated by commas"
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function App() {
  const [input, setInput] = useState("")
  const [notes, setNotes] = useState([])
  const [noteColors, setNoteColors] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [conversationQuery, setConversationQuery] = useState("")
  const [conversationSearchLoading, setConversationSearchLoading] = useState(false)
  const [conversationSearchError, setConversationSearchError] = useState("")
  const [conversationSearchResult, setConversationSearchResult] = useState(null)
  const [aiQuery, setAiQuery] = useState("")
  const [aiSearchLoading, setAiSearchLoading] = useState(false)
  const [aiSearchError, setAiSearchError] = useState("")
  const [aiSearchResult, setAiSearchResult] = useState(null)
  const [previousSearch, setPreviousSearch] = useState(null)
  const [searchView, setSearchView] = useState("menu")
  const [loadingMessage, setLoadingMessage] = useState("")
  const [transcript, setTranscript] = useState("")
  const [modalSegments, setModalSegments] = useState([])
  const [modalOpen, setModalOpen] = useState(false)
  const [inputCollapsed, setInputCollapsed] = useState(false)
  const [inputCollapseEnabled, setInputCollapseEnabled] = useState(false)
  const [inputSource, setInputSource] = useState({ type: "paste", fileName: "" })
  const [pendingSourceAttachments, setPendingSourceAttachments] = useState([])
  const [sessionSourceAttachments, setSessionSourceAttachments] = useState([])
  const [copiedLinkAddress, setCopiedLinkAddress] = useState(false)
  const [copiedPasteChat, setCopiedPasteChat] = useState(false)
  const [uploadBtnPop, setUploadBtnPop] = useState(false)
  const fileInputRef = useRef(null)
  const modalScrollYRef = useRef(0)
  const modalScrollLockRef = useRef(false)

  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [saveMsg, setSaveMsg] = useState("")
  const [conversations, setConversations] = useState([])
  const [activeConversationId, setActiveConversationId] = useState(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState("")
  const [historyCollapsed, setHistoryCollapsed] = useState(false)
  const [canvasShareStatus, setCanvasShareStatus] = useState(null)
  const [notionExportContext, setNotionExportContext] = useState(null)
  const [detailLevel, setDetailLevel] = useState(50)
  const [splitMode, setSplitMode] = useState("topic")
  const [customKeywords, setCustomKeywords] = useState(readStoredCustomKeywords)

  async function fetchAccount() {
    setHistoryLoading(true)
    setHistoryError("")
    try {
      const [profileData, conversationData] = await Promise.all([
        loadProfile(),
        loadConversations(),
      ])
      setProfile(profileData)
      setConversations(conversationData)
    } catch (error) {
      setHistoryError(error.message)
    } finally {
      setHistoryLoading(false)
    }
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) fetchAccount()
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      if (session?.user) fetchAccount()
      else {
        setProfile(null)
        setConversations([])
        setActiveConversationId(null)
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_KEYWORDS_STORAGE_KEY, customKeywords)
    } catch {}
  }, [customKeywords])

  useEffect(() => {
    const anyModalOpen = modalOpen || authOpen || searchOpen || Boolean(notionExportContext)

    if (anyModalOpen && !modalScrollLockRef.current) {
      modalScrollYRef.current = window.scrollY
      modalScrollLockRef.current = true
      document.body.classList.add("modal-open")
      document.body.style.top = `-${modalScrollYRef.current}px`
    }

    if (!anyModalOpen && modalScrollLockRef.current) {
      const scrollY = modalScrollYRef.current
      modalScrollLockRef.current = false
      document.body.classList.remove("modal-open")
      document.body.style.top = ""
      window.scrollTo(0, scrollY)
    }
  }, [modalOpen, authOpen, searchOpen, notionExportContext])

  useEffect(() => {
    return () => {
      if (!modalScrollLockRef.current) return
      const scrollY = modalScrollYRef.current
      modalScrollLockRef.current = false
      document.body.classList.remove("modal-open")
      document.body.style.top = ""
      window.scrollTo(0, scrollY)
    }
  }, [])

  async function handleSignOut() {
    await supabase.auth.signOut()
  }

  function openSearchModal() {
    setSearchView("menu")
    setSearchOpen(true)
  }

  function closeSearchModal() {
    setSearchOpen(false)
    setSearchView("menu")
  }

  function startNewSearch() {
    setAiQuery("")
    setAiSearchError("")
    setAiSearchResult(null)
    setSearchView("search")
  }

  function openPreviousSearch() {
    if (!previousSearch) return
    setAiQuery(previousSearch.query)
    setAiSearchError("")
    setAiSearchResult(previousSearch.result)
    setSearchView("search")
  }

  function clearConversationSearch() {
    setConversationQuery("")
    setConversationSearchError("")
    setConversationSearchResult(null)
  }

  async function handleConversationNotesSearch(e) {
    e.preventDefault()
    if (!conversationQuery.trim() || conversationSearchLoading || notes.length === 0) return

    setConversationSearchLoading(true)
    setConversationSearchError("")
    setConversationSearchResult(null)

    try {
      const corpus = normalizeNotesForSearch(
        notes.map((note, index) => ({ ...note, id: note.id ?? `session-${index}` }))
      )
      const result = await searchNotes(conversationQuery, corpus)
      setConversationSearchResult(result)
    } catch (error) {
      setConversationSearchError(error.message)
    } finally {
      setConversationSearchLoading(false)
    }
  }

  const notesWithIndex = useMemo(
    () => notes.map((note, index) => ({ note, index })),
    [notes]
  )

  const displayedNotes = useMemo(() => {
    if (!conversationSearchResult) return notesWithIndex

    const relevantIds = new Set(
      conversationSearchResult.relevantNotes.map(note => String(note.id))
    )
    return notesWithIndex.filter(({ note, index }) =>
      relevantIds.has(String(note.id ?? `session-${index}`))
    )
  }, [notesWithIndex, conversationSearchResult])

  async function handleAiSearch(e) {
    e.preventDefault()
    if (!aiQuery.trim() || aiSearchLoading) return

    setAiSearchLoading(true)
    setAiSearchError("")
    setAiSearchResult(null)

    try {
      let corpus

      if (user) {
        const cards = await loadSavedCards()
        corpus = cards.map(normalizeSavedNote)
      } else {
        corpus = normalizeNotesForSearch(
          notes.map((note, index) => ({ ...note, id: `session-${index}` }))
        )
      }

      const result = await searchNotes(aiQuery, corpus)
      setAiSearchResult(result)
      setPreviousSearch({ query: aiQuery.trim(), result })
    } catch (error) {
      setAiSearchError(error.message)
    } finally {
      setAiSearchLoading(false)
    }
  }

  function openFullConversationModal() {
    const segments = getConversationSegmentsForView(transcript, activeSourceAttachments, notes)
    openConversationModal(segments)
  }

  function handleViewNoteConversation(note) {
    if (!note?.source?.trim()) return
    openConversationModal([{ transcript: note.source, timestamp: note.createdAt || null }])
  }

  function openConversationModal(segments) {
    const normalized = (Array.isArray(segments) ? segments : [segments])
      .filter(segment => segment?.transcript?.trim())
    if (!normalized.length) return
    setModalSegments(normalized)
    setModalOpen(true)
  }

  function openAttachmentConversationModal(attachmentIndex, attachments) {
    const filledAttachments = backfillAttachmentTranscripts(transcript, attachments)
    const segments = enrichSegmentTimestamps(
      buildConversationSegments(transcript, filledAttachments),
      notes,
      filledAttachments,
    )
    const segment = segments[attachmentIndex]
    if (segment?.transcript?.trim()) {
      openConversationModal([segment])
      return
    }
    if (transcript?.trim()) {
      openConversationModal([{ transcript }])
    }
  }

  function isOnlyUrlInput(value) {
    const trimmed = value.trim()
    return Boolean(trimmed && isUrl(trimmed) && value.trim() === trimmed && !/\s/.test(trimmed))
  }

  function handlePasteBoxInputChange(event) {
    const value = event.target.value
    if (isOnlyUrlInput(value)) {
      const url = value.trim()
      setPendingSourceAttachments(prev =>
        prev.some(item => item.type === "link" && item.url === url)
          ? prev
          : [...prev, { type: "link", url }]
      )
      setInput("")
    } else {
      setInput(value)
    }
    setInputSource({ type: "paste", fileName: "" })
  }

  function removePendingSourceAttachment(url) {
    setPendingSourceAttachments(prev => prev.filter(item => !(item.type === "link" && item.url === url)))
  }

  function clearPendingSourceAttachments() {
    setPendingSourceAttachments([])
  }

  async function handleRefract() {
    const continuingConversationId = activeConversationId
    const pendingLinks = pendingSourceAttachments.filter(item => item.type === "link")
    const inputText = input.trim()
    let text = inputText || (continuingConversationId ? transcript.trim() : "")

    if (!text && pendingLinks.length === 0) {
      setError("Paste a chat, add a link, or upload a file to split.")
      setInputCollapsed(false)
      return
    }
    const existingConversation = continuingConversationId
      ? conversations.find(conversation => conversation.id === continuingConversationId)
      : null
    const existingNotes = continuingConversationId ? notes : []
    const existingNoteColors = continuingConversationId ? noteColors : {}
    setLoading(true)
    setError(null)
    setNotes([])
    setNoteColors({})
    setSaveMsg("")
    setInputCollapsed(false)
    setInputCollapseEnabled(false)

    try {
      let sourceType = inputSource.type === "file" ? "file" : "paste"
      let sourceUrl = sourceType === "file" ? inputSource.fileName : null
      const shouldPreserveExistingSource = Boolean(continuingConversationId && existingConversation)
      const shouldPreserveSessionSource = !user && sessionSourceAttachments.length > 0
      const shouldAppendToSource = shouldPreserveExistingSource || shouldPreserveSessionSource
      const sourceAttachments = shouldPreserveExistingSource
        ? parseConversationSourceAttachments(existingConversation.source_url)
        : shouldPreserveSessionSource
          ? [...sessionSourceAttachments]
          : []
      let inputWasUrl = false
      let textToRefract = text
      let hasNewContent = Boolean(inputText || pendingLinks.length > 0)

      if (pendingLinks.length > 0 && sourceType !== "file") {
        inputWasUrl = true
        setLoadingMessage("Fetching conversation...")
        let combinedTranscript = ""

        for (const link of pendingLinks) {
          const res = await fetch(fetchChatApiPath(link.url), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: link.url }),
          })
          const data = await readJsonResponse(res)
          if (!res.ok) {
            throw new Error(`${data?.error || "Failed to fetch conversation"}${formatFetchChatDebug(data?.debug)}`)
          }
          if (!data?.transcript) throw new Error("The chat link response did not include a transcript.")

          combinedTranscript = combinedTranscript
            ? prepareContinuedTranscript(combinedTranscript, data.transcript).transcript
            : data.transcript
        }

        sourceUrl = pendingLinks.length === 1 ? pendingLinks[0].url : null
        sourceType = "url"

        if (inputText) {
          const continued = prepareContinuedTranscript(combinedTranscript, inputText)
          text = continued.transcript
          textToRefract = continued.refractText
          hasNewContent = continued.hasNewContent
        } else {
          text = combinedTranscript
          textToRefract = combinedTranscript
        }
      } else {
        inputWasUrl = sourceType !== "file" && isUrl(text)

        if (inputWasUrl) {
          sourceType = "url"
          sourceUrl = text
          setLoadingMessage("Fetching conversation...")
          const res = await fetch(fetchChatApiPath(text), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: text }),
          })
          const data = await readJsonResponse(res)
          if (!res.ok) {
            throw new Error(`${data?.error || "Failed to fetch conversation"}${formatFetchChatDebug(data?.debug)}`)
          }
          if (!data?.transcript) throw new Error("The chat link response did not include a transcript.")
          text = data.transcript
          textToRefract = data.transcript
        }
      }

      if (continuingConversationId || (!user && transcript.trim() && inputText)) {
        const continued = prepareContinuedTranscript(transcript, text)
        text = continued.transcript
        textToRefract = continued.refractText
        hasNewContent = continued.hasNewContent
      }

      let batchTimestamp = null

      if (shouldAppendToSource) {
        batchTimestamp = new Date().toISOString()

        if (pendingLinks.length > 0) {
          pendingLinks.forEach(link => {
            sourceAttachments.push({
              type: "link",
              url: link.url,
              createdAt: batchTimestamp,
            })
          })
        } else if (inputWasUrl && sourceUrl) {
          sourceAttachments.push({
            type: "link",
            url: sourceUrl,
            transcript: textToRefract,
            createdAt: batchTimestamp,
          })
        } else if (hasNewContent && textToRefract) {
          sourceAttachments.push({ type: "text", text: textToRefract, createdAt: batchTimestamp })
        }

        sourceUrl = serializeConversationSourceAttachments(sourceAttachments) || (shouldPreserveExistingSource ? existingConversation.source_url : null) || sourceUrl
        sourceType = sourceAttachments.some(item => item.type === "link")
          ? "url"
          : shouldPreserveExistingSource
            ? existingConversation.source_type || sourceType
            : sourceType
      } else if (pendingLinks.length > 0) {
        batchTimestamp = new Date().toISOString()
        sourceUrl = serializeConversationSourceAttachments(
          pendingLinks.map(link => ({
            type: "link",
            url: link.url,
            transcript: textToRefract,
            createdAt: batchTimestamp,
          }))
        )
        sourceType = "url"
      } else if (inputWasUrl && sourceUrl) {
        batchTimestamp = new Date().toISOString()
        sourceUrl = serializeConversationSourceAttachments([{
          type: "link",
          url: sourceUrl,
          transcript: textToRefract,
          createdAt: batchTimestamp,
        }])
        sourceType = "url"
      } else if (hasNewContent && textToRefract && sourceType !== "file") {
        batchTimestamp = new Date().toISOString()
        sourceUrl = serializeConversationSourceAttachments([{
          type: "text",
          text: textToRefract,
          createdAt: batchTimestamp,
        }])
        sourceType = "paste"
      }

      setTranscript(text)
      setLoadingMessage("Extracting topics...")
      const result = await refract(textToRefract, detailLevel, {
        mode: splitMode,
        customKeywords,
      })
      const appendedAt = batchTimestamp || new Date().toISOString()
      const displayResult = result.map(note => ({ ...note, createdAt: appendedAt, detailLevel, splitMode }))
      setNotes(continuingConversationId ? [...existingNotes, ...displayResult] : displayResult)
      setNoteColors(continuingConversationId ? existingNoteColors : {})
      clearConversationSearch()

      if (user) {
        setSaveMsg(continuingConversationId ? "Updating history..." : "Saving to history...")
        const conversation = continuingConversationId
          ? await appendConversationWithCards({
            id: continuingConversationId,
            transcript: text,
            notes: displayResult,
            noteColors: {},
            sourceType,
            sourceUrl,
          })
          : await saveConversationWithCards({
            transcript: text,
            notes: displayResult,
            noteColors: {},
            sourceType,
            sourceUrl,
          })
        setConversations(prev => {
          const existing = prev.find(item => item.id === conversation.id)
          const topicCount = continuingConversationId
            ? (existing?.topic_count ?? 0) + displayResult.length
            : displayResult.length

          return [{
            ...conversation,
            starred: existing?.starred ?? conversation.starred ?? false,
            last_viewed_at: existing?.last_viewed_at ?? conversation.last_viewed_at ?? null,
            topic_count: topicCount,
          }, ...prev.filter(item => item.id !== conversation.id)]
        })
        setActiveConversationId(conversation.id)
        setSaveMsg(continuingConversationId ? "Updated history" : "Saved to history")
        setTimeout(() => setSaveMsg(""), 3000)
        setPendingSourceAttachments([])
        setInput("")
      } else {
        if (sourceUrl) {
          const attachments = parseConversationSourceAttachments(sourceUrl)
          if (attachments.length > 0) {
            setSessionSourceAttachments(attachments)
          }
        }
        setPendingSourceAttachments([])
        setInput("")
      }
    } catch (err) {
      setError(err.message)
      setSaveMsg("")
    } finally {
      setLoading(false)
      setLoadingMessage("")
    }
  }

  function handleUploadButtonClick() {
    if (loading) return
    setUploadBtnPop(true)
    fileInputRef.current?.click()
  }

  async function handleFileUpload(event) {
    const file = event.target.files?.[0]
    if (!file) return

    setLoading(true)
    setLoadingMessage("Importing file...")
    setError(null)
    setSaveMsg("")

    try {
      const text = await extractTextFromUpload(file)
      if (!text) throw new Error("Could not extract any readable text from this file.")

      setInput(text)
      setTranscript("")
      setNotes([])
      setNoteColors({})
      clearConversationSearch()
      setActiveConversationId(null)
      setInputCollapsed(false)
      setInputCollapseEnabled(false)
      setInputSource({ type: "file", fileName: file.name })
      clearPendingSourceAttachments()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
      setLoadingMessage("")
      event.target.value = ""
    }
  }

  function handleClearInputSource() {
    setInput("")
    setTranscript("")
    setNotes([])
    setNoteColors({})
    clearConversationSearch()
    setError(null)
    setSaveMsg("")
    setActiveConversationId(null)
    setInputSource({ type: "paste", fileName: "" })
    clearPendingSourceAttachments()
    setSessionSourceAttachments([])
  }

  function handleOpenImportedLink(url) {
    if (!url) return
    window.open(url, "_blank", "noopener,noreferrer")
  }

  async function handleCopyImportedLinkAddress(event, url) {
    event.stopPropagation()
    if (!url) return

    await navigator.clipboard.writeText(url)
    setCopiedLinkAddress(true)
    setTimeout(() => setCopiedLinkAddress(false), 1800)
  }

  async function handleCopyPasteChat() {
    const text = transcript?.trim() || input?.trim()
    if (!text) return

    await navigator.clipboard.writeText(text)
    setCopiedPasteChat(true)
    setTimeout(() => setCopiedPasteChat(false), 1800)
  }

  function handleNewChat() {
    setInput("")
    setTranscript("")
    setNotes([])
    setNoteColors({})
    clearConversationSearch()
    setError(null)
    setSaveMsg("")
    setActiveConversationId(null)
    setInputCollapsed(false)
    setInputCollapseEnabled(false)
    setInputSource({ type: "paste", fileName: "" })
    clearPendingSourceAttachments()
    setSessionSourceAttachments([])
  }

  async function handleSelectConversation(id) {
    setHistoryLoading(true)
    setHistoryError("")
    try {
      const conversation = await loadConversation(id)
      const restoredNotes = conversation.cards.map(card => ({
        id: card.id,
        title: card.title,
        content: card.content,
        source: card.source,
        createdAt: card.created_at,
        detailLevel: card.detail_level ?? null,
        splitMode: card.split_mode ?? null,
      }))
      const restoredColors = conversation.cards.reduce((acc, card, index) => {
        acc[index] = card.color_index ?? index
        return acc
      }, {})

      setActiveConversationId(conversation.id)
      setTranscript(conversation.transcript)
      setInput(conversation.source_type === "url" ? "" : conversation.transcript)
      setNotes(restoredNotes)
      setNoteColors(restoredColors)
      clearConversationSearch()
      setError(null)
      setSaveMsg("")
      setInputCollapsed(true)
      setInputCollapseEnabled(true)
      setInputSource({ type: "paste", fileName: "" })
      clearPendingSourceAttachments()
      setSessionSourceAttachments([])

      try {
        const viewed = await markConversationViewed(id)
        setConversations(prev => prev.map(item =>
          item.id === id ? { ...item, last_viewed_at: viewed.last_viewed_at } : item
        ))
      } catch { /* ignore */ }
    } catch (error) {
      setHistoryError(error.message)
    } finally {
      setHistoryLoading(false)
    }
  }

  async function handleToggleStar(conversation) {
    const nextStarred = !conversation.starred
    setHistoryError("")
    try {
      await toggleConversationStar(conversation.id, nextStarred)
      setConversations(prev => prev.map(item =>
        item.id === conversation.id ? { ...item, starred: nextStarred } : item
      ))
    } catch (error) {
      setHistoryError(error.message)
    }
  }

  async function handleDeleteNote(index) {
    const note = notes[index]
    if (!note) return

    const confirmed = window.confirm(`Delete "${note.title}"?`)
    if (!confirmed) return

    const nextNotes = notes.filter((_, i) => i !== index)
    const nextColors = reindexNoteColors(noteColors, index)
    const previousNotes = notes
    const previousColors = noteColors

    setNotes(nextNotes)
    setNoteColors(nextColors)
    clearConversationSearch()

    if (!user || !activeConversationId) return

    const conversation = conversations.find(item => item.id === activeConversationId)

    try {
      const updatedConversation = await updateConversationWithCards({
        id: activeConversationId,
        transcript,
        notes: nextNotes,
        noteColors: nextColors,
        sourceType: conversation?.source_type ?? "paste",
        sourceUrl: conversation?.source_url ?? null,
      })
      setConversations(prev => prev.map(item =>
        item.id === activeConversationId
          ? { ...item, ...updatedConversation, topic_count: nextNotes.length }
          : item
      ))
    } catch (error) {
      setNotes(previousNotes)
      setNoteColors(previousColors)
      setError(error.message)
    }
  }

  async function handleDeleteConversation(conversation) {
    const confirmed = window.confirm(`Delete "${conversation.title}" from your history?`)
    if (!confirmed) return

    setHistoryError("")
    try {
      await deleteConversation(conversation.id)
      setConversations(prev => prev.filter(item => item.id !== conversation.id))

      if (conversation.id === activeConversationId) {
        handleNewChat()
      }
    } catch (error) {
      setHistoryError(error.message)
    }
  }

  async function handleShareConversation(conversation, destination) {
    setHistoryError("")
    try {
      let title = conversation.title
      let createdAt = conversation.created_at
      let shareNotes = null

      if (conversation.id === activeConversationId && notes.length > 0) {
        shareNotes = notes.map(note => ({
          title: note.title,
          content: note.content,
        }))
      } else {
        const fullConversation = await loadConversation(conversation.id)
        title = fullConversation.title
        createdAt = fullConversation.created_at
        shareNotes = fullConversation.cards.map(card => ({
          title: card.title,
          content: card.content,
        }))
      }

      if (!shareNotes.length) {
        setHistoryError("This chat has no notes to share yet.")
        return null
      }

      await exportConversationShare({
        title,
        notes: shareNotes,
        createdAt,
        destination,
      })
      return getShareSuccessMessage(destination)
    } catch (error) {
      setHistoryError(error.message)
      return null
    }
  }

  async function openNotionExport(conversation, { autoExportAfterConnect = false } = {}) {
    if (!user) {
      setAuthOpen(true)
      return
    }

    setHistoryError("")
    try {
      let title = conversation.title
      let shareNotes = null

      if (conversation.id === activeConversationId && notes.length > 0) {
        shareNotes = notes.map(note => ({
          title: note.title,
          content: note.content,
        }))
      } else {
        const fullConversation = await loadConversation(conversation.id)
        title = fullConversation.title
        shareNotes = fullConversation.cards.map(card => ({
          title: card.title,
          content: card.content,
        }))
      }

      if (!shareNotes.length) {
        setHistoryError("This chat has no notes to share yet.")
        return
      }

      setNotionExportContext({
        conversation,
        title,
        notes: shareNotes,
        autoExportAfterConnect,
      })
    } catch (error) {
      setHistoryError(error.message)
    }
  }

  async function handleCanvasShare(conversation, destination) {
    const message = await handleShareConversation(conversation, destination)
    if (message) {
      setCanvasShareStatus({ id: conversation.id, message })
      window.setTimeout(() => {
        setCanvasShareStatus(current => (
          current?.id === conversation.id ? null : current
        ))
      }, 2200)
    }
  }

  useEffect(() => {
    if (!user) return

    const params = new URLSearchParams(window.location.search)
    const notionStatus = params.get("notion")
    if (!notionStatus) return

    const notionMessage = params.get("notion_message")
    params.delete("notion")
    params.delete("notion_message")
    const nextSearch = params.toString()
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}`
    window.history.replaceState({}, "", nextUrl)

    if (notionStatus === "error") {
      setHistoryError(notionMessage || "Could not connect Notion.")
      sessionStorage.removeItem(NOTION_RETURN_STORAGE_KEY)
      return
    }

    if (notionStatus !== "connected") return

    const saved = sessionStorage.getItem(NOTION_RETURN_STORAGE_KEY)
    sessionStorage.removeItem(NOTION_RETURN_STORAGE_KEY)
    if (!saved) return

    try {
      const { conversationId } = JSON.parse(saved)
      const conversation = conversations.find(item => item.id === conversationId)
      if (conversation) {
        openNotionExport(conversation, { autoExportAfterConnect: true })
      }
    } catch {
      // Ignore malformed OAuth return state.
    }
  }, [user, conversations, activeConversationId, notes])

  const importedFileName = inputSource.type === "file" ? inputSource.fileName : ""
  const importedFileExtension = importedFileName ? getFileExtension(importedFileName).toUpperCase() : ""
  const importedFileLineCount = importedFileName && input ? input.split("\n").filter(line => line.trim()).length : 0
  const pendingLinkAttachments = pendingSourceAttachments.filter(item => item.type === "link")
  const activeConversation = activeConversationId
    ? conversations.find(conversation => conversation.id === activeConversationId)
    : null
  const activeSourceAttachments = activeConversation
    ? parseConversationSourceAttachments(activeConversation.source_url)
    : sessionSourceAttachments
  const activeImportedLinkUrls = activeSourceAttachments
    .filter(item => item.type === "link")
    .map(item => item.url)
  const activeImportedLinkUrl = activeImportedLinkUrls[0] || ""
  const visiblePendingLinkAttachments = pendingLinkAttachments.filter(
    item => !activeImportedLinkUrls.includes(item.url)
  )
  const pasteBoxCollapsed = inputCollapseEnabled && inputCollapsed
  const inputHeaderLabel = pendingLinkAttachments.length > 0 && input.trim()
    ? "Chat link + transcript"
    : pendingLinkAttachments.length > 0
      ? "Chat link"
      : activeImportedLinkUrl
        ? "Imported link + transcript"
        : importedFileName
          ? "Uploaded file"
          : null
  const inputPlaceholder = activeImportedLinkUrl || pendingLinkAttachments.length > 0
    ? "Add more text or paste another chat link..."
    : "Paste chat links or transcripts to split it into notes"
  const showCompactAddMoreField = Boolean(
    activeImportedLinkUrl || pendingLinkAttachments.length > 0
  )
  const hasPasteBoxLinks = Boolean(
    pendingLinkAttachments.length > 0 ||
    activeImportedLinkUrl ||
    activeSourceAttachments.some(attachment => attachment.type === "link")
  )
  const pasteChatText = transcript?.trim() || input?.trim()
  const showPasteCopyButton = !importedFileName && !hasPasteBoxLinks && Boolean(pasteChatText)
  const canRefract = Boolean(
    input.trim() ||
    pendingLinkAttachments.length > 0 ||
    (activeConversationId && transcript.trim())
  )
  const isGuestLanding = !user && !activeConversationId
  const notesPanel = notes.length > 0 ? (
    <div className="notes-panel" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <div className="notes-header">
        <div className="notes-header-left">
          <span className="notes-count">
            {conversationSearchResult
              ? `${displayedNotes.length} relevant · ${notes.length} topics`
              : `${notes.length} topics`}
          </span>
          {saveMsg && (
            <span className={`notes-save-msg${/^(Saved|Updated)/.test(saveMsg) ? " notes-save-msg-success" : ""}`}>
              {saveMsg}
            </span>
          )}
        </div>
        <form
          className="notes-search-form notes-search-form-inline"
          onSubmit={handleConversationNotesSearch}
        >
          <input
            className="notes-search-input"
            value={conversationQuery}
            onChange={(e) => {
              const value = e.target.value
              setConversationQuery(value)
              if (!value.trim()) {
                setConversationSearchError("")
                setConversationSearchResult(null)
              }
            }}
            placeholder="Ask your notes"
            aria-label="Ask your notes"
            disabled={conversationSearchLoading}
          />
          <button
            className="btn-accent notes-search-button"
            type="submit"
            disabled={conversationSearchLoading || !conversationQuery.trim()}
          >
            {conversationSearchLoading && <span className="spinner" />}
            {conversationSearchLoading ? "Searching..." : "Ask"}
          </button>
        </form>
      </div>

      {conversationSearchError && (
        <div className="error-box notes-search-error">{conversationSearchError}</div>
      )}

      {conversationSearchResult && (
        <div className="notes-search-results notes-search-results-inline">
          <div className="notes-search-answer">
            <p className="notes-search-answer-label">Answer</p>
            <p className="notes-search-answer-text">{conversationSearchResult.answer}</p>
          </div>
        </div>
      )}

      <div className="notes-grid">
        {displayedNotes.map(({ note, index }, visibleIndex) => (
          <Fragment key={index}>
            {shouldShowNoteBatchStart(displayedNotes, visibleIndex) && (
              <div className="note-batch-start">
                <NoteBatchMeta note={note} />
              </div>
            )}
            {shouldShowNoteBatchDivider(displayedNotes, visibleIndex) && (
              <div className="note-batch-divider">
                <NoteBatchMeta note={note} />
              </div>
            )}
            <NoteCard
              number={index + 1}
              title={note.title}
              content={note.content}
              source={note.source}
              colorIndex={noteColors[index] !== undefined ? noteColors[index] : index}
              onColorChange={(colorIndex) => setNoteColors(prev => ({ ...prev, [index]: colorIndex }))}
              onViewConversation={() => handleViewNoteConversation(note)}
              onDelete={() => handleDeleteNote(index)}
            />
          </Fragment>
        ))}
      </div>

      {conversationSearchResult && displayedNotes.length === 0 && (
        <p className="notes-empty">No notes in this chat match your question</p>
      )}
    </div>
  ) : null

  return (
    <div className={`app${!user ? " app-guest" : ""}`}>
      {modalOpen && (
        <ConversationModal
          segments={modalSegments}
          onClose={() => setModalOpen(false)}
        />
      )}
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
      {notionExportContext && (
        <NotionExportModal
          exportContext={notionExportContext}
          onClose={() => setNotionExportContext(null)}
        />
      )}
      {searchOpen && searchView === "menu" && (
        <SearchMenuModal
          onClose={closeSearchModal}
          previousSearch={previousSearch}
          onSelectPrevious={openPreviousSearch}
          onSelectNew={startNewSearch}
        />
      )}
      {searchOpen && searchView === "search" && (
        <NotesSearchModal
          onClose={closeSearchModal}
          onBack={() => setSearchView("menu")}
          query={aiQuery}
          onQueryChange={setAiQuery}
          onSubmit={handleAiSearch}
          loading={aiSearchLoading}
          error={aiSearchError}
          result={aiSearchResult}
          signedIn={Boolean(user)}
          onSignIn={() => {
            closeSearchModal()
            setAuthOpen(true)
          }}
          onViewConversation={handleViewNoteConversation}
        />
      )}

      <nav className={`nav${!user ? " nav-guest" : ""}`}>
        <div className="nav-logo">
          <PrismLogo />
        </div>
        <div className="nav-actions">
          {transcript && (
            <button
              className="btn-ghost"
              onClick={openFullConversationModal}
            >
              View conversation
            </button>
          )}
          {user ? (
            <button className="btn-ghost" onClick={handleSignOut} style={{ fontSize: 12, opacity: 0.7 }}>
              {profile?.username || user.email?.split("@")[0]} · Sign out
            </button>
          ) : (
            <button className="btn-ghost" onClick={() => setAuthOpen(true)}>
              Sign in
            </button>
          )}
          {user && (
            <button
              className="nav-search-button"
              onClick={openSearchModal}
              aria-label="Search notes"
              title="Search notes"
            >
              <SearchIcon />
            </button>
          )}
        </div>
      </nav>

      <div className="app-body">
        {user && (
          <HistoryPanel
            user={user}
            profile={profile}
            conversations={conversations}
            activeId={activeConversationId}
            loading={historyLoading}
            error={historyError}
            collapsed={historyCollapsed}
            onToggleCollapsed={() => setHistoryCollapsed(prev => !prev)}
            onNewChat={handleNewChat}
            onSelectConversation={handleSelectConversation}
            onDeleteConversation={handleDeleteConversation}
            onToggleStar={handleToggleStar}
            onShareConversation={handleShareConversation}
            onOpenNotionExport={openNotionExport}
          />
        )}

        <main className="container">
        {activeConversation && notes.length > 0 && (
          <ShareMenu
            variant="canvas"
            conversation={activeConversation}
            onShare={handleCanvasShare}
            onOpenNotionExport={openNotionExport}
            shareStatus={canvasShareStatus}
          />
        )}

        <div className="hero">
          <h1
            className={`hero-title${
              !user && !(activeConversationId && activeConversation?.title)
                ? " hero-title-guest"
                : ""
            }`}
          >
            {activeConversationId && activeConversation?.title
              ? activeConversation.title
              : user
                ? "Paste or upload a chat."
                : (
                  <>
                    <span className="hero-title-guest-line1">
                      Turn endless AI chats into
                    </span>
                    <span className="hero-title-guest-line2">
                      organised knowledge
                    </span>
                  </>
                )}
          </h1>
          {!activeConversationId && (
            <p className="hero-subtitle">
            
            Paste it.  Prism splits it.
            </p>
          )}
        </div>

        <div className={isGuestLanding ? "guest-paste-block" : "input-box-host"}>
        <div className={`input-box ${pasteBoxCollapsed ? "input-box-collapsed" : ""}`}>
          <div
            className={`input-header ${pasteBoxCollapsed ? "input-header-expandable" : ""}`}
            onClick={pasteBoxCollapsed ? () => setInputCollapsed(false) : undefined}
          >
            <span
              className={`input-label${inputHeaderLabel ? "" : " input-label-icon-wrap"}`}
              title={inputHeaderLabel ? undefined : inputPlaceholder}
              aria-label={inputHeaderLabel ?? "Paste box instructions"}
            >
              {inputHeaderLabel ?? (
                <img className="input-label-icon" src={infoIcon} alt="" />
              )}
            </span>
            <div className="input-header-actions">
              {activeImportedLinkUrl && (
                <span className="input-link-badge">Original link attached</span>
              )}
              {pendingLinkAttachments.length > 0 && (
                <span className="input-link-badge"></span>
              )}
              {importedFileName && (
                <span className="input-file-badge">{importedFileName}</span>
              )}
              {inputCollapseEnabled && (
                <button
                  className="input-collapse-button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setInputCollapsed(prev => !prev)
                  }}
                  aria-expanded={!pasteBoxCollapsed}
                  aria-label={pasteBoxCollapsed ? "Expand paste transcript box" : "Collapse paste transcript box"}
                  title={pasteBoxCollapsed ? "Expand paste transcript box" : "Collapse paste transcript box"}
                >
                  <span className={`input-collapse-chevron ${pasteBoxCollapsed ? "input-collapse-chevron-down" : ""}`} />
                </button>
              )}
            </div>
          </div>

          {!pasteBoxCollapsed && (
            <>
              {importedFileName ? (
                <div className="uploaded-file-preview">
                  <div className="uploaded-file-card" title={importedFileName}>
                    <button
                      className="uploaded-file-close"
                      onClick={handleClearInputSource}
                      type="button"
                      aria-label="Remove uploaded file"
                      title="Remove uploaded file"
                    >
                      ×
                    </button>
                    <div className="uploaded-file-name">{importedFileName}</div>
                    <div className="uploaded-file-meta">
                      {importedFileLineCount} line{importedFileLineCount === 1 ? "" : "s"}
                    </div>
                    <div className="uploaded-file-type">{importedFileExtension || "FILE"}</div>
                  </div>
                </div>
              ) : (
                <div className="input-paste-body">
                  {(activeSourceAttachments.length > 0 || visiblePendingLinkAttachments.length > 0) && (
                    <div className="uploaded-file-preview input-attachment-preview input-link-attachments">
                      {activeSourceAttachments.map((attachment, attachmentIndex) => (
                        attachment.type === "link" ? (
                          <ChatLinkCard
                            key={`${attachment.type}-${attachment.url}`}
                            url={attachment.url}
                            host={getUrlHost(attachment.url)}
                            copied={copiedLinkAddress}
                            order={attachmentIndex + 1}
                            onOpen={() => handleOpenImportedLink(attachment.url)}
                            onCopy={(e) => handleCopyImportedLinkAddress(e, attachment.url)}
                            onViewConversation={() => openAttachmentConversationModal(attachmentIndex, activeSourceAttachments)}
                          />
                        ) : (
                          <TextAttachmentCard
                            key={`${attachment.type}-${attachment.createdAt || attachmentIndex}`}
                            text={attachment.text}
                            timestamp={attachment.createdAt}
                            order={attachmentIndex + 1}
                            onViewConversation={() => openAttachmentConversationModal(attachmentIndex, activeSourceAttachments)}
                          />
                        )
                      ))}
                      {visiblePendingLinkAttachments.map((attachment, attachmentIndex) => (
                        <ChatLinkCard
                          key={`pending-${attachment.url}`}
                          url={attachment.url}
                          host={getUrlHost(attachment.url)}
                          copied={copiedLinkAddress}
                          order={activeSourceAttachments.length + attachmentIndex + 1}
                          onOpen={() => handleOpenImportedLink(attachment.url)}
                          onCopy={(e) => handleCopyImportedLinkAddress(e, attachment.url)}
                          onRemove={() => removePendingSourceAttachment(attachment.url)}
                        />
                      ))}
                    </div>
                  )}

                  <div className={`input-textarea-wrap${showPasteCopyButton ? " input-textarea-wrap-has-copy" : ""}`}>
                    {!input.trim() && !showCompactAddMoreField && (
                      <div className="input-textarea-hint" aria-hidden="true">
                        <span className="input-textarea-hint-text">{inputPlaceholder}</span>
                      </div>
                    )}
                    <textarea
                      className="input-textarea"
                      value={input}
                      onChange={handlePasteBoxInputChange}
                      placeholder={showCompactAddMoreField ? inputPlaceholder : ""}
                      aria-label={!showCompactAddMoreField ? inputPlaceholder : undefined}
                    />
                    {showPasteCopyButton && (
                      <button
                        className={`input-textarea-copy${copiedPasteChat ? " input-textarea-copy-copied" : ""}`}
                        onClick={handleCopyPasteChat}
                        type="button"
                        aria-label={copiedPasteChat ? "Copied chat" : "Copy entire chat"}
                        title={copiedPasteChat ? "Copied" : "Copy entire chat"}
                      >
                        <CopyIcon />
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="input-footer">
                <div className="input-footer-left">
                  <input
                    ref={fileInputRef}
                    className="file-input"
                    type="file"
                    accept={CHAT_UPLOAD_ACCEPT}
                    onChange={handleFileUpload}
                  />
                  <button
                    className={`btn-upload${uploadBtnPop ? " btn-upload-pop" : ""}`}
                    onClick={handleUploadButtonClick}
                    onAnimationEnd={() => setUploadBtnPop(false)}
                    disabled={loading}
                    type="button"
                    aria-label="Upload chat file"
                    title="Upload chat file"
                  >
                    <span aria-hidden="true">+</span>
                  </button>
                  <span className={`input-char-count${input.length === 0 ? " input-char-count-idle" : ""}`}>
                    {input.length > 0 ? `${input.length} characters` : "Supports .txt, .rtf, .sdoc, .json, .md"}
                  </span>
                </div>
                <div className="input-footer-right">
                  <DetailSlider
                    value={detailLevel}
                    onChange={setDetailLevel}
                    disabled={loading}
                  />
                  <button
                    className={`btn-refract${!canRefract && !loading ? " btn-refract-idle" : ""}${loading ? " btn-refract-loading" : ""}`}
                    onClick={handleRefract}
                    disabled={loading}
                    type="button"
                    aria-label={loading ? loadingMessage || "Splitting..." : "Split"}
                  >
                    {loading && <span className="spinner" />}
                    <span className="btn-refract-label">
                      {getSplitButtonLabel(loading, loadingMessage)}
                    </span>
                  </button>
                  <SplitModeMenu
                    mode={splitMode}
                    customKeywords={customKeywords}
                    onModeChange={setSplitMode}
                    onCustomKeywordsChange={setCustomKeywords}
                    disabled={loading}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {isGuestLanding && notesPanel}
        {isGuestLanding && (
          <div className="guest-frame-lines">
            <div className="hero-line" aria-hidden="true" />
            <div className="hero-line hero-line-bottom" aria-hidden="true" />
          </div>
        )}
        </div>

        {error && <div className="error-box">{error}</div>}

        {!isGuestLanding && notesPanel}
        </main>
      </div>
    </div>
  )
}
