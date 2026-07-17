import JSZip from "jszip"

function formatExportDate(value) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return date.toISOString().split("T")[0]
}

function sanitizeFileName(value) {
  return String(value || "untitled")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80) || "untitled"
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function buildRelatedTitlesMap(notes) {
  const byCluster = new Map()

  for (const note of notes) {
    const cluster = note.cluster?.trim()
    if (!cluster) continue
    if (!byCluster.has(cluster)) byCluster.set(cluster, [])
    byCluster.get(cluster).push(note)
  }

  const relatedMap = new Map()
  for (const clusterNotes of byCluster.values()) {
    if (clusterNotes.length < 2) continue
    for (const note of clusterNotes) {
      const relatedTitles = clusterNotes
        .filter(other => other !== note)
        .map(other => other.title)
        .filter(Boolean)
      if (relatedTitles.length) {
        relatedMap.set(note, relatedTitles)
      }
    }
  }

  return relatedMap
}

function buildNoteTags(note) {
  const tags = ["#prism-export"]
  if (note.cluster?.trim()) {
    const clusterTag = note.cluster.trim().replace(/\s+/g, "-").toLowerCase()
    if (clusterTag) tags.push(`#${clusterTag}`)
  }
  return tags.join(" ")
}

function formatContentAsBullets(content) {
  const trimmed = String(content || "").trim()
  if (!trimmed) return ""

  return trimmed
    .split(/\n\n+/)
    .map(block => block.trim())
    .filter(Boolean)
    .map(block => {
      const lines = block.split(/\n/).map(line => line.trim()).filter(Boolean)
      if (lines.length <= 1) {
        return `- ${lines[0] ?? ""}`
      }
      return [
        `- ${lines[0]}`,
        ...lines.slice(1).map(line => `  - ${line}`),
      ].join("\n")
    })
    .join("\n")
}

export function buildLogseqNoteMarkdown(note, relatedTitles = []) {
  const title = note.title || "Untitled note"
  const date = formatExportDate(note.createdAt) || formatExportDate(new Date().toISOString())

  const properties = [
    `- title:: ${title}`,
    `- source:: ${note.conversationTitle || "Prism notes"}`,
    `- platform:: ${note.platform || "Other"}`,
    date ? `- date:: [[${date}]]` : null,
    `- split-mode:: ${note.splitModeLabel || note.splitMode || "By Content"}`,
    note.cluster?.trim() ? `- cluster:: [[${note.cluster.trim()}]]` : null,
    `- tags:: ${buildNoteTags(note)}`,
    "",
  ].filter(item => item !== null)

  const bodyLines = [`- # ${title}`]

  const contentBullets = formatContentAsBullets(note.content)
  if (contentBullets) {
    for (const line of contentBullets.split("\n")) {
      bodyLines.push(`  ${line}`)
    }
  }

  if (relatedTitles.length > 0) {
    bodyLines.push("- Related notes")
    for (const relatedTitle of relatedTitles) {
      bodyLines.push(`  - [[${relatedTitle}]]`)
    }
  }

  return `${properties.join("\n")}${bodyLines.join("\n")}\n`
}

export function buildLogseqClusterIndexMarkdown(clusterName, notes) {
  const titles = notes.map(note => note.title).filter(Boolean)
  const properties = [
    `- title:: ${clusterName}`,
    `- tags:: #prism-export`,
    "",
  ]

  const bodyParts = [`- # ${clusterName}`]
  if (titles.length > 0) {
    bodyParts.push(...titles.map(title => `  - [[${title}]]`))
  }

  return `${properties.join("\n")}${bodyParts.join("\n")}\n`
}

function buildUniquePagePath(baseName, usedPaths) {
  const key = `pages/${baseName}`
  const count = usedPaths.get(key) ?? 0
  usedPaths.set(key, count + 1)
  const fileName = count === 0 ? `${baseName}.md` : `${baseName} (${count + 1}).md`
  return `pages/${fileName}`
}

function buildNotePagePaths(notes, usedPaths) {
  return notes.map(note => {
    const baseName = sanitizeFileName(note.title || "Untitled note")
    return buildUniquePagePath(baseName, usedPaths)
  })
}

export async function downloadLogseqExport(
  notes,
  { zipBasename = "prism-logseq-export", clusterName = null } = {}
) {
  if (!notes?.length) {
    throw new Error("No notes to export.")
  }

  const relatedMap = buildRelatedTitlesMap(notes)
  const zip = new JSZip()
  const usedPaths = new Map()
  const notePaths = buildNotePagePaths(notes, usedPaths)

  notes.forEach((note, index) => {
    const markdown = buildLogseqNoteMarkdown(note, relatedMap.get(note) ?? [])
    zip.file(notePaths[index], markdown)
  })

  if (clusterName?.trim()) {
    const indexPath = buildUniquePagePath(sanitizeFileName(clusterName.trim()), usedPaths)
    const indexMarkdown = buildLogseqClusterIndexMarkdown(clusterName.trim(), notes)
    zip.file(indexPath, indexMarkdown)
  }

  const blob = await zip.generateAsync({ type: "blob" })
  triggerBlobDownload(blob, `${sanitizeFileName(zipBasename)}.zip`)
  const fileCount = notes.length + (clusterName?.trim() ? 1 : 0)
  return { fileCount, usedZip: true }
}
