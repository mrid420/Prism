import { Fragment } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

const ARTIFACT_BLOCK_START = /(?:\uE200)?(?:product|image|file)(?:\uE201)?\s*\[/gi
const GENERIC_ARTIFACT_BLOCK = /\uE200[\s\S]*?\uE201/g

function findMatchingBracketEnd(text, openBracketIndex) {
  let depth = 0
  for (let index = openBracketIndex; index < text.length; index += 1) {
    const char = text[index]
    if (char === "[") depth += 1
    else if (char === "]") {
      depth -= 1
      if (depth === 0) return index + 1
    }
  }
  return text.length
}

function extractArtifactLabel(rawBlock) {
  const start = rawBlock.indexOf("[")
  const end = rawBlock.lastIndexOf("]")
  if (start < 0 || end <= start) return null

  const inner = rawBlock.slice(start + 1, end).trim()
  try {
    const parsed = JSON.parse(`[${inner}]`)
    if (!Array.isArray(parsed)) return null

    if (typeof parsed[1] === "string" && parsed[1].trim()) {
      return parsed[1].trim()
    }

    const meta = parsed.find(item => item && typeof item === "object")
    if (typeof meta?.description === "string" && meta.description.trim()) {
      return meta.description.trim()
    }
    if (typeof meta?.title === "string" && meta.title.trim()) {
      return meta.title.trim()
    }
    if (typeof parsed[0] === "string" && parsed[0].trim()) {
      return parsed[0].trim()
    }
  } catch {}

  return null
}

function splitChatArtifacts(text) {
  const input = String(text || "")
  const parts = []
  let cursor = 0
  let imageIndex = 0

  const pushText = (chunk) => {
    if (chunk) parts.push({ type: "text", text: chunk })
  }

  const pushArtifact = (rawBlock) => {
    imageIndex += 1
    parts.push({
      type: "artifact",
      index: imageIndex,
      label: extractArtifactLabel(rawBlock),
    })
  }

  while (cursor < input.length) {
    ARTIFACT_BLOCK_START.lastIndex = cursor
    GENERIC_ARTIFACT_BLOCK.lastIndex = cursor

    const typedMatch = ARTIFACT_BLOCK_START.exec(input)
    const genericMatch = GENERIC_ARTIFACT_BLOCK.exec(input)

    let nextMatch = null
    let matchKind = null

    if (typedMatch && genericMatch) {
      if (typedMatch.index <= genericMatch.index) {
        nextMatch = typedMatch
        matchKind = "typed"
      } else {
        nextMatch = genericMatch
        matchKind = "generic"
      }
    } else if (typedMatch) {
      nextMatch = typedMatch
      matchKind = "typed"
    } else if (genericMatch) {
      nextMatch = genericMatch
      matchKind = "generic"
    }

    if (!nextMatch) {
      pushText(input.slice(cursor))
      break
    }

    pushText(input.slice(cursor, nextMatch.index))

    const blockStart = nextMatch.index
    let blockEnd = blockStart + nextMatch[0].length

    if (matchKind === "typed") {
      const bracketIndex = nextMatch.index + nextMatch[0].length - 1
      blockEnd = findMatchingBracketEnd(input, bracketIndex)
      if (input[blockEnd] === "\uE201") blockEnd += 1
      cursor = blockEnd
    } else {
      blockEnd = nextMatch.index + nextMatch[0].length
      cursor = blockEnd
    }

    pushArtifact(input.slice(blockStart, blockEnd))
  }

  return parts.length > 0 ? parts : [{ type: "text", text: input }]
}

function groupMessageParts(parts) {
  const grouped = []
  let artifactRun = []

  const flushArtifacts = () => {
    if (!artifactRun.length) return
    grouped.push({ type: "artifact-row", items: artifactRun })
    artifactRun = []
  }

  for (const part of parts) {
    if (part.type === "artifact") {
      artifactRun.push(part)
      continue
    }

    flushArtifacts()
    grouped.push(part)
  }

  flushArtifacts()
  return grouped
}

function normalizeMarkdownTables(text) {
  const lines = String(text || "").split("\n")
  const result = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index]
    const isTableRow = /^\|(.+\|)+\s*$/.test(line.trim())

    if (!isTableRow) {
      result.push(line)
      index += 1
      continue
    }

    const tableLines = []
    while (index < lines.length && /^\|(.+\|)+\s*$/.test(lines[index].trim())) {
      tableLines.push(lines[index])
      index += 1
    }

    if (tableLines.length >= 2) {
      const secondLine = tableLines[1].trim()
      const hasSeparator = /^\|\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?\s*$/.test(secondLine)
      if (!hasSeparator) {
        const colCount = Math.max(1, (tableLines[0].match(/\|/g) || []).length - 1)
        const separator = `| ${Array(colCount).fill("---").join(" | ")} |`
        tableLines.splice(1, 0, separator)
      }
    }

    result.push(...tableLines)
  }

  return result.join("\n")
}

function MarkdownBlock({ text }) {
  const normalized = normalizeMarkdownTables(text)
  if (!normalized.trim()) return null

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        a: ({ href, children }) => (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        ),
      }}
    >
      {normalized}
    </ReactMarkdown>
  )
}

function ArtifactRow({ items }) {
  return (
    <div className="chat-artifact-row">
      {items.map(item => (
        <div key={`artifact-${item.index}`} className="chat-artifact-chip">
          <span className="chat-artifact-index">Image {item.index}</span>
          {item.label && <span className="chat-artifact-name">{item.label}</span>}
        </div>
      ))}
    </div>
  )
}

export function MessageMarkdown({ text, className = "" }) {
  if (!text?.trim()) return null

  const parts = groupMessageParts(splitChatArtifacts(text))

  return (
    <div className={`message-markdown ${className}`.trim()}>
      {parts.map((part, index) => {
        if (part.type === "artifact-row") {
          return <ArtifactRow key={`artifact-row-${index}`} items={part.items} />
        }

        return (
          <Fragment key={`text-${index}`}>
            <MarkdownBlock text={part.text} />
          </Fragment>
        )
      })}
    </div>
  )
}
