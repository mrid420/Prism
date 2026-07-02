import { memo, useCallback, useState } from "react"
import chatGptLogo from "../assets/AI_logos/chatGPT_logo.png"
import claudeLogo from "../assets/AI_logos/claude_logo.png"
import grokLogo from "../assets/AI_logos/grok_logo.png"
import perplexityLogo from "../assets/AI_logos/perplexity_logo.png"
import kimiLogo from "../assets/AI_logos/kimi_logo.png"
import geminiLogo from "../assets/AI_logos/gemini_logo.png"
import metaLogo from "../assets/AI_logos/meta_logo.png"
import deepseekLogo from "../assets/AI_logos/deepseek_logo.png"
import { platformFromUrl } from "./lib/platformFromUrl.js"
import { copyTextToClipboard } from "./lib/copyText.js"

export const MAX_LINK_ATTACHMENTS = 24

const FILE_TYPE_LABELS = {
  md: "MARKDOWN",
  txt: "TEXT",
  rtf: "RICH TEXT",
  docx: "DOCX",
  doc: "DOC",
  json: "JSON",
  sdoc: "SDOC",
}

function getFileTypeLabel(fileName, extension) {
  const ext = (extension || fileName?.split(".").pop() || "").toLowerCase()
  if (!ext) return "FILE"
  return FILE_TYPE_LABELS[ext] || ext.toUpperCase()
}

function ViewChatIcon() {
  return (
    <svg
      aria-hidden="true"
      className="chat-link-view-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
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

function ChatLinkCardInner({
  url,
  host,
  order,
  text,
  compact = false,
  onOpen,
  onRemove,
  onViewConversation,
  onFetchCopyText,
}) {
  const [copied, setCopied] = useState(false)
  const [copying, setCopying] = useState(false)
  const platform = platformFromUrl(url)
  const branding = platform ? CHAT_LINK_PLATFORM_BRANDING[platform] : null
  const copyText = text?.trim() || ""
  const canCopy = Boolean(copyText || onFetchCopyText)

  const copyContent = useCallback((value) => {
    const normalized = String(value || "").trim()
    if (!normalized) return
    void copyTextToClipboard(normalized).then((didCopy) => {
      if (!didCopy) return
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    })
  }, [])

  const handleCopy = useCallback((event) => {
    event.preventDefault()
    event.stopPropagation()
    if (copying) return

    if (copyText) {
      copyContent(copyText)
      return
    }

    if (!url || !onFetchCopyText) return

    setCopying(true)
    void onFetchCopyText(url)
      .then(copyContent)
      .finally(() => setCopying(false))
  }, [copyContent, copyText, copying, onFetchCopyText, url])

  const handleRemove = useCallback((event) => {
    event.preventDefault()
    event.stopPropagation()
    onRemove?.()
  }, [onRemove])

  const handleViewConversation = useCallback((event) => {
    event.preventDefault()
    event.stopPropagation()
    onViewConversation?.()
  }, [onViewConversation])

  const cardContent = (
    <>
      <div className="chat-link-topline">
        <div className="chat-link-icon" aria-hidden="true">URL</div>
        {order !== undefined && <div className="chat-link-order">#{order}</div>}
      </div>
      {branding && (
        <img className="chat-link-platform-logo" src={branding.logo} alt="" aria-hidden="true" loading="lazy" decoding="async" />
      )}
      <div className="chat-link-title">
        {compact ? "Original chat link" : branding ? branding.label : "Chat link"}
      </div>
      <div className="chat-link-host">{host}</div>
      <div className="chat-link-url">{url}</div>
    </>
  )

  return (
    <div
      className={`chat-link-card${branding ? ` ${branding.className}` : ""}${compact ? " chat-link-card-compact" : ""}`}
    >
      {onRemove && (
        <button
          className="chat-link-card-close"
          onClick={handleRemove}
          type="button"
          aria-label="Remove chat link"
          title="Remove chat link"
        >
          ×
        </button>
      )}
      {onOpen ? (
        <button
          type="button"
          className="chat-link-open-target"
          onClick={() => onOpen()}
          aria-label={branding ? `Open ${branding.label} link` : "Open chat link"}
          title={branding ? `Open ${branding.label} link` : "Open chat link"}
        >
          {cardContent}
        </button>
      ) : (
        <div className="chat-link-open-target chat-link-open-target-static">
          {cardContent}
        </div>
      )}
      <div className="chat-link-card-footer">
        {canCopy && (
        <button
          className={`chat-link-copy${copied ? " chat-link-copy-copied" : ""}`}
          onClick={handleCopy}
          type="button"
          disabled={copying}
          aria-label={copied ? "Copied text content" : copying ? "Fetching conversation text" : "Copy text content"}
          title={copied ? "Copied" : copying ? "Fetching..." : "Copy text content"}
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
        )}
        {onViewConversation && (
          <button
            className="chat-link-view"
            onClick={handleViewConversation}
            type="button"
            aria-label="View imported conversation"
            title="View imported conversation"
          >
            <ViewChatIcon />
          </button>
        )}
      </div>
    </div>
  )
}

export const ChatLinkCard = memo(ChatLinkCardInner)

function TextAttachmentCardInner({ text, order, timestamp, formattedTimestamp, onViewConversation }) {
  const [copied, setCopied] = useState(false)
  const hasText = Boolean(text?.trim())

  const handleCopy = useCallback(async (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (!text?.trim()) return
    const copied = await copyTextToClipboard(text.trim())
    if (!copied) return
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }, [text])

  return (
    <div className="chat-text-card">
      <div className="chat-link-topline">
        <div className="chat-text-icon" aria-hidden="true">TXT</div>
        {order !== undefined && <div className="chat-link-order">#{order}</div>}
      </div>
      <div className="chat-link-title chat-text-title">
        <span>Pasted</span>
        <span>Text</span>
      </div>
      {timestamp && formattedTimestamp && (
        <div className="chat-text-meta">{formattedTimestamp}</div>
      )}
      {!onViewConversation && (
        <div className="chat-text-preview">{text}</div>
      )}
      {hasText && (
        <button
          className="chat-link-copy"
          onClick={handleCopy}
          type="button"
          aria-label={copied ? "Copied text content" : "Copy text content"}
          title={copied ? "Copied" : "Copy text content"}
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
      )}
      {onViewConversation && (
        <button
          className="chat-link-view"
          onClick={onViewConversation}
          type="button"
          aria-label="View conversation"
          title="View conversation"
        >
          <ViewChatIcon />
        </button>
      )}
    </div>
  )
}

export const TextAttachmentCard = memo(TextAttachmentCardInner)

function FileAttachmentCardInner({
  fileName,
  extension,
  lineCount,
  text,
  order,
  onRemove,
  onViewConversation,
}) {
  const [copied, setCopied] = useState(false)
  const hasText = Boolean(text?.trim())
  const charCount = text?.length ?? 0
  const fileTypeLabel = getFileTypeLabel(fileName, extension)

  const handleCopy = useCallback(async (event) => {
    event.preventDefault()
    event.stopPropagation()
    if (!text?.trim()) return
    const copied = await copyTextToClipboard(text.trim())
    if (!copied) return
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }, [text])

  const handleViewConversation = useCallback((event) => {
    event.preventDefault()
    event.stopPropagation()
    onViewConversation?.()
  }, [onViewConversation])

  return (
    <div className="uploaded-file-card input-file-attachment-card" title={fileName}>
      {onRemove && (
        <button
          className="uploaded-file-close"
          onClick={onRemove}
          type="button"
          aria-label="Remove uploaded file"
          title="Remove uploaded file"
        >
          ×
        </button>
      )}
      <div className="chat-link-topline">
        <div className="chat-text-icon" aria-hidden="true">{extension || "FILE"}</div>
        {order !== undefined && <div className="chat-link-order">#{order}</div>}
      </div>
      <div className="uploaded-file-name">{fileName}</div>
      <div className="chat-link-url uploaded-file-type">
        <span className="uploaded-file-type-name">{fileTypeLabel}</span>
        <span className="uploaded-file-type-suffix" aria-hidden="true">FILE</span>
      </div>
      <div className="uploaded-file-meta">
        {charCount > 0 && (
          <span className="uploaded-file-char-count">
            {charCount.toLocaleString()} characters
          </span>
        )}
        <span className="uploaded-file-line-count">
          {lineCount > 0
            ? `${lineCount} line${lineCount === 1 ? "" : "s"}`
            : charCount === 0
              ? "Uploaded file"
              : null}
        </span>
      </div>
      {hasText && (
        <button
          className="chat-link-copy"
          onClick={handleCopy}
          type="button"
          aria-label={copied ? "Copied file content" : "Copy file content"}
          title={copied ? "Copied" : "Copy file content"}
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
      )}
      {onViewConversation && (
        <button
          className="chat-link-view"
          onClick={handleViewConversation}
          type="button"
          aria-label="View file content"
          title="View file content"
        >
          <ViewChatIcon />
        </button>
      )}
    </div>
  )
}

export const FileAttachmentCard = memo(FileAttachmentCardInner)

function ChatLinkAttachmentsInner({
  uploadedFileAttachments = [],
  onRemoveUploadedFile,
  onViewUploadedFile,
  activeSourceAttachments,
  visiblePendingLinkAttachments,
  onOpenLink,
  onViewActiveAttachment,
  onRemovePendingLink,
  onFetchLinkTranscript,
  formatTimestamp,
}) {
  if (
    uploadedFileAttachments.length === 0 &&
    activeSourceAttachments.length === 0 &&
    visiblePendingLinkAttachments.length === 0
  ) {
    return null
  }

  return (
    <div className="uploaded-file-preview input-attachment-preview input-link-attachments">
      {uploadedFileAttachments.map((file) => (
        <FileAttachmentCard
          key={file.id}
          fileName={file.fileName}
          extension={file.extension}
          lineCount={file.lineCount}
          text={file.text}
          onRemove={onRemoveUploadedFile ? () => onRemoveUploadedFile(file.id) : undefined}
          onViewConversation={onViewUploadedFile ? () => onViewUploadedFile(file.id) : undefined}
        />
      ))}
      {activeSourceAttachments.map((attachment, attachmentIndex) => (
        attachment.type === "link" ? (
          <ChatLinkCard
            key={`${attachment.type}-${attachment.url}`}
            url={attachment.url}
            host={attachment.host}
            text={attachment.transcript}
            order={attachmentIndex + 1}
            onOpen={() => onOpenLink(attachment.url)}
            onViewConversation={() => onViewActiveAttachment(attachmentIndex)}
            onFetchCopyText={attachment.transcript?.trim() ? undefined : onFetchLinkTranscript}
          />
        ) : attachment.type === "file" ? (
          <FileAttachmentCard
            key={`${attachment.type}-${attachment.fileName}-${attachment.createdAt || attachmentIndex}`}
            fileName={attachment.fileName}
            extension={attachment.extension}
            lineCount={attachment.lineCount}
            text={attachment.transcript}
            order={attachmentIndex + 1}
            onViewConversation={() => onViewActiveAttachment(attachmentIndex)}
          />
        ) : (
          <TextAttachmentCard
            key={`${attachment.type}-${attachment.createdAt || attachmentIndex}`}
            text={attachment.text}
            timestamp={attachment.createdAt}
            formattedTimestamp={attachment.createdAt ? formatTimestamp(attachment.createdAt) : ""}
            order={attachmentIndex + 1}
            onViewConversation={() => onViewActiveAttachment(attachmentIndex)}
          />
        )
      ))}
      {visiblePendingLinkAttachments.map((attachment, attachmentIndex) => (
        <ChatLinkCard
          key={`pending-${attachment.url}`}
          url={attachment.url}
          host={attachment.host}
          text={attachment.transcript}
          order={activeSourceAttachments.length + attachmentIndex + 1}
          onOpen={() => onOpenLink(attachment.url)}
          onRemove={() => onRemovePendingLink(attachment.url)}
          onFetchCopyText={onFetchLinkTranscript}
        />
      ))}
    </div>
  )
}

export const ChatLinkAttachments = memo(ChatLinkAttachmentsInner)
