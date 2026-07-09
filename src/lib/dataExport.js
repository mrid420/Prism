function formatExportTimestamp(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return date.toISOString()
}

function formatExportDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return date.toISOString().split("T")[0]
}

function triggerMarkdownDownload(content, filename) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function buildConversationExportSection(conversation) {
  const lines = []
  const title = String(conversation.title || "Untitled chat").trim()

  lines.push(`## ${title}`)
  lines.push("")

  if (conversation.created_at) {
    lines.push(`**Created:** ${formatExportDate(conversation.created_at)}`)
  }
  if (conversation.updated_at && conversation.updated_at !== conversation.created_at) {
    lines.push(`**Updated:** ${formatExportDate(conversation.updated_at)}`)
  }
  if (conversation.source_type) {
    lines.push(`**Source:** ${conversation.source_type}`)
  }
  if (conversation.source_url) {
    lines.push(`**Source URL:** ${conversation.source_url}`)
  }
  if (lines[lines.length - 1] !== "") {
    lines.push("")
  }

  const transcript = String(conversation.transcript || "").trim()
  if (transcript) {
    lines.push("### Transcript")
    lines.push("")
    lines.push(transcript)
    lines.push("")
  }

  const cards = conversation.cards ?? []
  if (cards.length > 0) {
    lines.push("### Notes")
    lines.push("")
    for (const card of cards) {
      const noteTitle = String(card.title || "Untitled note").trim()
      lines.push(`#### ${noteTitle}`)
      lines.push("")
      lines.push(String(card.content || "").trim())
      lines.push("")
    }
  }

  return lines.join("\n").trimEnd()
}

export function buildPrismDataExportMarkdown(conversations, { exportedAt = new Date() } = {}) {
  const items = Array.isArray(conversations) ? conversations : []
  const sections = [
    "# Prism Data Export",
    "",
    `**Exported:** ${formatExportTimestamp(exportedAt)}`,
    "",
    `**Chats:** ${items.length}`,
    "",
    "---",
    "",
  ]

  if (items.length === 0) {
    sections.push("_No saved chats or notes yet._")
    return sections.join("\n")
  }

  sections.push(items.map(buildConversationExportSection).filter(Boolean).join("\n\n---\n\n"))
  return sections.join("\n")
}

export function downloadPrismDataExport(markdown, { filename } = {}) {
  const date = new Date().toISOString().split("T")[0]
  const resolvedFilename = filename || `prism-export-${date}.md`
  triggerMarkdownDownload(markdown, resolvedFilename)
}

export function exportPrismDataToMarkdown(conversations) {
  const markdown = buildPrismDataExportMarkdown(conversations)
  downloadPrismDataExport(markdown)
  return { conversationCount: conversations.length }
}
