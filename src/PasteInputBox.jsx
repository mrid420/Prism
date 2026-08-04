import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import infoIcon from "../assets/info_icon.svg"
import triDropdownIcon from "../assets/tri_dropdown.svg"
import P1SequenceLoader from "./P1SequenceLoader.jsx"
import GuestTurnstile from "./GuestTurnstile.jsx"
import { ChatLinkAttachments, MAX_LINK_ATTACHMENTS } from "./ChatLinkCard.jsx"
import { getUrlHost, isUrl } from "./lib/platformFromUrl.js"
import { getShareLinkPasteError } from "../lib/api/shareUrls.js"
import Tooltip from "./Tooltip.jsx"
import { DetailSlider, SplitModeMenu, CopyIcon, getSplitButtonLabel } from "./pasteInputUi.jsx"

export const CHAT_UPLOAD_ACCEPT = ".txt,.rtf,.docx,.sdoc,.json,.md,.doc"

const GUEST_PASTE_TUTORIAL_STEP1_ARIA_LABEL =
  "Step 1: Paste, drop, or upload. Paste a share link from ChatGPT, Claude, Gemini or any AI platform. Or paste raw text — chat transcripts, notes, essays anything you want split. Or upload a file using the plus button below."

const GUEST_PASTE_TUTORIAL_STEP2_ARIA_LABEL =
  "Step 2: Control the detail. Drag the detail slider toward Granular for more smaller notes, or toward Broad for fewer, bigger notes. You can also tap the Broad or Granular labels to nudge it either way."

const GUEST_PASTE_TUTORIAL_STEP3_ARIA_LABEL =
  "Step 3: Choose your Split Mode, tell Prism what to look for using the split mode menu button."

const GUEST_PASTE_TUTORIAL_STEP4_ARIA_LABEL =
  "Step 4: Hit Split and split into notes."

function GuestPasteTutorialInlineUploadIcon() {
  return (
    <span
      className="guest-paste-tutorial-inline-upload-icon guest-paste-tutorial-control-glow"
      aria-hidden="true"
    >
      +
    </span>
  )
}

function GuestPasteTutorialInlineSplitModeIcon() {
  return (
    <span
      className="guest-paste-tutorial-inline-split-mode-icon guest-paste-tutorial-control-glow"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <path d="M5 7h14M5 12h14M5 17h14" />
      </svg>
    </span>
  )
}

function GuestPasteTutorialHintStep4() {
  return (
    <div
      className="guest-paste-tutorial-step-panel guest-paste-tutorial-step4-panel"
      role="note"
      aria-label={GUEST_PASTE_TUTORIAL_STEP4_ARIA_LABEL}
    >
      <div className="guest-paste-tutorial-hint-content">
        <p className="guest-paste-tutorial-hint-step">Step 4. Hit Split! And split into notes</p>
      </div>
    </div>
  )
}

function GuestPasteTutorialHintStep3() {
  return (
    <div
      className="guest-paste-tutorial-step-panel guest-paste-tutorial-step3-panel"
      role="note"
      aria-label={GUEST_PASTE_TUTORIAL_STEP3_ARIA_LABEL}
    >
      <div className="guest-paste-tutorial-hint-content">
        <p className="guest-paste-tutorial-hint-step">
          3. Choose your Split Mode, tell Prism what to look for using this button{" "}
          <GuestPasteTutorialInlineSplitModeIcon />
        </p>
      </div>
    </div>
  )
}

function GuestPasteTutorialHintStep2() {
  return (
    <div
      className="guest-paste-tutorial-step-panel guest-paste-tutorial-step2-panel"
      role="note"
      aria-label={GUEST_PASTE_TUTORIAL_STEP2_ARIA_LABEL}
    >
      <div className="guest-paste-tutorial-hint-content">
        <p className="guest-paste-tutorial-hint-step">2. Control the detail</p>
        <p className="guest-paste-tutorial-hint-body">
          Drag the detail slider toward <strong>Granular</strong> for more smaller notes, or toward{" "}
          <strong>Broad</strong> for fewer, bigger notes.
        </p>
        <p className="guest-paste-tutorial-hint-body">
          You can also tap the <strong>Broad</strong> or <strong>Granular</strong> labels to nudge it
          either way.
        </p>
      </div>
    </div>
  )
}

function GuestPasteTutorialHintStep1() {
  return (
    <div className="input-textarea-hint guest-paste-tutorial-hint" aria-hidden="true">
      <div className="guest-paste-tutorial-hint-content">
        <p className="guest-paste-tutorial-hint-step">1. Paste, drop, or upload</p>
        <p className="guest-paste-tutorial-hint-body">
          Paste a chat link from ChatGPT, Claude, Gemini or any AI platform.
        </p>
        <p className="guest-paste-tutorial-hint-body">
          Or, paste raw text — chat transcripts, notes, essays anything you want split.
        </p>
        <p className="guest-paste-tutorial-hint-body guest-paste-tutorial-hint-upload-line">
          Or, Upload a file directly using the button{" "}
          <GuestPasteTutorialInlineUploadIcon />
          {" "}below
        </p>
      </div>
    </div>
  )
}

function isExtractingChat(loading, loadingMessage) {
  return loading && loadingMessage !== "Importing file..."
}

function isOnlyUrlInput(value) {
  const trimmed = value.trim()
  return Boolean(trimmed && isUrl(trimmed) && value.trim() === trimmed && !/\s/.test(trimmed))
}

function attachmentTextContent(attachment) {
  if (!attachment) return ""
  if (attachment.type === "text") return String(attachment.text || "").trim()
  if (attachment.type === "link" || attachment.type === "file") {
    return String(attachment.transcript || "").trim()
  }
  return ""
}

function combinePasteBoxText(parts) {
  return parts
    .map(part => String(part || "").trim())
    .filter(Boolean)
    .join("\n\n")
}

function buildPasteBoxCharacterCount({
  activeAttachments,
  uploadedFiles,
  inputText,
  transcriptText,
  hasContinuingTranscript,
}) {
  const parts = []

  for (const attachment of activeAttachments) {
    const text = attachmentTextContent(attachment)
    if (text) parts.push(text)
  }

  for (const file of uploadedFiles) {
    const text = String(file.text || "").trim()
    if (text) parts.push(text)
  }

  const trimmedInput = String(inputText || "").trim()
  if (trimmedInput) parts.push(trimmedInput)

  if (parts.length === 0 && hasContinuingTranscript) {
    const trimmedTranscript = String(transcriptText || "").trim()
    if (trimmedTranscript) parts.push(trimmedTranscript)
  }

  return combinePasteBoxText(parts).length
}

export default function PasteInputBox({
  revision,
  initialInput = "",
  activeSourceAttachments = [],
  activeImportedLinkUrl = "",
  transcript = "",
  uploadedFileAttachments = [],
  onRemoveUploadedFile,
  onViewUploadedFile,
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
  onFetchLinkTranscript,
  formatTimestamp,
  uploadBtnPop = false,
  onUploadBtnAnimationEnd,
  onUploadButtonClick,
  guestPasteTutorialStep = 0,
  onGuestPasteTutorialStart,
  onGuestPasteTutorialAdvance,
  onGuestPasteTutorialComplete,
  guestMode = false,
  guestCaptchaEnabled = false,
  guestCaptchaReady = false,
  guestCaptchaResetKey = 0,
  onGuestCaptchaToken,
  onGuestCaptchaExpired,
  onGuestCaptchaError,
  linkError = null,
  onLinkErrorClear,
}) {
  const [input, setInput] = useState(initialInput)
  const [pendingSourceAttachments, setPendingSourceAttachments] = useState([])
  const [localLinkError, setLocalLinkError] = useState(null)
  const [copiedPasteChat, setCopiedPasteChat] = useState(false)
  const [isTextareaFocused, setIsTextareaFocused] = useState(false)
  const fileInputRef = useRef(null)
  const textareaRef = useRef(null)
  const detailLevelRef = useRef(detailLevel)
  const step2DetailBaselineRef = useRef(null)
  const step2AdvancedRef = useRef(false)
  const prevGuestPasteTutorialStepRef = useRef(guestPasteTutorialStep)
  const guestPasteTutorialStepRef = useRef(guestPasteTutorialStep)
  const showExtractionAnimation = isExtractingChat(loading, loadingMessage)
  const guestPasteTutorialActive = guestPasteTutorialStep > 0

  detailLevelRef.current = detailLevel
  guestPasteTutorialStepRef.current = guestPasteTutorialStep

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
    setLocalLinkError(null)
    resetTextareaHeight()
  }, [revision, initialInput, resetTextareaHeight])

  const displayedLinkError = localLinkError || linkError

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
  const hasImportedTranscript = Boolean(activeImportedLinkUrl && transcript.trim())

  const inputHeaderLabel = pendingLinkAttachments.length > 0 && (input.trim() || hasFiles)
    ? "Chat link + transcript"
    : pendingLinkAttachments.length > 0
      ? "Chat link"
      : activeImportedLinkUrl
        ? hasImportedTranscript
          ? "Imported link + transcript"
          : "Imported link"
        : hasFiles
          ? totalFileCount === 1
            ? "Uploaded file"
            : "Uploaded files"
          : hasPastedTextContent
            ? "Pasted text"
            : null

  const inputPlaceholder = activeImportedLinkUrl || pendingLinkAttachments.length > 0 || hasFiles
    ? "Add more..."
    : "Paste your AI chat links, paste transcripts or upload chat files"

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
  const guestCaptchaBlocking = guestMode && guestCaptchaEnabled && !guestCaptchaReady

  const guestPasteTutorialStep1Complete = Boolean(
    pendingLinkAttachments.length > 0 ||
    input.trim() ||
    hasFiles,
  )

  useEffect(() => {
    if (guestPasteTutorialStep !== 1 || !guestPasteTutorialStep1Complete) return undefined
    onGuestPasteTutorialAdvance?.()
  }, [guestPasteTutorialStep, guestPasteTutorialStep1Complete, onGuestPasteTutorialAdvance])

  useEffect(() => {
    if (guestPasteTutorialStep === 2 && prevGuestPasteTutorialStepRef.current !== 2) {
      step2DetailBaselineRef.current = detailLevelRef.current
      step2AdvancedRef.current = false
    }
    if (guestPasteTutorialStep !== 2) {
      step2DetailBaselineRef.current = null
      step2AdvancedRef.current = false
    }
    prevGuestPasteTutorialStepRef.current = guestPasteTutorialStep
  }, [guestPasteTutorialStep])

  useEffect(() => {
    if (guestPasteTutorialStep !== 2) return undefined

    const handlePointerUp = () => {
      if (step2AdvancedRef.current) return
      requestAnimationFrame(() => {
        if (guestPasteTutorialStepRef.current !== 2) return
        if (step2DetailBaselineRef.current === null) return
        if (detailLevelRef.current === step2DetailBaselineRef.current) return
        step2AdvancedRef.current = true
        onGuestPasteTutorialAdvance?.()
      })
    }

    window.addEventListener("pointerup", handlePointerUp)
    return () => window.removeEventListener("pointerup", handlePointerUp)
  }, [guestPasteTutorialStep, onGuestPasteTutorialAdvance])

  const handleInfoClick = useCallback((event) => {
    event.stopPropagation()
    if (!onGuestPasteTutorialStart) return
    if (guestPasteTutorialActive) {
      onGuestPasteTutorialComplete?.({ resetDefaults: true })
      return
    }
    onGuestPasteTutorialStart()
    if (pasteBoxCollapsed) onExpand?.()
    requestAnimationFrame(() => {
      textareaRef.current?.scrollIntoView({ block: "center", behavior: "smooth" })
      const prefersFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches
      if (prefersFinePointer) {
        textareaRef.current?.focus({ preventScroll: true })
      }
    })
  }, [
    guestPasteTutorialActive,
    onGuestPasteTutorialStart,
    onGuestPasteTutorialComplete,
    pasteBoxCollapsed,
    onExpand,
  ])

  const showTutorialHintStep1 = guestPasteTutorialStep === 1 && !mobileComposer

  const showTutorialHintStep2 = guestPasteTutorialStep === 2 && !mobileComposer

  const showTutorialHintStep3 = guestPasteTutorialStep === 3 && !mobileComposer

  const showTutorialHintStep4 = guestPasteTutorialStep === 4 && !mobileComposer

  const showTutorialHintBesideAttachments = (
    showTutorialHintStep2 ||
    showTutorialHintStep3 ||
    showTutorialHintStep4
  ) && hasAttachments
  const showTutorialStep2AboveTextarea = showTutorialHintStep2 && !hasAttachments
  const showTutorialStep3AboveTextarea = showTutorialHintStep3 && !hasAttachments
  const showTutorialStep4AboveTextarea = showTutorialHintStep4 && !hasAttachments

  const textareaPlaceholder = guestPasteTutorialActive
    ? ""
    : (mobileComposer ? "" : (showCompactAddMoreField ? inputPlaceholder : ""))

  const showTextareaHint = !mobileComposer &&
    !guestPasteTutorialActive &&
    !input.trim() &&
    !showCompactAddMoreField &&
    !isTextareaFocused &&
    !displayedLinkError

  const characterCount = useMemo(
    () => buildPasteBoxCharacterCount({
      activeAttachments: enrichedActiveAttachments,
      uploadedFiles: uploadedFileAttachments,
      inputText: input,
      transcriptText: transcript,
      hasContinuingTranscript,
    }),
    [enrichedActiveAttachments, uploadedFileAttachments, input, transcript, hasContinuingTranscript],
  )

  const showHeaderCharCount = !guestPasteTutorialActive && characterCount > 0

  const textareaAriaLabel = mobileComposer
    ? "Paste or upload chat"
    : guestPasteTutorialStep === 1
      ? GUEST_PASTE_TUTORIAL_STEP1_ARIA_LABEL
      : (!showCompactAddMoreField ? inputPlaceholder : undefined)

  const handlePasteBoxInputChange = useCallback((event) => {
    const value = event.target.value
    onLinkErrorClear?.()

    if (isOnlyUrlInput(value)) {
      const url = value.trim()
      const pasteError = getShareLinkPasteError(url)
      if (pasteError) {
        setLocalLinkError(pasteError)
        setInput(url)
        return
      }

      setLocalLinkError(null)
      setPendingSourceAttachments(prev => {
        if (prev.some(item => item.type === "link" && item.url === url)) return prev
        const linkCount = prev.filter(item => item.type === "link").length
        if (linkCount >= MAX_LINK_ATTACHMENTS) return prev
        return [...prev, { type: "link", url }]
      })
      setInput("")
      if (pasteBoxCollapsed) onExpand?.()
    } else {
      setLocalLinkError(null)
      setInput(value)
    }
  }, [pasteBoxCollapsed, onExpand, onLinkErrorClear])

  const removePendingSourceAttachment = useCallback((url) => {
    setPendingSourceAttachments(prev => prev.filter(item => !(item.type === "link" && item.url === url)))
    setLocalLinkError(null)
    onLinkErrorClear?.()
  }, [onLinkErrorClear])

  const handleCopyPasteChat = useCallback(async () => {
    const text = transcript?.trim() || input?.trim()
    if (!text) return
    await navigator.clipboard.writeText(text)
    setCopiedPasteChat(true)
    setTimeout(() => setCopiedPasteChat(false), 1800)
  }, [input, transcript])

  const handleRefractClick = useCallback(() => {
    if (guestPasteTutorialStep === 4) {
      onGuestPasteTutorialComplete?.()
    }
    onRefract?.({ input, pendingSourceAttachments })
  }, [guestPasteTutorialStep, onGuestPasteTutorialComplete, input, onRefract, pendingSourceAttachments])

  const handleSplitModeChange = useCallback((modeId) => {
    onSplitModeChange?.(modeId)
    if (guestPasteTutorialStep === 3) {
      onGuestPasteTutorialAdvance?.()
    }
  }, [guestPasteTutorialStep, onSplitModeChange, onGuestPasteTutorialAdvance])

  const handleUploadClick = useCallback(() => {
    if (loading) return
    onUploadButtonClick?.()
    fileInputRef.current?.click()
  }, [loading, onUploadButtonClick])

  const uploadButton = (
    <Tooltip label="Import any text file">
      <button
        className={`btn-upload${mobileComposer ? " btn-upload-composer" : ""}${uploadBtnPop ? " btn-upload-pop" : ""}`}
        onClick={handleUploadClick}
        onAnimationEnd={onUploadBtnAnimationEnd}
        disabled={loading}
        type="button"
        aria-label="Import a saved conversation"
      >
        <span
          className={guestPasteTutorialStep === 1 ? "guest-paste-tutorial-upload-icon" : undefined}
          aria-hidden="true"
        >
          +
        </span>
      </button>
    </Tooltip>
  )

  const collapsedHeaderPreview = input.trim() || inputPlaceholder
  const collapsedHeaderPreviewIsPlaceholder = !input.trim()

  const isCollapsed = mobileComposer ? false : pasteBoxCollapsed

  const showGuestCaptcha =
    guestMode && guestCaptchaEnabled && !mobileComposer && !guestCaptchaReady

  return (
    <>
    <div className={`input-box input-box-has-paste${displayedLinkError ? " input-box-has-link-error" : ""}${guestPasteTutorialActive ? " input-box--tutorial" : ""}${mobileComposer ? " input-box-mobile-composer" : ""}${!showExtractionAnimation && hasAttachments ? " input-box-has-attachments" : ""}${isCollapsed ? " input-box-collapsed" : ""}${showExtractionAnimation ? " input-box-extracting" : ""}`}>
      {showExtractionAnimation ? (
        <div className="input-box-extracting-body" role="status" aria-live="polite">
          <P1SequenceLoader className="input-textarea-extraction-lottie" />
        </div>
      ) : (
        <>
      {!mobileComposer && (
      <div
        className={`input-header ${isCollapsed ? "input-header-expandable" : ""}`}
        onClick={isCollapsed ? onExpand : undefined}
      >
        {isCollapsed ? (
          <span
            className={`input-header-preview${collapsedHeaderPreviewIsPlaceholder ? " input-header-preview-placeholder" : ""}`}
          >
            {collapsedHeaderPreview}
          </span>
        ) : (
          <div className="input-header-title-row">
            {inputHeaderLabel ? (
              <span className="input-label">{inputHeaderLabel}</span>
            ) : (
              <button
                className={`input-info-button${guestPasteTutorialActive ? " input-info-button-active" : ""}`}
                type="button"
                aria-label={guestPasteTutorialActive ? "Exit paste tutorial" : "Start paste tutorial"}
                title={guestPasteTutorialActive ? "Exit paste tutorial" : "Start paste tutorial"}
                onClick={handleInfoClick}
              >
                <img className="input-label-icon" src={infoIcon} alt="" />
              </button>
            )}
            {showHeaderCharCount && (
              <span className="input-header-char-count" aria-live="polite">
                {characterCount.toLocaleString()} characters
              </span>
            )}
          </div>
        )}
        <div className="input-header-actions">
          {!isCollapsed && (
            <div
              className="input-header-split-mode"
              onClick={(event) => event.stopPropagation()}
            >
              <SplitModeMenu
                mode={splitMode}
                customKeywords={customKeywords}
                onModeChange={handleSplitModeChange}
                onCustomKeywordsChange={onCustomKeywordsChange}
                disabled={loading}
                tutorialGlow={guestPasteTutorialStep === 3}
                tutorialAwaitingSelection={guestPasteTutorialStep === 3}
              />
            </div>
          )}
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
          <div className={`input-paste-body${hasAttachments ? " input-paste-body-has-attachments" : ""}${showTutorialHintBesideAttachments ? " input-paste-body-has-tutorial-step-hint" : ""}${mobileComposer ? " input-paste-body-mobile-composer" : ""}`}>
            {!mobileComposer && (hasAttachments || showTutorialHintBesideAttachments) && (
            <div className={`input-paste-attachments-shell${showTutorialHintBesideAttachments ? " input-paste-attachments-shell--tutorial-hint" : ""}`}>
              {hasAttachments && (
              <ChatLinkAttachments
                uploadedFileAttachments={uploadedFileAttachments}
                onRemoveUploadedFile={onRemoveUploadedFile}
                onViewUploadedFile={onViewUploadedFile}
                activeSourceAttachments={enrichedActiveAttachments}
                visiblePendingLinkAttachments={visiblePendingLinkAttachments}
                onOpenLink={onOpenLink}
                onViewActiveAttachment={onViewActiveAttachment}
                onFetchLinkTranscript={onFetchLinkTranscript}
                onRemovePendingLink={removePendingSourceAttachment}
                formatTimestamp={formatTimestamp}
              />
              )}
              {showTutorialHintStep2 && showTutorialHintBesideAttachments && <GuestPasteTutorialHintStep2 />}
              {showTutorialHintStep3 && showTutorialHintBesideAttachments && <GuestPasteTutorialHintStep3 />}
              {showTutorialHintStep4 && showTutorialHintBesideAttachments && <GuestPasteTutorialHintStep4 />}
            </div>
            )}

            <div className={`input-textarea-wrap${showPasteCopyButton && !mobileComposer ? " input-textarea-wrap-has-copy" : ""}${mobileComposer ? " input-textarea-wrap-mobile-composer" : ""}${guestPasteTutorialStep === 1 ? " guest-paste-tutorial-textarea-glow" : ""}${displayedLinkError ? " input-textarea-wrap-has-link-error" : ""}`}>
              {showTutorialStep2AboveTextarea && (
                <div className="input-paste-step-hint-above-textarea">
                  <GuestPasteTutorialHintStep2 />
                </div>
              )}
              {showTutorialStep3AboveTextarea && (
                <div className="input-paste-step-hint-above-textarea">
                  <GuestPasteTutorialHintStep3 />
                </div>
              )}
              {showTutorialStep4AboveTextarea && (
                <div className="input-paste-step-hint-above-textarea">
                  <GuestPasteTutorialHintStep4 />
                </div>
              )}
              <div className={`input-textarea-field${mobileComposer ? " input-textarea-field-mobile-composer" : ""}`}>
                {mobileComposer && uploadButton}
                {!mobileComposer && showTextareaHint && (
                  <div className="input-textarea-hint" aria-hidden="true">
                    <span className="input-textarea-hint-text">{inputPlaceholder}</span>
                  </div>
                )}
                {!mobileComposer && displayedLinkError && !input.trim() && !hasAttachments && (
                  <div className="input-textarea-hint input-textarea-hint--error" role="alert">
                    <span className="input-textarea-hint-text">{displayedLinkError}</span>
                  </div>
                )}
                {showTutorialHintStep1 && <GuestPasteTutorialHintStep1 />}
                <textarea
                  ref={textareaRef}
                  className="input-textarea"
                  value={input}
                  onChange={handlePasteBoxInputChange}
                  onFocus={() => setIsTextareaFocused(true)}
                  onBlur={() => setIsTextareaFocused(false)}
                  placeholder={textareaPlaceholder}
                  aria-label={textareaAriaLabel}
                  aria-invalid={displayedLinkError ? true : undefined}
                  aria-describedby={displayedLinkError ? "paste-link-error" : undefined}
                />
                {displayedLinkError && (input.trim() || hasAttachments) && (
                  <p className="input-textarea-inline-error" id="paste-link-error" role="alert">
                    {displayedLinkError}
                  </p>
                )}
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
              <span className="input-char-count input-char-count-idle">
                Supports .txt, .rtf, .sdoc, .json, .md
              </span>
            </div>
            <div className="input-footer-right">
              <DetailSlider
                value={detailLevel}
                onChange={onDetailLevelChange}
                disabled={loading}
                tutorialGlow={guestPasteTutorialStep === 2}
              />
              <button
                className={`btn-refract${!canRefract && !loading ? " btn-refract-idle" : ""}${loading ? " btn-refract-loading" : ""}${guestPasteTutorialStep === 4 ? " guest-paste-tutorial-split-glow" : ""}${guestCaptchaBlocking ? " btn-refract-captcha-blocked" : ""}`}
                onClick={handleRefractClick}
                disabled={loading || guestCaptchaBlocking}
                type="button"
                aria-label={
                  guestCaptchaBlocking
                    ? "Complete verification before splitting"
                    : loading
                      ? loadingMessage || "Splitting..."
                      : "Split"
                }
                title={guestCaptchaBlocking ? "Complete the verification check first" : undefined}
              >
                {loading && <span className="spinner" />}
                <span className="btn-refract-label">
                  {getSplitButtonLabel(loading, loadingMessage)}
                </span>
              </button>
            </div>
          </div>
          )}
        </div>
      </div>
        </>
      )}
    </div>
    {showGuestCaptcha && (
      <div className="guest-captcha-row">
        <GuestTurnstile
          key={guestCaptchaResetKey}
          onToken={onGuestCaptchaToken}
          onExpired={onGuestCaptchaExpired}
          onError={onGuestCaptchaError}
        />
        {guestCaptchaBlocking && canRefract && (
          <p className="guest-captcha-hint">Complete the check to split.</p>
        )}
      </div>
    )}
    </>
  )
}
