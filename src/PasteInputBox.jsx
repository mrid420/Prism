import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import infoIcon from "../assets/info_icon.svg"
import triDropdownIcon from "../assets/tri_dropdown.svg"
import P1SequenceLoader from "./P1SequenceLoader.jsx"
import { ChatLinkAttachments, MAX_LINK_ATTACHMENTS } from "./ChatLinkCard.jsx"
import { getUrlHost, isUrl } from "./lib/platformFromUrl.js"
import Tooltip from "./Tooltip.jsx"
import { DetailSlider, SplitModeMenu, CopyIcon, getSplitButtonLabel } from "./pasteInputUi.jsx"

export const CHAT_UPLOAD_ACCEPT = ".txt,.rtf,.docx,.sdoc,.json,.md,.doc"

function isExtractingChat(loading, loadingMessage) {
  return loading && loadingMessage !== "Importing file..."
}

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
  uploadedFileAttachments = [],
  onRemoveUploadedFile,
  pasteBoxCollapsed = false,
  inputCollapseEnabled = false,
  onToggleCollapsed,
  onExpand,
  mobileComposer = false,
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
  const [isTextareaFocused, setIsTextareaFocused] = useState(false)
  const fileInputRef = useRef(null)
  const textareaRef = useRef(null)
  const showExtractionAnimation = isExtractingChat(loading, loadingMessage)

  const resetTextareaHeight = useCallback(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = ""
  }, [])

  useEffect(() => {
    setInput(initialInput)
    setPendingSourceAttachments([])
    setCopiedPasteChat(false)
    setIsTextareaFocused(false)
    resetTextareaHeight()
  }, [revision, initialInput, resetTextareaHeight])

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

  const hasUploadedFiles = uploadedFileAttachments.length > 0
  const activeFileAttachments = enrichedActiveAttachments.filter(item => item.type === "file")
  const hasActiveFiles = activeFileAttachments.length > 0
  const hasFiles = hasUploadedFiles || hasActiveFiles
  const totalFileCount = uploadedFileAttachments.length + activeFileAttachments.length
  const hasActiveTextAttachments = enrichedActiveAttachments.some(item => item.type === "text")
  const hasAttachments = hasFiles || enrichedActiveAttachments.length > 0 || visiblePendingLinkAttachments.length > 0

  useEffect(() => {
    if (hasAttachments) return undefined
    resetTextareaHeight()
    const frameId = requestAnimationFrame(resetTextareaHeight)
    return () => cancelAnimationFrame(frameId)
  }, [hasAttachments, resetTextareaHeight])
  const hasPasteBoxLinks = Boolean(
    pendingLinkAttachments.length > 0 ||
    activeImportedLinkUrl ||
    activeSourceAttachments.some(attachment => attachment.type === "link"),
  )
  const hasPastedTextContent = Boolean(
    !pendingLinkAttachments.length &&
    !activeImportedLinkUrl &&
    !hasFiles &&
    !activeSourceAttachments.some(attachment => attachment.type === "link") &&
    (
      input.trim() ||
      hasActiveTextAttachments ||
      (hasContinuingTranscript && transcript.trim())
    )
  )

  const inputHeaderLabel = pendingLinkAttachments.length > 0 && (input.trim() || hasFiles)
    ? "Chat link + transcript"
    : pendingLinkAttachments.length > 0
      ? "Chat link"
      : activeImportedLinkUrl
        ? "Imported link + transcript"
        : hasFiles
          ? totalFileCount === 1
            ? "Uploaded file"
            : "Uploaded files"
          : hasPastedTextContent
            ? "Pasted text"
            : null

  const inputPlaceholder = activeImportedLinkUrl || pendingLinkAttachments.length > 0 || hasFiles
    ? "Add more text or paste another chat link..."
    : "Paste chat links or transcripts to split it into notes"

  const showCompactAddMoreField = Boolean(
    activeImportedLinkUrl || pendingLinkAttachments.length > 0 || hasFiles || hasActiveTextAttachments,
  )

  const pasteChatText = transcript?.trim() || input?.trim()
  const showPasteCopyButton = !hasFiles && !hasPasteBoxLinks && !hasActiveTextAttachments && Boolean(pasteChatText)
  const canRefract = Boolean(
    input.trim() ||
    hasFiles ||
    pendingLinkAttachments.length > 0 ||
    hasContinuingTranscript,
  )

  const handlePasteBoxInputChange = useCallback((event) => {
    const value = event.target.value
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
  }, [])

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

  const uploadButton = (
    <Tooltip label="Import a saved conversation">
      <button
        className={`btn-upload${mobileComposer ? " btn-upload-composer" : ""}${uploadBtnPop ? " btn-upload-pop" : ""}`}
        onClick={handleUploadClick}
        onAnimationEnd={onUploadBtnAnimationEnd}
        disabled={loading}
        type="button"
        aria-label="Import a saved conversation"
      >
        <span aria-hidden="true">+</span>
      </button>
    </Tooltip>
  )

  const isCollapsed = mobileComposer ? false : pasteBoxCollapsed

  return (
    <div className={`input-box input-box-has-paste${mobileComposer ? " input-box-mobile-composer" : ""}${!showExtractionAnimation && hasAttachments ? " input-box-has-attachments" : ""}${isCollapsed ? " input-box-collapsed" : ""}${showExtractionAnimation ? " input-box-extracting" : ""}`}>
      {showExtractionAnimation ? (
        <div className="input-box-extracting-body" aria-hidden="true">
          <P1SequenceLoader className="input-textarea-extraction-lottie" />
        </div>
      ) : (
        <>
      {!mobileComposer && (
      <div
        className={`input-header ${isCollapsed ? "input-header-expandable" : ""}`}
        onClick={isCollapsed ? onExpand : undefined}
      >
        {inputHeaderLabel ? (
          <span className="input-label">{inputHeaderLabel}</span>
        ) : !isCollapsed ? (
          <button
            className="input-info-button"
            type="button"
            aria-label="Info"
            title="Info"
          >
            <img className="input-label-icon" src={infoIcon} alt="" />
          </button>
        ) : null}
        <div className="input-header-actions">
          {inputCollapseEnabled && (
            <button
              className="input-collapse-button"
              onClick={(event) => {
                event.stopPropagation()
                onToggleCollapsed?.()
              }}
              aria-expanded={!isCollapsed}
              aria-label={isCollapsed ? "Expand paste transcript box" : "Collapse paste transcript box"}
              title={isCollapsed ? "Expand paste transcript box" : "Collapse paste transcript box"}
              type="button"
            >
              <img
                className={`input-collapse-icon ${isCollapsed ? "input-collapse-icon-collapsed" : "input-collapse-icon-expanded"}`}
                src={triDropdownIcon}
                alt=""
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      </div>
      )}

      <div
        className="input-box-collapsible"
        aria-hidden={isCollapsed}
        inert={isCollapsed}
      >
        <div className="input-box-collapsible-inner">
          <input
            ref={fileInputRef}
            className="file-input"
            type="file"
            accept={CHAT_UPLOAD_ACCEPT}
            onChange={onFileUpload}
          />
          <div className={`input-paste-body${hasAttachments ? " input-paste-body-has-attachments" : ""}${mobileComposer ? " input-paste-body-mobile-composer" : ""}`}>
            {!mobileComposer && (
            <ChatLinkAttachments
              uploadedFileAttachments={uploadedFileAttachments}
              onRemoveUploadedFile={onRemoveUploadedFile}
              activeSourceAttachments={enrichedActiveAttachments}
              visiblePendingLinkAttachments={visiblePendingLinkAttachments}
              onOpenLink={onOpenLink}
              onViewActiveAttachment={onViewActiveAttachment}
              onRemovePendingLink={removePendingSourceAttachment}
              formatTimestamp={formatTimestamp}
            />
            )}

            <div className={`input-textarea-wrap${showPasteCopyButton && !mobileComposer ? " input-textarea-wrap-has-copy" : ""}${mobileComposer ? " input-textarea-wrap-mobile-composer" : ""}`}>
              <div className={`input-textarea-field${mobileComposer ? " input-textarea-field-mobile-composer" : ""}`}>
                {mobileComposer && uploadButton}
                {!mobileComposer && !input.trim() && !showCompactAddMoreField && !isTextareaFocused && (
                  <div className="input-textarea-hint" aria-hidden="true">
                    <span className="input-textarea-hint-text">{inputPlaceholder}</span>
                  </div>
                )}
                <textarea
                  ref={textareaRef}
                  className="input-textarea"
                  value={input}
                  onChange={handlePasteBoxInputChange}
                  onFocus={() => setIsTextareaFocused(true)}
                  onBlur={() => setIsTextareaFocused(false)}
                  placeholder={mobileComposer ? "" : (showCompactAddMoreField ? inputPlaceholder : "")}
                  aria-label={mobileComposer ? "Paste or upload chat" : (!showCompactAddMoreField ? inputPlaceholder : undefined)}
                />
                {showPasteCopyButton && !mobileComposer && (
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
          </div>

          {!mobileComposer && (
          <div className="input-footer">
            <div className="input-footer-left">
              {uploadButton}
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
          )}
        </div>
      </div>
        </>
      )}
    </div>
  )
}
