import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import infoIcon from "../assets/info_icon.svg"
import { ChatLinkAttachments, MAX_LINK_ATTACHMENTS } from "./ChatLinkCard.jsx"
import { getUrlHost, isUrl } from "./lib/platformFromUrl.js"
import GettingStartedModal from "./GettingStartedModal.jsx"
import Tooltip from "./Tooltip.jsx"
import { DetailSlider, SplitModeMenu, CopyIcon, getSplitButtonLabel } from "./pasteInputUi.jsx"

export const CHAT_UPLOAD_ACCEPT = ".txt,.rtf,.docx,.sdoc,.json,.md,.doc"

function isOnlyUrlInput(value) {
  const trimmed = value.trim()
  return Boolean(trimmed && isUrl(trimmed) && value.trim() === trimmed && !/\s/.test(trimmed))
}

export default function PasteInputBox({
  revision,
  initialInput = "",
  activeSourceAttachments = [],
  activeImportedLinkUrl = "",
  transcript = "",
  importedFileName = "",
  importedFileExtension = "",
  importedFileLineCount = 0,
  pasteBoxCollapsed = false,
  inputCollapseEnabled = false,
  onToggleCollapsed,
  onExpand,
  hasContinuingTranscript = false,
  loading = false,
  loadingMessage = "",
  detailLevel,
  onDetailLevelChange,
  splitMode,
  customKeywords,
  onSplitModeChange,
  onCustomKeywordsChange,
  onRefract,
  onFileUpload,
  onClearInputSource,
  onPasteInputChange,
  onOpenLink,
  onViewActiveAttachment,
  formatTimestamp,
  uploadBtnPop = false,
  onUploadBtnAnimationEnd,
  onUploadButtonClick,
}) {
  const [input, setInput] = useState(initialInput)
  const [pendingSourceAttachments, setPendingSourceAttachments] = useState([])
  const [copiedPasteChat, setCopiedPasteChat] = useState(false)
  const [gettingStartedOpen, setGettingStartedOpen] = useState(false)
  const fileInputRef = useRef(null)

  useEffect(() => {
    setInput(initialInput)
    setPendingSourceAttachments([])
    setCopiedPasteChat(false)
  }, [revision, initialInput])

  const pendingLinkAttachments = useMemo(
    () => pendingSourceAttachments.filter(item => item.type === "link"),
    [pendingSourceAttachments],
  )

  const activeImportedLinkUrls = useMemo(
    () => activeSourceAttachments.filter(item => item.type === "link").map(item => item.url),
    [activeSourceAttachments],
  )

  const visiblePendingLinkAttachments = useMemo(
    () => pendingLinkAttachments
      .filter(item => !activeImportedLinkUrls.includes(item.url))
      .map(item => ({ ...item, host: getUrlHost(item.url) })),
    [pendingLinkAttachments, activeImportedLinkUrls],
  )

  const enrichedActiveAttachments = useMemo(
    () => activeSourceAttachments.map(item => (
      item.type === "link"
        ? { ...item, host: getUrlHost(item.url) }
        : item
    )),
    [activeSourceAttachments],
  )

  const hasAttachments = enrichedActiveAttachments.length > 0 || visiblePendingLinkAttachments.length > 0
  const hasPasteBoxLinks = Boolean(
    pendingLinkAttachments.length > 0 ||
    activeImportedLinkUrl ||
    activeSourceAttachments.some(attachment => attachment.type === "link"),
  )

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
    activeImportedLinkUrl || pendingLinkAttachments.length > 0,
  )

  const pasteChatText = transcript?.trim() || input?.trim()
  const showPasteCopyButton = !importedFileName && !hasPasteBoxLinks && Boolean(pasteChatText)
  const canRefract = Boolean(
    input.trim() ||
    pendingLinkAttachments.length > 0 ||
    hasContinuingTranscript,
  )

  const handlePasteBoxInputChange = useCallback((event) => {
    const value = event.target.value
    onPasteInputChange?.()
    if (isOnlyUrlInput(value)) {
      const url = value.trim()
      setPendingSourceAttachments(prev => {
        if (prev.some(item => item.type === "link" && item.url === url)) return prev
        const linkCount = prev.filter(item => item.type === "link").length
        if (linkCount >= MAX_LINK_ATTACHMENTS) return prev
        return [...prev, { type: "link", url }]
      })
      setInput("")
    } else {
      setInput(value)
    }
  }, [onPasteInputChange])

  const removePendingSourceAttachment = useCallback((url) => {
    setPendingSourceAttachments(prev => prev.filter(item => !(item.type === "link" && item.url === url)))
  }, [])

  const handleCopyPasteChat = useCallback(async () => {
    const text = transcript?.trim() || input?.trim()
    if (!text) return
    await navigator.clipboard.writeText(text)
    setCopiedPasteChat(true)
    setTimeout(() => setCopiedPasteChat(false), 1800)
  }, [input, transcript])

  const handleRefractClick = useCallback(() => {
    onRefract?.({ input, pendingSourceAttachments })
  }, [input, onRefract, pendingSourceAttachments])

  const handleUploadClick = useCallback(() => {
    if (loading) return
    onUploadButtonClick?.()
    fileInputRef.current?.click()
  }, [loading, onUploadButtonClick])

  return (
    <div className={`input-box input-box-has-paste${hasAttachments ? " input-box-has-attachments" : ""}${pasteBoxCollapsed ? " input-box-collapsed" : ""}`}>
      <div
        className={`input-header ${pasteBoxCollapsed ? "input-header-expandable" : ""}`}
        onClick={pasteBoxCollapsed ? onExpand : undefined}
      >
        {inputHeaderLabel ? (
          <span className="input-label">{inputHeaderLabel}</span>
        ) : (
          <button
            className="input-info-button"
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              setGettingStartedOpen(true)
            }}
            aria-label="Getting started guide"
            title="Getting started guide"
          >
            <img className="input-label-icon" src={infoIcon} alt="" />
          </button>
        )}
        <div className="input-header-actions">
          {activeImportedLinkUrl && (
            <span className="input-link-badge">Original link attached</span>
          )}
          {pendingLinkAttachments.length > 0 && (
            <span className="input-link-badge" />
          )}
          {importedFileName && (
            <span className="input-file-badge">{importedFileName}</span>
          )}
          {inputCollapseEnabled && (
            <button
              className="input-collapse-button"
              onClick={(event) => {
                event.stopPropagation()
                onToggleCollapsed?.()
              }}
              aria-expanded={!pasteBoxCollapsed}
              aria-label={pasteBoxCollapsed ? "Expand paste transcript box" : "Collapse paste transcript box"}
              title={pasteBoxCollapsed ? "Expand paste transcript box" : "Collapse paste transcript box"}
              type="button"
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
                  onClick={onClearInputSource}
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
              <ChatLinkAttachments
                activeSourceAttachments={enrichedActiveAttachments}
                visiblePendingLinkAttachments={visiblePendingLinkAttachments}
                onOpenLink={onOpenLink}
                onViewActiveAttachment={onViewActiveAttachment}
                onRemovePendingLink={removePendingSourceAttachment}
                formatTimestamp={formatTimestamp}
              />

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
                onChange={onFileUpload}
              />
              <Tooltip label="Import a saved conversation">
                <button
                  className={`btn-upload${uploadBtnPop ? " btn-upload-pop" : ""}`}
                  onClick={handleUploadClick}
                  onAnimationEnd={onUploadBtnAnimationEnd}
                  disabled={loading}
                  type="button"
                  aria-label="Import a saved conversation"
                >
                  <span aria-hidden="true">+</span>
                </button>
              </Tooltip>
              <span className={`input-char-count${input.length === 0 ? " input-char-count-idle" : ""}`}>
                {input.length > 0 ? `${input.length} characters` : "Supports .txt, .rtf, .sdoc, .json, .md"}
              </span>
            </div>
            <div className="input-footer-right">
              <DetailSlider
                value={detailLevel}
                onChange={onDetailLevelChange}
                disabled={loading}
              />
              <button
                className={`btn-refract${!canRefract && !loading ? " btn-refract-idle" : ""}${loading ? " btn-refract-loading" : ""}`}
                onClick={handleRefractClick}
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
                onModeChange={onSplitModeChange}
                onCustomKeywordsChange={onCustomKeywordsChange}
                disabled={loading}
              />
            </div>
          </div>
        </>
      )}
      {gettingStartedOpen && (
        <GettingStartedModal onClose={() => setGettingStartedOpen(false)} />
      )}
    </div>
  )
}
