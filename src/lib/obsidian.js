import JSZip from "jszip"

function escapeYamlString(value) {
  return String(value ?? "").replace(/\\/g, "\\\\").replace(/"/g, '\\"')
}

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

function sanitizeFolderName(value) {
  return sanitizeFileName(value).replace(/\./g, "") || "Untitled"
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export function buildClusterTitleMap(clusters, noteIds) {
  const noteIdSet = new Set(noteIds.map(id => String(id)).filter(Boolean))
  const titleMap = new Map()

  for (const cluster of clusters ?? []) {
    const title = String(cluster?.title || "").trim()
    if (!title) continue
    for (const noteId of cluster.noteIds ?? []) {
      const key = String(noteId)
      if (noteIdSet.has(key) && !titleMap.has(key)) {
        titleMap.set(key, title)
      }
    }
  }

  return titleMap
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

export function buildObsidianNoteMarkdown(note, relatedTitles = []) {
  const tags = ["prism-export"]
  if (note.cluster?.trim()) {
    tags.push(note.cluster.trim())
  }

  const frontmatter = [
    "---",
    `title: "${escapeYamlString(note.title || "Untitled note")}"`,
    `source: "${escapeYamlString(note.conversationTitle || "Prism notes")}"`,
    `platform: "${escapeYamlString(note.platform || "Other")}"`,
    `date: ${formatExportDate(note.createdAt) || formatExportDate(new Date().toISOString())}`,
    `split_mode: "${escapeYamlString(note.splitModeLabel || note.splitMode || "By Content")}"`,
  ]

  if (note.cluster?.trim()) {
    frontmatter.push(`cluster: "${escapeYamlString(note.cluster.trim())}"`)
  }

  frontmatter.push(`color: "${escapeYamlString(note.colorName || "None")}"`)
  frontmatter.push(`tags: [${tags.map(tag => `"${escapeYamlString(tag)}"`).join(", ")}]`)

  if (relatedTitles.length > 0) {
    frontmatter.push(
      `related: [${relatedTitles.map(title => `"${escapeYamlString(title)}"`).join(", ")}]`
    )
  }

  frontmatter.push("---", "")

  let body = String(note.content || "").trimEnd()
  if (relatedTitles.length > 0) {
    body += `\n\n## Related notes in this cluster\n\n${relatedTitles.map(title => `- [[${title}]]`).join("\n")}`
  }

  return `${frontmatter.join("\n")}${body}`
}

function resolveFolderName(note) {
  return note.cluster?.trim() ? sanitizeFolderName(note.cluster) : "Unclustered"
}

function buildUniqueFilePaths(notes) {
  const usedPaths = new Map()
  return notes.map(note => {
    const folder = resolveFolderName(note)
    const baseName = sanitizeFileName(note.title || "Untitled note")
    const key = `Prism/${folder}/${baseName}`
    const count = usedPaths.get(key) ?? 0
    usedPaths.set(key, count + 1)
    const fileName = count === 0 ? `${baseName}.md` : `${baseName} (${count + 1}).md`
    return `Prism/${folder}/${fileName}`
  })
}

export async function downloadObsidianExport(notes, { zipBasename = "prism-obsidian-export" } = {}) {
  if (!notes?.length) {
    throw new Error("No notes to export.")
  }

  const relatedMap = buildRelatedTitlesMap(notes)

  if (notes.length === 1) {
    const note = notes[0]
    const markdown = buildObsidianNoteMarkdown(note, relatedMap.get(note) ?? [])
    const blob = new Blob([markdown], { type: "text/markdown" })
    triggerBlobDownload(blob, `${sanitizeFileName(note.title || "untitled-note")}.md`)
    return { fileCount: 1, usedZip: false }
  }

  const zip = new JSZip()
  const filePaths = buildUniqueFilePaths(notes)

  notes.forEach((note, index) => {
    const markdown = buildObsidianNoteMarkdown(note, relatedMap.get(note) ?? [])
    zip.file(filePaths[index], markdown)
  })

  const blob = await zip.generateAsync({ type: "blob" })
  triggerBlobDownload(blob, `${sanitizeFileName(zipBasename)}.zip`)
  return { fileCount: notes.length, usedZip: true }
}
