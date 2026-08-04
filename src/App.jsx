import { Fragment, forwardRef, memo, startTransition, useId, useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, createContext, useContext } from "react"
import { createPortal } from "react-dom"
import prismLogo from "../assets/prism copy.png"
import shareIcon from "../assets/share_icon.svg"
import sortIcon from "../assets/sort_icon.svg"
import gridIcon from "../assets/grid.svg"
import listIcon from "../assets/list.svg"
import threeDotsIcon from "../assets/3dots_icon.svg"
import menuStarIcon from "../assets/dropdown_icons/star.svg"
import menuRenameIcon from "../assets/dropdown_icons/rename.svg"
import menuLabelIcon from "../assets/dropdown_icons/label-outline-svgrepo-com.svg"
import menuDeleteIcon from "../assets/dropdown_icons/delete.svg"
import trashIcon from "../assets/trash.svg"
import menuRestoreIcon from "../assets/dropdown_icons/restore.svg"
import sidebarIcon from "../assets/sidebar.svg"
import nextIcon from "../assets/next.svg"
import searchIcon from "../assets/search.svg"
import settingsIcon from "../assets/settings.svg"
import faviconIcon from "../assets/favicon.svg"
import addIcon from "../assets/add.svg"
import noteIcon from "../assets/note.svg"
import expandIcon from "../assets/expand.svg"
import eyeIcon from "../assets/eye.svg"
import triDropdownIcon from "../assets/tri_dropdown.svg"
import moonIcon from "../assets/moon.svg"
import sunIcon from "../assets/sun.svg"
import noteShareIcon from "../assets/share.svg"
import arrowIcon from "../assets/arrow.svg"
import googleIcon from "../assets/google.svg"
import obsidianIcon from "../assets/obsidian logo.svg"
import logseqIcon from "../assets/logseq logo.png"
import picIcon from "../assets/pic.svg"
import aiStarIcon from "../assets/aistar.svg"
import txtIcon from "../assets/txt.svg"
import PasteInputBox from "./PasteInputBox.jsx"
import SlideModalShell from "./SlideModalShell.jsx"
import AuthModal from "./AuthModal.jsx"
import GuestLimitModal from "./GuestLimitModal.jsx"
import PlanLimitModal from "./PlanLimitModal.jsx"
import SettingsModal from "./SettingsModal.jsx"
import {
  NotesFeedFromDisplayed,
  useNoteFeedRowCapacity,
} from "./NotesFeedGrid.jsx"
import {
  buildNoteSizeContext,
  getNoteCardSizeClass,
  prepareNotesFeed,
} from "./lib/noteCardSize.js"
import GuestWordmarkMarquee from "./GuestWordmarkMarquee.jsx"
import GuestFeatures from "./GuestFeatures.jsx"
import GuestPrivacy from "./GuestPrivacy.jsx"
import GuestPricing from "./GuestPricing.jsx"
import GuestConnect from "./GuestConnect.jsx"
import {
  GUEST_HOME_PATH,
  GUEST_NAV_SECTIONS,
  GUEST_SIGN_IN_PATH,
  closeGuestSignInPath,
  getGuestLandingPathFromLocation,
  handleGuestHomeClick,
  handleGuestNavSectionClick,
  isGuestLandingPath,
  openGuestSignInPath,
  scrollGuestSectionIntoView,
  setGuestLandingPath,
} from "./guestLandingNav.js"
import { useGuestLandingNavSpy } from "./useGuestLandingNavSpy.js"
import {
  getHistoryTabFromPath,
  setHistoryTabPath,
} from "./historyTabPaths.js"
import { DetailSlider, getSplitModeLabel, CopyIcon, EyeIcon } from "./pasteInputUi.jsx"
import { NOTE_CARD_TOUCH_LAYOUT_MQ } from "./noteCardUi.js"
import { createNoteCardPressHandlers } from "./lib/noteCardTouch.js"
import { buildNotesCopyText, copyTextToClipboard } from "./lib/copyText.js"
import {
  claimActiveHistoryMobileMenu,
  dismissActiveHistoryMobileMenu,
  releaseActiveHistoryMobileMenu,
} from "./lib/historyItemLongPress.js"
import { animateMobileSidebarClose, createMobileSidebarSwipeHandlers } from "./lib/mobileSidebarSwipe.js"
import {
  getNoteColorKey,
  readStoredNoteColors,
  writeStoredNoteColor,
} from "./lib/noteCardColors.js"
import {
  buildNoteEnterDelays,
  getNoteAnimationKey,
  getNoteEnterFallbackMs,
  scrollNotesPanelIntoView,
  waitForScrollSettled,
} from "./lib/noteCardEnterAnimation.js"
import { platformFromUrl } from "./lib/platformFromUrl.js"
import { refractStream } from "./lib/refract"
import { buildPrismApiHeaders, isGuestBlockedError, isGuestCaptchaError, isGuestCharLimitError, isGuestLimitError, isPlanLimitError } from "./lib/apiHeaders.js"
import { isGuestCaptchaEnabled } from "./lib/guestCaptcha.js"
import {
  getGuestRemainingUses,
  refreshGuestUsageAfterSplit,
  syncGuestUsageFromServer,
} from "./lib/guestDevice.js"
import { searchNotes, normalizeSavedNote, normalizeNotesForSearch } from "./lib/searchNotes"
import { hydrateStoredClusters, hydrateStoredClusterSummaries, collectNoteIdsFromStoredClusters, purgeExpiredDeletedClusters, refreshNoteClusters } from "./lib/clusterNotes"
import {
  supabase,
  loadProfile,
  saveConversationWithCards,
  appendConversationWithCards,
  updateConversationWithCards,
  loadConversations,
  loadDeletedConversations,
  loadConversation,
  loadConversationMeta,
  countConversationCards,
  loadConversationCardsPage,
  loadAllConversationsForExport,
  loadSavedCards,
  loadSavedCardsWithConversations,
  loadSavedCardsByIds,
  loadNoteClusterSnapshot,
  saveNoteClusterSnapshot,
  updateCard,
  deleteCard,
  softDeleteConversation,
  restoreConversation,
  deleteConversation,
  purgeExpiredDeletedConversations,
  toggleConversationStar,
  markConversationViewed,
  updateConversationTitle,
  updateConversationLabelColor,
} from "./lib/supabase"
import { refreshPlanUsage, applyPlanUsageUpdate } from "./lib/planUsage.js"
import { useAppTheme } from "./useAppTheme.js"
import { useCardDensity } from "./useCardDensity.js"
import { usePasteDefaults } from "./usePasteDefaults.js"
import { useExportDestinations, useExportDestinationPreferences } from "./useExportDestinations.js"
import { DEFAULT_SPLIT_MODE } from "./lib/pasteDefaults.js"
import { isExportDestinationEnabled } from "./lib/exportDestinations.js"
import { applyCardDensityToFeedNotes } from "./lib/noteFeedLayout.js"
import { exportPrismDataToMarkdown } from "./lib/dataExport.js"
import { authorizeExportFromServer } from "./lib/exportAuthorize.js"
import {
  DEFAULT_PLAN_ID,
  getAccountLimits,
  getPlanLimit,
  getSubscriptionTierLabel,
  resolveSubscriptionTier,
} from "./lib/subscription.js"
import {
  readCachedConversations,
  writeCachedConversations,
  readCachedClusterSnapshot,
  writeCachedClusterSnapshot,
  clearHistorySidebarCache,
} from "./lib/historySidebarCache.js"
import { MessageMarkdown } from "./lib/lazyMessageMarkdown.jsx"
import {
  exportNotesToNotion,
  fetchNotionDestinations,
  fetchNotionStatus,
  disconnectNotion,
  startNotionOAuth,
} from "./lib/notion"
import {
  exportNotesToGoogleDocs,
  fetchGoogleDocsStatus,
  disconnectGoogleDocs,
  startGoogleDocsOAuth,
} from "./lib/googleDocs"
import {
  buildClusterTitleMap,
  downloadObsidianExport,
} from "./lib/obsidian"
import { downloadLogseqExport } from "./lib/logseq"

const TOPIC_COLORS = [
  { name: "Violet", colorClass: "color-violet", dot: "#8b6ad4" },
  { name: "Indigo", colorClass: "color-indigo", dot: "#6b6fd8" },
  { name: "Blue",   colorClass: "color-blue",   dot: "#4a7fd4" },
  { name: "Green",  colorClass: "color-green",  dot: "#4a9c5a" },
  { name: "Yellow", colorClass: "color-yellow", dot: "#c4a840" },
  { name: "Orange", colorClass: "color-orange", dot: "#d08048" },
  { name: "Red",    colorClass: "color-red",    dot: "#d45a5a" },
]

const NOTE_CARD_DEFAULT_COLOR = {
  name: "Default",
  colorClass: "color-default",
  dot: "rgba(255, 255, 255, 0.55)",
}

function getNoteCardColor(colorIndex) {
  if (colorIndex == null) return NOTE_CARD_DEFAULT_COLOR
  return TOPIC_COLORS[colorIndex % TOPIC_COLORS.length]
}

/**
 * Map a source index to the badge shown on a note card.
 * When `invert` is true, index 0 → #N and the last index → #1.
 * Clusters store newest→oldest and invert so oldest stays #1.
 * `sourceOffset` supports progressive loads where only a trailing slice is present.
 */
function getNoteFeedDisplayNumber(index, totalCount, { invert = false, sourceOffset = 0 } = {}) {
  const safeIndex = Number.isFinite(index) ? index : 0
  const absoluteIndex = (Number.isFinite(sourceOffset) ? sourceOffset : 0) + safeIndex
  if (!invert || !Number.isFinite(totalCount) || totalCount <= 0) {
    return absoluteIndex + 1
  }
  return totalCount - absoluteIndex
}

/** Newest split first; within each split keep arrival order so note #1 stays first. */
function orderNotesNewestBatchFirst(entries) {
  if (!Array.isArray(entries) || entries.length <= 1) return entries

  const batches = []
  let current = null
  for (const entry of entries) {
    const key = entry?.note?.createdAt || ""
    if (!current || current.key !== key) {
      current = { key, items: [] }
      batches.push(current)
    }
    current.items.push(entry)
  }

  if (batches.length <= 1) return entries
  return batches.reverse().flatMap(batch => batch.items)
}

const NOTES_FEED_PAGE_DESKTOP = 28
const NOTES_FEED_PAGE_MOBILE = 14

function getNotesFeedPageSize() {
  if (typeof window === "undefined") return NOTES_FEED_PAGE_DESKTOP
  return window.matchMedia("(max-width: 767px)").matches
    ? NOTES_FEED_PAGE_MOBILE
    : NOTES_FEED_PAGE_DESKTOP
}

const CHAT_LABEL_COLORS = [
  { id: "red", name: "Red", dot: "#d45a5a", bg: "rgba(212, 90, 90, 0.1)", bgHover: "rgba(212, 90, 90, 0.16)", bgStrong: "rgba(212, 90, 90, 1)", border: "rgba(212, 90, 90, 0.28)" },
  { id: "orange", name: "Orange", dot: "#d08048", bg: "rgba(208, 128, 72, 0.1)", bgHover: "rgba(208, 128, 72, 0.16)", bgStrong: "rgba(208, 128, 72, 1)", border: "rgba(208, 128, 72, 0.28)" },
  { id: "yellow", name: "Yellow", dot: "#c4a840", bg: "rgba(196, 168, 64, 0.1)", bgHover: "rgba(196, 168, 64, 0.16)", bgStrong: "rgba(196, 168, 64, 1)", border: "rgba(196, 168, 64, 0.28)" },
  { id: "green", name: "Green", dot: "#4a9c5a", bg: "rgba(74, 156, 90, 0.1)", bgHover: "rgba(74, 156, 90, 0.16)", bgStrong: "rgba(74, 156, 90, 1)", border: "rgba(74, 156, 90, 0.28)" },
  { id: "blue", name: "Blue", dot: "#4a7fd4", bg: "rgba(74, 127, 212, 0.1)", bgHover: "rgba(74, 127, 212, 0.16)", bgStrong: "rgb(74, 127, 212,1)", border: "rgba(74, 127, 212, 0.28)" },
  { id: "indigo", name: "Indigo", dot: "#6b6fd8", bg: "rgba(107, 111, 216, 0.1)", bgHover: "rgba(107, 111, 216, 0.16)", bgStrong: "rgba(107, 111, 216, 1)", border: "rgba(107, 111, 216, 0.28)" },
  { id: "violet", name: "Violet", dot: "#8b6ad4", bg: "rgba(139, 106, 212, 0.1)", bgHover: "rgba(139, 106, 212, 0.16)", bgStrong: "rgba(139, 106, 212, 1)", border: "rgba(139, 106, 212, 0.28)" },
]

const CHAT_LABEL_NONE_OPTION = { id: "none", name: "None" }

const CHAT_LABEL_OPTIONS = [...CHAT_LABEL_COLORS, CHAT_LABEL_NONE_OPTION]

function conversationHasLabel(labelColorId) {
  return Boolean(labelColorId && labelColorId !== "none" && labelColorId !== "neutral")
}

function getChatLabelColor(labelColorId) {
  if (!conversationHasLabel(labelColorId)) return null
  return CHAT_LABEL_COLORS.find(color => color.id === labelColorId) ?? null
}

function PrismLogo({ onClick, ariaLabel = "Back to top", homeHref = "#" }) {
  function handleClick(event) {
    event.preventDefault()
    if (onClick) {
      onClick(event)
      return
    }
    if (homeHref === GUEST_HOME_PATH) {
      handleGuestHomeClick(event)
      return
    }
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" })
  }

  return (
    <a className="nav-logo-link" href={homeHref} onClick={handleClick} aria-label={ariaLabel}>
      <img className="nav-logo-image" src={prismLogo} alt="" />
    </a>
  )
}

function useNoteCardTouchLayout() {
  const [isTouchLayout, setIsTouchLayout] = useState(
    () => typeof window !== "undefined" && window.matchMedia(NOTE_CARD_TOUCH_LAYOUT_MQ).matches
  )

  useEffect(() => {
    const mediaQuery = window.matchMedia(NOTE_CARD_TOUCH_LAYOUT_MQ)
    function handleChange() {
      setIsTouchLayout(mediaQuery.matches)
    }
    mediaQuery.addEventListener("change", handleChange)
    return () => mediaQuery.removeEventListener("change", handleChange)
  }, [])

  return isTouchLayout
}

function TouchNoteCardOptionsDialog({ onSelectColor, onExportPng, onClose }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return undefined
    if (!dialog.open) dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [])

  function closeDialog() {
    dialogRef.current?.close()
  }

  function handleExportChange(event) {
    if (event.target.value !== "png") return
    onExportPng()
    event.target.value = ""
    closeDialog()
  }

  function handleLabelChange(event) {
    const value = event.target.value
    if (value === "") return
    onSelectColor(Number(value))
    event.target.value = ""
    closeDialog()
  }

  return (
    <dialog
      ref={dialogRef}
      className="note-card-options-dialog"
      onClose={onClose}
    >
      <div className="note-card-options-dialog-panel">
        <p className="note-card-options-dialog-title">Card options</p>

        <label className="note-card-options-field">
          <span className="note-card-options-label">Export</span>
          <select
            className="note-card-options-select"
            defaultValue=""
            onChange={handleExportChange}
            aria-label="Export format"
          >
            <option value="" disabled>Choose format</option>
            <option value="png">PNG</option>
          </select>
        </label>

        <label className="note-card-options-field">
          <span className="note-card-options-label">Label</span>
          <select
            className="note-card-options-select"
            defaultValue=""
            onChange={handleLabelChange}
            aria-label="Label color"
          >
            <option value="" disabled>Choose color</option>
            {TOPIC_COLORS.map((color, index) => (
              <option key={color.name} value={String(index)}>{color.name}</option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="note-card-options-cancel"
          onClick={closeDialog}
        >
          Cancel
        </button>
      </div>
    </dialog>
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

function ConversationModal({ open, segments = [], onClose }) {
  const titleId = useId()
  const [copyStatus, setCopyStatus] = useState("idle")
  const copyResetTimerRef = useRef(null)
  const visibleSegments = useMemo(() => (
    segments
      .filter(segment => segment?.transcript?.trim())
      .map(segment => ({
        ...segment,
        displayMessages: parseTranscriptToMessages(segment.transcript),
      }))
  ), [segments])
  const transcriptText = useMemo(() => (
    visibleSegments.map(segment => segment.transcript.trim()).join("\n\n---\n\n")
  ), [visibleSegments])
  const messageCount = visibleSegments.reduce((total, segment) => total + segment.displayMessages.length, 0)
  const segmentLabel = `${visibleSegments.length} segment${visibleSegments.length === 1 ? "" : "s"}`
  const messageLabel = messageCount > 0
    ? `${messageCount} message${messageCount === 1 ? "" : "s"}`
    : "Raw transcript"

  useEffect(() => {
    return () => {
      if (copyResetTimerRef.current) window.clearTimeout(copyResetTimerRef.current)
    }
  }, [])

  const handleCopyTranscript = useCallback(async () => {
    if (!transcriptText) return

    try {
      await navigator.clipboard.writeText(transcriptText)
      setCopyStatus("copied")
      if (copyResetTimerRef.current) window.clearTimeout(copyResetTimerRef.current)
      copyResetTimerRef.current = window.setTimeout(() => setCopyStatus("idle"), 1600)
    } catch {
      setCopyStatus("failed")
    }
  }, [transcriptText])

  return (
    <SlideModalShell
      open={open && visibleSegments.length > 0}
      onClose={onClose}
      overlayClassName="modal-overlay-front"
      panelClassName="conversation-modal"
      dialogLabelledBy={titleId}
    >
      {({ requestClose }) => (
        <>
          <div className="modal-header conversation-modal-header">
            <div className="conversation-modal-heading">
              <span id={titleId} className="modal-title conversation-modal-title">Source Conversation</span>
            </div>
            <div className="conversation-modal-actions">
              <span className="conversation-modal-meta">{messageLabel} · {segmentLabel}</span>
              <div className="conversation-modal-action-buttons">
                <button
                  type="button"
                  className={`conversation-copy-button ${copyStatus === "copied" ? "conversation-copy-button-copied" : ""}`}
                  onClick={handleCopyTranscript}
                  disabled={!transcriptText}
                  aria-label={copyStatus === "copied" ? "Copied transcript" : copyStatus === "failed" ? "Copy failed" : "Copy source conversation transcript"}
                  title={copyStatus === "copied" ? "Copied" : copyStatus === "failed" ? "Copy failed" : "Copy transcript"}
                >
                  <CopyIcon />
                </button>
                <button
                  type="button"
                  className="modal-close"
                  onClick={requestClose}
                  aria-label="Close source conversation"
                >
                  ×
                </button>
              </div>
            </div>
          </div>

          <div className="modal-body conversation-modal-body">
            {visibleSegments.map((segment, segmentIndex) => {
              return (
                <Fragment key={segmentIndex}>
                  {segmentIndex > 0 && <div className="conversation-segment-divider" />}
                  {segment.timestamp && (
                    <div className="conversation-segment-header">
                      <span className="conversation-time-stamp">{formatHistoryTimestamp(segment.timestamp)}</span>
                    </div>
                  )}
                  {segment.displayMessages.length > 0 ? segment.displayMessages.map((msg, i) => (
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
        </>
      )}
    </SlideModalShell>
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

function SearchSessionItem({
  session,
  onToggle,
  rowCapacity,
  onViewConversation,
  onExportDestination,
  onAuthorizeExport,
}) {
  const isMobileViewport = useIsMobileViewport()
  const expanded = session.isExpanded === true
  const searchDisplayedNotes = useMemo(() => {
    const relevantNotes = session.result?.relevantNotes ?? []
    const items = relevantNotes.map((note, index) => ({ note, index }))
    const getContextForNote = buildNoteSizeContext({
      totalNotes: relevantNotes.length,
    })
    return applyCardDensityToFeedNotes(
      prepareNotesFeed(items, getContextForNote),
      "compact"
    )
  }, [session.result])

  return (
    <div className={`search-session-item${expanded ? " search-session-item-expanded" : ""}`}>
      <button
        type="button"
        className="search-menu-option search-session-option"
        onClick={onToggle}
        aria-expanded={expanded}
      >
        <span className="search-menu-option-label">{session.query}</span>
        <span className="search-menu-option-preview">
          {formatHistoryTimestamp(session.createdAt)}
        </span>
      </button>
      {expanded && session.result && (
        <div className="notes-search-results search-session-answer">
          <div className="notes-search-answer">
            <p className="notes-search-answer-label">Answer</p>
            <p className="notes-search-answer-text">{session.result.answer}</p>
          </div>

          {session.result.relevantNotes.length > 0 && (
            <div className="notes-search-relevant">
              <p className="notes-search-relevant-label">
                {session.result.relevantNotes.length} relevant note{session.result.relevantNotes.length === 1 ? "" : "s"}
              </p>
              <NotesFeedFromDisplayed
                className={[
                  "notes-search-grid",
                  "notes-feed--density-compact",
                  isMobileViewport ? "notes-feed--grid" : "",
                ].filter(Boolean).join(" ")}
                displayedNotes={searchDisplayedNotes}
                rowCapacity={rowCapacity}
                includeBatchMarkers={false}
                masonry={isMobileViewport}
                renderBatchStart={() => null}
                renderBatchDivider={() => null}
                renderNote={({ note, index, size }) => (
                  <NoteCard
                    key={note.id}
                    number={index + 1}
                    title={note.title}
                    content={note.content}
                    source={note.source}
                    size={size}
                    onColorChange={() => {}}
                    onViewConversation={() => onViewConversation(note)}
                    onExportDestination={(destination) => onExportDestination?.(note, destination)}
                    onAuthorizeExport={onAuthorizeExport}
                  />
                )}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function SearchModalFlow({
  open,
  onClose,
  onCloseStart,
  searchSessions,
  onToggleSearchSession,
  query,
  onQueryChange,
  onSubmit,
  loading,
  error,
  signedIn,
  onSignIn,
  onViewConversation,
  onExportDestination,
  onAuthorizeExport,
}) {
  const titleId = useId()
  const rowCapacity = useNoteFeedRowCapacity("compact")
  const searchPlaceholder = signedIn
    ? "Search across everything you have saved in Prism."
    : "Ask about the notes in your current chat."
  const searchCountLabel = `${searchSessions.length} previous search${searchSessions.length === 1 ? "" : "es"}`

  return (
    <SlideModalShell
      open={open}
      onClose={onClose}
      onCloseStart={onCloseStart}
      panelClassName="modal-search"
      dialogLabelledBy={titleId}
    >
      {({ requestClose }) => (
        <>
          <div className="modal-header notes-search-modal-header">
            <div className="notes-search-modal-heading">
              <span id={titleId} className="modal-title notes-search-modal-title">Search Notes</span>
            </div>
            <div className="notes-search-modal-actions">
              <span className="notes-search-modal-meta">{searchCountLabel}</span>
              <button className="modal-close" onClick={requestClose} aria-label="Close search">×</button>
            </div>
          </div>
          <div className="modal-body notes-search-modal-body">
            <form className="notes-search-form" onSubmit={onSubmit}>
              <input
                className="notes-search-input"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder={searchPlaceholder}
                disabled={loading}
                autoFocus
                aria-label="Ask your notes"
              />
              <button className="btn-accent notes-search-button" type="submit" disabled={loading || !query.trim()}>
                {loading && <span className="spinner" />}
                {loading ? "Searching..." : "Ask"}
              </button>
            </form>

            {!signedIn && (
              <p className="notes-search-hint">
                <button className="notes-search-link" type="button" onClick={() => {
                  requestClose()
                  onSignIn?.()
                }}>
                  Sign in
                </button>
                {" "}to search notes saved across all your chats.
              </p>
            )}

            {error && <div className="error-box notes-search-error">{error}</div>}

            {searchSessions.length > 0 ? (
              <div className={`search-sessions-section${loading ? " search-sessions-section--loading" : ""}`}>
                {searchSessions.map(session => (
                  <SearchSessionItem
                    key={session.id}
                    session={session}
                    onToggle={() => onToggleSearchSession(session.id)}
                    rowCapacity={rowCapacity}
                    onViewConversation={onViewConversation}
                    onExportDestination={onExportDestination}
                    onAuthorizeExport={onAuthorizeExport}
                  />
                ))}
              </div>
            ) : (
              <p className="search-sessions-empty">No previous searches yet</p>
            )}
          </div>
        </>
      )}
    </SlideModalShell>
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

function NoteCardModalNavNextIcon() {
  return (
    <img className="note-card-modal-nav-icon" src={nextIcon} alt="" aria-hidden="true" />
  )
}

function NoteCardModalNavPrevIcon() {
  return (
    <img className="note-card-modal-nav-icon" src={nextIcon} alt="" aria-hidden="true" />
  )
}

function useIsMobileViewport() {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches
  )

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 767px)")
    const sync = () => setIsMobile(mediaQuery.matches)
    sync()
    mediaQuery.addEventListener("change", sync)
    return () => mediaQuery.removeEventListener("change", sync)
  }, [])

  return isMobile
}

function NoteCardColorDropdownMenu({ anchorRef, open, children }) {
  const dropdownRef = useRef(null)
  const [style, setStyle] = useState(null)

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current
    if (!anchor) return
    setStyle(getNoteCardColorDropdownStyle(anchor, dropdownRef.current))
  }, [anchorRef])

  useLayoutEffect(() => {
    if (!open) {
      setStyle(null)
      return undefined
    }

    updatePosition()

    let observer
    const attachObserver = () => {
      updatePosition()
      const dropdown = dropdownRef.current
      if (!dropdown || observer) return
      observer = new ResizeObserver(updatePosition)
      observer.observe(dropdown)
    }

    const rafId = requestAnimationFrame(attachObserver)
    window.addEventListener("resize", updatePosition)
    window.addEventListener("scroll", updatePosition, true)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener("resize", updatePosition)
      window.removeEventListener("scroll", updatePosition, true)
      observer?.disconnect()
    }
  }, [open, updatePosition])

  if (!open) return null

  const portalStyle = style ?? (
    anchorRef.current
      ? getNoteCardColorDropdownStyle(anchorRef.current, null)
      : null
  )
  if (!portalStyle) return null

  return createPortal(
    <div
      ref={dropdownRef}
      className="note-card-footer-dropdown note-card-color-dropdown note-card-color-dropdown-portal"
      style={portalStyle}
      role="menu"
      aria-label="Label colors"
    >
      {children}
    </div>,
    document.body,
  )
}

const NOTES_FEED_VIEW_STORAGE_KEY = "prism-notes-feed-view"
const DEFAULT_NOTES_FEED_VIEW = "list"

const NOTES_FEED_VIEW_OPTIONS = [
  { id: "grid", label: "Grid", icon: gridIcon },
  { id: "list", label: "List", icon: listIcon },
  { id: "labels", label: "Labels", icon: menuLabelIcon },
]

function readStoredNotesFeedView() {
  if (typeof localStorage === "undefined") return DEFAULT_NOTES_FEED_VIEW

  const saved = localStorage.getItem(NOTES_FEED_VIEW_STORAGE_KEY)
  return saved === "grid" || saved === "list" ? saved : DEFAULT_NOTES_FEED_VIEW
}

function NotesBatchColorFilter({
  value,
  onChange,
  viewValue,
  onViewChange,
  showViewMenu = false,
}) {
  const [menuMode, setMenuMode] = useState(null) // null | "view" | "labels"
  const buttonRef = useRef(null)
  const menuRef = useRef(null)
  const viewOpen = menuMode === "view"
  const labelsOpen = menuMode === "labels"
  const anyOpen = menuMode != null

  useEffect(() => {
    if (!anyOpen) return undefined

    function handlePointerDown(event) {
      const target = event.target
      if (!(target instanceof Element)) return
      if (buttonRef.current?.contains(target)) return
      if (target.closest(".note-card-color-dropdown-portal")) return
      if (menuRef.current?.contains(target)) return
      setMenuMode(null)
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") setMenuMode(null)
    }

    document.addEventListener("pointerdown", handlePointerDown, true)
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [anyOpen])

  function handleColorSelect(nextColorIndex) {
    onChange(nextColorIndex)
    setMenuMode(null)
  }

  function handleViewSelect(nextView) {
    if (nextView === "labels") {
      setMenuMode("labels")
      return
    }
    setMenuMode(null)
    if (nextView !== viewValue) {
      onViewChange?.(nextView)
    }
  }

  const activeColor = value != null ? TOPIC_COLORS[value % TOPIC_COLORS.length] : null
  const activeViewLabel = NOTES_FEED_VIEW_OPTIONS.find(option => option.id === viewValue)?.label
    ?? (viewValue === "list" ? "List" : "Grid")
  const buttonLabel = showViewMenu
    ? (activeColor
      ? `Notes view: ${activeViewLabel}. Sort by color: ${activeColor.name}`
      : `Notes view: ${activeViewLabel}`)
    : (activeColor
      ? `Sort notes by color: ${activeColor.name}`
      : "Sort notes by color")

  return (
    <div className="notes-batch-color-filter" ref={menuRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`notes-batch-color-filter-button${anyOpen ? " notes-batch-color-filter-button-open" : ""}${
          activeColor ? " notes-batch-color-filter-button-active" : ""
        }`}
        onClick={(event) => {
          event.stopPropagation()
          if (showViewMenu) {
            setMenuMode(prev => (prev === "view" ? null : "view"))
          } else {
            setMenuMode(prev => (prev === "labels" ? null : "labels"))
          }
        }}
        aria-expanded={anyOpen}
        aria-haspopup="menu"
        aria-label={buttonLabel}
        title={buttonLabel}
      >
        {activeColor ? (
          <svg
            className="notes-batch-color-filter-icon"
            viewBox="-9 0 32 32"
            aria-hidden="true"
            focusable="false"
          >
            <path
              fill={activeColor.dot}
              d="M0.281 13.063l5.969-7.438c0.531-0.688 1.406-0.688 1.938 0l5.969 7.438c0.531 0.688 0.281 1.25-0.625 1.25h-12.625c-0.906 0-1.156-0.563-0.625-1.25zM14.156 18.938l-5.969 7.438c-0.531 0.688-1.406 0.688-1.938 0l-5.969-7.438c-0.531-0.688-0.281-1.25 0.625-1.25h12.625c0.906 0 1.156 0.563 0.625 1.25z"
            />
          </svg>
        ) : (
          <SortIcon />
        )}
      </button>

      {showViewMenu && viewOpen && (
        <div className="notes-feed-view-dropdown" role="menu" aria-label="Notes view">
          {NOTES_FEED_VIEW_OPTIONS.map(option => {
            const isActive = option.id === "labels"
              ? labelsOpen || value != null
              : option.id === viewValue

            return (
              <button
                key={option.id}
                type="button"
                role={option.id === "labels" ? "menuitem" : "menuitemradio"}
                aria-checked={option.id === "labels" ? undefined : isActive}
                className={`notes-feed-view-option${isActive ? " notes-feed-view-option-active" : ""}`}
                onClick={(event) => {
                  event.stopPropagation()
                  handleViewSelect(option.id)
                }}
              >
                <img
                  className="notes-feed-view-option-icon"
                  src={option.icon}
                  alt=""
                  aria-hidden="true"
                />
                <span>{option.label}</span>
              </button>
            )
          })}
        </div>
      )}

      <NoteCardColorDropdownMenu anchorRef={buttonRef} open={labelsOpen}>
        {TOPIC_COLORS.map((topicColor, index) => (
          <button
            key={topicColor.name}
            type="button"
            role="menuitem"
            className={`note-card-color-swatch${
              value != null && value % TOPIC_COLORS.length === index ? " note-card-color-swatch-active" : ""
            }`}
            style={{ background: topicColor.dot }}
            onPointerDown={(event) => {
              event.stopPropagation()
            }}
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              handleColorSelect(index)
            }}
            aria-label={topicColor.name}
            title={topicColor.name}
          />
        ))}
        <button
          type="button"
          role="menuitem"
          className="note-card-color-swatch note-card-color-swatch-none"
          onPointerDown={(event) => {
            event.stopPropagation()
          }}
          onClick={(event) => {
            event.preventDefault()
            event.stopPropagation()
            handleColorSelect(null)
          }}
          aria-label="None"
          title="None"
        />
      </NoteCardColorDropdownMenu>
    </div>
  )
}

function getNoteCardExportDropdownStyle(anchorEl, dropdownEl) {
  const gap = 0
  const inset = 16
  const anchorRect = anchorEl.getBoundingClientRect()
  const dropdownRect = dropdownEl?.getBoundingClientRect()
  const width = dropdownEl?.offsetWidth ?? dropdownRect?.width ?? 160
  const height = dropdownEl?.offsetHeight ?? dropdownRect?.height ?? 200

  let left = anchorRect.right - width
  left = Math.max(inset, Math.min(left, window.innerWidth - width - inset))

  let top = anchorRect.bottom + gap
  if (top + height > window.innerHeight - inset) {
    top = Math.max(inset, anchorRect.top - gap - height)
  }

  return {
    position: "fixed",
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    zIndex: 700,
  }
}

function NoteCardExportDropdownMenu({ anchorRef, open, children }) {
  const dropdownRef = useRef(null)
  const [style, setStyle] = useState(null)

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current
    if (!anchor) return
    setStyle(getNoteCardExportDropdownStyle(anchor, dropdownRef.current))
  }, [anchorRef])

  useLayoutEffect(() => {
    if (!open) {
      setStyle(null)
      return undefined
    }

    updatePosition()

    let observer
    const attachObserver = () => {
      updatePosition()
      const dropdown = dropdownRef.current
      if (!dropdown || observer) return
      observer = new ResizeObserver(updatePosition)
      observer.observe(dropdown)
    }

    const rafId = requestAnimationFrame(attachObserver)
    window.addEventListener("resize", updatePosition)
    window.addEventListener("scroll", updatePosition, true)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener("resize", updatePosition)
      window.removeEventListener("scroll", updatePosition, true)
      observer?.disconnect()
    }
  }, [open, updatePosition])

  if (!open) return null

  const portalStyle = style ?? (
    anchorRef.current
      ? getNoteCardExportDropdownStyle(anchorRef.current, null)
      : null
  )
  if (!portalStyle) return null

  return createPortal(
    <div
      ref={dropdownRef}
      className="note-card-footer-dropdown note-card-footer-menu note-card-footer-menu-portal"
      style={portalStyle}
      role="menu"
      aria-label="Export options"
    >
      {children}
    </div>,
    document.body,
  )
}

const NoteCardFooterToolbar = ({
  variant = "card",
  copied,
  color,
  colorIndex,
  source,
  openMenu,
  onMenuToggle,
  onCopy,
  onViewConversation,
  onSelectColor,
  onExportSelect,
  onRename,
  onDelete,
  isEditing = false,
  modalNav = null,
  selectionCount = 0,
}) => {
  const labelButtonRef = useRef(null)
  const exportButtonRef = useRef(null)
  const isHeader = variant === "header"
  const exportPreferences = useExportDestinationPreferences()

  const actionButtons = (
    <div className="footer-actions">
      {isHeader && (
        <div
          className="footer-action-slot footer-action-slot-empty"
          aria-label={selectionCount > 0 ? `${selectionCount} notes selected` : undefined}
        >
          {selectionCount > 0 ? (
            <span className="notes-header-selection-count" aria-hidden="true">{selectionCount}</span>
          ) : null}
        </div>
      )}

      <div className="footer-action-slot">
        <button
          ref={labelButtonRef}
          type="button"
          className={`action-btn${openMenu === "label" ? " action-btn-open" : ""}`}
          onClick={(event) => {
            event.stopPropagation()
            onMenuToggle("label")
          }}
          aria-label="Label color"
          title="Label color"
          aria-expanded={openMenu === "label"}
          aria-haspopup="menu"
        >
          <img className="card-action-icon" src={menuLabelIcon} alt="" aria-hidden="true" />
        </button>
        <NoteCardColorDropdownMenu anchorRef={labelButtonRef} open={openMenu === "label"}>
            {TOPIC_COLORS.map((topicColor, index) => (
              <button
                key={topicColor.name}
                type="button"
                role="menuitem"
                className={`note-card-color-swatch${
                  colorIndex != null && colorIndex % TOPIC_COLORS.length === index ? " note-card-color-swatch-active" : ""
                }`}
                style={{ background: topicColor.dot }}
                onPointerDown={(event) => {
                  event.stopPropagation()
                }}
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  onSelectColor(index)
                }}
                aria-label={topicColor.name}
                title={topicColor.name}
              />
            ))}
            <button
              type="button"
              role="menuitem"
              className="note-card-color-swatch note-card-color-swatch-none"
              onPointerDown={(event) => {
                event.stopPropagation()
              }}
              onClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
                onSelectColor(null)
              }}
              aria-label="None"
              title="None"
            />
        </NoteCardColorDropdownMenu>
      </div>

      <div className="footer-action-slot">
        <button
          type="button"
          className="action-btn action-btn-view-chat"
          onClick={(event) => {
            event.stopPropagation()
            onViewConversation?.(event)
          }}
          disabled={!onViewConversation}
          aria-label="View chat"
          title="View chat"
        >
          <EyeIcon />
        </button>
      </div>

      <div className="footer-action-slot">
        <button
          type="button"
          className={`action-btn${copied ? " action-btn-copied" : ""}`}
          style={copied && !isHeader ? { color: color.dot, borderColor: `${color.dot}66` } : undefined}
          onPointerDown={(event) => {
            event.stopPropagation()
          }}
          onClick={(event) => {
            event.stopPropagation()
            onCopy?.(event)
          }}
          aria-label={copied ? "Copied" : "Copy note"}
          title={copied ? "Copied" : "Copy note"}
        >
          <CopyIcon />
        </button>
      </div>

      <div className="footer-action-slot">
        <button
          ref={exportButtonRef}
          type="button"
          className={`action-btn action-btn-export${openMenu === "export" ? " action-btn-open" : ""}`}
          onClick={(event) => {
            event.stopPropagation()
            if (isHeader) return
            onMenuToggle("export")
          }}
          disabled={isHeader}
          aria-label="Export"
          title={isHeader ? "Export (coming soon)" : "Export"}
          aria-expanded={!isHeader && openMenu === "export"}
          aria-haspopup={isHeader ? undefined : "menu"}
        >
          <img className="card-action-icon" src={noteShareIcon} alt="" aria-hidden="true" />
        </button>
        {openMenu === "export" && isHeader ? (
          <NoteCardExportDropdownMenu anchorRef={exportButtonRef} open>
            {NOTE_CARD_EXPORT_DESTINATIONS.map(option => {
              const enabled = isExportDestinationEnabled(option.id, exportPreferences)
              return (
                <button
                  key={option.id}
                  type="button"
                  role="menuitem"
                  className={`nav-share-option${enabled ? "" : " nav-share-option-disabled"}`}
                  disabled={!enabled}
                  aria-disabled={!enabled}
                  onClick={(event) => {
                    event.stopPropagation()
                    if (!enabled) return
                    onExportSelect?.(option.id)
                  }}
                >
                  <ShareOptionContent id={option.id} label={option.label} />
                </button>
              )
            })}
          </NoteCardExportDropdownMenu>
        ) : openMenu === "export" ? (
          <div
            className="note-card-footer-dropdown note-card-footer-menu"
            role="menu"
            aria-label="Export options"
          >
            {NOTE_CARD_EXPORT_DESTINATIONS.map(option => {
              const enabled = isExportDestinationEnabled(option.id, exportPreferences)
              return (
                <button
                  key={option.id}
                  type="button"
                  role="menuitem"
                  className={`nav-share-option${enabled ? "" : " nav-share-option-disabled"}`}
                  disabled={!enabled}
                  aria-disabled={!enabled}
                  onClick={(event) => {
                    event.stopPropagation()
                    if (!enabled) return
                    onExportSelect?.(option.id)
                  }}
                >
                  <ShareOptionContent id={option.id} label={option.label} />
                </button>
              )
            })}
          </div>
        ) : null}
      </div>

      {!isHeader && (
      <div className="footer-action-slot">
        <button
          type="button"
          className={`action-btn${isEditing ? " action-btn-open" : ""}`}
          onMouseDown={(event) => {
            if (!isEditing) return
            event.preventDefault()
          }}
          onClick={(event) => {
            event.stopPropagation()
            onRename?.(event)
          }}
          aria-label={isEditing ? "Save note" : "Rename note"}
          title={isEditing ? "Save note" : "Rename note"}
        >
          <img className="card-action-icon" src={menuRenameIcon} alt="" aria-hidden="true" />
        </button>
      </div>
      )}

      <div className="footer-action-slot">
        <button
          type="button"
          className="action-btn action-btn-delete"
          onClick={(event) => {
            event.stopPropagation()
            onDelete?.(event)
          }}
          aria-label="Delete note"
          title="Delete note"
        >
          <img className="card-action-icon" src={trashIcon} alt="" aria-hidden="true" />
        </button>
      </div>
    </div>
  )

  if (isHeader) {
    return (
      <div className="input-box notes-search-form-inline notes-header-note-actions" role="toolbar" aria-label="Note actions">
        {actionButtons}
      </div>
    )
  }

  return (
  <div className="card-footer">
    <div className={`note-card-footer-bar${modalNav ? " note-card-footer-bar-modal" : ""}`}>
      {modalNav && (
        <div className="note-card-modal-nav-slot">
          <button
            className={`note-card-modal-nav note-card-modal-nav-prev${modalNav.canPrev ? "" : " note-card-modal-nav-disabled"}`}
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              modalNav.onPrev?.()
            }}
            disabled={!modalNav.canPrev}
            aria-label="Previous note"
            title="Previous note"
            aria-disabled={!modalNav.canPrev}
          >
            <NoteCardModalNavPrevIcon />
          </button>
        </div>
      )}
      {actionButtons}
      {modalNav && (
        <div className="note-card-modal-nav-slot">
          <button
            className={`note-card-modal-nav note-card-modal-nav-next${modalNav.canNext ? "" : " note-card-modal-nav-disabled"}`}
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              modalNav.onNext?.()
            }}
            disabled={!modalNav.canNext}
            aria-label="Next note"
            title="Next note"
            aria-disabled={!modalNav.canNext}
          >
            <NoteCardModalNavNextIcon />
          </button>
        </div>
      )}
    </div>
  </div>
  )
}

const NoteCardSurface = forwardRef(function NoteCardSurface({
  number,
  title,
  content,
  source,
  color,
  colorIndex,
  copied,
  onCopy,
  onExpand,
  onViewConversation,
  onSelectColor,
  onExportSelect,
  onRename,
  onDelete,
  openFooterMenu,
  onFooterMenuToggle,
  isEditing = false,
  draftTitle = "",
  draftContent = "",
  onDraftTitleChange,
  onDraftContentChange,
  onCommitEdit,
  onCancelEdit,
  onEditFieldsBlur,
  titleInputRef,
  contentInputRef,
  className = "",
  noteId,
  highlighted = false,
  enterDelay,
  awaitingReveal = false,
  onEnterAnimationEnd,
  onContextMenu,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  modalNav = null,
}, ref) {
  useEffect(() => {
    if (awaitingReveal || enterDelay == null) return
    const timeoutId = window.setTimeout(() => {
      onEnterAnimationEnd?.()
    }, getNoteEnterFallbackMs(enterDelay))
    return () => window.clearTimeout(timeoutId)
  }, [awaitingReveal, enterDelay, onEnterAnimationEnd])

  function handleTitleKeyDown(event) {
    if (!isEditing) return
    if (event.key === "Enter") {
      event.preventDefault()
      event.stopPropagation()
      contentInputRef?.current?.focus()
      return
    }
    if (event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      onCancelEdit?.()
    }
  }

  function handleContentKeyDown(event) {
    if (!isEditing) return
    if (event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      onCancelEdit?.()
    }
  }

  return (
    <div
      ref={ref}
      id={noteId ? `note-card-${noteId}` : undefined}
      className={`note-card ${color.colorClass}${highlighted ? " note-card--focused" : ""}${isEditing ? " note-card--editing" : ""}${awaitingReveal ? " note-card--awaiting-reveal" : ""}${!awaitingReveal && enterDelay != null ? " note-card--enter" : ""}${className ? ` ${className}` : ""}`}
      style={!awaitingReveal && enterDelay != null ? { "--note-card-enter-delay": `${enterDelay}ms` } : undefined}
      onAnimationEnd={(event) => {
        if (event.target !== event.currentTarget) return
        if (event.animationName !== "note-card-enter") return
        onEnterAnimationEnd?.()
      }}
      onContextMenu={onContextMenu}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <div className="card-header">
        <div className="card-header-meta">
          <span className="card-header-number" aria-label={`Note ${number}`}>
            <span className="card-header-hash">#</span>
            <span className="card-header-index">{number}</span>
          </span>
        </div>
        {onExpand && (
          <button
            type="button"
            className="action-btn card-header-expand"
            onClick={onExpand}
            aria-label="Expand note"
            title="Expand note (right-click)"
          >
            <img className="card-expand-icon" src={expandIcon} alt="" aria-hidden="true" />
          </button>
        )}
      </div>
      {isEditing ? (
        <div className="note-card-edit-fields" onBlur={onEditFieldsBlur}>
          <textarea
            ref={titleInputRef}
            className="note-title note-title-field"
            value={draftTitle}
            onChange={(event) => onDraftTitleChange?.(event.target.value)}
            onKeyDown={handleTitleKeyDown}
            aria-label="Note title"
          />
          <textarea
            ref={contentInputRef}
            className="note-content note-content-field"
            value={draftContent}
            onChange={(event) => onDraftContentChange?.(event.target.value)}
            onKeyDown={handleContentKeyDown}
            aria-label="Note content"
          />
        </div>
      ) : (
        <>
          <h2 className="note-title">{title}</h2>
          <p className="note-content">{content}</p>
        </>
      )}
      <NoteCardFooterToolbar
        copied={copied}
        color={color}
        colorIndex={colorIndex}
        source={source}
        openMenu={openFooterMenu}
        onMenuToggle={onFooterMenuToggle}
        onCopy={onCopy}
        onViewConversation={onViewConversation}
        onSelectColor={onSelectColor}
        onExportSelect={onExportSelect}
        onRename={onRename}
        onDelete={onDelete}
        isEditing={isEditing}
        modalNav={modalNav}
      />
    </div>
  )
})

function SelectedNotesHeaderToolbar({
  selectedEntries,
  noteColors,
  onColorChange,
  onViewConversation,
  onDelete,
}) {
  const [copied, setCopied] = useState(false)
  const [footerMenu, setFooterMenu] = useState(null)
  const selectionCount = selectedEntries.length
  const selectionSignature = selectedEntries.map(entry => entry.key).join("|")
  const sharedColorIndex = useMemo(() => {
    if (!selectedEntries.length) return null
    const indices = selectedEntries.map(({ key }) => noteColors[key])
    const first = indices[0]
    if (indices.every(index => index === first)) return first ?? null
    return undefined
  }, [selectedEntries, noteColors])
  const color = getNoteCardColor(sharedColorIndex)

  useEffect(() => {
    setFooterMenu(null)
    setCopied(false)
  }, [selectionSignature])

  useEffect(() => {
    if (!footerMenu) return undefined

    function handlePointerDown(event) {
      if (event.target instanceof Element && event.target.closest(".notes-header-note-actions")) return
      if (event.target instanceof Element && event.target.closest(".notes-selection-toolbar-fixed")) return
      if (event.target instanceof Element && event.target.closest(".note-card-color-dropdown-portal")) return
      if (event.target instanceof Element && event.target.closest(".note-card-footer-menu-portal")) return
      setFooterMenu(null)
    }

    document.addEventListener("pointerdown", handlePointerDown, true)
    return () => document.removeEventListener("pointerdown", handlePointerDown, true)
  }, [footerMenu])

  function handleFooterMenuToggle(menu) {
    setFooterMenu(prev => (prev === menu ? null : menu))
  }

  function handleSelectColor(nextColorIndex) {
    onColorChange?.(nextColorIndex)
    setFooterMenu(null)
  }

  async function handleCopy(event) {
    event?.stopPropagation?.()
    event?.preventDefault?.()
    const text = buildNotesCopyText(selectedEntries.map(entry => entry.note))
    if (!text) return
    const didCopy = await copyTextToClipboard(text)
    if (!didCopy) return
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleDeleteClick(event) {
    event?.stopPropagation?.()
    setFooterMenu(null)
    onDelete?.()
  }

  return (
    <NoteCardFooterToolbar
      variant="header"
      selectionCount={selectionCount}
      copied={copied}
      color={color}
      colorIndex={sharedColorIndex}
      openMenu={footerMenu}
      onMenuToggle={handleFooterMenuToggle}
      onCopy={handleCopy}
      onViewConversation={
        selectedEntries.some(({ note }) => note?.source?.trim())
          ? () => onViewConversation?.(selectedEntries)
          : undefined
      }
      onSelectColor={handleSelectColor}
      onDelete={handleDeleteClick}
    />
  )
}

function NotesSelectionToolbarPortal({ pinStyle, children }) {
  if (!pinStyle) return null

  return createPortal(
    <div className="notes-selection-toolbar-fixed" style={pinStyle}>
      {children}
    </div>,
    document.body,
  )
}

function NoteCardModal({
  onClose,
  onNavigatePrev,
  onNavigateNext,
  canNavigatePrev = false,
  canNavigateNext = false,
  children,
}) {
  const pointerStartRef = useRef(null)
  const onCloseRef = useRef(onClose)
  const onNavigatePrevRef = useRef(onNavigatePrev)
  const onNavigateNextRef = useRef(onNavigateNext)
  onCloseRef.current = onClose
  onNavigatePrevRef.current = onNavigatePrev
  onNavigateNextRef.current = onNavigateNext

  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === "Escape") {
        onCloseRef.current()
        return
      }
      if (event.key === "ArrowLeft" && canNavigatePrev) {
        event.preventDefault()
        onNavigatePrevRef.current?.()
        return
      }
      if (event.key === "ArrowRight" && canNavigateNext) {
        event.preventDefault()
        onNavigateNextRef.current?.()
      }
    }
    document.addEventListener("keydown", handleKey)

    const scrollY = window.scrollY
    document.body.classList.add("modal-open")
    document.body.style.top = `-${scrollY}px`

    return () => {
      document.removeEventListener("keydown", handleKey)
      document.body.classList.remove("modal-open")
      document.body.style.top = ""
      const html = document.documentElement
      const previousScrollBehavior = html.style.scrollBehavior
      html.style.scrollBehavior = "auto"
      window.scrollTo(0, scrollY)
      html.style.scrollBehavior = previousScrollBehavior
    }
  }, [canNavigatePrev, canNavigateNext])

  function handlePointerDown(event) {
    if (event.target.closest(".note-card-modal-shell")) return
    pointerStartRef.current = {
      x: event.clientX,
      y: event.clientY,
    }
  }

  function handlePointerUp(event) {
    if (event.target.closest(".note-card-modal-shell")) return

    const pointerStart = pointerStartRef.current
    pointerStartRef.current = null
    if (!pointerStart) return

    const moved = Math.hypot(
      event.clientX - pointerStart.x,
      event.clientY - pointerStart.y
    )
    if (moved > 12) return

    onClose()
  }

  return (
    <div
      className="modal-overlay note-card-modal-overlay"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      <div className="note-card-modal-layout">
        <div className="note-card-modal-shell">
          <button
            type="button"
            className="note-card-modal-close"
            onClick={(event) => {
              event.stopPropagation()
              onClose()
            }}
            aria-label="Close note"
          >
            <svg
              className="note-card-modal-close-icon"
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          {children}
        </div>
      </div>
    </div>
  )
}

function NoteCardExpandedModal({
  entry,
  feedIndex,
  number,
  canNavigatePrev,
  canNavigateNext,
  onClose,
  onNavigatePrev,
  onNavigateNext,
  colorIndex,
  onColorChange,
  onViewConversation,
  onExportDestination,
  onAuthorizeExport,
  onRename,
  onDelete,
}) {
  const { note, index } = entry
  const displayNumber = number ?? index + 1
  const color = getNoteCardColor(colorIndex)
  const [copied, setCopied] = useState(false)
  const [footerMenu, setFooterMenu] = useState(null)
  const [isEditing, setIsEditing] = useState(false)
  const [draftTitle, setDraftTitle] = useState(note.title)
  const [draftContent, setDraftContent] = useState(note.content)
  const modalCardRef = useRef(null)
  const titleInputRef = useRef(null)
  const contentInputRef = useRef(null)
  const skipEditBlurCommitRef = useRef(false)

  useEffect(() => {
    setFooterMenu(null)
    setCopied(false)
    setIsEditing(false)
  }, [feedIndex])

  useEffect(() => {
    if (!isEditing) {
      setDraftTitle(note.title)
      setDraftContent(note.content)
    }
  }, [note.title, note.content, isEditing])

  useLayoutEffect(() => {
    if (!isEditing) return
    const input = titleInputRef.current
    if (!input) return
    input.focus({ preventScroll: true })
    const end = input.value.length
    input.setSelectionRange(end, end)
  }, [isEditing])

  useEffect(() => {
    if (!footerMenu) return undefined

    function handlePointerDown(event) {
      if (modalCardRef.current?.contains(event.target)) return
      if (event.target instanceof Element && event.target.closest(".note-card-color-dropdown-portal")) return
      setFooterMenu(null)
    }

    document.addEventListener("pointerdown", handlePointerDown, true)
    return () => document.removeEventListener("pointerdown", handlePointerDown, true)
  }, [footerMenu])

  function handleFooterMenuToggle(menu) {
    setFooterMenu(prev => (prev === menu ? null : menu))
  }

  function handleSelectColor(nextColorIndex) {
    onColorChange?.(nextColorIndex)
    setFooterMenu(null)
  }

  function handleCopy(event) {
    event?.stopPropagation?.()
    navigator.clipboard.writeText(`${note.title}\n\n${note.content}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function handleExportSelect(destination) {
    setFooterMenu(null)
    if (destination === "png") {
      if (onAuthorizeExport) {
        const allowed = await onAuthorizeExport()
        if (!allowed) return
      }
      try {
        const { exportNoteCardAsPng } = await import("./lib/exportNoteCardPng.js")
        await exportNoteCardAsPng(modalCardRef.current, { title: note.title, number: displayNumber })
      } catch (error) {
        console.error("Failed to export note card as PNG:", error)
      }
      return
    }
    await onExportDestination?.(destination)
  }

  function handleCancelEdit() {
    skipEditBlurCommitRef.current = true
    setDraftTitle(note.title)
    setDraftContent(note.content)
    setIsEditing(false)
  }

  async function handleCommitEdit() {
    if (skipEditBlurCommitRef.current) {
      skipEditBlurCommitRef.current = false
      return
    }

    const trimmedTitle = draftTitle.trim()
    const trimmedContent = draftContent.trim()
    setIsEditing(false)

    if (!trimmedTitle) {
      setDraftTitle(note.title)
      setDraftContent(note.content)
      return
    }

    if (trimmedTitle === note.title && trimmedContent === note.content) return

    await onRename?.({ title: trimmedTitle, content: trimmedContent })
  }

  function handleEditFieldsBlur(event) {
    if (!isEditing) return
    const container = event.currentTarget
    requestAnimationFrame(() => {
      if (!container.contains(document.activeElement)) {
        void handleCommitEdit()
      }
    })
  }

  function handleRenameClick(event) {
    event?.stopPropagation?.()
    setFooterMenu(null)

    if (isEditing) {
      skipEditBlurCommitRef.current = true
      void handleCommitEdit()
      return
    }

    setDraftTitle(note.title)
    setDraftContent(note.content)
    setIsEditing(true)
  }

  function handleDeleteClick(event) {
    event?.stopPropagation?.()
    setFooterMenu(null)
    onClose?.()
    onDelete?.()
  }

  return (
    <NoteCardModal
      onClose={onClose}
      onNavigatePrev={onNavigatePrev}
      onNavigateNext={onNavigateNext}
      canNavigatePrev={canNavigatePrev}
      canNavigateNext={canNavigateNext}
    >
      <NoteCardSurface
        ref={modalCardRef}
        number={displayNumber}
        title={note.title}
        content={note.content}
        source={note.source}
        color={color}
        colorIndex={colorIndex}
        copied={copied}
        onCopy={handleCopy}
        onViewConversation={onViewConversation}
        onSelectColor={handleSelectColor}
        onExportSelect={handleExportSelect}
        openFooterMenu={footerMenu}
        onFooterMenuToggle={handleFooterMenuToggle}
        className="note-card-modal-card"
        isEditing={isEditing}
        draftTitle={draftTitle}
        draftContent={draftContent}
        onDraftTitleChange={setDraftTitle}
        onDraftContentChange={setDraftContent}
        onCommitEdit={handleCommitEdit}
        onCancelEdit={handleCancelEdit}
        onEditFieldsBlur={handleEditFieldsBlur}
        titleInputRef={titleInputRef}
        contentInputRef={contentInputRef}
        onRename={handleRenameClick}
        onDelete={handleDeleteClick}
        modalNav={{
          canPrev: canNavigatePrev,
          canNext: canNavigateNext,
          onPrev: onNavigatePrev,
          onNext: onNavigateNext,
        }}
      />
    </NoteCardModal>
  )
}

const NoteCard = memo(function NoteCard({
  number,
  title,
  content,
  source,
  colorIndex,
  size = "sm",
  noteId,
  feedIndex,
  onExpandInFeed,
  highlighted = false,
  selectionMode = false,
  editRequested = false,
  onEditRequestConsumed,
  enterDelay,
  awaitingReveal = false,
  onEnterAnimationEnd,
  onFocusNote,
  onToggleSelect,
  onColorChange,
  onViewConversation,
  onExportDestination,
  onAuthorizeExport,
  onRename,
  onDelete,
}) {
  const [copied, setCopied] = useState(false)
  const [contextMenu, setContextMenu] = useState(null)
  const [cardModalOpen, setCardModalOpen] = useState(false)
  const [footerMenu, setFooterMenu] = useState(null)
  const [isEditing, setIsEditing] = useState(false)
  const [isPressing, setIsPressing] = useState(false)
  const [draftTitle, setDraftTitle] = useState(title)
  const [draftContent, setDraftContent] = useState(content)
  const cardRef = useRef(null)
  const modalCardRef = useRef(null)
  const titleInputRef = useRef(null)
  const contentInputRef = useRef(null)
  const skipEditBlurCommitRef = useRef(false)
  const isMobileViewport = useIsMobileViewport()
  const color = getNoteCardColor(colorIndex)
  const usesFeedExpandedModal = onExpandInFeed != null && feedIndex != null

  useLayoutEffect(() => {
    if (enterDelay == null) return
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!prefersReducedMotion) return
    onEnterAnimationEnd?.()
  }, [enterDelay, onEnterAnimationEnd])

  useEffect(() => {
    if (!isEditing) {
      setDraftTitle(title)
      setDraftContent(content)
    }
  }, [title, content, isEditing])

  useEffect(() => {
    if (!editRequested || isEditing) return
    setDraftTitle(title)
    setDraftContent(content)
    setIsEditing(true)
    onEditRequestConsumed?.()
  }, [editRequested, isEditing, title, content, onEditRequestConsumed])

  useLayoutEffect(() => {
    if (!isEditing) return
    const input = titleInputRef.current
    if (!input) return
    input.focus({ preventScroll: true })
    const end = input.value.length
    input.setSelectionRange(end, end)
  }, [isEditing])

  function handleFooterMenuToggle(menu) {
    setFooterMenu(prev => (prev === menu ? null : menu))
  }

  function handleSelectColor(index) {
    onColorChange?.(index)
    setFooterMenu(null)
  }

  useEffect(() => {
    if (!footerMenu) return undefined

    function handlePointerDown(event) {
      if (cardRef.current?.contains(event.target)) return
      if (modalCardRef.current?.contains(event.target)) return
      if (event.target instanceof Element && event.target.closest(".note-card-color-dropdown-portal")) return
      setFooterMenu(null)
    }

    document.addEventListener("pointerdown", handlePointerDown, true)
    return () => document.removeEventListener("pointerdown", handlePointerDown, true)
  }, [footerMenu])

  function handleCopy(event) {
    event?.stopPropagation?.()
    navigator.clipboard.writeText(`${title}\n\n${content}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function openExpandedView() {
    if (usesFeedExpandedModal) {
      onExpandInFeed(feedIndex)
      return
    }
    setCardModalOpen(true)
  }

  function handleRightClick(event) {
    event.preventDefault()
    if (isEditing) return
    handleExpand(event)
  }

  function handleCardPointerUp(event) {
    if (isEditing) return
    if (event.button !== 0) return
    if (event.pointerType === "touch" || event.pointerType === "pen") return
    if (event.target.closest("button, textarea, a, input, select")) return
    onFocusNote?.()
  }

  function handleCardPointerDown(event) {
    touchHandlers.onPointerDown?.(event)
    if (event.button === 2 && !isEditing) {
      onFocusNote?.()
    }
  }

  function handleCardPointerMove(event) {
    touchHandlers.onPointerMove?.(event)
  }

  function handleCardPointerUpMerged(event) {
    touchHandlers.onPointerUp?.(event)
    handleCardPointerUp(event)
  }

  const touchHandlers = useMemo(() => {
    if (!isMobileViewport || isEditing) return {}

    return createNoteCardPressHandlers({
      onSingleTap: () => {
        setContextMenu(null)
        if (selectionMode) {
          onToggleSelect?.()
          return
        }
        openExpandedView()
      },
      onLongPressRelease: () => {
        setContextMenu(null)
        onToggleSelect?.()
      },
      onHoldReady: () => setIsPressing(true),
      onPressEnd: () => setIsPressing(false),
    })
  }, [isMobileViewport, isEditing, onToggleSelect, selectionMode, openExpandedView])

  async function handleExportPng() {
    if (onAuthorizeExport) {
      const allowed = await onAuthorizeExport()
      if (!allowed) return
    }
    try {
      const { exportNoteCardAsPng } = await import("./lib/exportNoteCardPng.js")
      await exportNoteCardAsPng(cardRef.current, { title, number })
    } catch (error) {
      console.error("Failed to export note card as PNG:", error)
    }
  }

  async function handleExportSelect(destination) {
    setFooterMenu(null)
    if (destination === "png") {
      await handleExportPng()
      return
    }
    await onExportDestination?.(destination)
  }

  function handleExpand(event) {
    event?.stopPropagation?.()
    setContextMenu(null)
    setFooterMenu(null)
    onFocusNote?.()
    openExpandedView()
  }

  function handleCancelEdit() {
    skipEditBlurCommitRef.current = true
    setDraftTitle(title)
    setDraftContent(content)
    setIsEditing(false)
  }

  async function handleCommitEdit() {
    if (skipEditBlurCommitRef.current) {
      skipEditBlurCommitRef.current = false
      return
    }

    const trimmedTitle = draftTitle.trim()
    const trimmedContent = draftContent.trim()
    setIsEditing(false)

    if (!trimmedTitle) {
      setDraftTitle(title)
      setDraftContent(content)
      return
    }

    if (trimmedTitle === title && trimmedContent === content) return

    await onRename?.({ title: trimmedTitle, content: trimmedContent })
  }

  function handleEditFieldsBlur(event) {
    if (!isEditing) return
    const container = event.currentTarget
    requestAnimationFrame(() => {
      if (!container.contains(document.activeElement)) {
        void handleCommitEdit()
      }
    })
  }

  function handleRenameClick(event) {
    event?.stopPropagation?.()
    setFooterMenu(null)
    setContextMenu(null)
    if (usesFeedExpandedModal) {
      onExpandInFeed(null)
    } else {
      setCardModalOpen(false)
    }

    if (isEditing) {
      skipEditBlurCommitRef.current = true
      void handleCommitEdit()
      return
    }

    setDraftTitle(title)
    setDraftContent(content)
    setIsEditing(true)
  }

  function handleDeleteClick(event) {
    event?.stopPropagation?.()
    setFooterMenu(null)
    setContextMenu(null)
    onDelete?.()
  }

  const editingProps = {
    isEditing,
    draftTitle,
    draftContent,
    onDraftTitleChange: setDraftTitle,
    onDraftContentChange: setDraftContent,
    onCommitEdit: handleCommitEdit,
    onCancelEdit: handleCancelEdit,
    onEditFieldsBlur: handleEditFieldsBlur,
    titleInputRef,
    contentInputRef,
    onRename: handleRenameClick,
    onDelete: handleDeleteClick,
  }

  return (
    <>
      <NoteCardSurface
        ref={cardRef}
        number={number}
        title={title}
        content={content}
        source={source}
        color={color}
        colorIndex={colorIndex}
        copied={copied}
        onCopy={handleCopy}
        onExpand={handleExpand}
        onViewConversation={onViewConversation}
        onSelectColor={handleSelectColor}
        onExportSelect={handleExportSelect}
        openFooterMenu={footerMenu}
        onFooterMenuToggle={handleFooterMenuToggle}
        noteId={noteId}
        highlighted={highlighted}
        enterDelay={enterDelay}
        awaitingReveal={awaitingReveal}
        onEnterAnimationEnd={onEnterAnimationEnd}
        className={`${getNoteCardSizeClass(size)}${isPressing ? " note-card--pressing" : ""}`}
        onContextMenu={handleRightClick}
        onPointerDown={handleCardPointerDown}
        onPointerMove={handleCardPointerMove}
        onPointerUp={handleCardPointerUpMerged}
        onPointerCancel={touchHandlers.onPointerCancel}
        {...editingProps}
      />

      {cardModalOpen && !usesFeedExpandedModal && (
        <NoteCardModal onClose={() => setCardModalOpen(false)}>
          <NoteCardSurface
            ref={modalCardRef}
            number={number}
            title={title}
            content={content}
            source={source}
            color={color}
            colorIndex={colorIndex}
            copied={copied}
            onCopy={handleCopy}
            onViewConversation={onViewConversation}
            onSelectColor={handleSelectColor}
            onExportSelect={handleExportSelect}
            openFooterMenu={footerMenu}
            onFooterMenuToggle={handleFooterMenuToggle}
            className="note-card-modal-card"
          />
        </NoteCardModal>
      )}

      {contextMenu === "touch" && (
        <TouchNoteCardOptionsDialog
          onSelectColor={onColorChange}
          onExportPng={handleExportPng}
          onClose={() => setContextMenu(null)}
        />
      )}
    </>
  )
})

/** Stable feed row: skips re-render when progressive chunks append sibling notes. */
const NotesFeedNoteCard = memo(function NotesFeedNoteCard({
  note,
  index,
  size,
  feedIndex,
  noteColorKey,
  animationKey,
  number,
  colorIndex,
  highlighted,
  selectionMode,
  editRequested,
  enterDelay,
  awaitingReveal,
  enableFocusNote,
  handlers,
}) {
  return (
    <NoteCard
      noteId={noteColorKey}
      feedIndex={feedIndex}
      onExpandInFeed={handlers.onExpandInFeed}
      onFocusNote={enableFocusNote ? () => handlers.onFocusNote(note, index) : undefined}
      onToggleSelect={() => handlers.onToggleSelect(note, index)}
      selectionMode={selectionMode}
      highlighted={highlighted}
      editRequested={editRequested}
      onEditRequestConsumed={handlers.onEditRequestConsumed}
      number={number}
      title={note.title}
      content={note.content}
      source={note.source}
      colorIndex={colorIndex}
      size={size}
      enterDelay={enterDelay}
      awaitingReveal={awaitingReveal}
      onEnterAnimationEnd={() => handlers.onEnterAnimationEnd(animationKey)}
      onColorChange={(nextColorIndex) => handlers.onColorChange(noteColorKey, nextColorIndex)}
      onViewConversation={() => handlers.onViewConversation(note)}
      onExportDestination={(destination) => handlers.onExportDestination(note, destination)}
      onAuthorizeExport={handlers.onAuthorizeExport}
      onRename={(nextValues) => handlers.onRename(note, index, nextValues)}
      onDelete={() => handlers.onDelete(note, index)}
    />
  )
})

const NOTION_RETURN_STORAGE_KEY = "prism-notion-return"
const GOOGLE_DOCS_RETURN_STORAGE_KEY = "prism-google-docs-return"

function NotionMark() {
  return (
    <svg viewBox="0 0 120 126" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
      <path
        d="M20.6 18.3c4 3.2 5.5 3 13 2.5l70.6-4.2c1.5 0 .3-1.5-.2-1.7L92.3 6.3c-2.2-1.7-5.2-3.7-10.9-3.2L13 6.3c-2.5.2-3 1.5-2 2.5l9.6 9.5Zm4.3 16.7v74.3c0 4 2 5.5 6.5 5.2l77.6-4.5c4.5-.2 5-3 5-6.2V35.5c0-3.2-1.2-5-4-4.7l-81 4.7c-3 .2-4 1.7-4 4.5Zm76 4c.5 2.2 0 4.5-2.2 4.7l-3.7.7v54.8c-3.2 1.7-6.2 2.7-8.7 2.7-4 0-5-1.2-8-5L53.8 62.4v37.3l7.7 1.7s0 4.5-6.2 4.5l-17.2 1c-.5-1 0-3.5 1.7-4l4.5-1.2V48.2l-6.2-.5c-.5-2.2.7-5.5 4.2-5.7l18.5-1.2 25.5 39V44.5l-6.5-.7c-.5-2.7 1.5-4.7 4-4.9l16.8-1Z"
        fill="currentColor"
      />
    </svg>
  )
}

function NotionExportModal({ exportContext, onClose }) {
  const [loading, setLoading] = useState(true)
  const [destinationsLoading, setDestinationsLoading] = useState(false)
  const [connected, setConnected] = useState(false)
  const [workspaceName, setWorkspaceName] = useState("")
  const [destinations, setDestinations] = useState([])
  const [selectedDestinationId, setSelectedDestinationId] = useState("")
  const [exportMode, setExportMode] = useState("database")
  const [hasSavedDatabase, setHasSavedDatabase] = useState(false)
  const [databaseName, setDatabaseName] = useState("Prism Notes")
  const [connecting, setConnecting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [successMessage, setSuccessMessage] = useState("")
  const [successNotionUrl, setSuccessNotionUrl] = useState("")
  const [err, setErr] = useState("")
  const [awaitingDestinationPick, setAwaitingDestinationPick] = useState(false)
  const notionPrefsRef = useRef({ pagesParentId: null, databaseParentPageId: null })

  useEffect(() => {
    const handleKey = (event) => { if (event.key === "Escape") onClose() }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose])

  async function runExport() {
    const needsDestination = exportMode === "pages" || !hasSavedDatabase
    const destination = destinations.find(item => item.id === selectedDestinationId)

    if (needsDestination && !destination) {
      setErr("Choose a Notion page.")
      setAwaitingDestinationPick(true)
      return false
    }

    if (exportMode === "database" && !hasSavedDatabase && !databaseName.trim()) {
      setErr("Name your Notion database.")
      return false
    }

    setExporting(true)
    setErr("")
    setSuccessMessage("")
    setSuccessNotionUrl("")
    if (destination) setSelectedDestinationId(destination.id)

    try {
      const result = await exportNotesToNotion({
        mode: exportMode,
        destinationId: needsDestination ? destination.id : null,
        destinationType: "page",
        databaseName,
        notes: exportContext.notes,
      })

      if (result.mode === "database" && (result.databaseCreated || result.databaseId)) {
        setHasSavedDatabase(true)
      }

      const exportedCount = result.exportedCount ?? 0
      const skippedCount = result.skippedCount ?? 0
      setSuccessNotionUrl(exportMode === "database" ? result.databaseUrl || "" : "")
      if (exportMode === "database") {
        if (exportedCount === 0 && skippedCount > 0) {
          setSuccessMessage(`All ${skippedCount} note${skippedCount === 1 ? "" : "s"} already exist in your Prism Notes database.`)
        } else {
          setSuccessMessage(
            `Exported ${exportedCount} note${exportedCount === 1 ? "" : "s"} to your Prism Notes database${
              skippedCount ? ` and skipped ${skippedCount} already exported note${skippedCount === 1 ? "" : "s"}` : ""
            }.`
          )
        }
      } else {
        setSuccessMessage(
          `Exported ${exportedCount} note${exportedCount === 1 ? "" : "s"} as Notion page${exportedCount === 1 ? "" : "s"}.`
        )
      }
      setAwaitingDestinationPick(false)
      return true
    } catch (error) {
      setErr(error.message)
      if (error.code === "notion_database_missing" || error.code === "notion_database_parent_required") {
        setHasSavedDatabase(false)
        setExportMode("database")
      }
      setAwaitingDestinationPick(true)
      return false
    } finally {
      setExporting(false)
    }
  }

  useEffect(() => {
    let cancelled = false

    async function loadNotionState() {
      setLoading(true)
      setDestinationsLoading(false)
      setErr("")
      setSuccessMessage("")
      setSuccessNotionUrl("")
      setAwaitingDestinationPick(false)
      setExportMode("database")
      setDestinations([])
      setSelectedDestinationId("")

      try {
        const status = await fetchNotionStatus()
        if (cancelled) return

        setConnected(Boolean(status.connected))
        setWorkspaceName(status.workspaceName || "")
        setHasSavedDatabase(Boolean(status.hasDatabase))
        notionPrefsRef.current = {
          pagesParentId: status.pagesParentId || null,
          databaseParentPageId: status.databaseParentPageId || null,
        }

        if (status.connected) {
          setAwaitingDestinationPick(true)
        }
      } catch (error) {
        if (!cancelled) setErr(error.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadNotionState()
    return () => { cancelled = true }
  }, [exportContext.conversation.id, exportContext.autoExportAfterConnect])

  useEffect(() => {
    if (!connected || loading) return
    if (exportMode !== "pages" && hasSavedDatabase) return
    if (destinations.length > 0 || destinationsLoading) return

    let cancelled = false

    async function loadDestinations() {
      setDestinationsLoading(true)
      setErr("")

      try {
        const destinationData = await fetchNotionDestinations()
        if (cancelled) return

        const items = (destinationData.destinations || []).filter(item => item.type === "page")
        setDestinations(items)

        if (items.length === 0) {
          setSelectedDestinationId("")
          setErr("No Notion pages found. Open a page in Notion, add your Prism integration under Connections, then try again.")
          return
        }

        const { pagesParentId, databaseParentPageId } = notionPrefsRef.current
        const preferredId = pagesParentId || databaseParentPageId || items[0].id
        const preferred = items.find(item => item.id === preferredId) || items[0]
        setSelectedDestinationId(preferred?.id || "")
      } catch (error) {
        if (!cancelled) setErr(error.message)
      } finally {
        if (!cancelled) setDestinationsLoading(false)
      }
    }

    loadDestinations()
    return () => { cancelled = true }
  }, [connected, loading, exportMode, hasSavedDatabase, destinations.length, destinationsLoading])

  async function handleConnect() {
    setConnecting(true)
    setErr("")
    try {
      sessionStorage.setItem(
        NOTION_RETURN_STORAGE_KEY,
        JSON.stringify({
          conversationId: exportContext.conversation.id,
          returnTo: exportContext.returnTo || null,
        })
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
    await runExport()
  }

  const noteCount = exportContext.notes.length
  const selectedDestination = destinations.find(item => item.id === selectedDestinationId)
  const showDestinationPicker = connected && !loading && !successMessage && (
    exportMode === "pages" || !hasSavedDatabase
  )
  const exportLead = connected
    ? exporting
      ? exportMode === "database"
        ? `Exporting ${noteCount} note${noteCount === 1 ? "" : "s"} to your Prism Notes database…`
        : `Exporting ${noteCount} note${noteCount === 1 ? "" : "s"} as Notion page${noteCount === 1 ? "" : "s"}…`
      : successMessage
        ? successMessage
        : exportMode === "database"
          ? hasSavedDatabase
            ? ""
            : `Create a searchable Prism Notes database in Notion, then add ${noteCount} note${noteCount === 1 ? "" : "s"} from "${exportContext.title}".`
          : `Export ${noteCount} note${noteCount === 1 ? "" : "s"} from "${exportContext.title}" as individual pages under a Notion page.`
    : "Connect your Notion account to export notes into your workspace."
  const exportButtonDisabled = exporting ||
    destinationsLoading ||
    (showDestinationPicker && !selectedDestinationId) ||
    (exportMode === "database" && !hasSavedDatabase && !databaseName.trim())

  return (
    <div className="modal-overlay notion-export-overlay" onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="notion-export-panel" role="dialog" aria-modal="true" aria-label="Export to Notion">
        <button className="notion-export-close" type="button" onClick={onClose} aria-label="Close">×</button>

        <p className="split-mode-dropdown-label notion-export-title">
          <span>Export to Notion</span>
          {connected && !loading && (
            <span
              className="notion-export-status-dot notion-export-title-dot"
              title={`Connected to ${workspaceName || "Notion"}`}
              aria-label={`Connected to ${workspaceName || "Notion"}`}
              role="img"
            />
          )}
        </p>

        <div className="notion-export-content">
          <p className="notion-export-lead" role={successMessage ? "status" : undefined}>
            {connected && !exporting && !successMessage && exportMode === "database" && hasSavedDatabase ? (
              <>
                {`Add ${noteCount} note${noteCount === 1 ? "" : "s"} from "${exportContext.title}".`}
                <br />
                Already exported notes are skipped.
              </>
            ) : (
              exportLead
            )}
          </p>

          {connected && !loading && !successMessage && (
            <div className="notion-export-mode-group" role="radiogroup" aria-label="Notion export mode">
              <button
                className={`notion-export-mode${exportMode === "pages" ? " notion-export-mode-active" : ""}`}
                type="button"
                role="radio"
                aria-checked={exportMode === "pages"}
                onClick={() => {
                  setExportMode("pages")
                  setErr("")
                }}
                disabled={exporting}
              >
                <span className="notion-export-mode-dot" aria-hidden="true" />
                <span>
                  <span className="notion-export-mode-title">Pages</span>
                  <span className="notion-export-mode-description">Quick, one page per note</span>
                </span>
              </button>
              <button
                className={`notion-export-mode${exportMode === "database" ? " notion-export-mode-active" : ""}`}
                type="button"
                role="radio"
                aria-checked={exportMode === "database"}
                onClick={() => {
                  setExportMode("database")
                  setErr("")
                }}
                disabled={exporting}
              >
                <span className="notion-export-mode-dot" aria-hidden="true" />
                <span>
                  <span className="notion-export-mode-title">Database</span>
                  <span className="notion-export-mode-description">Recommended — searchable, filterable</span>
                </span>
              </button>
            </div>
          )}

          {(loading || destinationsLoading || (exporting && !loading && !destinationsLoading)) && (
            <p className="notion-export-progress" role="status">
              <span className="spinner notion-export-spinner" aria-hidden="true" />
              {loading
                ? "Checking Notion connection…"
                : destinationsLoading
                  ? "Loading Notion pages…"
                  : exportMode === "database"
                    ? "Adding rows in Notion…"
                    : "Creating pages in Notion…"}
            </p>
          )}

          {showDestinationPicker && (
            <div className="notion-export-connected">
              <label className="split-mode-dropdown-label" htmlFor="notion-destination">
                {exportMode === "database" ? "Create inside" : "Parent page"}
              </label>
              <select
                id="notion-destination"
                className="notion-export-select"
                value={selectedDestinationId}
                onChange={(event) => setSelectedDestinationId(event.target.value)}
                disabled={exporting || destinationsLoading || destinations.length === 0}
              >
                {destinationsLoading && (
                  <option value="">Loading pages…</option>
                )}
                {!destinationsLoading && destinations.length === 0 && (
                  <option value="">No pages found</option>
                )}
                {destinations.map(destination => (
                  <option key={destination.id} value={destination.id}>
                    Page · {destination.title}
                  </option>
                ))}
              </select>

              {exportMode === "database" && !hasSavedDatabase && (
                <>
                  <label className="split-mode-dropdown-label" htmlFor="notion-database-name">
                    Database name
                  </label>
                  <input
                    id="notion-database-name"
                    className="notion-export-input"
                    type="text"
                    value={databaseName}
                    onChange={(event) => setDatabaseName(event.target.value)}
                    disabled={exporting}
                  />
                </>
              )}

              {selectedDestination && (
                <p className="notion-export-hint">
                  {exportMode === "database"
                    ? "Prism will create and remember one database for this workspace."
                    : "Each note will be created as a separate child page."}
                </p>
              )}
            </div>
          )}

          {err && (
            <p className="notion-export-banner notion-export-banner--error" role="alert">
              <svg className="notion-export-banner-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.3" />
                <path d="M8 5v3.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                <circle cx="8" cy="11" r="0.85" fill="currentColor" />
              </svg>
              <span>{err}</span>
            </p>
          )}
        </div>

        {successMessage && successNotionUrl && (
          <a
            className="notion-export-action"
            href={successNotionUrl}
            target="_blank"
            rel="noreferrer"
          >
            View in Notion
          </a>
        )}

        {!loading && !connected && (
          <button
            className="notion-export-action"
            type="button"
            onClick={handleConnect}
            disabled={connecting}
          >
            {connecting ? (
              <>
                <span className="spinner notion-export-spinner" aria-hidden="true" />
                Redirecting…
              </>
            ) : (
              <>
                <span className="notion-export-action-mark" aria-hidden="true">
                  <NotionMark />
                </span>
                Connect Notion
              </>
            )}
          </button>
        )}

        {!loading && connected && awaitingDestinationPick && !successMessage && !exporting && (
          <button
            className="notion-export-action"
            type="button"
            onClick={handleExport}
            disabled={exportButtonDisabled}
          >
            {exportMode === "database"
              ? hasSavedDatabase
                ? "Export to Database"
                : "Create Database & Export"
              : "Export as Pages"}
          </button>
        )}
      </div>
    </div>
  )
}

function GoogleDocsMark() {
  return (
    <img src={googleIcon} alt="" aria-hidden="true" />
  )
}

function ObsidianMark() {
  return <img src={obsidianIcon} alt="" aria-hidden="true" />
}

function LogseqMark() {
  return <img src={logseqIcon} alt="" aria-hidden="true" />
}

function ShareDestinationMark({ id }) {
  switch (id) {
    case "notion":
      return (
        <span className="share-option-mark" aria-hidden="true">
          <NotionMark />
        </span>
      )
    case "obsidian":
      return (
        <span className="share-option-mark" aria-hidden="true">
          <ObsidianMark />
        </span>
      )
    case "google-docs":
      return (
        <span className="share-option-mark" aria-hidden="true">
          <GoogleDocsMark />
        </span>
      )
    case "logseq":
      return (
        <span className="share-option-mark" aria-hidden="true">
          <LogseqMark />
        </span>
      )
    case "png":
      return (
        <span className="share-option-mark share-option-mark-mono" aria-hidden="true">
          <img src={picIcon} alt="" aria-hidden="true" />
        </span>
      )
    case "markdown":
      return (
        <span className="share-option-mark share-option-mark-mono" aria-hidden="true">
          <img src={txtIcon} alt="" aria-hidden="true" />
        </span>
      )
    default:
      return null
  }
}

function ShareOptionContent({ id, label, showArrow = true }) {
  return (
    <>
      <span className="share-option-main">
        <ShareDestinationMark id={id} />
        <span className="share-option-label">{label}</span>
      </span>
      {showArrow ? (
        <img className="share-option-arrow-icon" src={arrowIcon} alt="" aria-hidden="true" />
      ) : null}
    </>
  )
}

function ObsidianExportModal({ exportContext, onClose }) {
  const [exporting, setExporting] = useState(false)
  const [successMessage, setSuccessMessage] = useState("")
  const [err, setErr] = useState("")

  useEffect(() => {
    const handleKey = (event) => { if (event.key === "Escape") onClose() }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose])

  async function runExport() {
    setExporting(true)
    setErr("")
    setSuccessMessage("")

    try {
      const result = await downloadObsidianExport(exportContext.notes, {
        zipBasename: sanitizeShareFilename(exportContext.title || "prism-obsidian-export"),
      })
      setSuccessMessage(
        result.usedZip
          ? `Downloaded ${result.fileCount} notes as a zip file.`
          : "Downloaded your note as a markdown file."
      )
      return true
    } catch (error) {
      setErr(error.message)
      return false
    } finally {
      setExporting(false)
    }
  }

  const noteCount = exportContext.notes.length
  const exportLead = exporting
    ? `Preparing ${noteCount} note${noteCount === 1 ? "" : "s"} for Obsidian…`
    : successMessage
      ? successMessage
      : `Export ${noteCount} note${noteCount === 1 ? "" : "s"} from "${exportContext.title}" as Obsidian markdown.`

  return (
    <div className="modal-overlay notion-export-overlay" onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="notion-export-panel" role="dialog" aria-modal="true" aria-label="Export to Obsidian">
        <button className="notion-export-close" type="button" onClick={onClose} aria-label="Close">×</button>

        <p className="split-mode-dropdown-label notion-export-title">
          <span>Export to Obsidian</span>
        </p>

        <div className="notion-export-content">
          <p className="notion-export-lead" role={successMessage ? "status" : undefined}>
            {exportLead}
          </p>

          {exporting && (
            <p className="notion-export-progress" role="status">
              <span className="spinner notion-export-spinner" aria-hidden="true" />
              Building markdown files…
            </p>
          )}

          <p className="notion-export-hint">
            {successMessage
              ? "Unzip the download if needed, then drag the Prism folder into your Obsidian vault."
              : noteCount > 1
                ? "Notes are grouped into cluster folders inside a Prism folder. After exporting, unzip the download and drag the Prism folder into your Obsidian vault."
                : "Your note will download as a single markdown file with YAML frontmatter. Add it to your Obsidian vault to start using it."}
          </p>

          {err && (
            <p className="notion-export-banner notion-export-banner--error" role="alert">
              <svg className="notion-export-banner-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.3" />
                <path d="M8 5v3.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                <circle cx="8" cy="11" r="0.85" fill="currentColor" />
              </svg>
              <span>{err}</span>
            </p>
          )}
        </div>

        {!exporting && !successMessage && (
          <button
            className="notion-export-action"
            type="button"
            onClick={runExport}
          >
            Export
          </button>
        )}
      </div>
    </div>
  )
}

function LogseqExportModal({ exportContext, onClose }) {
  const [exporting, setExporting] = useState(false)
  const [successMessage, setSuccessMessage] = useState("")
  const [err, setErr] = useState("")

  useEffect(() => {
    const handleKey = (event) => { if (event.key === "Escape") onClose() }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose])

  async function runExport() {
    setExporting(true)
    setErr("")
    setSuccessMessage("")

    try {
      const result = await downloadLogseqExport(exportContext.notes, {
        zipBasename: sanitizeShareFilename(exportContext.title || "prism-logseq-export"),
        clusterName: exportContext.clusterName,
      })
      setSuccessMessage(`Downloaded ${result.fileCount} page${result.fileCount === 1 ? "" : "s"} as a zip file.`)
      return true
    } catch (error) {
      setErr(error.message)
      return false
    } finally {
      setExporting(false)
    }
  }

  const noteCount = exportContext.notes.length
  const exportLead = exporting
    ? `Preparing ${noteCount} note${noteCount === 1 ? "" : "s"} for Logseq…`
    : successMessage
      ? successMessage
      : `Export ${noteCount} note${noteCount === 1 ? "" : "s"} from "${exportContext.title}" as Logseq pages.`

  return (
    <div className="modal-overlay notion-export-overlay" onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="notion-export-panel" role="dialog" aria-modal="true" aria-label="Export to Logseq">
        <button className="notion-export-close" type="button" onClick={onClose} aria-label="Close">×</button>

        <p className="split-mode-dropdown-label notion-export-title">
          <span>Export to Logseq</span>
        </p>

        <div className="notion-export-content">
          <p className="notion-export-lead" role={successMessage ? "status" : undefined}>
            {exportLead}
          </p>

          {exporting && (
            <p className="notion-export-progress" role="status">
              <span className="spinner notion-export-spinner" aria-hidden="true" />
              Building Logseq pages…
            </p>
          )}

          <p className="notion-export-hint">
            {successMessage
              ? "Unzip the download, then copy the pages folder contents into your Logseq graph's pages folder."
              : exportContext.clusterName
                ? `Notes export as flat markdown pages with Logseq properties. A cluster index page for "${exportContext.clusterName}" is included. Unzip and copy the pages folder into your Logseq graph.`
                : "Notes export as flat markdown pages with Logseq properties inside a pages folder. Unzip the download and copy those files into your Logseq graph's pages folder."}
          </p>

          {err && (
            <p className="notion-export-banner notion-export-banner--error" role="alert">
              <svg className="notion-export-banner-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.3" />
                <path d="M8 5v3.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                <circle cx="8" cy="11" r="0.85" fill="currentColor" />
              </svg>
              <span>{err}</span>
            </p>
          )}
        </div>

        {!exporting && !successMessage && (
          <button
            className="notion-export-action"
            type="button"
            onClick={runExport}
          >
            Export
          </button>
        )}
      </div>
    </div>
  )
}

function GoogleDocsExportModal({ exportContext, onClose }) {
  const [loading, setLoading] = useState(true)
  const [connected, setConnected] = useState(false)
  const [hasDocument, setHasDocument] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [successMessage, setSuccessMessage] = useState("")
  const [successDocumentUrl, setSuccessDocumentUrl] = useState("")
  const [err, setErr] = useState("")
  const autoExportStartedRef = useRef(false)

  useEffect(() => {
    const handleKey = (event) => { if (event.key === "Escape") onClose() }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose])

  useEffect(() => {
    let cancelled = false

    async function loadGoogleDocsState() {
      setLoading(true)
      setErr("")
      setSuccessMessage("")
      setSuccessDocumentUrl("")

      try {
        const status = await fetchGoogleDocsStatus()
        if (cancelled) return

        setConnected(Boolean(status.connected))
        setHasDocument(Boolean(status.hasDocument))
        setSuccessDocumentUrl(status.documentUrl || "")
      } catch (error) {
        if (!cancelled) setErr(error.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadGoogleDocsState()
    return () => { cancelled = true }
  }, [exportContext.conversation.id, exportContext.autoExportAfterConnect])

  async function runExport() {
    setExporting(true)
    setErr("")
    setSuccessMessage("")

    try {
      const result = await exportNotesToGoogleDocs({
        notes: exportContext.notes,
      })
      const exportedCount = result.exportedCount ?? 0
      const skippedCount = result.skippedCount ?? 0
      setHasDocument(Boolean(result.documentId))
      setSuccessDocumentUrl(result.documentUrl || "")

      if (exportedCount === 0 && skippedCount > 0) {
        setSuccessMessage(`All ${skippedCount} note${skippedCount === 1 ? "" : "s"} already exist in your Prism Notes Google Doc.`)
      } else {
        setSuccessMessage(
          `Exported ${exportedCount} note${exportedCount === 1 ? "" : "s"} to your Prism Notes Google Doc${
            skippedCount ? ` and skipped ${skippedCount} already exported note${skippedCount === 1 ? "" : "s"}` : ""
          }.`
        )
      }

      return true
    } catch (error) {
      setErr(error.message)
      return false
    } finally {
      setExporting(false)
    }
  }

  useEffect(() => {
    if (!exportContext.autoExportAfterConnect || loading || !connected || exporting || successMessage || autoExportStartedRef.current) return
    autoExportStartedRef.current = true
    runExport()
  }, [connected, exportContext.autoExportAfterConnect, exporting, loading, successMessage])

  async function handleConnect() {
    setConnecting(true)
    setErr("")
    try {
      sessionStorage.setItem(
        GOOGLE_DOCS_RETURN_STORAGE_KEY,
        JSON.stringify({
          conversationId: exportContext.conversation.id,
          returnTo: exportContext.returnTo || null,
        })
      )
      const { url } = await startGoogleDocsOAuth()
      if (!url) {
        throw new Error('Google did not return an authorization URL.')
      }
      window.location.assign(url)
    } catch (error) {
      setErr(error.message)
      setConnecting(false)
    }
  }

  const noteCount = exportContext.notes.length
  const exportLead = connected
    ? exporting
      ? `Exporting ${noteCount} note${noteCount === 1 ? "" : "s"} to Google Docs…`
      : successMessage
        ? successMessage
        : hasDocument
          ? ""
          : `Create a Prism Notes document in Google Docs, then add ${noteCount} note${noteCount === 1 ? "" : "s"} from "${exportContext.title}".`
    : "Connect your Google account to export notes into a Prism-created Google Doc."

  return (
    <div className="modal-overlay notion-export-overlay" onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="notion-export-panel" role="dialog" aria-modal="true" aria-label="Export to Google Docs">
        <button className="notion-export-close" type="button" onClick={onClose} aria-label="Close">×</button>

        <p className="split-mode-dropdown-label notion-export-title">
          <span>Export to Google Docs</span>
          {connected && !loading && (
            <span
              className="notion-export-status-dot notion-export-title-dot"
              title="Connected to Google Docs"
              aria-label="Connected to Google Docs"
              role="img"
            />
          )}
        </p>

        <div className="notion-export-content">
          <p className="notion-export-lead" role={successMessage ? "status" : undefined}>
            {connected && !exporting && !successMessage && hasDocument ? (
              <>
                {`Add ${noteCount} note${noteCount === 1 ? "" : "s"} from "${exportContext.title}".`}
                <br />
                Already exported notes are skipped.
              </>
            ) : (
              exportLead
            )}
          </p>

          {(loading || (exporting && !loading)) && (
            <p className="notion-export-progress" role="status">
              <span className="spinner notion-export-spinner" aria-hidden="true" />
              {loading ? "Checking Google Docs connection…" : "Adding notes to Google Docs…"}
            </p>
          )}

          {connected && !loading && !successMessage && (
            <p className="notion-export-hint">
              Prism only requests the Google Drive file scope, so it can access documents it creates for you, not your whole Drive.
            </p>
          )}

          {err && (
            <p className="notion-export-banner notion-export-banner--error" role="alert">
              <svg className="notion-export-banner-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.3" />
                <path d="M8 5v3.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                <circle cx="8" cy="11" r="0.85" fill="currentColor" />
              </svg>
              <span>{err}</span>
            </p>
          )}
        </div>

        {successMessage && successDocumentUrl && (
          <a
            className="notion-export-action"
            href={successDocumentUrl}
            target="_blank"
            rel="noreferrer"
          >
            Open in Google Docs
          </a>
        )}

        {!loading && !connected && (
          <button
            className="notion-export-action"
            type="button"
            onClick={handleConnect}
            disabled={connecting}
          >
            {connecting ? (
              <>
                <span className="spinner notion-export-spinner" aria-hidden="true" />
                Redirecting…
              </>
            ) : (
              <>
                <span className="notion-export-action-mark" aria-hidden="true">
                  <GoogleDocsMark />
                </span>
                Connect Google
              </>
            )}
          </button>
        )}

        {!loading && connected && !successMessage && !exporting && (
          <button
            className="notion-export-action"
            type="button"
            onClick={runExport}
          >
            {hasDocument ? "Export to Google Doc" : "Create Google Doc & Export"}
          </button>
        )}
      </div>
    </div>
  )
}

function HistoryDeleteConfirmModal({
  itemType,
  mode,
  itemTitle,
  confirming = false,
  onConfirm,
  onCancel,
}) {
  const ref = useRef(null)
  const isPermanent = mode === "permanent"
  const itemLabel = itemType === "cluster"
    ? "cluster"
    : itemType === "notes"
      ? "notes"
      : itemType === "note"
        ? "note"
        : "chat"
  const modalTitle = itemType === "notes"
    ? "Delete notes"
    : itemType === "note"
    ? "Delete note"
    : isPermanent
      ? `Delete ${itemLabel} permanently`
      : `Delete ${itemLabel}`

  useEffect(() => {
    function handleKey(event) {
      if (event.key === "Escape" && !confirming) onCancel()
    }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [confirming, onCancel])

  return (
    <div
      className="modal-overlay modal-overlay-front"
      onClick={(event) => {
        if (event.target === event.currentTarget && !confirming) onCancel()
      }}
    >
      <div className="modal history-delete-modal" ref={ref}>
        <div className="modal-header">
          <span className="modal-title">{modalTitle}</span>
          <button className="modal-close" type="button" onClick={onCancel} disabled={confirming} aria-label="Close">
            ×
          </button>
        </div>
        <div className="modal-body history-delete-body">
          <p className="history-delete-message">
            {itemType === "notes" ? (
              <>
                Permanently delete <span className="history-delete-item-title">{itemTitle}</span>? This cannot be undone.
              </>
            ) : itemType === "note" ? (
              <>
                Permanently delete note <span className="history-delete-item-title">{itemTitle}</span>? This cannot be undone.
              </>
            ) : isPermanent ? (
              <>
                Permanently delete <span className="history-delete-item-title">{itemTitle}</span>? This cannot be undone.
              </>
            ) : (
              <>
                Move <span className="history-delete-item-title">{itemTitle}</span> to Deleted? It will be permanently removed after 10 days.
              </>
            )}
          </p>
        </div>
        <div className="modal-footer notion-export-footer">
          <button
            className="btn-danger"
            type="button"
            onClick={onConfirm}
            disabled={confirming}
          >
            {confirming ? "Deleting…" : isPermanent ? "Delete permanently" : "Move to Deleted"}
          </button>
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

function NoteBatchMeta({ note, compact = false, countLabel = null, showBatchDetails = true }) {
  const hasTimestamp = showBatchDetails && Boolean(note.createdAt)
  const hasDetailLevel = showBatchDetails && note.detailLevel != null
  const splitModeLabel = showBatchDetails ? getSplitModeLabel(note.splitMode) : null

  if (!countLabel && !hasTimestamp && !hasDetailLevel && !splitModeLabel) return null

  return (
    <div className="note-batch-meta">
      {countLabel && (
        <span className={compact ? "note-batch-count" : "notes-count"}>{countLabel}</span>
      )}
      {hasTimestamp && <span className="note-batch-timestamp">{formatHistoryTimestamp(note.createdAt)}</span>}
      {(hasDetailLevel || splitModeLabel) && (
        <div className="note-batch-split-settings">
          {hasDetailLevel && <DetailSlider value={note.detailLevel} readOnly compact={compact} />}
          {splitModeLabel && <span className="note-batch-split-mode">{splitModeLabel}</span>}
        </div>
      )}
    </div>
  )
}

const DEFAULT_HISTORY_SORT = "newest"

const DEFAULT_CLUSTER_SORT = "newest"
const CLUSTER_SORT_STORAGE_KEY = "prism-cluster-sort"
const CLUSTER_VIEWS_STORAGE_KEY = "prism-cluster-views"
const SEARCH_SESSIONS_STORAGE_KEY = "prism-search-sessions"
const SEARCH_SESSIONS_LIMIT = 10
const SEARCH_SESSION_NOTE_CONTENT_LIMIT = 3000
const SEARCH_SESSION_NOTE_SOURCE_LIMIT = 1200

function openPlanLimitModal(setPlanLimitModal, {
  limitKey = null,
  message = "",
  limits = null,
  showComingSoon = true,
} = {}) {
  setPlanLimitModal({ limitKey, message, limits, showComingSoon })
}

function applyPlanLimitError(error, { setPlanLimitModal, setPlanUsage } = {}) {
  if (!isPlanLimitError(error)) return false

  if (error.planUsage) {
    applyPlanUsageUpdate(setPlanUsage, error.planUsage)
  }

  openPlanLimitModal(setPlanLimitModal, {
    limitKey: error.limitKey ?? null,
    message: error.message,
    limits: error.planUsage?.limits ?? null,
  })
  return true
}

function getGuestImportLimits() {
  return {
    maxCharsPerImport: getPlanLimit(DEFAULT_PLAN_ID, 'maxCharsPerImport'),
  }
}

function getImportCharLimit(user, planUsage) {
  if (!user) {
    return getPlanLimit(DEFAULT_PLAN_ID, 'maxCharsPerImport')
  }

  // Authenticated: null means unlimited (admin / paid). Don't fall back to Free's cap.
  if (planUsage?.limits && Object.prototype.hasOwnProperty.call(planUsage.limits, 'maxCharsPerImport')) {
    return planUsage.limits.maxCharsPerImport ?? null
  }

  if (planUsage?.role === 'admin') return null

  // Usage not loaded yet — skip client-side char blocking; server still enforces.
  return null
}

function getImportLimitBlockReason(user, planUsage, charCount) {
  if (user && planUsage && !planUsage.guest && planUsage.usage?.imports?.limitReached) {
    return 'importsPerMonth'
  }

  const maxChars = getImportCharLimit(user, planUsage)
  if (maxChars !== null && maxChars !== undefined && charCount > maxChars) {
    return 'maxCharsPerImport'
  }

  return null
}

function canStartAuthenticatedSearch(planUsage) {
  if (!planUsage || planUsage.guest) return true
  return !planUsage.usage?.searches?.limitReached
}

const CLUSTER_SORT_OPTIONS = [
  { id: "newest", label: "Newest" },
  { id: "most-notes", label: "Most notes" },
  { id: "most-chats", label: "Most chats" },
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

function truncateSearchSessionText(text, maxLength) {
  const normalized = String(text || "").trim()
  if (normalized.length <= maxLength) return normalized
  return `${normalized.slice(0, maxLength).trim()}…`
}

function compactSearchResultForStorage(result) {
  return {
    answer: typeof result?.answer === "string" ? result.answer : "",
    relevantNotes: Array.isArray(result?.relevantNotes)
      ? result.relevantNotes.map(note => ({
          ...note,
          content: truncateSearchSessionText(note.content, SEARCH_SESSION_NOTE_CONTENT_LIMIT),
          source: truncateSearchSessionText(note.source, SEARCH_SESSION_NOTE_SOURCE_LIMIT),
        }))
      : [],
  }
}

function normalizeSearchSession(session) {
  if (!session || typeof session !== "object") return null
  const query = typeof session.query === "string" ? session.query.trim() : ""
  if (!query) return null
  const result = session.result && typeof session.result === "object" ? session.result : null
  if (!result) return null

  return {
    id: typeof session.id === "string" ? session.id : `${Date.now()}-${query}`,
    query,
    result,
    createdAt: session.createdAt || new Date().toISOString(),
    isExpanded: false,
  }
}

function readStoredSearchSessions() {
  if (typeof localStorage === "undefined") return []

  try {
    const saved = localStorage.getItem(SEARCH_SESSIONS_STORAGE_KEY)
    const parsed = saved ? JSON.parse(saved) : []
    if (!Array.isArray(parsed)) return []
    return parsed
      .map(normalizeSearchSession)
      .filter(Boolean)
      .slice(0, SEARCH_SESSIONS_LIMIT)
  } catch {
    return []
  }
}

function writeStoredSearchSessions(sessions) {
  if (typeof localStorage === "undefined") return
  const persisted = sessions
    .slice(0, SEARCH_SESSIONS_LIMIT)
    .map(({ isExpanded, ...session }) => session)
  localStorage.setItem(
    SEARCH_SESSIONS_STORAGE_KEY,
    JSON.stringify(persisted)
  )
}

function upsertSearchSession(sessions, query, result) {
  const normalizedQuery = query.trim()
  const nextSession = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    query: normalizedQuery,
    result: compactSearchResultForStorage(result),
    createdAt: new Date().toISOString(),
    isExpanded: true,
  }

  const updated = [
    nextSession,
    ...sessions
      .filter(session => session.query.trim().toLowerCase() !== normalizedQuery.toLowerCase())
      .map(session => ({ ...session, isExpanded: false })),
  ].slice(0, SEARCH_SESSIONS_LIMIT)

  return { updated, newSessionId: nextSession.id }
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
    default:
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
  { id: "platform", label: "By platform" },
  { id: "color", label: "By colour" },
]

const PLATFORM_LABELS = {
  claude: "Claude",
  chatgpt: "ChatGPT",
  grok: "Grok",
  perplexity: "Perplexity",
  kimi: "Kimi",
  gemini: "Gemini",
  meta: "Meta AI",
  deepseek: "DeepSeek",
  other: "Others",
}

const PLATFORM_ORDER = [
  "claude",
  "chatgpt",
  "grok",
  "perplexity",
  "kimi",
  "gemini",
  "meta",
  "deepseek",
  "other",
]

function platformFromSpeakerLabel(label) {
  const normalized = String(label || "").trim()
  if (/^claude$/i.test(normalized)) return "claude"
  if (/^chatgpt$/i.test(normalized)) return "chatgpt"
  if (/^gemini$/i.test(normalized)) return "gemini"
  if (/^meta ai$/i.test(normalized)) return "meta"
  if (/^perplexity$/i.test(normalized)) return "perplexity"
  if (/^grok$/i.test(normalized)) return "grok"
  if (/^deepseek$/i.test(normalized)) return "deepseek"
  if (/^kimi(?: ai)?$/i.test(normalized)) return "kimi"
  return null
}

function platformFromTranscriptText(text) {
  const sample = String(text || "").trim().slice(0, 4000)
  if (!sample) return null

  if (/Claude responded:/m.test(sample)) return "claude"

  const normalized = normalizeConversationSpeakerBoundaries(sample)
  const speakerMatches = normalized.matchAll(
    new RegExp(`(?:^|\\n)(${CONVERSATION_SPEAKER_PATTERN})\\s*:`, "gm")
  )
  for (const match of speakerMatches) {
    const platform = platformFromSpeakerLabel(match[1])
    if (platform) return platform
  }

  const urls = sample.match(/https?:\/\/[^\s<>"')\]]+/gi) || []
  for (const url of urls) {
    const platform = platformFromUrl(url)
    if (platform) return platform
  }

  return null
}

function collectConversationPlatforms(conversation) {
  const platforms = []
  const seen = new Set()

  function addPlatform(platform) {
    if (!platform || platform === "other" || seen.has(platform)) return
    seen.add(platform)
    platforms.push(platform)
  }

  const attachments = parseConversationSourceAttachments(conversation.source_url, {
    sourceType: conversation.source_type,
  })

  for (const attachment of attachments) {
    if (attachment.type === "link" && attachment.url) {
      addPlatform(platformFromUrl(attachment.url))
    }
    if (attachment.type === "link" && attachment.transcript) {
      addPlatform(platformFromTranscriptText(attachment.transcript))
    }
    if (attachment.type === "text" && attachment.text) {
      addPlatform(platformFromTranscriptText(attachment.text))
    }
    if (attachment.type === "file" && attachment.transcript) {
      addPlatform(platformFromTranscriptText(attachment.transcript))
    }
  }

  if (conversation.transcript) {
    addPlatform(platformFromTranscriptText(conversation.transcript))
  }

  return platforms
}

function getConversationPlatform(conversation) {
  const platforms = collectConversationPlatforms(conversation)
  if (platforms.length === 0) return "other"

  return platforms.sort((a, b) => {
    const aIndex = PLATFORM_ORDER.indexOf(a)
    const bIndex = PLATFORM_ORDER.indexOf(b)
    const safeA = aIndex === -1 ? PLATFORM_ORDER.length - 1 : aIndex
    const safeB = bIndex === -1 ? PLATFORM_ORDER.length - 1 : bIndex
    return safeA - safeB
  })[0]
}

function matchesColorSortFilter(labelColor, targetColor) {
  if (targetColor === "none") return !conversationHasLabel(labelColor)
  return labelColor === targetColor
}

function sortConversations(conversations, sortMode) {
  const items = [...conversations]

  if (typeof sortMode === "string" && sortMode.startsWith("color:")) {
    const targetColor = sortMode.slice(6)
    return items.sort((a, b) => {
      const aMatches = matchesColorSortFilter(a.label_color, targetColor)
      const bMatches = matchesColorSortFilter(b.label_color, targetColor)
      if (aMatches !== bMatches) return aMatches ? -1 : 1
      return new Date(b.created_at) - new Date(a.created_at)
    })
  }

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
  const grouped = new Map()

  for (const conversation of sorted) {
    const platform = getConversationPlatform(conversation)
    if (!grouped.has(platform)) grouped.set(platform, [])
    grouped.get(platform).push(conversation)
  }

  for (const platform of PLATFORM_ORDER) {
    const platformConversations = grouped.get(platform)
    if (!platformConversations?.length) continue

    entries.push({
      type: "divider",
      platform,
      label: PLATFORM_LABELS[platform] || "Others",
    })
    for (const conversation of platformConversations) {
      entries.push({ type: "item", conversation })
    }
  }

  return entries
}

function normalizeHistorySidebarSearchQuery(query) {
  return String(query ?? "").trim().toLowerCase()
}

function conversationMatchesHistorySidebarSearch(conversation, query) {
  if (!query) return true
  return String(conversation?.title ?? "").toLowerCase().includes(query)
}

function clusterMatchesHistorySidebarSearch(cluster, query) {
  if (!query) return true
  if (String(cluster?.title ?? "").toLowerCase().includes(query)) return true
  return (cluster?.notes ?? []).some(note => {
    const haystack = [
      note.title,
      note.content,
      note.conversationTitle,
    ].filter(Boolean).join(" ").toLowerCase()
    return haystack.includes(query)
  })
}

function filterHistoryListEntries(entries, query) {
  if (!query) return entries
  return entries.filter(entry =>
    entry.type === "item" && conversationMatchesHistorySidebarSearch(entry.conversation, query)
  )
}

function splitTextBySearchHighlight(text, query) {
  const source = String(text ?? "")
  const normalizedQuery = normalizeHistorySidebarSearchQuery(query)
  if (!normalizedQuery) return [{ text: source, match: false }]

  const lowerSource = source.toLowerCase()
  const parts = []
  let startIndex = 0

  while (startIndex < source.length) {
    const matchIndex = lowerSource.indexOf(normalizedQuery, startIndex)
    if (matchIndex === -1) {
      parts.push({ text: source.slice(startIndex), match: false })
      break
    }

    if (matchIndex > startIndex) {
      parts.push({ text: source.slice(startIndex, matchIndex), match: false })
    }

    parts.push({
      text: source.slice(matchIndex, matchIndex + normalizedQuery.length),
      match: true,
    })
    startIndex = matchIndex + normalizedQuery.length
  }

  if (parts.length === 0) parts.push({ text: source, match: false })
  return parts
}

function HistorySidebarSearchHighlight({ text, query, className, as: Component = "span" }) {
  const parts = useMemo(
    () => splitTextBySearchHighlight(text, query),
    [text, query]
  )
  const hasQuery = normalizeHistorySidebarSearchQuery(query).length > 0

  if (!hasQuery) {
    return <Component className={className}>{text}</Component>
  }

  return (
    <Component className={className}>
      {parts.map((part, index) => (
        <span
          key={`${index}-${part.text}`}
          className={part.match ? "history-sidebar-search-match" : "history-sidebar-search-dim"}
        >
          {part.text}
        </span>
      ))}
    </Component>
  )
}

function buildConversationViewState(conversation) {
  const cards = [...(conversation.cards ?? [])].sort((a, b) => {
    if (a.position !== b.position) return a.position - b.position
    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  })
  const restoredNotes = cards.map(card => ({
    id: card.id,
    title: card.title,
    content: card.content,
    source: card.source,
    createdAt: card.created_at,
    detailLevel: card.detail_level ?? null,
    splitMode: card.split_mode ?? null,
  }))
  const restoredAttachments = parseConversationSourceAttachments(conversation.source_url, {
    sourceType: conversation.source_type,
  })
  const hasStoredTextAttachments = restoredAttachments.some(item => item.type === "text")

  return {
    id: conversation.id,
    transcript: conversation.transcript,
    pasteInputSeed: conversation.source_type === "url" || hasStoredTextAttachments
      ? ""
      : conversation.transcript,
    notes: restoredNotes,
    noteColors: readStoredNoteColors(conversation.id),
  }
}

const HISTORY_PANEL_DEFAULT_WIDTH = 270
const HISTORY_PANEL_MIN_WIDTH = 160
const HISTORY_PANEL_MAX_WIDTH = 360
const HISTORY_PANEL_COLLAPSED_WIDTH = 52
const HISTORY_PANEL_WIDTH_KEY = "prism-history-panel-width"
const HISTORY_PANEL_RESIZED_KEY = "prism-history-panel-user-resized"

function clampHistoryPanelWidth(width) {
  return Math.min(HISTORY_PANEL_MAX_WIDTH, Math.max(HISTORY_PANEL_MIN_WIDTH, width))
}

function readStoredHistoryPanelWidth() {
  if (typeof localStorage === "undefined") return HISTORY_PANEL_DEFAULT_WIDTH

  const hasUserResized = localStorage.getItem(HISTORY_PANEL_RESIZED_KEY) === "1"
  if (!hasUserResized) return HISTORY_PANEL_DEFAULT_WIDTH

  const saved = localStorage.getItem(HISTORY_PANEL_WIDTH_KEY)
  if (!saved) return HISTORY_PANEL_DEFAULT_WIDTH

  const parsed = Number(saved)
  if (Number.isNaN(parsed)) return HISTORY_PANEL_DEFAULT_WIDTH

  return clampHistoryPanelWidth(parsed)
}

function persistHistoryPanelWidth(width) {
  if (typeof localStorage === "undefined") return
  localStorage.setItem(HISTORY_PANEL_WIDTH_KEY, String(width))
  localStorage.setItem(HISTORY_PANEL_RESIZED_KEY, "1")
}

const SHARE_DESTINATIONS = [
  { id: "notion", label: "Notion" },
  { id: "obsidian", label: "Obsidian" },
  { id: "google-docs", label: "Google Docs" },
  { id: "logseq", label: "Logseq" },
  { id: "markdown", label: "Text file" },
]

const NOTE_CARD_EXPORT_DESTINATIONS = [
  { id: "notion", label: "Notion" },
  { id: "obsidian", label: "Obsidian" },
  { id: "google-docs", label: "Google Docs" },
  { id: "logseq", label: "Logseq" },
  { id: "png", label: "Png" },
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

function buildShareNotesText(title, notes) {
  const body = notes.map(note => `${note.title}\n\n${note.content}`).join("\n\n---\n\n")
  return `${title}\n\n${body}`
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
  const textFilename = `${sanitizeShareFilename(title)}.txt`

  switch (destination) {
    case "google-docs":
      await navigator.clipboard.writeText(buildGoogleDocsShareText(title, notes))
      return
    case "obsidian":
      downloadShareFile(`${sanitizeShareFilename(title)}.md`, buildObsidianShareMarkdown(title, notes, createdAt))
      return
    case "logseq":
      downloadShareFile(`${sanitizeShareFilename(title)}.md`, buildLogseqShareMarkdown(title, notes, createdAt))
      return
    case "markdown":
      downloadShareFile(textFilename, buildShareNotesText(title, notes), "text/plain")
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
      return "Text file downloaded"
    default:
      return "Shared"
  }
}

function ShareIcon() {
  return (
    <img className="share-icon-image" src={shareIcon} alt="" aria-hidden="true" />
  )
}

function SortIcon() {
  return (
    <img className="sort-icon-image" src={sortIcon} alt="" aria-hidden="true" />
  )
}

function ThreeDotsIcon() {
  return (
    <img className="history-item-menu-icon" src={threeDotsIcon} alt="" aria-hidden="true" />
  )
}

function SidebarIcon({ expand = false }) {
  return (
    <img
      className={`history-arrow-button-icon${expand ? " history-arrow-button-icon-expand" : ""}`}
      src={sidebarIcon}
      alt=""
      aria-hidden="true"
    />
  )
}

function NavMenuIcon() {
  return (
    <svg className="nav-menu-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M5 7h14M5 12h14M5 17h14" />
    </svg>
  )
}

function HistorySearchIcon() {
  return (
    <img className="history-search-button-icon" src={searchIcon} alt="" aria-hidden="true" />
  )
}

function HistoryThemeToggleButton({ theme, onThemeChange, className = "", iconClassName = "history-theme-button-icon" }) {
  const isLight = theme === "light"
  return (
    <button
      type="button"
      className={`history-theme-button${className ? ` ${className}` : " history-arrow-button"}`}
      onClick={() => onThemeChange(isLight ? "dark" : "light")}
      aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
      title={isLight ? "Switch to dark mode" : "Switch to light mode"}
    >
      <img
        className={iconClassName}
        src={isLight ? moonIcon : sunIcon}
        alt=""
        aria-hidden="true"
      />
    </button>
  )
}

function HistorySettingsIcon() {
  return (
    <img className="history-panel-account-settings-icon" src={settingsIcon} alt="" aria-hidden="true" />
  )
}

function CollapsedRailIcon({ src, className = "" }) {
  return (
    <img
      className={`history-panel-collapsed-icon${className ? ` ${className}` : ""}`}
      src={src}
      alt=""
      aria-hidden="true"
    />
  )
}

function HistoryPanelCollapsedRail({
  user,
  profile,
  activeTab,
  setActiveTab,
  onToggleCollapsed,
  onNewChat,
  onRefreshClusters,
  clustersRefreshing,
  onOpenSidebarSearch,
  onOpenAccount,
  conversations,
  starredConversations,
  starredClusters,
  recentChats,
  onSelectConversation,
  onSelectCluster,
  onToggleClusterExpanded,
}) {
  const displayName = historyDisplayName(user, profile)
  const initial = displayName.charAt(0).toUpperCase()
  const [starredOpen, setStarredOpen] = useState(false)
  const [starredTab, setStarredTab] = useState("chats")
  const [recentChatsOpen, setRecentChatsOpen] = useState(false)
  const starButtonRef = useRef(null)
  const recentChatsButtonRef = useRef(null)

  function handleAdd() {
    if (activeTab === "chats") {
      onNewChat()
      return
    }
    void onRefreshClusters()
  }

  function handleStarredChatSelect(conversation) {
    onSelectConversation(conversation.id)
    setStarredOpen(false)
  }

  function handleStarredClusterSelect(cluster) {
    setActiveTab("clusters")
    onToggleClusterExpanded(cluster.id)
    setStarredOpen(false)
    onSelectCluster?.(cluster)
  }

  function handleRecentChatSelect(conversation) {
    onSelectConversation(conversation.id)
    setRecentChatsOpen(false)
  }

  const starredItems = starredTab === "chats" ? starredConversations : starredClusters

  return (
    <div className="history-panel-collapsed-rail">
      <div className="history-panel-collapsed-actions">
        <button
          type="button"
          className="history-panel-collapsed-action"
          onClick={onToggleCollapsed}
          aria-label="Open history panel"
          title="Open history panel"
        >
          <CollapsedRailIcon src={faviconIcon} className="history-panel-collapsed-icon-logo" />
        </button>
        <button
          type="button"
          className="history-panel-collapsed-action"
          onClick={handleAdd}
          disabled={activeTab === "clusters" && clustersRefreshing}
          aria-label={activeTab === "chats" ? "New chat" : "Add clusters"}
          title={activeTab === "chats" ? "New chat" : "Add clusters"}
        >
          <CollapsedRailIcon src={addIcon} />
        </button>
        <button
          type="button"
          className="history-panel-collapsed-action"
          onClick={onOpenSidebarSearch}
          aria-label={activeTab === "chats" ? "Search chats" : "Search clusters"}
          title={activeTab === "chats" ? "Search chats" : "Search clusters"}
        >
          <CollapsedRailIcon src={searchIcon} />
        </button>
        <button
          ref={starButtonRef}
          type="button"
          className={`history-panel-collapsed-action${starredOpen ? " history-panel-collapsed-action-open" : ""}`}
          onClick={() => {
            setRecentChatsOpen(false)
            setStarredOpen(open => !open)
          }}
          aria-expanded={starredOpen}
          aria-label="Starred items"
          title="Starred items"
        >
          <CollapsedRailIcon src={menuStarIcon} />
        </button>
        <button
          ref={recentChatsButtonRef}
          type="button"
          className={`history-panel-collapsed-action${recentChatsOpen ? " history-panel-collapsed-action-open" : ""}`}
          onClick={() => {
            setStarredOpen(false)
            setRecentChatsOpen(open => !open)
          }}
          aria-expanded={recentChatsOpen}
          aria-label="Recent chats"
          title="Recent chats"
        >
          <CollapsedRailIcon src={noteIcon} />
        </button>
      </div>

      <div className="history-panel-collapsed-account">
        <button
          type="button"
          className="history-panel-collapsed-account-button"
          onClick={onOpenAccount}
          aria-label={`Open account settings for ${displayName}`}
          title={displayName}
        >
          <HistoryAvatar profile={profile} initial={initial} />
        </button>
      </div>

      <HistoryPanelDropdown
        open={starredOpen}
        anchorRef={starButtonRef}
        className="history-sort-dropdown history-collapsed-dropdown"
        role="menu"
        ariaLabel="Starred items"
        placement="rail"
        onDismiss={() => setStarredOpen(false)}
      >
        <div className="history-collapsed-dropdown-tabs" role="tablist" aria-label="Starred views">
          <button
            type="button"
            role="tab"
            aria-selected={starredTab === "chats"}
            className={`history-collapsed-dropdown-tab${starredTab === "chats" ? " history-collapsed-dropdown-tab-active" : ""}`}
            onClick={() => setStarredTab("chats")}
          >
            Chats
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={starredTab === "clusters"}
            className={`history-collapsed-dropdown-tab${starredTab === "clusters" ? " history-collapsed-dropdown-tab-active" : ""}`}
            onClick={() => setStarredTab("clusters")}
          >
            Clusters
          </button>
        </div>
        <div className="history-collapsed-dropdown-list">
          {starredItems.length === 0 ? (
            <p className="history-collapsed-dropdown-empty">
              No starred {starredTab === "chats" ? "chats" : "clusters"}
            </p>
          ) : starredTab === "chats" ? (
            starredConversations.map(conversation => (
              <button
                key={conversation.id}
                type="button"
                role="menuitem"
                className="history-collapsed-dropdown-item"
                onClick={() => handleStarredChatSelect(conversation)}
              >
                {conversation.title}
              </button>
            ))
          ) : (
            starredClusters.map(cluster => (
              <button
                key={cluster.id}
                type="button"
                role="menuitem"
                className="history-collapsed-dropdown-item"
                onClick={() => handleStarredClusterSelect(cluster)}
              >
                {cluster.title}
              </button>
            ))
          )}
        </div>
      </HistoryPanelDropdown>

      <HistoryPanelDropdown
        open={recentChatsOpen}
        anchorRef={recentChatsButtonRef}
        className="history-sort-dropdown history-collapsed-dropdown"
        role="menu"
        ariaLabel="Recent chats"
        placement="rail"
        onDismiss={() => setRecentChatsOpen(false)}
      >
        <div className="history-collapsed-dropdown-list">
          {recentChats.length === 0 ? (
            <p className="history-collapsed-dropdown-empty">No recent chats</p>
          ) : (
            recentChats.map(conversation => (
              <button
                key={conversation.id}
                type="button"
                role="menuitem"
                className="history-collapsed-dropdown-item"
                onClick={() => handleRecentChatSelect(conversation)}
              >
                {conversation.title}
              </button>
            ))
          )}
        </div>
      </HistoryPanelDropdown>
    </div>
  )
}

const HISTORY_ITEM_MENU_OPTIONS = [
  { id: "star", label: "Star", icon: menuStarIcon },
  { id: "rename", label: "Rename", icon: menuRenameIcon },
  { id: "label", label: "Label", icon: menuLabelIcon },
  { id: "delete", label: "Delete", icon: menuDeleteIcon },
]

const DELETED_HISTORY_MENU_OPTIONS = [
  { id: "restore", label: "Restore", icon: menuRestoreIcon },
  { id: "delete", label: "Delete permanently", icon: menuDeleteIcon },
]

const CLUSTER_ITEM_MENU_OPTIONS = [
  { id: "star", label: "Star", icon: menuStarIcon },
  { id: "delete", label: "Delete", icon: menuDeleteIcon },
]

const HistoryPanelMobileDropdownContext = createContext(null)

function getAnchoredDropdownStyleInContainer(anchorEl, dropdownEl, containerEl) {
  const gap = 5
  const anchorRect = anchorEl.getBoundingClientRect()
  const containerRect = containerEl.getBoundingClientRect()
  const width = dropdownEl?.offsetWidth ?? 202
  const height = dropdownEl?.offsetHeight ?? 0

  let top = anchorRect.bottom - containerRect.top + gap
  if (height && top + height > containerRect.height - 8) {
    top = Math.max(8, anchorRect.top - containerRect.top - gap - height)
  }

  let left = anchorRect.right - containerRect.left - width
  left = Math.max(8, Math.min(left, containerRect.width - width - 8))

  return {
    position: "absolute",
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    zIndex: 700,
  }
}

function getRailDropdownStyleInContainer(anchorEl, dropdownEl, containerEl) {
  const gap = 10
  const anchorRect = anchorEl.getBoundingClientRect()
  const containerRect = containerEl.getBoundingClientRect()
  const width = dropdownEl?.offsetWidth ?? 240
  const height = dropdownEl?.offsetHeight ?? 0

  let top = anchorRect.top - containerRect.top + anchorRect.height / 2 - height / 2
  top = Math.max(8, Math.min(top, containerRect.height - height - 8))

  let left = anchorRect.right - containerRect.left + gap
  if (left + width > containerRect.width - 8) {
    left = Math.max(8, anchorRect.left - containerRect.left - gap - width)
  }

  return {
    position: "absolute",
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    zIndex: 700,
  }
}

function getAnchoredDropdownStyle(anchorEl, dropdownEl) {
  const gap = 5
  const rect = anchorEl.getBoundingClientRect()
  const width = dropdownEl?.offsetWidth ?? 202
  const height = dropdownEl?.offsetHeight ?? 0

  let top = rect.bottom + gap
  if (height && top + height > window.innerHeight - 8) {
    top = Math.max(8, rect.top - gap - height)
  }

  let left = rect.right - width
  left = Math.max(8, Math.min(left, window.innerWidth - width - 8))

  return {
    position: "fixed",
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    zIndex: 700,
  }
}

function getNoteCardColorDropdownStyle(anchorEl, dropdownEl) {
  const gap = 8
  const inset = 16
  const anchorRect = anchorEl.getBoundingClientRect()
  const dropdownRect = dropdownEl?.getBoundingClientRect()
  const width = dropdownRect?.width ?? (dropdownEl?.offsetWidth ?? 200) * 1.2
  const height = dropdownRect?.height ?? (dropdownEl?.offsetHeight ?? 40) * 1.2

  let left = anchorRect.left
  left = Math.max(inset, Math.min(left, window.innerWidth - width - inset))

  let top = anchorRect.bottom + gap
  if (top + height > window.innerHeight - inset) {
    top = Math.max(inset, anchorRect.top - gap - height)
  }

  return {
    position: "fixed",
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    zIndex: 700,
  }
}

function getRailDropdownStyle(anchorEl, dropdownEl) {
  const gap = 10
  const rect = anchorEl.getBoundingClientRect()
  const width = dropdownEl?.offsetWidth ?? 240
  const height = dropdownEl?.offsetHeight ?? 0

  let top = rect.top + rect.height / 2 - height / 2
  top = Math.max(8, Math.min(top, window.innerHeight - height - 8))

  let left = rect.right + gap
  if (left + width > window.innerWidth - 8) {
    left = Math.max(8, rect.left - gap - width)
  }

  return {
    position: "fixed",
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    zIndex: 700,
  }
}

function HistoryPanelDropdown({
  open,
  anchorRef,
  className,
  role,
  ariaLabel,
  onDismiss,
  placement = "below",
  children,
}) {
  const mobileDropdownContext = useContext(HistoryPanelMobileDropdownContext)
  const usePanelPortal = Boolean(
    mobileDropdownContext?.isMobileDrawer && mobileDropdownContext?.portalNode
  )
  const dropdownRef = useRef(null)
  const [style, setStyle] = useState(null)

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current
    if (!anchor) return

    let nextStyle
    if (usePanelPortal && mobileDropdownContext.portalNode) {
      const computeStyle = placement === "rail"
        ? getRailDropdownStyleInContainer
        : getAnchoredDropdownStyleInContainer
      nextStyle = computeStyle(anchor, dropdownRef.current, mobileDropdownContext.portalNode)
    } else {
      const computeStyle = placement === "rail" ? getRailDropdownStyle : getAnchoredDropdownStyle
      nextStyle = computeStyle(anchor, dropdownRef.current)
    }

    setStyle(prev => {
      if (
        prev?.top === nextStyle.top &&
        prev?.left === nextStyle.left &&
        prev?.zIndex === nextStyle.zIndex &&
        prev?.position === nextStyle.position
      ) {
        return prev
      }
      return nextStyle
    })
  }, [anchorRef, placement, usePanelPortal, mobileDropdownContext?.portalNode])

  useEffect(() => {
    if (!open) return undefined
    if (mobileDropdownContext?.isMobileDrawer && !mobileDropdownContext.mobileDrawerOpen) {
      onDismiss()
    }
    return undefined
  }, [open, mobileDropdownContext?.isMobileDrawer, mobileDropdownContext?.mobileDrawerOpen, onDismiss])

  useLayoutEffect(() => {
    if (!open) {
      setStyle(null)
      return undefined
    }

    updatePosition()

    let observer
    const attachObserver = () => {
      updatePosition()
      const dropdown = dropdownRef.current
      if (!dropdown || observer) return
      observer = new ResizeObserver(updatePosition)
      observer.observe(dropdown)
    }

    const rafId = requestAnimationFrame(attachObserver)

    window.addEventListener("resize", updatePosition)
    window.addEventListener("scroll", updatePosition, true)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener("resize", updatePosition)
      window.removeEventListener("scroll", updatePosition, true)
      observer?.disconnect()
    }
  }, [open, updatePosition])

  useEffect(() => {
    if (!open) return undefined

    function handleClick(event) {
      if (anchorRef.current?.contains(event.target)) return
      if (dropdownRef.current?.contains(event.target)) return
      onDismiss()
    }

    const rafId = requestAnimationFrame(() => {
      document.addEventListener("mousedown", handleClick)
    })

    return () => {
      cancelAnimationFrame(rafId)
      document.removeEventListener("mousedown", handleClick)
    }
  }, [open, onDismiss, anchorRef])

  if (!open) return null

  if (mobileDropdownContext?.isMobileDrawer && !mobileDropdownContext.mobileDrawerOpen) {
    return null
  }

  const portalTarget = usePanelPortal ? mobileDropdownContext.portalNode : document.body
  if (!portalTarget) return null

  const portalStyle = style ?? (
    anchorRef.current
      ? usePanelPortal && mobileDropdownContext.portalNode
        ? (placement === "rail" ? getRailDropdownStyleInContainer : getAnchoredDropdownStyleInContainer)(
            anchorRef.current,
            null,
            mobileDropdownContext.portalNode
          )
        : (placement === "rail" ? getRailDropdownStyle : getAnchoredDropdownStyle)(anchorRef.current, null)
      : null
  )
  if (!portalStyle) return null

  return createPortal(
    <div
      ref={dropdownRef}
      className={`${className} history-panel-dropdown-portal`}
      style={portalStyle}
      role={role}
      aria-label={ariaLabel}
    >
      {children}
    </div>,
    portalTarget,
  )
}

function HistoryItemMenu({
  conversation,
  onStar,
  onRename,
  onLabel,
  onDelete,
  onRestore,
  deleteLabel = "Delete",
  deleteOnlyMenu = false,
  mobileTriggerless = false,
  anchorRef: externalAnchorRef,
  open: controlledOpen,
  onOpenChange,
}) {
  const mobileDropdownContext = useContext(HistoryPanelMobileDropdownContext)
  const [internalOpen, setInternalOpen] = useState(false)
  const [labelSubmenuOpen, setLabelSubmenuOpen] = useState(false)
  const buttonRef = useRef(null)
  const anchorRef = mobileTriggerless ? externalAnchorRef : buttonRef
  const open = mobileTriggerless ? controlledOpen : internalOpen

  function setOpen(next) {
    const value = typeof next === "function"
      ? next(mobileTriggerless ? controlledOpen : internalOpen)
      : next
    if (mobileTriggerless) {
      onOpenChange?.(value)
      return
    }
    setInternalOpen(value)
  }

  useEffect(() => {
    if (open) return
    setLabelSubmenuOpen(false)
  }, [open])

  useEffect(() => {
    if (!open || mobileTriggerless || !mobileDropdownContext?.isMobileDrawer) return undefined
    const dismiss = () => {
      setInternalOpen(false)
      setLabelSubmenuOpen(false)
    }
    claimActiveHistoryMobileMenu(dismiss)
    return () => releaseActiveHistoryMobileMenu(dismiss)
  }, [open, mobileTriggerless, mobileDropdownContext?.isMobileDrawer])

  function handleSelect(action) {
    setOpen(false)
    setLabelSubmenuOpen(false)
    if (action === "star") onStar?.(conversation)
    else if (action === "rename") onRename?.(conversation)
    else if (action === "restore") onRestore?.(conversation)
    else if (action === "delete") onDelete(conversation)
  }

  function handleLabelSelect(colorId) {
    setOpen(false)
    setLabelSubmenuOpen(false)
    onLabel(conversation, colorId)
  }

  return (
    <div
      className={`history-item-menu${
        mobileTriggerless ? " history-item-menu-mobile-triggerless" : ""
      }`}
      onClick={(event) => event.stopPropagation()}
    >
      {!mobileTriggerless && (
        <button
          ref={buttonRef}
          type="button"
          className={`history-item-menu-button${open ? " history-item-menu-button-open" : ""}`}
          onClick={(event) => {
            event.stopPropagation()
            setOpen(prev => !prev)
          }}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label={deleteOnlyMenu ? `Options for deleted ${conversation.title}` : `Options for ${conversation.title}`}
          title={deleteOnlyMenu ? "Deleted chat options" : "Chat options"}
        >
          <ThreeDotsIcon />
        </button>
      )}

      <HistoryPanelDropdown
        open={open}
        anchorRef={anchorRef}
        className="history-item-menu-dropdown"
        role="menu"
        ariaLabel={labelSubmenuOpen ? "Label colors" : deleteOnlyMenu ? "Deleted chat options" : "Chat options"}
        onDismiss={() => setOpen(false)}
      >
          {labelSubmenuOpen ? (
            <>
              <button
                type="button"
                className="history-item-menu-back"
                onClick={(event) => {
                  event.stopPropagation()
                  setLabelSubmenuOpen(false)
                }}
              >
                <span className="history-item-menu-back-chevron" aria-hidden>‹</span>
                <span className="history-item-menu-back-label">Back</span>
              </button>

              {CHAT_LABEL_OPTIONS.map(option => {
                const isActive = option.id === "none"
                  ? !conversationHasLabel(conversation.label_color)
                  : conversation.label_color === option.id

                return (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitem"
                    className={`history-item-menu-option history-item-menu-label-option${
                      isActive ? " history-item-menu-option-active" : ""
                    }`}
                    onClick={(event) => {
                      event.stopPropagation()
                      handleLabelSelect(option.id)
                    }}
                  >
                    {option.id === "none" ? (
                      <span
                        className="history-item-menu-label-dot history-item-menu-label-dot-none"
                        aria-hidden="true"
                      />
                    ) : (
                      <span
                        className="history-item-menu-label-dot"
                        style={{ background: option.dot }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="history-item-menu-option-label">{option.name}</span>
                  </button>
                )
              })}
            </>
          ) : (
            (deleteOnlyMenu ? DELETED_HISTORY_MENU_OPTIONS : HISTORY_ITEM_MENU_OPTIONS).map(option => {
              const label = option.id === "star"
                ? (conversation.starred ? "Unstar" : "Star")
                : option.id === "delete" && !deleteOnlyMenu
                  ? deleteLabel
                  : option.label

              return (
                <button
                  key={option.id}
                  type="button"
                  role="menuitem"
                  className={`history-item-menu-option${
                    option.id === "delete" ? " history-item-menu-option-delete" : ""
                  }${option.id === "star" && conversation.starred ? " history-item-menu-option-active" : ""}${
                    option.id === "label" && conversationHasLabel(conversation.label_color) ? " history-item-menu-option-active" : ""
                  }`}
                  onClick={(event) => {
                    event.stopPropagation()
                    if (option.id === "label") {
                      setLabelSubmenuOpen(true)
                      return
                    }
                    handleSelect(option.id)
                  }}
                >
                  <img
                    className="history-item-menu-option-icon"
                    src={option.icon}
                    alt=""
                    aria-hidden="true"
                  />
                  <span className="history-item-menu-option-label">{label}</span>
                </button>
              )
            })
          )}
      </HistoryPanelDropdown>
    </div>
  )
}

function HistoryClusterMenu({
  cluster,
  onStar,
  onDelete,
  onRestore,
  deleteOnlyMenu = false,
  mobileTriggerless = false,
  anchorRef: externalAnchorRef,
  open: controlledOpen,
  onOpenChange,
}) {
  const mobileDropdownContext = useContext(HistoryPanelMobileDropdownContext)
  const [internalOpen, setInternalOpen] = useState(false)
  const buttonRef = useRef(null)
  const anchorRef = mobileTriggerless ? externalAnchorRef : buttonRef
  const open = mobileTriggerless ? controlledOpen : internalOpen

  function setOpen(next) {
    const value = typeof next === "function"
      ? next(mobileTriggerless ? controlledOpen : internalOpen)
      : next
    if (mobileTriggerless) {
      onOpenChange?.(value)
      return
    }
    setInternalOpen(value)
  }

  useEffect(() => {
    if (!open || mobileTriggerless || !mobileDropdownContext?.isMobileDrawer) return undefined
    const dismiss = () => setInternalOpen(false)
    claimActiveHistoryMobileMenu(dismiss)
    return () => releaseActiveHistoryMobileMenu(dismiss)
  }, [open, mobileTriggerless, mobileDropdownContext?.isMobileDrawer])

  function handleSelect(action) {
    setOpen(false)
    if (action === "star") onStar?.(cluster)
    else if (action === "restore") onRestore?.(cluster)
    else if (action === "delete") onDelete(cluster)
  }

  const menuOptions = deleteOnlyMenu ? DELETED_HISTORY_MENU_OPTIONS : CLUSTER_ITEM_MENU_OPTIONS

  return (
    <div
      className={`history-item-menu${
        mobileTriggerless ? " history-item-menu-mobile-triggerless" : ""
      }`}
      onClick={(event) => event.stopPropagation()}
    >
      {!mobileTriggerless && (
        <button
          ref={buttonRef}
          type="button"
          className={`history-item-menu-button${open ? " history-item-menu-button-open" : ""}`}
          onClick={(event) => {
            event.stopPropagation()
            setOpen(prev => !prev)
          }}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label={deleteOnlyMenu ? `Options for deleted ${cluster.title}` : `Options for ${cluster.title}`}
          title={deleteOnlyMenu ? "Deleted cluster options" : "Cluster options"}
        >
          <ThreeDotsIcon />
        </button>
      )}
      <HistoryPanelDropdown
        open={open}
        anchorRef={anchorRef}
        className="history-item-menu-dropdown"
        role="menu"
        ariaLabel={deleteOnlyMenu ? "Deleted cluster options" : "Cluster options"}
        onDismiss={() => setOpen(false)}
      >
          {menuOptions.map(option => {
            const label = option.id === "star"
              ? (cluster.starred ? "Unstar" : "Star")
              : option.label

            return (
              <button
                key={option.id}
                type="button"
                role="menuitem"
                className={`history-item-menu-option${
                  option.id === "delete" ? " history-item-menu-option-delete" : ""
                }${option.id === "star" && cluster.starred ? " history-item-menu-option-active" : ""}`}
                onClick={(event) => {
                  event.stopPropagation()
                  handleSelect(option.id)
                }}
              >
                <img
                  className="history-item-menu-option-icon"
                  src={option.icon}
                  alt=""
                  aria-hidden="true"
                />
                <span className="history-item-menu-option-label">{label}</span>
              </button>
            )
          })}
      </HistoryPanelDropdown>
    </div>
  )
}

function HistorySortMenu({ options, value, onChange, ariaLabel = "Sort options", colorOptions = null }) {
  const [open, setOpen] = useState(false)
  const [colorViewOpen, setColorViewOpen] = useState(false)
  const buttonRef = useRef(null)

  useEffect(() => {
    if (open) return
    setColorViewOpen(false)
  }, [open])

  function resolveSortLabel() {
    if (typeof value === "string" && value.startsWith("color:")) {
      const colorId = value.slice(6)
      const colorOption = colorOptions?.find(option => option.id === colorId)
      return colorOption ? `By colour: ${colorOption.name}` : "By colour"
    }
    return options.find(option => option.id === value)?.label ?? ariaLabel
  }

  function handleSelect(optionId) {
    if (optionId === "color" && colorOptions) {
      setColorViewOpen(true)
      return
    }
    setOpen(false)
    setColorViewOpen(false)
    onChange(optionId)
  }

  function handleColorSelect(colorId) {
    setOpen(false)
    setColorViewOpen(false)
    onChange(`color:${colorId}`)
  }

  const activeSortLabel = resolveSortLabel()

  return (
    <div className="history-sort-menu">
      <button
        ref={buttonRef}
        type="button"
        className={`history-sort-button${open ? " history-sort-button-open" : ""}`}
        onClick={() => setOpen(prev => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={ariaLabel}
        title={activeSortLabel ? `Sort: ${activeSortLabel}` : ariaLabel}
      >
        <SortIcon />
      </button>

      <HistoryPanelDropdown
        open={open}
        anchorRef={buttonRef}
        className="history-sort-dropdown"
        role="menu"
        ariaLabel={colorViewOpen ? "Sort by colour" : ariaLabel}
        onDismiss={() => setOpen(false)}
      >
          {colorViewOpen && colorOptions ? (
            <>
              <button
                type="button"
                className="history-item-menu-back"
                onClick={() => setColorViewOpen(false)}
              >
                <span className="history-item-menu-back-chevron" aria-hidden>‹</span>
                <span className="history-item-menu-back-label">Back</span>
              </button>

              {colorOptions.map(option => {
                const isActive = value === `color:${option.id}`

                return (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isActive}
                    className={`history-sort-option history-sort-color-option${
                      isActive ? " history-sort-option-active" : ""
                    }`}
                    onClick={() => handleColorSelect(option.id)}
                  >
                    {option.id === "none" ? (
                      <span
                        className="history-item-menu-label-dot history-item-menu-label-dot-none"
                        aria-hidden="true"
                      />
                    ) : (
                      <span
                        className="history-item-menu-label-dot"
                        style={{ background: option.dot }}
                        aria-hidden="true"
                      />
                    )}
                    <span>{option.name}</span>
                  </button>
                )
              })}
            </>
          ) : (
            options.map(option => {
              const isActive = option.id === "color"
                ? typeof value === "string" && value.startsWith("color:")
                : option.id === value

              return (
                <button
                  key={option.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isActive}
                  className={`history-sort-option${isActive ? " history-sort-option-active" : ""}`}
                  onClick={() => handleSelect(option.id)}
                >
                  {option.label}
                </button>
              )
            })
          )}
      </HistoryPanelDropdown>
    </div>
  )
}

function ShareMenu({
  conversation,
  onShare,
  onOpenNotionExport,
  onOpenGoogleDocsExport,
  onOpenObsidianExport,
  onOpenLogseqExport,
  shareStatus,
  variant = "history",
  exportPreferences,
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const conversationKey = conversation?.id ?? "guest-session"
  const isActive = shareStatus?.id === conversationKey
  const isCanvas = variant === "canvas"
  const isNav = variant === "nav"
  const isNotesHeader = variant === "notes-header"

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
    if (!isExportDestinationEnabled(destination, exportPreferences)) return
    setOpen(false)
    if (destination === "notion") {
      onOpenNotionExport(conversation)
      return
    }
    if (destination === "google-docs" && onOpenGoogleDocsExport) {
      onOpenGoogleDocsExport(conversation)
      return
    }
    if (destination === "obsidian" && onOpenObsidianExport) {
      onOpenObsidianExport(conversation)
      return
    }
    if (destination === "logseq" && onOpenLogseqExport) {
      onOpenLogseqExport(conversation)
      return
    }
    await onShare(conversation, destination)
  }

  const menuClass = isNotesHeader
    ? "notes-header-share-menu"
    : isNav
      ? "nav-share-menu"
      : isCanvas
        ? "canvas-share-menu"
        : "history-share-menu"
  const buttonClass = isNotesHeader
    ? "notes-header-export-button"
    : isNav
      ? "nav-export-button"
      : isCanvas
        ? "canvas-share-button"
        : "history-share-button"
  const buttonOpenClass = isNotesHeader
    ? "notes-header-export-button-open"
    : isNav
      ? "nav-export-button-open"
      : isCanvas
        ? "canvas-share-button-open"
        : "history-share-button-open"
  const dropdownClass = isNotesHeader
    ? "notes-header-share-dropdown"
    : isNav
      ? "nav-share-dropdown"
      : isCanvas
        ? "canvas-share-dropdown"
        : "history-share-dropdown"
  const optionClass = isNotesHeader
    ? "notes-header-share-option"
    : isNav
      ? "nav-share-option"
      : isCanvas
        ? "canvas-share-option"
        : "history-share-option"
  const statusClass = isNotesHeader
    ? "notes-header-share-status"
    : isNav
      ? "nav-share-status"
      : isCanvas
        ? "canvas-share-status"
        : "history-share-status"

  return (
    <div
      className={menuClass}
      ref={containerRef}
    >
      <button
        type="button"
        className={`${buttonClass}${open ? ` ${buttonOpenClass}` : ""}`}
        onClick={(event) => {
          event.stopPropagation()
          setOpen(prev => !prev)
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={isNotesHeader || isNav ? "Export notes" : `Share ${conversation.title}`}
        title={isNotesHeader || isNav ? "Export notes" : "Share chat"}
      >
        {isNotesHeader || isNav ? (
          <img className={isNotesHeader ? "notes-header-export-icon" : "nav-export-icon"} src={noteShareIcon} alt="" aria-hidden="true" />
        ) : (
          <ShareIcon />
        )}
      </button>

      {open && (
        <div
          className={dropdownClass}
          role="menu"
          aria-label="Share destination"
        >
          {SHARE_DESTINATIONS.map(option => {
            const enabled = isExportDestinationEnabled(option.id, exportPreferences)
            return (
              <button
                key={option.id}
                type="button"
                role="menuitem"
                className={`${optionClass}${enabled ? "" : ` ${optionClass}-disabled`}`}
                disabled={!enabled}
                aria-disabled={!enabled}
                onClick={(event) => {
                  event.stopPropagation()
                  handleSelect(option.id)
                }}
              >
                <ShareOptionContent id={option.id} label={option.label} />
              </button>
            )
          })}
        </div>
      )}

      {isActive && shareStatus.message && (
        <span className={statusClass}>
          {shareStatus.message}
        </span>
      )}
    </div>
  )
}

function NavMobileLogoMenu() {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    function handleClick(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [open])

  return (
    <div className="nav-mobile-logo-menu" ref={containerRef}>
      <button
        type="button"
        className={`nav-mobile-logo-menu-toggle${open ? " nav-mobile-logo-menu-toggle-open" : ""}`}
        onClick={(event) => {
          event.stopPropagation()
          setOpen(prev => !prev)
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={open ? "Close menu" : "Open menu"}
        title={open ? "Close menu" : "Open menu"}
      >
        <img className="nav-prism-logo-icon" src={prismLogo} alt="" aria-hidden="true" />
      </button>

      {open && (
        <div
          className="nav-mobile-logo-menu-dropdown"
          role="menu"
          aria-label="Menu"
        >
          <button
            type="button"
            role="menuitem"
            className="nav-mobile-logo-menu-option"
            onClick={(event) => {
              event.stopPropagation()
              setOpen(false)
            }}
          >
            FREE
          </button>
        </div>
      )}
    </div>
  )
}

function HistoryListSkeleton({ count = 8, variant = "chat" }) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className={`history-skeleton-row history-skeleton-row-${variant}`}
          aria-hidden="true"
        >
          <div className="history-skeleton-line history-skeleton-line-title" />
          {variant === "cluster" && (
            <div className="history-skeleton-line history-skeleton-line-meta" />
          )}
        </div>
      ))}
    </>
  )
}

function readInitialClusterState(userId) {
  if (!userId) {
    return { clusters: null, clustersLoaded: false }
  }

  const stored = readCachedClusterSnapshot(userId)
  if (stored === null) {
    return { clusters: null, clustersLoaded: false }
  }

  const purged = purgeExpiredDeletedClusters(stored)
  return {
    clusters: purged.length ? hydrateStoredClusterSummaries(purged) : [],
    clustersLoaded: true,
  }
}

function HistorySectionToggle({ label, expanded, onToggle }) {
  return (
    <button
      type="button"
      className={`history-sort-label-button${expanded ? " history-sort-label-button-expanded" : ""}`}
      onClick={onToggle}
      aria-expanded={expanded}
      aria-label={expanded ? `Collapse ${label.toLowerCase()} list` : `Expand ${label.toLowerCase()} list`}
    >
      <span className="history-sort-label">{label}</span>
      <img
        className="history-sort-label-chevron"
        src={triDropdownIcon}
        alt=""
        aria-hidden="true"
      />
    </button>
  )
}

function HistoryConversationRow({
  conversation,
  activeId,
  onSelectConversation,
  onStar,
  onRenameConversation,
  onLabel,
  onDelete,
  onRestore,
  deleteLabel = "Delete",
  deleteOnlyMenu = false,
  searchHighlightQuery = "",
  isMobileDrawer = false,
}) {
  const [isRenaming, setIsRenaming] = useState(false)
  const [draftTitle, setDraftTitle] = useState("")
  const inputRef = useRef(null)
  const skipBlurCommitRef = useRef(false)

  useEffect(() => {
    if (!isRenaming) return
    const input = inputRef.current
    if (!input) return
    input.focus()
    input.select()
  }, [isRenaming])

  function startRename() {
    setDraftTitle(conversation.title)
    setIsRenaming(true)
  }

  function cancelRename() {
    skipBlurCommitRef.current = true
    setIsRenaming(false)
    setDraftTitle("")
  }

  async function commitRename() {
    if (skipBlurCommitRef.current) {
      skipBlurCommitRef.current = false
      return
    }

    const trimmed = draftTitle.trim()
    setIsRenaming(false)
    setDraftTitle("")

    if (!trimmed || trimmed === conversation.title) return

    await onRenameConversation(conversation, trimmed)
  }

  const labelColor = getChatLabelColor(conversation.label_color)
  const labelStyle = labelColor
    ? {
        "--history-item-label-bg": labelColor.bg,
        "--history-item-label-bg-hover": labelColor.bgHover,
        "--history-item-label-bg-strong": labelColor.bgStrong,
        "--history-item-label-border": labelColor.border,
      }
    : undefined

  function handleTitleKeyDown(event) {
    event.stopPropagation()
    if (event.key === "Enter") {
      event.preventDefault()
      void commitRename()
    } else if (event.key === "Escape") {
      event.preventDefault()
      cancelRename()
    }
  }

  return (
    <div
      className={`history-item ${conversation.id === activeId ? "history-item-active" : ""}${
        isRenaming ? " history-item-renaming" : ""
      }${labelColor ? " history-item-labeled" : ""}`}
      style={labelStyle}
      onClick={() => {
        if (!isRenaming) onSelectConversation(conversation.id)
      }}
      onKeyDown={(event) => {
        if (isRenaming) return
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          onSelectConversation(conversation.id)
        }
      }}
      onContextMenu={isMobileDrawer ? (event) => event.preventDefault() : undefined}
      role="button"
      tabIndex={isRenaming ? -1 : 0}
    >
      {isRenaming ? (
        <input
          ref={inputRef}
          type="text"
          className="history-item-title-input"
          value={draftTitle}
          onChange={(event) => setDraftTitle(event.target.value)}
          onKeyDown={handleTitleKeyDown}
          onBlur={() => { void commitRename() }}
          onClick={(event) => event.stopPropagation()}
          onMouseDown={(event) => event.stopPropagation()}
          aria-label="Rename chat"
        />
      ) : (
        <HistorySidebarSearchHighlight
          text={conversation.title}
          query={searchHighlightQuery}
          className="history-item-title"
        />
      )}
      <HistoryItemMenu
        conversation={conversation}
        onStar={onStar}
        onRename={startRename}
        onLabel={onLabel}
        onDelete={onDelete}
        onRestore={onRestore}
        deleteLabel={deleteLabel}
        deleteOnlyMenu={deleteOnlyMenu}
      />
    </div>
  )
}

function HistoryClusterRow({
  cluster,
  expanded,
  activeClusterId,
  focusedNoteKey,
  onToggleExpanded,
  onSelectCluster,
  onSelectClusterNote,
  onStar,
  onDelete,
  onRestore,
  deleteOnlyMenu = false,
  searchHighlightQuery = "",
  isMobileDrawer = false,
}) {
  return (
    <div className={`history-cluster ${expanded ? "history-cluster-expanded" : ""}${cluster.id === activeClusterId ? " history-cluster-active" : ""}${cluster.hydrating ? " history-cluster-hydrating" : ""}`}>
      <div
        className="history-cluster-row"
        onContextMenu={isMobileDrawer ? (event) => event.preventDefault() : undefined}
      >
        <button
          type="button"
          className="history-cluster-header"
          onClick={(event) => {
            event.stopPropagation()
            const willExpand = !expanded
            onToggleExpanded(cluster.id)
            // Only select (and re-render the notes canvas) when opening a cluster.
            if (willExpand) onSelectCluster?.(cluster)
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
          <HistorySidebarSearchHighlight
            text={cluster.title}
            query={searchHighlightQuery}
            className="history-cluster-title"
          />
          <span className="history-cluster-meta">
            {cluster.noteCount} note{cluster.noteCount !== 1 ? "s" : ""}
            {cluster.hydrating
              ? " · …"
              : ` · ${cluster.chatCount} chat${cluster.chatCount !== 1 ? "s" : ""}`}
          </span>
        </button>
        <HistoryClusterMenu
          cluster={cluster}
          onStar={onStar}
          onDelete={onDelete}
          onRestore={onRestore}
          deleteOnlyMenu={deleteOnlyMenu}
        />
      </div>

      {expanded && (
        <div className="history-cluster-notes">
          {cluster.notes.map((note, index) => (
            <HistoryClusterNote
              key={note.id}
              note={note}
              colorClass={TOPIC_COLORS[index % TOPIC_COLORS.length].colorClass}
              selected={getNoteColorKey(note, index) === focusedNoteKey}
              onSelect={() => onSelectClusterNote?.(cluster, note, index)}
              searchHighlightQuery={searchHighlightQuery}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function HistoryClusterNote({ note, colorClass, selected = false, onSelect, searchHighlightQuery = "" }) {
  const chatTitle = note.conversationTitle || "Untitled chat"

  return (
    <button
      type="button"
      className={`history-cluster-note ${colorClass}${selected ? " history-cluster-note--focused" : ""}`}
      onClick={() => onSelect?.()}
    >
      <HistorySidebarSearchHighlight
        text={note.title}
        query={searchHighlightQuery}
        className="history-cluster-note-title"
      />
      <HistorySidebarSearchHighlight
        text={chatTitle}
        query={searchHighlightQuery}
        className="history-cluster-note-meta"
      />
      <HistorySidebarSearchHighlight
        text={note.content}
        query={searchHighlightQuery}
        className="history-cluster-note-excerpt"
        as="p"
      />
    </button>
  )
}

function historyDisplayName(user, profile) {
  return profile?.full_name || profile?.username || user.email?.split("@")[0] || "Account"
}

function HistoryAvatar({ profile, initial }) {
  if (profile?.avatar_url) {
    return (
      <img
        className="history-avatar history-avatar--image"
        src={profile.avatar_url}
        alt=""
        referrerPolicy="no-referrer"
      />
    )
  }

  return <span className="history-avatar" aria-hidden="true">{initial}</span>
}

function getHistoryAccountMeta(user, profile) {
  const displayName = historyDisplayName(user, profile)
  const subscriptionTier = resolveSubscriptionTier(user, profile)
  return {
    displayName,
    initial: displayName.charAt(0).toUpperCase(),
    subscriptionTier,
    subscriptionLabel: getSubscriptionTierLabel(subscriptionTier),
  }
}

function HistoryAccountSection({ user, profile, onOpenAccount, onOpenSettings, chatCount, noteCount }) {
  const displayName = historyDisplayName(user, profile)
  const initial = displayName.charAt(0).toUpperCase()
  const chatLabel = chatCount === 1 ? "chat" : "chats"
  const noteLabel = noteCount === 1 ? "note" : "notes"
  const subscriptionTier = resolveSubscriptionTier(user, profile)
  const subscriptionLabel = getSubscriptionTierLabel(subscriptionTier)

  return (
    <div className="history-panel-account">
      <div className="history-panel-account-summary">
        <button
          type="button"
          className="history-panel-account-avatar-button"
          onClick={onOpenAccount}
          aria-label={`Open account settings for ${displayName}`}
        >
          <HistoryAvatar profile={profile} initial={initial} />
        </button>
        <div className="history-panel-account-text">
          <div className="history-panel-account-heading">
            <span className="history-username">{displayName}</span>
            <span className="history-subscription-tier-separator" aria-hidden="true">.</span>
            <span className={`history-subscription-tier history-subscription-tier-${subscriptionTier}`}>
              {subscriptionLabel}
            </span>
          </div>
          <span className="history-subtext history-panel-account-stats">
            {chatCount} {chatLabel} · {noteCount} {noteLabel}
          </span>
        </div>
      </div>
      <button
        type="button"
        className="history-panel-account-settings-button"
        aria-label="Settings"
        title="Settings"
        onClick={() => onOpenSettings("account")}
      >
        <HistorySettingsIcon />
      </button>
    </div>
  )
}

function HistoryDeletedSection({
  pinned,
  expanded,
  onToggleExpanded,
  deletedConversations,
  activeId,
  onSelectConversation,
  onPermanentDeleteConversation,
  onRestoreConversation,
  isMobileDrawer = false,
}) {
  return (
    <div className={`history-deleted-section ${pinned ? "history-deleted-section-pinned" : "history-deleted-section-inline"}`}>
      <div className="history-toolbar history-toolbar-label-only">
        <HistorySectionToggle
          label="Deleted"
          expanded={expanded}
          onToggle={onToggleExpanded}
        />
      </div>
      {expanded && deletedConversations.length > 0 && (
        <div className="history-list history-deleted-list">
          {deletedConversations.map(conversation => (
            <HistoryConversationRow
              key={conversation.id}
              conversation={conversation}
              activeId={activeId}
              onSelectConversation={onSelectConversation}
              onDelete={onPermanentDeleteConversation}
              onRestore={onRestoreConversation}
              deleteOnlyMenu
              isMobileDrawer={isMobileDrawer}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function HistoryDeletedClusterSection({
  pinned,
  expanded,
  onToggleExpanded,
  deletedClusters,
  expandedClusterIds,
  activeClusterId,
  focusedNoteKey,
  onToggleClusterExpanded,
  onSelectCluster,
  onSelectClusterNote,
  onToggleClusterStar,
  onDeleteCluster,
  onRestoreCluster,
  onPermanentDeleteCluster,
  isMobileDrawer = false,
}) {
  return (
    <div className={`history-deleted-section ${pinned ? "history-deleted-section-pinned" : "history-deleted-section-inline"}`}>
      <div className="history-toolbar history-toolbar-label-only">
        <HistorySectionToggle
          label="Deleted"
          expanded={expanded}
          onToggle={onToggleExpanded}
        />
      </div>
      {expanded && deletedClusters.length > 0 && (
        <div className="history-list history-deleted-list history-cluster-list">
          {deletedClusters.map(cluster => (
            <HistoryClusterRow
              key={cluster.id}
              cluster={cluster}
              expanded={expandedClusterIds.has(cluster.id)}
              activeClusterId={activeClusterId}
              focusedNoteKey={focusedNoteKey}
              onToggleExpanded={onToggleClusterExpanded}
              onSelectCluster={onSelectCluster}
              onSelectClusterNote={onSelectClusterNote}
              onStar={onToggleClusterStar}
              onDelete={onPermanentDeleteCluster}
              onRestore={onRestoreCluster}
              deleteOnlyMenu
              isMobileDrawer={isMobileDrawer}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function HistoryPanel({
  user,
  profile,
  conversations,
  deletedConversations,
  activeId,
  loading,
  error,
  collapsed,
  onToggleCollapsed,
  isMobileDrawer = false,
  mobileDrawerOpen = false,
  mobileSwipeHandlers = null,
  onNewChat,
  onSelectConversation,
  onSelectCluster,
  onSelectClusterNote,
  activeClusterId,
  focusedNoteKey,
  onRenameConversation,
  onLabelConversation,
  onDeleteConversation,
  onPermanentDeleteConversation,
  onRestoreConversation,
  onToggleStar,
  onOpenAccount,
  onOpenSettings,
  onActiveTabChange,
  syncedActiveTab = null,
  theme = "dark",
  onThemeChange,
}) {
  // Fully controlled by parent — local tab state was syncing back and forth and
  // thrashing layout when switching Chats ↔ Clusters.
  const activeTab = syncedActiveTab === "clusters" ? "clusters" : "chats"
  const setActiveTab = onActiveTabChange || (() => {})
  const [sortMode, setSortMode] = useState(DEFAULT_HISTORY_SORT)
  const [clusterSortMode, setClusterSortMode] = useState(readStoredClusterSort)
  const [clusterViewCounts, setClusterViewCounts] = useState(readStoredClusterViews)
  const [panelWidth, setPanelWidth] = useState(readStoredHistoryPanelWidth)
  const [isResizing, setIsResizing] = useState(false)
  const initialClusterState = readInitialClusterState(user?.id)
  const [clusters, setClusters] = useState(initialClusterState.clusters)
  const [clustersLoading, setClustersLoading] = useState(false)
  const [clustersRefreshing, setClustersRefreshing] = useState(false)
  const [clustersError, setClustersError] = useState("")
  const [expandedClusterIds, setExpandedClusterIds] = useState(() => new Set())
  const [clustersLoaded, setClustersLoaded] = useState(initialClusterState.clustersLoaded)
  const [chatsListExpanded, setChatsListExpanded] = useState(true)
  const [starredListExpanded, setStarredListExpanded] = useState(false)
  const [deletedListExpanded, setDeletedListExpanded] = useState(false)
  const [clustersListExpanded, setClustersListExpanded] = useState(true)
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [deleteConfirming, setDeleteConfirming] = useState(false)
  const [mobileHistorySearchOpen, setMobileHistorySearchOpen] = useState(false)
  const [mobileHistorySearchQuery, setMobileHistorySearchQuery] = useState("")
  const mobileHistorySearchInputRef = useRef(null)
  const panelRef = useRef(null)
  const dropdownPortalRef = useRef(null)
  const [dropdownPortalNode, setDropdownPortalNode] = useState(null)
  const handleDropdownPortalRef = useCallback((node) => {
    dropdownPortalRef.current = node
    setDropdownPortalNode(node)
  }, [])
  const mobileDropdownContext = useMemo(
    () => ({
      isMobileDrawer,
      mobileDrawerOpen,
      portalNode: dropdownPortalNode,
    }),
    [isMobileDrawer, mobileDrawerOpen, dropdownPortalNode]
  )
  const panelWidthRef = useRef(panelWidth)
  const resizeStartRef = useRef({ x: 0, width: HISTORY_PANEL_DEFAULT_WIDTH })
  const clustersRequestRef = useRef(0)
  const clusterCardsCacheRef = useRef(null)
  const clusterKnownTotalNotesRef = useRef(0)
  const clustersBootstrappedRef = useRef(false)

  panelWidthRef.current = panelWidth

  const starredConversations = useMemo(
    () => sortConversations(conversations.filter(conversation => conversation.starred), "recently-viewed"),
    [conversations]
  )

  const unstarredConversations = useMemo(
    () => conversations.filter(conversation => !conversation.starred),
    [conversations]
  )

  const historyEntries = useMemo(
    () => buildHistoryListEntries(unstarredConversations, sortMode),
    [unstarredConversations, sortMode]
  )

  const totalNotes = useMemo(
    () => conversations.reduce((sum, conversation) => sum + (conversation.topic_count ?? 0), 0),
    [conversations]
  )

  const accountMeta = user ? getHistoryAccountMeta(user, profile) : null

  const recentChats = useMemo(
    () => sortConversations(conversations, "recently-viewed").slice(0, 20),
    [conversations]
  )

  const starredClusters = useMemo(
    () => sortClustersByMode(
      (clusters ?? []).filter(cluster => cluster.starred && !cluster.deleted_at),
      "newest",
      clusterViewCounts
    ),
    [clusters, clusterViewCounts]
  )

  const hasExpandedStarredCluster = activeTab === "clusters"
    && starredListExpanded
    && starredClusters.some(cluster => expandedClusterIds.has(cluster.id))

  const activeClusters = useMemo(
    () => sortClustersByMode(
      (clusters ?? []).filter(cluster => !cluster.starred && !cluster.deleted_at),
      clusterSortMode,
      clusterViewCounts
    ),
    [clusters, clusterSortMode, clusterViewCounts]
  )

  const deletedClusters = useMemo(
    () => [...(clusters ?? [])]
      .filter(cluster => cluster.deleted_at)
      .sort((a, b) => new Date(b.deleted_at).getTime() - new Date(a.deleted_at).getTime()),
    [clusters]
  )

  const mobileHistorySearchNormalized = useMemo(
    () => normalizeHistorySidebarSearchQuery(mobileHistorySearchQuery),
    [mobileHistorySearchQuery]
  )
  const isHistorySidebarSearchActive = mobileHistorySearchNormalized.length > 0
  const sidebarSearchHighlightQuery = isHistorySidebarSearchActive ? mobileHistorySearchQuery : ""

  const displayStarredConversations = useMemo(
    () => isHistorySidebarSearchActive
      ? starredConversations.filter(conversation =>
          conversationMatchesHistorySidebarSearch(conversation, mobileHistorySearchNormalized)
        )
      : starredConversations,
    [starredConversations, isHistorySidebarSearchActive, mobileHistorySearchNormalized]
  )

  const displayHistoryEntries = useMemo(
    () => filterHistoryListEntries(historyEntries, isHistorySidebarSearchActive ? mobileHistorySearchNormalized : ""),
    [historyEntries, isHistorySidebarSearchActive, mobileHistorySearchNormalized]
  )

  const displayStarredClusters = useMemo(
    () => isHistorySidebarSearchActive
      ? starredClusters.filter(cluster => clusterMatchesHistorySidebarSearch(cluster, mobileHistorySearchNormalized))
      : starredClusters,
    [starredClusters, isHistorySidebarSearchActive, mobileHistorySearchNormalized]
  )

  const displayActiveClusters = useMemo(
    () => isHistorySidebarSearchActive
      ? activeClusters.filter(cluster => clusterMatchesHistorySidebarSearch(cluster, mobileHistorySearchNormalized))
      : activeClusters,
    [activeClusters, isHistorySidebarSearchActive, mobileHistorySearchNormalized]
  )

  useEffect(() => {
    if (!mobileHistorySearchOpen) return undefined
    const frameId = requestAnimationFrame(() => {
      mobileHistorySearchInputRef.current?.focus()
    })
    return () => cancelAnimationFrame(frameId)
  }, [mobileHistorySearchOpen])

  useEffect(() => {
    if (!isMobileDrawer || mobileDrawerOpen) return undefined
    dismissActiveHistoryMobileMenu()
    closeMobileHistorySearch()
    return undefined
  }, [isMobileDrawer, mobileDrawerOpen])

  useEffect(() => {
    if (isMobileDrawer || !collapsed) return undefined
    closeMobileHistorySearch()
    return undefined
  }, [collapsed, isMobileDrawer])

  function closeMobileHistorySearch() {
    setMobileHistorySearchOpen(false)
    setMobileHistorySearchQuery("")
  }

  function openHistorySidebarSearch() {
    if (!isMobileDrawer && collapsed) {
      onToggleCollapsed()
    }
    setMobileHistorySearchOpen(true)
  }

  function handleHistorySearchButtonClick() {
    openHistorySidebarSearch()
  }

  const listExpanded = activeTab === "chats" ? chatsListExpanded : clustersListExpanded
  const listSectionLabel = activeTab === "chats" ? "Chats" : "Clusters"
  const showStarredSection = starredListExpanded || isHistorySidebarSearchActive
  const showMainListSection = listExpanded || isHistorySidebarSearchActive

  function toggleListExpanded() {
    if (activeTab === "chats") {
      setChatsListExpanded(prev => !prev)
      return
    }
    setClustersListExpanded(prev => !prev)
  }

  const deletedSectionProps = {
    expanded: deletedListExpanded,
    onToggleExpanded: () => setDeletedListExpanded(prev => !prev),
    deletedConversations,
    activeId,
    onSelectConversation,
    onPermanentDeleteConversation,
    onRestoreConversation,
  }

  const panelStyle = isMobileDrawer
    ? undefined
    : collapsed
      ? {
          width: HISTORY_PANEL_COLLAPSED_WIDTH,
          flexBasis: HISTORY_PANEL_COLLAPSED_WIDTH,
          maxWidth: HISTORY_PANEL_COLLAPSED_WIDTH,
        }
      : { width: panelWidth, flexBasis: panelWidth, maxWidth: panelWidth }

  useEffect(() => {
    if (isMobileDrawer) return undefined
    const shell = panelRef.current?.closest(".app-body-authenticated")
    if (!shell) return undefined

    const width = collapsed ? HISTORY_PANEL_COLLAPSED_WIDTH : panelWidth
    shell.style.setProperty("--history-panel-width", `${width}px`)
    // Do not clear on cleanup — removing the var mid-transition makes the
    // grid columns animate back to the CSS default and looks like a glitch.
  }, [panelWidth, collapsed, isMobileDrawer])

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
      persistHistoryPanelWidth(panelWidthRef.current)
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
      clusterCardsCacheRef.current = null
      clusterKnownTotalNotesRef.current = 0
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

    const requestId = clustersRequestRef.current + 1
    clustersRequestRef.current = requestId
    const hadCachedClusters = clusters !== null
    const showLoadingIndicator = !hadCachedClusters
    if (showLoadingIndicator) {
      setClustersLoading(true)
    }
    setClustersError("")

    try {
      const snapshot = await loadNoteClusterSnapshot()
      if (clustersRequestRef.current !== requestId) return

      const purgedStored = purgeExpiredDeletedClusters(snapshot?.clusters ?? [])
      if (purgedStored.length !== (snapshot?.clusters ?? []).length) {
        await saveNoteClusterSnapshot(purgedStored)
      }

      if (!purgedStored.length) {
        setClusters([])
        setExpandedClusterIds(new Set())
        clusterCardsCacheRef.current = null
        clusterKnownTotalNotesRef.current = totalNotes
        writeCachedClusterSnapshot(user.id, [])
        return
      }

      // Only flash summary placeholders when the list is empty; avoid
      // thrashing an already-visible clusters list on background refresh.
      if (!hadCachedClusters) {
        setClusters(hydrateStoredClusterSummaries(purgedStored))
      }
      setClustersLoaded(true)

      const snapshotNoteIds = collectNoteIdsFromStoredClusters(purgedStored)
      let cards = clusterCardsCacheRef.current
      const cacheIsFresh = cards
        && snapshotNoteIds.every(id => cards.some(card => String(card.id) === id))

      if (!cacheIsFresh) {
        cards = await loadSavedCardsByIds(snapshotNoteIds)
        if (clustersRequestRef.current !== requestId) return
        clusterCardsCacheRef.current = cards
      }

      const notes = mapSavedCardsToNotes(cards)
      setClusters(hydrateStoredClusters(purgedStored, notes))
      clusterKnownTotalNotesRef.current = totalNotes
      writeCachedClusterSnapshot(user.id, purgedStored)

      const assignedIds = new Set(snapshotNoteIds)
      if (totalNotes > assignedIds.size) {
        const allCards = await loadSavedCardsWithConversations()
        if (clustersRequestRef.current !== requestId) return

        clusterCardsCacheRef.current = allCards
        const allNotes = mapSavedCardsToNotes(allCards)
        const { stored, clusters: grouped } = await refreshNoteClusters(purgedStored, allNotes)
        if (clustersRequestRef.current !== requestId) return

        const mergedNoteIds = collectNoteIdsFromStoredClusters(stored)
        if (mergedNoteIds.length > assignedIds.size) {
          await saveNoteClusterSnapshot(stored)
          if (clustersRequestRef.current !== requestId) return
        }

        setClusters(grouped)
        clusterKnownTotalNotesRef.current = totalNotes
        writeCachedClusterSnapshot(user.id, stored)
      }
    } catch (loadError) {
      if (clustersRequestRef.current !== requestId) return
      if (!hadCachedClusters) {
        setClusters([])
      }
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
      const [cards, snapshot] = await Promise.all([
        loadSavedCardsWithConversations(),
        loadNoteClusterSnapshot(),
      ])
      if (clustersRequestRef.current !== requestId) return

      const notes = mapSavedCardsToNotes(cards)
      if (notes.length === 0) {
        await saveNoteClusterSnapshot([])
        if (clustersRequestRef.current !== requestId) return
        setClusters([])
        setExpandedClusterIds(new Set())
        return
      }

      const existingStored = purgeExpiredDeletedClusters(snapshot?.clusters ?? [])
      if (existingStored.length !== (snapshot?.clusters ?? []).length) {
        await saveNoteClusterSnapshot(existingStored)
      }

      const { stored, clusters: grouped } = await refreshNoteClusters(existingStored, notes)
      if (clustersRequestRef.current !== requestId) return

      await saveNoteClusterSnapshot(stored)
      if (clustersRequestRef.current !== requestId) return

      setClusters(grouped)
      setExpandedClusterIds(new Set())
      setClustersLoaded(true)
      clusterCardsCacheRef.current = cards
      clusterKnownTotalNotesRef.current = totalNotes
      writeCachedClusterSnapshot(user.id, stored)
    } catch (refreshError) {
      if (clustersRequestRef.current !== requestId) return
      if (applyPlanLimitError(refreshError, { setPlanLimitModal, setPlanUsage })) {
        setClustersError("")
      } else {
        setClustersError(refreshError.message)
      }
    } finally {
      if (clustersRequestRef.current === requestId) {
        setClustersRefreshing(false)
      }
    }
  }

  useEffect(() => {
    if (!user) {
      clustersBootstrappedRef.current = false
      clustersRequestRef.current += 1
      return
    }
    const needsInitialLoad = !clustersLoaded
    const needsRefresh = clustersLoaded && totalNotes > clusterKnownTotalNotesRef.current
    const needsBootstrapRefresh = !clustersBootstrappedRef.current
    if (!needsInitialLoad && !needsRefresh && !needsBootstrapRefresh) return
    if (needsRefresh) clusterCardsCacheRef.current = null
    clustersBootstrappedRef.current = true
    void loadStoredClusters()
    // Intentionally omit clustersLoading — guarding on it re-fired this effect
    // when loads finished and could overlap/refresh the clusters list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, totalNotes, clustersLoaded])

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

  async function persistClusterMetadata(nextClusters) {
    const snapshot = await loadNoteClusterSnapshot()
    const viewById = new Map(nextClusters.map(cluster => [cluster.id, cluster]))
    const stored = snapshot?.clusters ?? []

    const mergedStored = stored.map(cluster => {
      const view = viewById.get(cluster.id)
      if (!view) return cluster
      return {
        ...cluster,
        starred: Boolean(view.starred),
        deleted_at: view.deleted_at ?? null,
      }
    })

    await saveNoteClusterSnapshot(mergedStored)
  }

  async function handleToggleClusterStar(cluster) {
    const nextStarred = !cluster.starred
    const nextClusters = (clusters ?? []).map(item =>
      item.id === cluster.id ? { ...item, starred: nextStarred } : item
    )

    setClustersError("")
    setClusters(nextClusters)
    try {
      await persistClusterMetadata(nextClusters)
    } catch (starError) {
      setClustersError(starError.message)
    }
  }

  async function handleDeleteCluster(cluster) {
    const deletedAt = new Date().toISOString()
    const nextClusters = (clusters ?? []).map(item =>
      item.id === cluster.id ? { ...item, deleted_at: deletedAt, starred: false } : item
    )

    setClustersError("")
    setExpandedClusterIds(prev => {
      const next = new Set(prev)
      next.delete(cluster.id)
      return next
    })
    setClusters(nextClusters)
    try {
      await persistClusterMetadata(nextClusters)
    } catch (deleteError) {
      setClustersError(deleteError.message)
    }
  }

  async function handleRestoreCluster(cluster) {
    const nextClusters = (clusters ?? []).map(item =>
      item.id === cluster.id ? { ...item, deleted_at: null } : item
    )

    setClustersError("")
    setClusters(nextClusters)
    try {
      await persistClusterMetadata(nextClusters)
    } catch (restoreError) {
      setClustersError(restoreError.message)
    }
  }

  async function handlePermanentDeleteCluster(cluster) {
    const nextClusters = (clusters ?? []).filter(item => item.id !== cluster.id)

    setClustersError("")
    setExpandedClusterIds(prev => {
      const next = new Set(prev)
      next.delete(cluster.id)
      return next
    })
    setClusters(nextClusters)
    try {
      const snapshot = await loadNoteClusterSnapshot()
      const stored = (snapshot?.clusters ?? []).filter(item => item.id !== cluster.id)
      await saveNoteClusterSnapshot(stored)
    } catch (deleteError) {
      setClustersError(deleteError.message)
    }
  }

  function requestDeleteCluster(cluster) {
    setDeleteConfirm({ itemType: "cluster", mode: "soft", item: cluster })
  }

  function requestPermanentDeleteCluster(cluster) {
    setDeleteConfirm({ itemType: "cluster", mode: "permanent", item: cluster })
  }

  async function handleConfirmClusterDelete() {
    if (!deleteConfirm?.item) return

    setDeleteConfirming(true)
    try {
      if (deleteConfirm.mode === "permanent") {
        await handlePermanentDeleteCluster(deleteConfirm.item)
      } else {
        await handleDeleteCluster(deleteConfirm.item)
      }
      setDeleteConfirm(null)
    } finally {
      setDeleteConfirming(false)
    }
  }

  const deletedClusterSectionProps = {
    expanded: deletedListExpanded,
    onToggleExpanded: () => setDeletedListExpanded(prev => !prev),
    deletedClusters,
    expandedClusterIds,
    activeClusterId,
    focusedNoteKey,
    onToggleClusterExpanded: toggleClusterExpanded,
    onSelectCluster,
    onSelectClusterNote,
    onToggleClusterStar: handleToggleClusterStar,
    onDeleteCluster: requestDeleteCluster,
    onRestoreCluster: handleRestoreCluster,
    onPermanentDeleteCluster: requestPermanentDeleteCluster,
  }

  const collapsedPanelMarkup = user ? (
    <HistoryPanelCollapsedRail
      user={user}
      profile={profile}
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      onToggleCollapsed={onToggleCollapsed}
      onNewChat={onNewChat}
      onRefreshClusters={refreshClusters}
      clustersRefreshing={clustersRefreshing}
      onOpenSidebarSearch={openHistorySidebarSearch}
      onOpenAccount={onOpenAccount}
      conversations={conversations}
      starredConversations={starredConversations}
      starredClusters={starredClusters}
      recentChats={recentChats}
      onSelectConversation={onSelectConversation}
      onSelectCluster={onSelectCluster}
      onToggleClusterExpanded={toggleClusterExpanded}
    />
  ) : (
    <button
      className="history-panel-collapsed-action"
      onClick={onToggleCollapsed}
      aria-expanded="false"
      aria-label="Open history panel"
      title="Open history panel"
    >
      <CollapsedRailIcon src={faviconIcon} className="history-panel-collapsed-icon-logo" />
    </button>
  )

  const expandedPanelMarkup = (
    <>
      <div className={`history-panel-shell${hasExpandedStarredCluster ? " history-panel-shell-starred-cluster-expanded" : ""}`}>
      <div className="history-panel-fixed">
        <div className={`history-panel-top${
          mobileHistorySearchOpen ? " history-panel-top-mobile-search-open" : ""
        }`}>
          <div className="history-panel-logo">
            <PrismLogo
              onClick={isMobileDrawer && mobileDrawerOpen && !mobileHistorySearchOpen ? onToggleCollapsed : undefined}
              ariaLabel={isMobileDrawer && mobileDrawerOpen && !mobileHistorySearchOpen ? "Close sidebar" : "Back to top"}
            />
          </div>

          <div className={`history-panel-mobile-search${
            mobileHistorySearchOpen ? " history-panel-mobile-search-open" : ""
          }`}>
            <input
              ref={mobileHistorySearchInputRef}
              type="search"
              className="history-panel-mobile-search-input"
              value={mobileHistorySearchQuery}
              onChange={(event) => setMobileHistorySearchQuery(event.target.value)}
              placeholder={activeTab === "chats" ? "Search chats" : "Search clusters"}
              aria-label={activeTab === "chats" ? "Search chats" : "Search clusters"}
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
              tabIndex={mobileHistorySearchOpen ? 0 : -1}
              aria-hidden={!mobileHistorySearchOpen}
            />
          </div>

          <div className="history-header-actions">
            {!mobileHistorySearchOpen && (
              <>
                {!isMobileDrawer && onThemeChange && (
                  <HistoryThemeToggleButton theme={theme} onThemeChange={onThemeChange} />
                )}
                <button
                  className={`history-arrow-button${mobileHistorySearchOpen ? " history-arrow-button-open" : ""}`}
                  type="button"
                  onClick={handleHistorySearchButtonClick}
                  aria-label={activeTab === "chats" ? "Search chats" : "Search clusters"}
                  aria-expanded={mobileHistorySearchOpen}
                  title={activeTab === "chats" ? "Search chats" : "Search clusters"}
                >
                  <HistorySearchIcon />
                </button>
              </>
            )}
            {mobileHistorySearchOpen ? (
              <button
                type="button"
                className="history-header-search-close-button"
                onClick={closeMobileHistorySearch}
                aria-label="Close search"
              >
                ×
              </button>
            ) : isMobileDrawer && accountMeta ? (
              <>
                <button
                  type="button"
                  className="history-header-account-button"
                  onClick={onOpenAccount}
                  aria-label={`Open account settings for ${accountMeta.displayName}`}
                >
                  <HistoryAvatar profile={profile} initial={accountMeta.initial} />
                </button>
                {mobileDrawerOpen && (
                  <button
                    type="button"
                    className="history-header-sidebar-close-button"
                    onClick={onToggleCollapsed}
                    aria-label="Close sidebar"
                    title="Close sidebar"
                  >
                    <img
                      className="history-header-sidebar-close-icon"
                      src={triDropdownIcon}
                      alt=""
                      aria-hidden="true"
                    />
                  </button>
                )}
              </>
            ) : (
              <button
                className="history-arrow-button"
                onClick={onToggleCollapsed}
                aria-expanded={true}
                aria-label="Collapse history panel"
                title="Collapse history panel"
              >
                <SidebarIcon />
              </button>
            )}
          </div>
        </div>

        {user && !isMobileDrawer && (
          <button
            className="history-new-button"
            type="button"
            onClick={activeTab === "clusters" ? refreshClusters : onNewChat}
            disabled={activeTab === "clusters" && clustersRefreshing}
            aria-label={activeTab === "clusters" ? "Add clusters" : "New chat"}
            title={activeTab === "clusters" ? "Refresh clusters" : "New chat"}
          >
            {activeTab === "clusters" ? "Add +" : "New +"}
          </button>
        )}

        {user && !mobileHistorySearchOpen && (
          <div
            className="history-tabs"
            role="tablist"
            aria-label="History views"
            data-active={activeTab}
          >
            <span className="history-tabs-indicator" aria-hidden="true" />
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
        )}
      </div>

      {user && (
        <div
          className="history-starred-section history-starred-section-pinned"
          hidden={activeTab !== "chats"}
          aria-hidden={activeTab !== "chats"}
        >
          <div className="history-toolbar history-toolbar-label-only">
            <HistorySectionToggle
              label="Starred"
              expanded={starredListExpanded}
              onToggle={() => setStarredListExpanded(prev => !prev)}
            />
          </div>
          {showStarredSection && displayStarredConversations.length > 0 && (
            <div className="history-list history-starred-list">
              {displayStarredConversations.map(conversation => (
                <HistoryConversationRow
                  key={conversation.id}
                  conversation={conversation}
                  activeId={activeId}
                  onSelectConversation={onSelectConversation}
                  onStar={onToggleStar}
                  onRenameConversation={onRenameConversation}
                  onLabel={onLabelConversation}
                  onDelete={onDeleteConversation}
                  searchHighlightQuery={sidebarSearchHighlightQuery}
                  isMobileDrawer={isMobileDrawer}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {user && (
        <div
          className={`history-starred-section history-starred-section-pinned${
            hasExpandedStarredCluster ? " history-starred-section-cluster-expanded" : ""
          }`}
          hidden={activeTab !== "clusters"}
          aria-hidden={activeTab !== "clusters"}
        >
          <div className="history-toolbar history-toolbar-label-only">
            <HistorySectionToggle
              label="Starred"
              expanded={starredListExpanded}
              onToggle={() => setStarredListExpanded(prev => !prev)}
            />
          </div>
          {showStarredSection && displayStarredClusters.length > 0 && (
            <div className="history-list history-starred-list history-cluster-list">
              {displayStarredClusters.map(cluster => (
                <HistoryClusterRow
                  key={cluster.id}
                  cluster={cluster}
                  expanded={expandedClusterIds.has(cluster.id)}
                  activeClusterId={activeClusterId}
                  focusedNoteKey={focusedNoteKey}
                  onToggleExpanded={toggleClusterExpanded}
                  onSelectCluster={onSelectCluster}
                  onSelectClusterNote={onSelectClusterNote}
                  onStar={handleToggleClusterStar}
                  onDelete={requestDeleteCluster}
                  searchHighlightQuery={sidebarSearchHighlightQuery}
                  isMobileDrawer={isMobileDrawer}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {user && (
        <div className={`history-list-toolbar-pinned${
          (activeTab === "chats" && !chatsListExpanded) || (activeTab === "clusters" && !clustersListExpanded)
            ? " history-list-toolbar-pinned-collapsed"
            : ""
        }`}>
          <div className="history-toolbar">
            <HistorySectionToggle
              label={listSectionLabel}
              expanded={listExpanded}
              onToggle={toggleListExpanded}
            />
            <HistorySortMenu
              options={activeTab === "chats" ? HISTORY_SORT_OPTIONS : CLUSTER_SORT_OPTIONS}
              value={activeTab === "chats" ? sortMode : clusterSortMode}
              onChange={activeTab === "chats" ? setSortMode : setClusterSortMode}
              ariaLabel={activeTab === "chats" ? "Sort chats" : "Sort clusters"}
              colorOptions={activeTab === "chats" ? CHAT_LABEL_OPTIONS : null}
            />
          </div>
        </div>
      )}

      {user && !chatsListExpanded && !isHistorySidebarSearchActive && (
        <div hidden={activeTab !== "chats"} aria-hidden={activeTab !== "chats"}>
          <HistoryDeletedSection pinned={false} {...deletedSectionProps} isMobileDrawer={isMobileDrawer} />
        </div>
      )}

      {user && !clustersListExpanded && !isHistorySidebarSearchActive && (
        <div hidden={activeTab !== "clusters"} aria-hidden={activeTab !== "clusters"}>
          <HistoryDeletedClusterSection pinned={false} {...deletedClusterSectionProps} isMobileDrawer={isMobileDrawer} />
        </div>
      )}

      <div className={`history-panel-main${
        showMainListSection ? " history-panel-main-above-deleted" : ""
      }`}>
      {user ? (
        <>
          <div
            hidden={activeTab !== "chats" || !showMainListSection}
            aria-hidden={activeTab !== "chats" || !showMainListSection}
          >
              {error && <p className="history-error">{error}</p>}
              {!loading && conversations.length === 0 && !isHistorySidebarSearchActive && (
                <p className="history-empty">Split a chat and it will appear here automatically.</p>
              )}
              {isHistorySidebarSearchActive && displayHistoryEntries.length === 0 && (
                <p className="history-empty">No chats match your search.</p>
              )}

              <div className="history-list">
                {loading && conversations.length === 0 ? (
                  <HistoryListSkeleton count={8} variant="chat" />
                ) : (
                displayHistoryEntries.map(entry => {
                  if (entry.type === "divider") {
                    return (
                      <div key={`divider-${entry.platform}`} className="history-platform-divider">
                        {entry.label}
                      </div>
                    )
                  }

                  const conversation = entry.conversation
                  return (
                    <HistoryConversationRow
                      key={conversation.id}
                      conversation={conversation}
                      activeId={activeId}
                      onSelectConversation={onSelectConversation}
                      onStar={onToggleStar}
                      onRenameConversation={onRenameConversation}
                      onLabel={onLabelConversation}
                      onDelete={onDeleteConversation}
                      searchHighlightQuery={sidebarSearchHighlightQuery}
                      isMobileDrawer={isMobileDrawer}
                    />
                  )
                })
                )}
              </div>
          </div>

          <div
            hidden={activeTab !== "clusters" || !showMainListSection}
            aria-hidden={activeTab !== "clusters" || !showMainListSection}
          >
              {clustersError && <p className="history-error">{clustersError}</p>}
              {!clustersLoading && clustersLoaded && clusters && clusters.length === 0 && totalNotes > 0 && !isHistorySidebarSearchActive && (
                <p className="history-empty">Click refresh to group your notes by topic.</p>
              )}
              {!clustersLoading && clustersLoaded && clusters && clusters.length === 0 && totalNotes === 0 && !isHistorySidebarSearchActive && (
                <p className="history-empty">Refract a chat to create notes, then clusters will appear here.</p>
              )}
              {isHistorySidebarSearchActive && displayActiveClusters.length === 0 && displayStarredClusters.length === 0 && (
                <p className="history-empty">No clusters match your search.</p>
              )}

              <div className="history-list history-cluster-list">
                {clustersLoading && clusters === null ? (
                  <HistoryListSkeleton count={6} variant="cluster" />
                ) : (
                displayActiveClusters.map(cluster => (
                  <HistoryClusterRow
                    key={cluster.id}
                    cluster={cluster}
                    expanded={expandedClusterIds.has(cluster.id)}
                    activeClusterId={activeClusterId}
                    focusedNoteKey={focusedNoteKey}
                    onToggleExpanded={toggleClusterExpanded}
                    onSelectCluster={onSelectCluster}
                    onSelectClusterNote={onSelectClusterNote}
                    onStar={handleToggleClusterStar}
                    onDelete={requestDeleteCluster}
                    searchHighlightQuery={sidebarSearchHighlightQuery}
                    isMobileDrawer={isMobileDrawer}
                  />
                ))
                )}
              </div>
          </div>
        </>
      ) : (
        <p className="history-empty">Sign in to save chats and see your personal history.</p>
      )}
      </div>

      {user && chatsListExpanded && !isHistorySidebarSearchActive && (
        <div hidden={activeTab !== "chats"} aria-hidden={activeTab !== "chats"}>
          <HistoryDeletedSection pinned {...deletedSectionProps} isMobileDrawer={isMobileDrawer} />
        </div>
      )}

      {user && clustersListExpanded && !isHistorySidebarSearchActive && (
        <div hidden={activeTab !== "clusters"} aria-hidden={activeTab !== "clusters"}>
          <HistoryDeletedClusterSection pinned {...deletedClusterSectionProps} isMobileDrawer={isMobileDrawer} />
        </div>
      )}
      </div>

      {user && !isMobileDrawer && (
        <HistoryAccountSection
          user={user}
          profile={profile}
          onOpenAccount={onOpenAccount}
          onOpenSettings={onOpenSettings}
          chatCount={conversations.length}
          noteCount={totalNotes}
        />
      )}
    </>
  )

  return (
    <>
    <aside
      ref={panelRef}
      className={`history-panel${
        collapsed && !isMobileDrawer ? " history-panel-collapsed" : ""
      }${isResizing ? " history-panel-resizing" : ""}${
        isMobileDrawer ? " history-panel-mobile" : ""
      }${isMobileDrawer && mobileDrawerOpen ? " history-panel-mobile-swipeable" : ""}`}
      style={panelStyle}
      aria-hidden={isMobileDrawer && !mobileDrawerOpen ? true : undefined}
      onPointerDown={mobileSwipeHandlers?.onPointerDown}
      onPointerMove={mobileSwipeHandlers?.onPointerMove}
      onPointerUp={mobileSwipeHandlers?.onPointerUp}
      onPointerCancel={mobileSwipeHandlers?.onPointerCancel}
    >
      <HistoryPanelMobileDropdownContext.Provider value={mobileDropdownContext}>
      {!isMobileDrawer && !collapsed && (
        <div
          className="history-panel-resize-handle"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize history panel"
          onPointerDown={beginResize}
        />
      )}

      {isMobileDrawer || !collapsed ? (
        expandedPanelMarkup
      ) : (
        collapsedPanelMarkup
      )}

      {user && isMobileDrawer && (
        <button
          type="button"
          className="history-new-chat-fab"
          onClick={activeTab === "clusters" ? refreshClusters : onNewChat}
          disabled={activeTab === "clusters" && clustersRefreshing}
          aria-label={activeTab === "clusters" ? "Add clusters" : "New chat"}
          title={activeTab === "clusters" ? "Refresh clusters" : "New chat"}
        >
          {activeTab === "clusters" ? "Add +" : "New +"}
        </button>
      )}

      {user && isMobileDrawer && (
        <button
          type="button"
          className="history-settings-fab"
          onClick={() => onOpenSettings("account")}
          aria-label="Settings"
          title="Settings"
        >
          <HistorySettingsIcon />
        </button>
      )}

      {isMobileDrawer && (
        <div
          ref={handleDropdownPortalRef}
          className="history-panel-dropdown-portal-root"
          aria-hidden="true"
        />
      )}
      </HistoryPanelMobileDropdownContext.Provider>
    </aside>

    {deleteConfirm && (
      <HistoryDeleteConfirmModal
        itemType={deleteConfirm.itemType}
        mode={deleteConfirm.mode}
        itemTitle={deleteConfirm.item.title}
        confirming={deleteConfirming}
        onConfirm={() => { void handleConfirmClusterDelete() }}
        onCancel={() => {
          if (!deleteConfirming) setDeleteConfirm(null)
        }}
      />
    )}
    </>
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

function parseConversationSourceAttachments(value, options = {}) {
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
        if (item?.type === "file" && typeof item.fileName === "string" && item.fileName.trim()) {
          const fileAttachment = {
            type: "file",
            fileName: item.fileName.trim(),
            extension: typeof item.extension === "string" ? item.extension : "",
            lineCount: typeof item.lineCount === "number" ? item.lineCount : 0,
            createdAt: typeof item.createdAt === "string" ? item.createdAt : "",
          }
          if (typeof item.transcript === "string" && item.transcript.trim()) {
            fileAttachment.transcript = normalizeImportedText(item.transcript)
          }
          return [fileAttachment]
        }
        return []
      })
    }
  } catch {
    // Older saved conversations store a single raw URL.
  }

  if (options.sourceType === "file" && trimmed) {
    return [{
      type: "file",
      fileName: trimmed,
      extension: getFileExtension(trimmed).toUpperCase(),
    }]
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

    if (item?.type === "file" && item.fileName?.trim()) {
      const fileAttachment = {
        type: "file",
        fileName: item.fileName.trim(),
      }
      if (item.extension) fileAttachment.extension = item.extension
      if (item.lineCount) fileAttachment.lineCount = item.lineCount
      if (item.transcript?.trim()) {
        fileAttachment.transcript = normalizeImportedText(item.transcript)
      }
      if (item.createdAt) fileAttachment.createdAt = item.createdAt
      return [fileAttachment]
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

function combineUploadedFileTexts(files) {
  return files.reduce((combined, file) => {
    const nextText = file.text?.trim()
    if (!nextText) return combined
    return combined ? prepareContinuedTranscript(combined, nextText).transcript : nextText
  }, "")
}

function uploadedFilesToSourceAttachments(files, createdAt) {
  const timestamp = createdAt || new Date().toISOString()
  return files.map(file => ({
    type: "file",
    fileName: file.fileName,
    extension: file.extension || getFileExtension(file.fileName).toUpperCase(),
    lineCount: file.lineCount || 0,
    transcript: normalizeImportedText(file.text || ""),
    createdAt: timestamp,
  }))
}

function resolveConversationSourceType(attachments, fallbackType = "paste") {
  if (attachments.some(item => item.type === "link")) return "url"
  if (attachments.length === 1 && attachments[0].type === "file") return "file"
  return fallbackType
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
  if (attachment?.type === "file" && attachment.transcript) {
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
  const metaShare = debug.metaShare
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
  if (metaShare) {
    if (metaShare.detail) details.push(metaShare.detail)
    if (metaShare.shareEndpointStatus) details.push(`Meta share page: ${metaShare.shareEndpointStatus}`)
    if (metaShare.hasConversationSnapshot !== undefined) details.push(`Meta snapshot embedded: ${metaShare.hasConversationSnapshot}`)
    if (metaShare.snapshotPopulated !== undefined) details.push(`Meta snapshot populated: ${metaShare.snapshotPopulated}`)
    if (metaShare.messageCount !== undefined) details.push(`Meta messages: ${metaShare.messageCount}`)
  }
  if (metaBrowserExtraction) {
    if (metaBrowserExtraction.finalUrl) details.push(`Browser final URL: ${metaBrowserExtraction.finalUrl}`)
    if (metaBrowserExtraction.pageUnavailable) details.push("Meta page unavailable")
    if (metaBrowserExtraction.hasConversationSnapshot !== undefined) {
      details.push(`Browser snapshot embedded: ${metaBrowserExtraction.hasConversationSnapshot}`)
    }
    if (metaBrowserExtraction.snapshotPopulated !== undefined) {
      details.push(`Browser snapshot populated: ${metaBrowserExtraction.snapshotPopulated}`)
    }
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
  const deepseekShare = debug.deepseekShare
  if (deepseekShare) {
    if (deepseekShare.detail) details.push(deepseekShare.detail)
    if (deepseekShare.shareEndpointStatus) details.push(`DeepSeek share API: ${deepseekShare.shareEndpointStatus}`)
    if (deepseekShare.apiCode !== undefined) details.push(`DeepSeek API code: ${deepseekShare.apiCode}`)
    if (deepseekShare.messageCount !== undefined) details.push(`DeepSeek API messages: ${deepseekShare.messageCount}`)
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

function readStoredCustomKeywords() {
  try {
    return localStorage.getItem(CUSTOM_KEYWORDS_STORAGE_KEY) || ""
  } catch {}
  return ""
}

function useFitWrappedText(ref, enabled, text, maxLines = 1) {
  useLayoutEffect(() => {
    if (!enabled) return undefined

    const element = ref.current
    if (!element) return undefined

    function getLineHeightPx(computedStyle) {
      const fontSize = parseFloat(computedStyle.fontSize)
      const lineHeight = computedStyle.lineHeight
      if (lineHeight === "normal") return fontSize * 1.2
      const parsed = parseFloat(lineHeight)
      if (Number.isNaN(parsed)) return fontSize * 1.2
      if (lineHeight.endsWith("px")) return parsed
      return fontSize * parsed
    }

    function exceedsLimit(size) {
      element.style.fontSize = `${size}px`
      const computedStyle = window.getComputedStyle(element)

      if (maxLines === 1) {
        const maxWidth = element.parentElement?.clientWidth ?? element.clientWidth
        return element.scrollWidth > maxWidth + 1
      }

      const lineHeightPx = getLineHeightPx(computedStyle)
      return element.scrollHeight > lineHeightPx * maxLines + 1
    }

    function fit() {
      element.style.fontSize = ""
      element.classList.remove("hero-title--line-clamped")
      let size = parseFloat(window.getComputedStyle(element).fontSize)
      const minSize = maxLines === 1 ? 18 : 16

      while (size > minSize && exceedsLimit(size)) {
        size -= 0.5
      }

      element.style.fontSize = `${size}px`
      if (exceedsLimit(size)) {
        element.classList.add("hero-title--line-clamped")
      }
    }

    fit()

    const resizeTarget = element.parentElement ?? element
    const resizeObserver = new ResizeObserver(fit)
    resizeObserver.observe(resizeTarget)
    window.addEventListener("resize", fit)

    return () => {
      resizeObserver.disconnect()
      window.removeEventListener("resize", fit)
      element.style.fontSize = ""
      element.classList.remove("hero-title--line-clamped")
    }
  }, [enabled, maxLines, ref, text])
}

export default function App() {
  const [pasteInputRevision, setPasteInputRevision] = useState(0)
  const [pasteInputSeed, setPasteInputSeed] = useState("")
  const [notes, setNotes] = useState([])
  const [conversationNotesTotal, setConversationNotesTotal] = useState(null)
  const [conversationNotesOffset, setConversationNotesOffset] = useState(0)
  const [conversationNotesLoadingMore, setConversationNotesLoadingMore] = useState(false)
  const [noteColors, setNoteColors] = useState({})
  const [notesColorFilter, setNotesColorFilter] = useState(null)
  const [expandedFeedIndex, setExpandedFeedIndex] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [pasteBoxLinkError, setPasteBoxLinkError] = useState(null)
  const [conversationQuery, setConversationQuery] = useState("")
  const [conversationSearchFocused, setConversationSearchFocused] = useState(false)
  const [conversationSearchLoading, setConversationSearchLoading] = useState(false)
  const [conversationSearchError, setConversationSearchError] = useState("")
  const [conversationSearchResult, setConversationSearchResult] = useState(null)
  const [conversationShowRelevantNotesOnly, setConversationShowRelevantNotesOnly] = useState(false)
  const [conversationAnswerCopied, setConversationAnswerCopied] = useState(false)
  const [aiQuery, setAiQuery] = useState("")
  const [aiSearchLoading, setAiSearchLoading] = useState(false)
  const [aiSearchError, setAiSearchError] = useState("")
  const [searchSessions, setSearchSessions] = useState(readStoredSearchSessions)
  const [loadingMessage, setLoadingMessage] = useState("")
  const [transcript, setTranscript] = useState("")
  const [modalSegments, setModalSegments] = useState([])
  const [modalOpen, setModalOpen] = useState(false)
  const [inputCollapsed, setInputCollapsed] = useState(false)
  const [inputCollapseEnabled, setInputCollapseEnabled] = useState(false)
  const [uploadedFileAttachments, setUploadedFileAttachments] = useState([])
  const [sessionSourceAttachments, setSessionSourceAttachments] = useState([])
  const [uploadBtnPop, setUploadBtnPop] = useState(false)
  const [guestPasteTutorialStep, setGuestPasteTutorialStep] = useState(0)
  const guestPasteBlockRef = useRef(null)
  const guestCaptchaTokenRef = useRef("")
  const guestCaptchaSessionRef = useRef("")
  const guestCaptchaExpiryTimeoutRef = useRef(null)
  const [guestCaptchaReady, setGuestCaptchaReady] = useState(false)
  const [guestCaptchaResetKey, setGuestCaptchaResetKey] = useState(0)
  const guestCaptchaEnabled = isGuestCaptchaEnabled()
  const modalScrollYRef = useRef(0)
  const modalScrollLockRef = useRef(false)
  const aiSearchRequestRef = useRef(0)
  const searchCorpusRef = useRef({ promise: null, corpus: null })
  const suppressSearchSessionToggleUntilRef = useRef(0)

  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [profile, setProfile] = useState(null)
  const [authOpen, setAuthOpen] = useState(
    () => typeof window !== "undefined" && window.location.pathname === GUEST_SIGN_IN_PATH,
  )
  const openAuthModal = useCallback(() => {
    setAuthOpen(true)
    openGuestSignInPath()
  }, [])
  const closeAuthModal = useCallback(() => {
    setAuthOpen(false)
    closeGuestSignInPath()
  }, [])
  const [guestLimitModalOpen, setGuestLimitModalOpen] = useState(false)
  const [planLimitModal, setPlanLimitModal] = useState(null)
  const [planUsage, setPlanUsage] = useState(null)
  const handleRefreshPlanUsage = useCallback(() => {
    void refreshPlanUsage(setPlanUsage)
  }, [])
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [deleteConfirming, setDeleteConfirming] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [conversations, setConversations] = useState([])
  const [deletedConversations, setDeletedConversations] = useState([])
  const [activeConversationId, setActiveConversationId] = useState(null)
  const [sessionHeroTitle, setSessionHeroTitle] = useState("")
  const [activeCluster, setActiveCluster] = useState(null)
  const [focusedNoteKey, setFocusedNoteKey] = useState(null)
  const [selectedNoteKeys, setSelectedNoteKeys] = useState([])
  const [editRequestNoteKey, setEditRequestNoteKey] = useState(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState("")
  const [conversationLoadingId, setConversationLoadingId] = useState(null)
  const [historyCollapsed, setHistoryCollapsed] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [mobileSidebarTransitionReady, setMobileSidebarTransitionReady] = useState(false)
  const [mobileSidebarDragging, setMobileSidebarDragging] = useState(false)
  const mobileSlideTrackRef = useRef(null)
  const notesHeaderRef = useRef(null)
  const selectionToolbarPinRafRef = useRef(null)
  const mobileSidebarSwipeEnabledRef = useRef(false)
  const mobileSidebarOpenRef = useRef(false)
  const mobileSidebarClosingRef = useRef(false)
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches
  )
  const [notesFeedView, setNotesFeedView] = useState(readStoredNotesFeedView)
  const [selectionToolbarPin, setSelectionToolbarPin] = useState(null)
  const [guestNavOpen, setGuestNavOpen] = useState(false)
  const [historyActiveTab, setHistoryActiveTab] = useState(
    () => getHistoryTabFromPath() || "chats",
  )

  const closeMobileSidebar = useCallback(() => {
    dismissActiveHistoryMobileMenu()
    if (!isMobileViewport) {
      setMobileSidebarOpen(false)
      return
    }
    if (!mobileSidebarOpenRef.current || mobileSidebarClosingRef.current) return

    mobileSidebarClosingRef.current = true
    animateMobileSidebarClose({
      slideTrackRef: mobileSlideTrackRef,
      startTranslate: 0,
      onComplete: () => {
        mobileSidebarClosingRef.current = false
        setMobileSidebarOpen(false)
      },
    })
  }, [isMobileViewport])

  const finishMobileSidebarClose = useCallback(() => {
    mobileSidebarClosingRef.current = false
    setMobileSidebarOpen(false)
  }, [])

  const openMobileSidebar = useCallback(() => {
    mobileSidebarClosingRef.current = false
    setMobileSidebarOpen(true)
  }, [])

  mobileSidebarOpenRef.current = mobileSidebarOpen
  mobileSidebarSwipeEnabledRef.current = isMobileViewport && mobileSidebarOpen

  const mobileSidebarSwipeHandlers = useMemo(
    () => createMobileSidebarSwipeHandlers({
      slideTrackRef: mobileSlideTrackRef,
      isEnabledRef: mobileSidebarSwipeEnabledRef,
      onDraggingChange: setMobileSidebarDragging,
      onClose: finishMobileSidebarClose,
    }),
    [finishMobileSidebarClose]
  )

  const handleToggleHistoryCollapsed = useCallback(() => {
    if (isMobileViewport) {
      closeMobileSidebar()
      return
    }
    setHistoryCollapsed(prev => !prev)
  }, [closeMobileSidebar, isMobileViewport])

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)")
    const update = () => {
      const mobile = mq.matches
      setIsMobileViewport(mobile)
      if (mobile) {
        setHistoryCollapsed(false)
        setMobileSidebarOpen(false)
      } else {
        setMobileSidebarOpen(false)
      }
    }
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [])

  useEffect(() => {
    setMobileSidebarTransitionReady(false)
    if (!isMobileViewport || !user) return undefined

    let cancelled = false
    let innerFrame = 0
    const outerFrame = requestAnimationFrame(() => {
      innerFrame = requestAnimationFrame(() => {
        if (!cancelled) setMobileSidebarTransitionReady(true)
      })
    })

    return () => {
      cancelled = true
      cancelAnimationFrame(outerFrame)
      cancelAnimationFrame(innerFrame)
    }
  }, [isMobileViewport, user])

  useEffect(() => {
    if (!mobileSidebarOpen) return undefined
    const onKey = (event) => {
      if (event.key === "Escape") closeMobileSidebar()
    }
    document.addEventListener("keydown", onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [mobileSidebarOpen, closeMobileSidebar])

  useEffect(() => {
    if (!mobileSidebarDragging) return undefined
    dismissActiveHistoryMobileMenu()
    return undefined
  }, [mobileSidebarDragging])

  useEffect(() => {
    if (mobileSidebarOpen) return
    const track = mobileSlideTrackRef.current
    if (track && (track.style.transform || track.style.transition)) {
      track.style.transition = "none"
      track.style.transform = ""
      requestAnimationFrame(() => {
        track.style.transition = ""
      })
    }
    setMobileSidebarDragging(false)
    mobileSidebarClosingRef.current = false
  }, [mobileSidebarOpen])

  useEffect(() => {
    if (!guestNavOpen) return undefined
    const onKey = (event) => {
      if (event.key === "Escape") setGuestNavOpen(false)
    }
    const onPointerDown = (event) => {
      const menu = event.target.closest?.(".nav-guest-menu")
      if (!menu) setGuestNavOpen(false)
    }
    document.addEventListener("keydown", onKey)
    document.addEventListener("pointerdown", onPointerDown)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("pointerdown", onPointerDown)
    }
  }, [guestNavOpen])
  const handleHistoryActiveTabChange = useCallback((tab) => {
    setHistoryActiveTab((prev) => {
      if (prev !== tab) {
        setHistoryTabPath(tab)
      }
      return tab
    })
  }, [])
  const [canvasShareStatus, setCanvasShareStatus] = useState(null)
  const [notionExportContext, setNotionExportContext] = useState(null)
  const [googleDocsExportContext, setGoogleDocsExportContext] = useState(null)
  const [obsidianExportContext, setObsidianExportContext] = useState(null)
  const [logseqExportContext, setLogseqExportContext] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsSection, setSettingsSection] = useState("account")
  const [settingsView, setSettingsView] = useState("full")
  const { theme: appTheme, resolvedTheme, setTheme: setAppTheme } = useAppTheme(user)
  const { density: cardDensity, setDensity: setCardDensity } = useCardDensity()
  const {
    detailLevel,
    setDetailLevel,
    splitMode,
    setSplitMode,
    defaultDetailLevel,
    setDefaultDetailLevel,
    defaultSplitMode,
    setDefaultSplitMode,
  } = usePasteDefaults(user)
  const {
    obsidianEnabled,
    setObsidianEnabled,
    logseqEnabled,
    setLogseqEnabled,
    preferences: exportPreferences,
  } = useExportDestinations()
  const [customKeywords, setCustomKeywords] = useState(readStoredCustomKeywords)

  const handleGuestPasteTutorialComplete = useCallback((options = {}) => {
    setGuestPasteTutorialStep(0)
    if (options.resetDefaults) {
      setSplitMode(DEFAULT_SPLIT_MODE)
    }
  }, [setSplitMode])

  useEffect(() => {
    if (guestPasteTutorialStep === 3) {
      setSplitMode(null)
    }
  }, [guestPasteTutorialStep, setSplitMode])

  useEffect(() => {
    if (guestPasteTutorialStep === 0 && splitMode == null) {
      setSplitMode(DEFAULT_SPLIT_MODE)
    }
  }, [guestPasteTutorialStep, setSplitMode, splitMode])

  const conversationCacheRef = useRef(new Map())
  const conversationLoadSeqRef = useRef(0)
  const clusterLoadSeqRef = useRef(0)
  const fetchAccountInFlightRef = useRef(null)
  const lastUserIdRef = useRef(null)
  const activeConversationIdRef = useRef(null)
  const activeClusterIdRef = useRef(null)
  const activeClusterNotesCountRef = useRef(0)
  const animatedNoteKeysRef = useRef(new Set())
  const noteEnterDelaysRef = useRef({})
  const awaitingRevealNoteKeysRef = useRef(new Set())
  const pendingRevealNotesRef = useRef([])
  const revealScrollInFlightRef = useRef(false)
  const notesFeedHandlersRef = useRef({})
  const notesFeedHandlers = useMemo(() => ({
    onExpandInFeed: (...args) => notesFeedHandlersRef.current.onExpandInFeed?.(...args),
    onFocusNote: (...args) => notesFeedHandlersRef.current.onFocusNote?.(...args),
    onToggleSelect: (...args) => notesFeedHandlersRef.current.onToggleSelect?.(...args),
    onEditRequestConsumed: () => notesFeedHandlersRef.current.onEditRequestConsumed?.(),
    onEnterAnimationEnd: (...args) => notesFeedHandlersRef.current.onEnterAnimationEnd?.(...args),
    onColorChange: (...args) => notesFeedHandlersRef.current.onColorChange?.(...args),
    onViewConversation: (...args) => notesFeedHandlersRef.current.onViewConversation?.(...args),
    onExportDestination: (...args) => notesFeedHandlersRef.current.onExportDestination?.(...args),
    onAuthorizeExport: (...args) => notesFeedHandlersRef.current.onAuthorizeExport?.(...args),
    onRename: (...args) => notesFeedHandlersRef.current.onRename?.(...args),
    onDelete: (...args) => notesFeedHandlersRef.current.onDelete?.(...args),
  }), [])
  const [, setEnterAnimationTick] = useState(0)

  const markNotesAsSeen = useCallback((noteList) => {
    if (!noteList?.length) return
    noteList.forEach(note => {
      animatedNoteKeysRef.current.add(getNoteAnimationKey(note))
    })
  }, [])

  const scheduleNotesEnterAnimation = useCallback((noteList) => {
    if (!noteList?.length) return

    const { delays, scheduledKeys } = buildNoteEnterDelays(noteList, animatedNoteKeysRef.current)
    if (scheduledKeys.length === 0) return

    scheduledKeys.forEach(key => animatedNoteKeysRef.current.add(key))
    noteEnterDelaysRef.current = { ...noteEnterDelaysRef.current, ...delays }
    setEnterAnimationTick(tick => tick + 1)
  }, [])

  const clearNoteEnterAnimation = useCallback((animationKey) => {
    if (!(animationKey in noteEnterDelaysRef.current)) return
    const next = { ...noteEnterDelaysRef.current }
    delete next[animationKey]
    noteEnterDelaysRef.current = next
    setEnterAnimationTick(tick => tick + 1)
  }, [])

  const resetNoteEnterAnimations = useCallback(() => {
    animatedNoteKeysRef.current.clear()
    noteEnterDelaysRef.current = {}
    awaitingRevealNoteKeysRef.current = new Set()
    pendingRevealNotesRef.current = []
    revealScrollInFlightRef.current = false
    setEnterAnimationTick(tick => tick + 1)
  }, [])

  const revealNotesAfterScroll = useCallback((noteList) => {
    if (!noteList?.length) return

    const freshNotes = []
    for (const note of noteList) {
      const key = getNoteAnimationKey(note)
      if (animatedNoteKeysRef.current.has(key)) continue
      if (awaitingRevealNoteKeysRef.current.has(key)) continue
      if (pendingRevealNotesRef.current.some(item => getNoteAnimationKey(item) === key)) continue
      freshNotes.push(note)
    }
    if (freshNotes.length === 0) return

    // After the first card is on screen, stream each new note in immediately.
    // Waiting on scroll-settle batches dozens of notes into one dump.
    if (animatedNoteKeysRef.current.size > 0 || revealScrollInFlightRef.current) {
      scheduleNotesEnterAnimation(freshNotes)
      return
    }

    for (const note of freshNotes) {
      const key = getNoteAnimationKey(note)
      pendingRevealNotesRef.current.push(note)
      awaitingRevealNoteKeysRef.current.add(key)
    }
    setEnterAnimationTick(tick => tick + 1)

    revealScrollInFlightRef.current = true

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const panel = document.getElementById("notes-panel")

        const startReveal = () => {
          revealScrollInFlightRef.current = false
          const notesToReveal = pendingRevealNotesRef.current
          pendingRevealNotesRef.current = []
          awaitingRevealNoteKeysRef.current = new Set()
          scheduleNotesEnterAnimation(notesToReveal)
        }

        if (!panel) {
          startReveal()
          return
        }

        const scrollTarget = scrollNotesPanelIntoView(panel)
        waitForScrollSettled(startReveal, { scrollTarget: scrollTarget ?? window })
      })
    })
  }, [scheduleNotesEnterAnimation])

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId
  }, [activeConversationId])

  useEffect(() => {
    activeClusterIdRef.current = activeCluster?.id ?? null
  }, [activeCluster?.id])

  useEffect(() => {
    setNotesColorFilter(null)
  }, [activeConversationId])

  useEffect(() => {
    if (!user?.id || historyLoading) return
    writeCachedConversations(user.id, conversations, deletedConversations)
  }, [user?.id, conversations, deletedConversations, historyLoading])

  const applyConversationViewState = useCallback((viewState, { bumpPasteRevision = true } = {}) => {
    setActiveConversationId(viewState.id)
    setSessionHeroTitle("")
    setTranscript(viewState.transcript)
    setPasteInputSeed(viewState.pasteInputSeed)
    if (bumpPasteRevision) {
      setPasteInputRevision(revision => revision + 1)
    }
    setNotes(viewState.notes)
    setConversationNotesTotal(viewState.notesTotal ?? viewState.notes.length)
    setConversationNotesOffset(viewState.notesOffset ?? 0)
    setConversationNotesLoadingMore(Boolean(viewState.notesLoadingMore))
    markNotesAsSeen(viewState.notes)
    setNoteColors(viewState.noteColors)
    setConversationQuery("")
    setConversationSearchError("")
    setConversationSearchResult(null)
    setError(null)
    setInputCollapsed(true)
    setInputCollapseEnabled(true)
    setUploadedFileAttachments([])
    setSessionSourceAttachments([])
  }, [markNotesAsSeen])

  const deferMarkConversationViewed = useCallback((id) => {
    void markConversationViewed(id)
      .then((viewed) => {
        setConversations(prev => prev.map(item =>
          item.id === id ? { ...item, last_viewed_at: viewed.last_viewed_at } : item
        ))
      })
      .catch(() => {})
  }, [])

  const loadAndApplyConversation = useCallback(async (id, seq, { silent = false, onFirstPaint } = {}) => {
    // Background refresh: replace atomically so the open chat does not reshuffle.
    if (silent) {
      const conversation = await loadConversation(id)
      if (seq !== conversationLoadSeqRef.current) return

      const viewState = buildConversationViewState(conversation)
      conversationCacheRef.current.set(id, viewState)

      if (activeConversationIdRef.current === id) {
        applyConversationViewState(viewState, { bumpPasteRevision: false })
      }
      return
    }

    const pageSize = getNotesFeedPageSize()
    const [conversation, totalCount] = await Promise.all([
      loadConversationMeta(id),
      countConversationCards(id),
    ])
    if (seq !== conversationLoadSeqRef.current) return

    // Small chats: one round-trip for all cards.
    if (totalCount <= pageSize) {
      const cards = totalCount === 0
        ? []
        : await loadConversationCardsPage(id, { from: 0, to: totalCount - 1, newestFirst: false })
      if (seq !== conversationLoadSeqRef.current) return

      const viewState = buildConversationViewState({ ...conversation, cards })
      conversationCacheRef.current.set(id, viewState)

      if (activeConversationIdRef.current === id) {
        applyConversationViewState(viewState)
      }
      onFirstPaint?.()
      deferMarkConversationViewed(id)
      return
    }

    // Large chats: paint newest page first, then prepend older pages.
    const newestPage = await loadConversationCardsPage(id, {
      from: 0,
      to: pageSize - 1,
      newestFirst: true,
    })
    if (seq !== conversationLoadSeqRef.current) return

    let loadedCards = [...newestPage].reverse()
    let loadedCount = loadedCards.length
    const firstViewState = {
      ...buildConversationViewState({ ...conversation, cards: loadedCards }),
      notesTotal: totalCount,
      notesOffset: Math.max(0, totalCount - loadedCount),
      notesLoadingMore: loadedCount < totalCount,
    }

    if (activeConversationIdRef.current === id) {
      applyConversationViewState(firstViewState)
    }
    onFirstPaint?.()
    deferMarkConversationViewed(id)

    while (loadedCount < totalCount) {
      const nextPage = await loadConversationCardsPage(id, {
        from: loadedCount,
        to: loadedCount + pageSize - 1,
        newestFirst: true,
      })
      if (seq !== conversationLoadSeqRef.current) return
      if (nextPage.length === 0) break

      const olderCards = [...nextPage].reverse()
      loadedCards = [...olderCards, ...loadedCards]
      loadedCount = loadedCards.length
      const notesOffset = Math.max(0, totalCount - loadedCount)
      const loadingMore = loadedCount < totalCount

      if (activeConversationIdRef.current === id) {
        const partialView = buildConversationViewState({ ...conversation, cards: loadedCards })
        setNotes(partialView.notes)
        setConversationNotesTotal(totalCount)
        setConversationNotesOffset(notesOffset)
        setConversationNotesLoadingMore(loadingMore)
        markNotesAsSeen(partialView.notes.slice(0, olderCards.length))
      }

      // Yield so the newest notes can paint before the next page fetch.
      await new Promise(resolve => {
        requestAnimationFrame(() => {
          setTimeout(resolve, 0)
        })
      })
    }

    if (seq !== conversationLoadSeqRef.current) return

    const completeViewState = buildConversationViewState({ ...conversation, cards: loadedCards })
    conversationCacheRef.current.set(id, completeViewState)

    if (activeConversationIdRef.current === id) {
      setConversationNotesTotal(completeViewState.notes.length)
      setConversationNotesOffset(0)
      setConversationNotesLoadingMore(false)
    }
  }, [applyConversationViewState, deferMarkConversationViewed, markNotesAsSeen])

  async function fetchAccount() {
    if (fetchAccountInFlightRef.current) {
      return fetchAccountInFlightRef.current
    }

    const request = (async () => {
      setHistoryLoading(true)
      setHistoryError("")
      try {
        void purgeExpiredDeletedConversations().catch(() => {})
        const userId = lastUserIdRef.current
        const [profileResult, conversationData, deletedData, clusterSnapshot] = await Promise.all([
          loadProfile().then(
            value => ({ ok: true, value }),
            error => ({ ok: false, error })
          ),
          loadConversations(),
          loadDeletedConversations(),
          loadNoteClusterSnapshot().catch(() => null),
        ])
        if (profileResult.ok) {
          setProfile(profileResult.value)
        } else {
          setHistoryError(profileResult.error.message)
        }
        void refreshPlanUsage(setPlanUsage)
        setConversations(conversationData)
        setDeletedConversations(deletedData)
        if (userId) {
          writeCachedConversations(userId, conversationData, deletedData)
          if (Array.isArray(clusterSnapshot?.clusters)) {
            writeCachedClusterSnapshot(userId, clusterSnapshot.clusters)
          }
        }
      } catch (error) {
        setHistoryError(error.message)
      } finally {
        setHistoryLoading(false)
      }
    })()

    fetchAccountInFlightRef.current = request
    try {
      await request
    } finally {
      if (fetchAccountInFlightRef.current === request) {
        fetchAccountInFlightRef.current = null
      }
    }
  }

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null)

      if (session?.user) {
        lastUserIdRef.current = session.user.id
        closeAuthModal()
        if (event === "SIGNED_IN" || event === "INITIAL_SESSION") {
          const cached = readCachedConversations(session.user.id)
          if (cached) {
            setConversations(cached.conversations)
            setDeletedConversations(cached.deletedConversations)
          }
          fetchAccount()
        }
      } else if (event === "SIGNED_OUT") {
        clearHistorySidebarCache(lastUserIdRef.current)
        lastUserIdRef.current = null
        setProfile(null)
        setConversations([])
        setDeletedConversations([])
        conversationCacheRef.current.clear()
        setActiveConversationId(null)
        setConversationLoadingId(null)
        setPasteInputSeed("")
        setPasteInputRevision(revision => revision + 1)
        setTranscript("")
        setNotes([])
        setConversationNotesTotal(null)
        setConversationNotesOffset(0)
        setConversationNotesLoadingMore(false)
        setNoteColors({})
        setConversationQuery("")
        setConversationSearchError("")
        setConversationSearchResult(null)
        setError(null)
        setInputCollapsed(false)
        setInputCollapseEnabled(false)
        setUploadedFileAttachments([])
        setSessionSourceAttachments([])
        setModalOpen(false)
        setModalSegments([])
        setLoading(false)
        setLoadingMessage("")
        resetNoteEnterAnimations()
        setPlanLimitModal(null)
        setPlanUsage(null)
      }

      if (event === "INITIAL_SESSION") {
        sessionStorage.removeItem("prism-auth-return")
        setAuthReady(true)
      }
    })

    const authReadyFallback = window.setTimeout(() => {
      setAuthReady(ready => ready || true)
    }, 5000)

    return () => {
      subscription.unsubscribe()
      window.clearTimeout(authReadyFallback)
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_KEYWORDS_STORAGE_KEY, customKeywords)
    } catch {}
  }, [customKeywords])

  useEffect(() => {
    if (user || activeConversationId) return undefined
    void syncGuestUsageFromServer()
  }, [user, activeConversationId])

  useEffect(() => {
    if (!user) {
      setPlanUsage(null)
      return undefined
    }

    void refreshPlanUsage(setPlanUsage)
  }, [user?.id])

  useEffect(() => {
    const anyModalOpen = modalOpen || authOpen || guestLimitModalOpen || Boolean(planLimitModal) || searchOpen || settingsOpen || Boolean(notionExportContext) || Boolean(googleDocsExportContext) || Boolean(obsidianExportContext) || Boolean(logseqExportContext) || Boolean(deleteConfirm)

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
  }, [modalOpen, authOpen, guestLimitModalOpen, planLimitModal, searchOpen, settingsOpen, notionExportContext, googleDocsExportContext, obsidianExportContext, logseqExportContext, deleteConfirm])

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
    closeSettingsModal()
  }

  function openAccountModal() {
    setSettingsSection("account")
    setSettingsView("account")
    setSettingsOpen(true)
  }

  function openSettingsModal(section = "account") {
    const validSections = ["account", "subscription", "appearance", "integrations", "privacy"]
    setSettingsSection(validSections.includes(section) ? section : "account")
    setSettingsView("full")
    setSettingsOpen(true)
    if (user) {
      handleRefreshPlanUsage()
    }
  }

  function closeSettingsModal() {
    setSettingsOpen(false)
    window.setTimeout(() => {
      setSettingsSection("account")
      setSettingsView("full")
    }, 200)
  }

  async function handleExportAllData() {
    if (!(await ensureExportAllowed())) return

    if (user) {
      let exportConversations = await loadAllConversationsForExport()

      if (activeConversationId && notes.length > 0) {
        exportConversations = exportConversations.map(conversation => {
          if (conversation.id !== activeConversationId) return conversation

          return {
            ...conversation,
            transcript: transcript || conversation.transcript,
            cards: notes.map((note, index) => ({
              id: note.id,
              title: note.title,
              content: note.content,
              position: index,
              created_at: note.createdAt ?? note.created_at ?? conversation.created_at,
            })),
          }
        })
      }

      exportPrismDataToMarkdown(exportConversations)
      return
    }

    const trimmedTranscript = String(transcript || "").trim()
    const sessionCards = notes.map(note => ({
      title: note.title,
      content: note.content,
    }))

    if (!trimmedTranscript && sessionCards.length === 0) {
      exportPrismDataToMarkdown([])
      return
    }

    exportPrismDataToMarkdown([{
      title: activeConversationId
        ? conversations.find(conversation => conversation.id === activeConversationId)?.title || "Prism notes"
        : "Prism notes",
      created_at: new Date().toISOString(),
      transcript: trimmedTranscript,
      cards: sessionCards,
    }])
  }

  function openNotionConnectFromSettings() {
    if (!user) {
      openAuthModal()
      return
    }

    const exportConversation = activeConversationId
      ? conversations.find(item => item.id === activeConversationId)
      : null

    let context
    if (exportConversation && notes.length > 0) {
      context = {
        ...buildNotionExportContextForActiveConversation(exportConversation),
        returnTo: "settings",
        autoExportAfterConnect: false,
      }
    } else {
      context = {
        conversation: exportConversation || { id: null, title: "Prism" },
        title: exportConversation?.title || "Prism",
        notes: [],
        returnTo: "settings",
        autoExportAfterConnect: false,
      }
    }

    setSettingsOpen(false)
    setNotionExportContext(context)
  }

  function openGoogleDocsConnectFromSettings() {
    if (!user) {
      openAuthModal()
      return
    }

    const exportConversation = activeConversationId
      ? conversations.find(item => item.id === activeConversationId)
      : null

    let context
    if (exportConversation && notes.length > 0) {
      context = {
        ...buildNotionExportContextForActiveConversation(exportConversation),
        returnTo: "settings",
        autoExportAfterConnect: false,
      }
    } else {
      context = {
        conversation: exportConversation || { id: null, title: "Prism" },
        title: exportConversation?.title || "Prism",
        notes: [],
        returnTo: "settings",
        autoExportAfterConnect: false,
      }
    }

    setSettingsOpen(false)
    setGoogleDocsExportContext(context)
  }

  function collapseAllSearchSessions(sessions) {
    return sessions.map(session => ({ ...session, isExpanded: false }))
  }

  function openSearchModal() {
    setSearchOpen(true)
    setSearchSessions(prev => collapseAllSearchSessions(prev))
    if (user) {
      searchCorpusRef.current = {
        promise: loadSavedCards()
          .then(cards => {
            const corpus = cards.map(normalizeSavedNote)
            searchCorpusRef.current.corpus = corpus
            return corpus
          })
          .catch(() => {
            searchCorpusRef.current = { promise: null, corpus: null }
            return null
          }),
        corpus: null,
      }
    }
  }

  function collapseSearchSessions() {
    setSearchSessions(prev => collapseAllSearchSessions(prev))
  }

  function closeSearchModal() {
    aiSearchRequestRef.current += 1
    setSearchOpen(false)
    setAiQuery("")
    setAiSearchError("")
    setSearchSessions(prev => collapseAllSearchSessions(prev))
    setAiSearchLoading(false)
    searchCorpusRef.current = { promise: null, corpus: null }
  }

  function toggleSearchSession(sessionId) {
    if (Date.now() < suppressSearchSessionToggleUntilRef.current) return

    setSearchSessions(prev => {
      const target = prev.find(session => session.id === sessionId)
      const willExpand = !target?.isExpanded
      return prev.map(session => ({
        ...session,
        isExpanded: session.id === sessionId ? willExpand : false,
      }))
    })
  }

  function clearConversationSearch() {
    setConversationQuery("")
    setConversationSearchError("")
    setConversationSearchResult(null)
    setConversationShowRelevantNotesOnly(false)
    setConversationAnswerCopied(false)
  }

  const visibleNotes = useMemo(
    () => activeCluster?.notes ?? notes,
    [activeCluster, notes]
  )

  async function handleConversationNotesSearch(e) {
    e.preventDefault()
    if (!conversationQuery.trim() || conversationSearchLoading || visibleNotes.length === 0) return

    if (user && !canStartAuthenticatedSearch(planUsage)) {
      openPlanLimitModal(setPlanLimitModal, {
        limitKey: "semanticSearchesPerMonth",
        limits: planUsage?.limits ?? getAccountLimits(user, profile),
      })
      return
    }

    setConversationSearchLoading(true)
    setConversationSearchError("")
    setConversationSearchResult(null)
    setConversationShowRelevantNotesOnly(false)
    setConversationAnswerCopied(false)

    try {
      const corpus = normalizeNotesForSearch(
        visibleNotes.map((note, index) => ({ ...note, id: note.id ?? `session-${index}` }))
      )
      const result = await searchNotes(conversationQuery, corpus)
      setConversationSearchResult(result)
      if (user) {
        applyPlanUsageUpdate(setPlanUsage, result.planUsage)
        void refreshPlanUsage(setPlanUsage)
      }
    } catch (error) {
      if (applyPlanLimitError(error, { setPlanLimitModal, setPlanUsage })) {
        setConversationSearchError("")
      } else {
        setConversationSearchError(error.message)
      }
    } finally {
      setConversationSearchLoading(false)
    }
  }

  const notesWithIndex = useMemo(() => {
    const indexed = visibleNotes.map((note, index) => ({ note, index }))
    // Clusters are already newest-first. Chats store oldest→newest: keep each
    // split in arrival order, but show the newest split above older ones.
    if (activeCluster) return indexed
    return orderNotesNewestBatchFirst(indexed)
  }, [visibleNotes, activeCluster])

  const displayedNotes = useMemo(() => {
    let next = notesWithIndex

    if (conversationSearchResult && conversationShowRelevantNotesOnly) {
      const relevantIds = new Set(
        conversationSearchResult.relevantNotes.map(note => String(note.id))
      )
      next = next.filter(({ note, index }) =>
        relevantIds.has(String(note.id ?? `session-${index}`))
      )
    }

    if (notesColorFilter != null) {
      const matching = []
      const rest = []
      const selectedColor = Number(notesColorFilter)
      for (const entry of next) {
        const key = getNoteColorKey(entry.note, entry.index)
        const rawColor = noteColors[key] ?? entry.note?.colorIndex ?? entry.note?.color_index
        const colorIndex = rawColor == null ? null : Number(rawColor)
        if (
          colorIndex != null &&
          Number.isFinite(colorIndex) &&
          colorIndex % TOPIC_COLORS.length === selectedColor
        ) {
          matching.push(entry)
        } else {
          rest.push(entry)
        }
      }
      if (matching.length > 0) {
        next = [...matching, ...rest]
      }
    }

    return next
  }, [
    notesWithIndex,
    conversationSearchResult,
    conversationShowRelevantNotesOnly,
    notesColorFilter,
    noteColors,
  ])

  const getNoteSizeContext = useMemo(
    () => buildNoteSizeContext({
      searchRelevantNotes: conversationSearchResult?.relevantNotes ?? [],
      totalNotes: visibleNotes.length,
    }),
    [conversationSearchResult, visibleNotes.length]
  )

  const curatedDisplayedNotes = useMemo(
    () => applyCardDensityToFeedNotes(
      prepareNotesFeed(
        displayedNotes,
        (note, index) => getNoteSizeContext(note, index)
      ),
      cardDensity
    ),
    [displayedNotes, getNoteSizeContext, cardDensity]
  )
  const noteFeedRowCapacity = useNoteFeedRowCapacity(cardDensity)

  useEffect(() => {
    if (expandedFeedIndex == null) return
    if (expandedFeedIndex >= curatedDisplayedNotes.length) {
      setExpandedFeedIndex(
        curatedDisplayedNotes.length > 0 ? curatedDisplayedNotes.length - 1 : null
      )
    }
  }, [curatedDisplayedNotes.length, expandedFeedIndex])

  const expandedFeedEntry = expandedFeedIndex != null
    ? curatedDisplayedNotes[expandedFeedIndex] ?? null
    : null

  const handleExpandInFeed = useCallback((feedIndex) => {
    setExpandedFeedIndex(feedIndex)
    if (feedIndex != null) {
      setSelectedNoteKeys([])
      setFocusedNoteKey(null)
    }
  }, [])

  const handleToggleNoteSelection = useCallback((note, index) => {
    const key = getNoteColorKey(note, index)
    setSelectedNoteKeys(prev => (
      prev.includes(key) ? prev.filter(item => item !== key) : [...prev, key]
    ))
    setFocusedNoteKey(key)
  }, [])

  const handleFocusNote = useCallback((note, index) => {
    setFocusedNoteKey(getNoteColorKey(note, index))
  }, [])

  const clearNoteSelection = useCallback(() => {
    setSelectedNoteKeys([])
    setFocusedNoteKey(null)
    setEditRequestNoteKey(null)
    setExpandedFeedIndex(null)
  }, [])

  const clearFocusedNote = clearNoteSelection

  const selectedNoteEntries = useMemo(() => {
    if (!selectedNoteKeys.length) return []
    const keySet = new Set(selectedNoteKeys)
    return curatedDisplayedNotes
      .filter(({ note, index }) => keySet.has(getNoteColorKey(note, index)))
      .map(({ note, index }) => ({
        note,
        index,
        key: getNoteColorKey(note, index),
      }))
  }, [selectedNoteKeys, curatedDisplayedNotes])

  useLayoutEffect(() => {
    const active = isMobileViewport && selectedNoteEntries.length > 0
    if (!active) {
      setSelectionToolbarPin(null)
      return undefined
    }

    const updatePin = () => {
      selectionToolbarPinRafRef.current = null
      const header = notesHeaderRef.current
      const scrollContainer = header?.closest(".app-mobile-main-column")
      const anchor = header?.querySelector(".notes-header-actions")
      if (!header || !scrollContainer || !anchor) {
        setSelectionToolbarPin(null)
        return
      }

      const anchorRect = anchor.getBoundingClientRect()
      const stickTop = scrollContainer.getBoundingClientRect().top

      if (anchorRect.top <= stickTop) {
        setSelectionToolbarPin(prev => {
          const next = {
            top: stickTop,
            left: anchorRect.left,
            width: anchorRect.width,
          }
          if (prev?.top === next.top && prev?.left === next.left && prev?.width === next.width) return prev
          return next
        })
      } else {
        setSelectionToolbarPin(prev => (prev == null ? prev : null))
      }
    }

    const scheduleUpdate = () => {
      if (selectionToolbarPinRafRef.current != null) return
      selectionToolbarPinRafRef.current = requestAnimationFrame(updatePin)
    }

    updatePin()

    const scrollContainer = notesHeaderRef.current?.closest(".app-mobile-main-column")
    scrollContainer?.addEventListener("scroll", scheduleUpdate, { passive: true })
    window.addEventListener("resize", scheduleUpdate)

    return () => {
      scrollContainer?.removeEventListener("scroll", scheduleUpdate)
      window.removeEventListener("resize", scheduleUpdate)
      if (selectionToolbarPinRafRef.current != null) {
        cancelAnimationFrame(selectionToolbarPinRafRef.current)
        selectionToolbarPinRafRef.current = null
      }
    }
  }, [isMobileViewport, selectedNoteEntries.length])

  useEffect(() => {
    setSelectedNoteKeys(prev => {
      const validKeys = prev.filter(key =>
        curatedDisplayedNotes.some(({ note, index }) => getNoteColorKey(note, index) === key)
      )
      return validKeys.length === prev.length ? prev : validKeys
    })
  }, [curatedDisplayedNotes])


  useEffect(() => {
    if (!isMobileViewport || selectedNoteKeys.length === 0) return undefined

    const TAP_MOVE_TOLERANCE_PX = 12
    let pointerStart = null

    function shouldIgnoreDismissTarget(target) {
      if (!(target instanceof Element)) return true
      if (target.closest(".note-card")) return true
      if (target.closest(".history-cluster-note")) return true
      if (target.closest(".note-card-modal-shell")) return true
      if (target.closest(".note-card-options-dialog")) return true
      if (target.closest(".notes-header-note-actions")) return true
      if (target.closest(".notes-selection-toolbar-fixed")) return true
      if (target.closest(".note-card-color-dropdown-portal")) return true
      if (target.closest(".note-card-footer-dropdown")) return true
      if (target.closest(".note-card-footer-menu-portal")) return true
      return false
    }

    function handlePointerDown(event) {
      if (shouldIgnoreDismissTarget(event.target)) {
        pointerStart = null
        return
      }

      pointerStart = {
        x: event.clientX,
        y: event.clientY,
      }
    }

    function handlePointerFinish(event) {
      if (!pointerStart) return

      const moved = Math.hypot(
        event.clientX - pointerStart.x,
        event.clientY - pointerStart.y,
      )
      pointerStart = null

      if (moved > TAP_MOVE_TOLERANCE_PX) return
      if (shouldIgnoreDismissTarget(event.target)) return

      clearNoteSelection()
    }

    function handlePointerCancel() {
      pointerStart = null
    }

    document.addEventListener("pointerdown", handlePointerDown, true)
    document.addEventListener("pointerup", handlePointerFinish, true)
    document.addEventListener("pointercancel", handlePointerCancel, true)
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true)
      document.removeEventListener("pointerup", handlePointerFinish, true)
      document.removeEventListener("pointercancel", handlePointerCancel, true)
    }
  }, [isMobileViewport, selectedNoteKeys.length, clearNoteSelection])

  useEffect(() => {
    if (isMobileViewport || !focusedNoteKey) return undefined

    function handlePointerDown(event) {
      const target = event.target
      if (!(target instanceof Element)) return

      if (target.closest(".note-card")) return
      if (target.closest(".history-cluster-note")) return
      if (target.closest(".note-card-modal-shell")) return
      if (target.closest(".note-card-options-dialog")) return
      if (target.closest(".notes-header-note-actions")) return
      if (target.closest(".notes-selection-toolbar-fixed")) return
      if (target.closest(".note-card-color-dropdown-portal")) return
      if (target.closest(".note-card-footer-dropdown")) return

      clearNoteSelection()
    }

    document.addEventListener("pointerdown", handlePointerDown, true)
    return () => document.removeEventListener("pointerdown", handlePointerDown, true)
  }, [isMobileViewport, focusedNoteKey, clearNoteSelection])

  async function handleAiSearch(e) {
    e.preventDefault()
    const submittedQuery = aiQuery.trim()
    if (!submittedQuery || aiSearchLoading) return
    const requestId = aiSearchRequestRef.current + 1
    aiSearchRequestRef.current = requestId

    setAiSearchLoading(true)
    setAiSearchError("")

    if (user && !canStartAuthenticatedSearch(planUsage)) {
      openPlanLimitModal(setPlanLimitModal, {
        limitKey: "semanticSearchesPerMonth",
        limits: planUsage?.limits ?? getAccountLimits(user, profile),
      })
      setAiSearchLoading(false)
      return
    }

    try {
      let corpus

      if (user) {
        const cached = searchCorpusRef.current
        if (cached.corpus) {
          corpus = cached.corpus
        } else if (cached.promise) {
          corpus = await cached.promise
        }
        if (!corpus) {
          const cards = await loadSavedCards()
          corpus = cards.map(normalizeSavedNote)
          searchCorpusRef.current.corpus = corpus
        }
      } else {
        corpus = normalizeNotesForSearch(
          notes.map((note, index) => ({ ...note, id: `session-${index}` }))
        )
      }

      const result = await searchNotes(submittedQuery, corpus)
      if (requestId !== aiSearchRequestRef.current) return
      if (user) {
        applyPlanUsageUpdate(setPlanUsage, result.planUsage)
        void refreshPlanUsage(setPlanUsage)
      }
      setSearchSessions(prev => {
        const { updated } = upsertSearchSession(prev, submittedQuery, result)
        writeStoredSearchSessions(updated)
        return updated
      })
      suppressSearchSessionToggleUntilRef.current = Date.now() + 400
      setAiQuery("")
    } catch (error) {
      if (requestId !== aiSearchRequestRef.current) return
      if (applyPlanLimitError(error, { setPlanLimitModal, setPlanUsage })) {
        setAiSearchError("")
      } else {
        setAiSearchError(error.message)
      }
    } finally {
      if (requestId === aiSearchRequestRef.current) {
        setAiSearchLoading(false)
      }
    }
  }

  function openFullConversationModal() {
    if (activeCluster) {
      const seen = new Set()
      const segments = (visibleNotes ?? [])
        .filter(note => {
          const source = note?.source?.trim()
          if (!source || seen.has(source)) return false
          seen.add(source)
          return true
        })
        .map(note => ({
          transcript: note.source,
          timestamp: note.createdAt || note.created_at || null,
        }))
      openConversationModal(segments)
      return
    }
    const segments = getConversationSegmentsForView(transcript, activeSourceAttachments, notes)
    openConversationModal(segments)
  }

  function handleViewNoteConversation(note) {
    if (!note?.source?.trim()) return
    openConversationModal([{ transcript: note.source, timestamp: note.createdAt || null }])
  }

  function handleViewSelectedNotesConversation(entries) {
    const segments = (Array.isArray(entries) ? entries : [])
      .map(entry => entry?.note)
      .filter(note => note?.source?.trim())
      .map(note => ({ transcript: note.source, timestamp: note.createdAt || null }))
    openConversationModal(segments)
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

  const resetPasteInput = useCallback((nextInput = "") => {
    setPasteInputSeed(nextInput)
    setPasteBoxLinkError(null)
    setPasteInputRevision(revision => revision + 1)
  }, [])

  const clearGuestCaptchaExpiryTimeout = useCallback(() => {
    if (guestCaptchaExpiryTimeoutRef.current != null) {
      window.clearTimeout(guestCaptchaExpiryTimeoutRef.current)
      guestCaptchaExpiryTimeoutRef.current = null
    }
  }, [])

  const resetGuestCaptcha = useCallback(() => {
    clearGuestCaptchaExpiryTimeout()
    guestCaptchaTokenRef.current = ""
    guestCaptchaSessionRef.current = ""
    setGuestCaptchaReady(false)
    setGuestCaptchaResetKey(key => key + 1)
  }, [clearGuestCaptchaExpiryTimeout])

  const applyGuestCaptchaSession = useCallback((sessionToken, expiresIn, expiresAt) => {
    const token = String(sessionToken || "").trim()
    if (!token) return false

    guestCaptchaSessionRef.current = token
    guestCaptchaTokenRef.current = ""
    setGuestCaptchaReady(true)

    clearGuestCaptchaExpiryTimeout()
    let ttlMs = 0
    if (Number.isFinite(Number(expiresAt))) {
      ttlMs = Math.max(Number(expiresAt) - Date.now(), 0)
    } else if (Number.isFinite(Number(expiresIn))) {
      ttlMs = Math.max(Number(expiresIn) * 1000, 0)
    } else {
      ttlMs = 10 * 60 * 1000
    }
    if (ttlMs > 0) {
      guestCaptchaExpiryTimeoutRef.current = window.setTimeout(() => {
        guestCaptchaSessionRef.current = ""
        setGuestCaptchaReady(false)
        setGuestCaptchaResetKey(key => key + 1)
      }, ttlMs)
    }
    return true
  }, [clearGuestCaptchaExpiryTimeout])

  const handleGuestCaptchaToken = useCallback(async (token) => {
    const trimmed = String(token || "").trim()
    if (!trimmed) {
      resetGuestCaptcha()
      return
    }

    guestCaptchaTokenRef.current = trimmed
    try {
      const headers = await buildPrismApiHeaders({
        guest: true,
        captchaToken: trimmed,
      })
      const response = await fetch("/api/guest/captcha", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...headers,
        },
        body: "{}",
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw Object.assign(
          new Error(data.error || "Verification failed. Please try the check again."),
          { code: data.code, status: response.status },
        )
      }

      const sessionFromHeader = response.headers.get("X-Prism-Captcha-Session")
      const sessionToken = data.sessionToken || sessionFromHeader
      if (!applyGuestCaptchaSession(sessionToken, data.expiresIn, data.expiresAt)) {
        throw new Error("Verification failed. Please try the check again.")
      }
    } catch (error) {
      resetGuestCaptcha()
      if (error?.message) setError(error.message)
    }
  }, [applyGuestCaptchaSession, resetGuestCaptcha])

  const handleGuestCaptchaExpired = useCallback(() => {
    if (guestCaptchaSessionRef.current) return
    resetGuestCaptcha()
  }, [resetGuestCaptcha])

  const handleGuestCaptchaError = useCallback(() => {
    if (guestCaptchaSessionRef.current) return
    resetGuestCaptcha()
  }, [resetGuestCaptcha])

  useEffect(() => {
    if (user) {
      clearGuestCaptchaExpiryTimeout()
      guestCaptchaTokenRef.current = ""
      guestCaptchaSessionRef.current = ""
      setGuestCaptchaReady(false)
    }
  }, [user, clearGuestCaptchaExpiryTimeout])

  useEffect(() => () => {
    clearGuestCaptchaExpiryTimeout()
  }, [clearGuestCaptchaExpiryTimeout])

  async function handleRefract({ input: pasteInput, pendingSourceAttachments }) {
    const continuingConversationId = activeConversationId
    const pendingLinks = pendingSourceAttachments.filter(item => item.type === "link")
    const inputText = pasteInput.trim()
    const fileText = combineUploadedFileTexts(uploadedFileAttachments)
    // Guests keep transcript in session state (no conversation id). Reuse it for
    // re-splits with a new mode/detail level, matching hasContinuingTranscript.
    const canReuseStoredTranscript = Boolean(
      continuingConversationId ||
      (!user && transcript.trim() && (notes.length > 0 || sessionSourceAttachments.length > 0)),
    )
    let text = ""
    let textToRefract = ""
    let hasNewContent = Boolean(inputText || pendingLinks.length > 0 || uploadedFileAttachments.length > 0)

    if (fileText && inputText) {
      const continued = prepareContinuedTranscript(fileText, inputText)
      text = continued.transcript
      textToRefract = continued.refractText
      hasNewContent = continued.hasNewContent || uploadedFileAttachments.length > 0
    } else {
      text = inputText || fileText || (canReuseStoredTranscript ? transcript.trim() : "")
      textToRefract = text
    }

    if (!text && pendingLinks.length === 0) {
      setError("Paste a chat, add a link, or upload a file to split.")
      setInputCollapsed(false)
      return
    }

    if (!user) {
      const remainingGuestUses = await getGuestRemainingUses()
      if (remainingGuestUses <= 0) {
        setGuestLimitModalOpen(true)
        return
      }
      if (
        guestCaptchaEnabled &&
        !guestCaptchaSessionRef.current &&
        !guestCaptchaTokenRef.current
      ) {
        setError("Complete the verification check before splitting.")
        setInputCollapsed(false)
        return
      }
    }

    const existingConversation = continuingConversationId
      ? conversations.find(conversation => conversation.id === continuingConversationId)
      : null
    const isContinuingSession = Boolean(
      continuingConversationId || (!user && (transcript.trim() || notes.length > 0)),
    )
    const existingNotes = isContinuingSession ? notes : []
    const existingNoteColors = isContinuingSession ? noteColors : {}
    setLoading(true)
    setError(null)
    setPasteBoxLinkError(null)
    if (!isContinuingSession) {
      setNotes([])
      setNoteColors({})
      setSessionHeroTitle("")
    }
    setInputCollapsed(false)
    setInputCollapseEnabled(false)

    let splitCompleted = false
    let completedDisplayResult = null

    try {
      let apiRequestHeaders = await buildPrismApiHeaders({
        guest: !user,
        captchaToken: guestCaptchaTokenRef.current,
        captchaSession: guestCaptchaSessionRef.current,
      })
      const syncCaptchaSessionFromResponse = (response) => {
        if (user || !response?.headers) return
        const sessionToken = response.headers.get("X-Prism-Captcha-Session")
        if (!sessionToken) return
        applyGuestCaptchaSession(sessionToken)
        apiRequestHeaders = {
          ...apiRequestHeaders,
          "X-Prism-Captcha-Session": sessionToken,
        }
        delete apiRequestHeaders["X-Prism-Captcha-Token"]
      }
      let sourceType = uploadedFileAttachments.length === 1 && !pendingLinks.length && !inputText
        ? "file"
        : "paste"
      let sourceUrl = sourceType === "file" ? uploadedFileAttachments[0].fileName : null
      const shouldPreserveExistingSource = Boolean(continuingConversationId && existingConversation)
      const shouldPreserveSessionSource = !user && sessionSourceAttachments.length > 0
      const shouldAppendToSource = shouldPreserveExistingSource || shouldPreserveSessionSource
      const sourceAttachments = shouldPreserveExistingSource
        ? parseConversationSourceAttachments(existingConversation.source_url, {
          sourceType: existingConversation.source_type,
        })
        : shouldPreserveSessionSource
          ? [...sessionSourceAttachments]
          : []
      const pendingUploadedFiles = uploadedFileAttachments.length > 0
        ? uploadedFilesToSourceAttachments(uploadedFileAttachments)
        : []
      let inputWasUrl = false

      if (pendingLinks.length > 0) {
        inputWasUrl = true
        setLoadingMessage("Fetching conversation...")
        let combinedTranscript = ""

        for (const link of pendingLinks) {
          const res = await fetch(fetchChatApiPath(link.url), {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...apiRequestHeaders,
            },
            body: JSON.stringify({ url: link.url }),
          })
          syncCaptchaSessionFromResponse(res)
          const data = await readJsonResponse(res)
          if (!res.ok) {
            const fetchError = new Error(`${data?.error || "Failed to fetch conversation"}${formatFetchChatDebug(data?.debug)}`)
            fetchError.code = data?.code
            fetchError.status = res.status
            fetchError.isLinkFetchError = true
            fetchError.linkErrorMessage = data?.error || "Failed to fetch conversation."
            throw fetchError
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
        inputWasUrl = isUrl(text)

        if (inputWasUrl) {
          sourceType = "url"
          sourceUrl = text
          setLoadingMessage("Fetching conversation...")
          const res = await fetch(fetchChatApiPath(text), {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...apiRequestHeaders,
            },
            body: JSON.stringify({ url: text }),
          })
          syncCaptchaSessionFromResponse(res)
          const data = await readJsonResponse(res)
          if (!res.ok) {
            const fetchError = new Error(`${data?.error || "Failed to fetch conversation"}${formatFetchChatDebug(data?.debug)}`)
            fetchError.code = data?.code
            fetchError.status = res.status
            fetchError.isLinkFetchError = true
            fetchError.linkErrorMessage = data?.error || "Failed to fetch conversation."
            throw fetchError
          }
          if (!data?.transcript) throw new Error("The chat link response did not include a transcript.")
          text = data.transcript
          textToRefract = data.transcript
        }
      }

      if (continuingConversationId || (!user && transcript.trim() && (inputText || fileText))) {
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
        } else if (pendingUploadedFiles.length > 0) {
          pendingUploadedFiles.forEach(file => {
            sourceAttachments.push({ ...file, createdAt: batchTimestamp })
          })
          if (inputText && hasNewContent && textToRefract) {
            sourceAttachments.push({ type: "text", text: textToRefract, createdAt: batchTimestamp })
          }
        } else if (hasNewContent && textToRefract) {
          sourceAttachments.push({ type: "text", text: textToRefract, createdAt: batchTimestamp })
        }

        sourceUrl = serializeConversationSourceAttachments(sourceAttachments) || (shouldPreserveExistingSource ? existingConversation.source_url : null) || sourceUrl
        sourceType = resolveConversationSourceType(
          sourceAttachments,
          shouldPreserveExistingSource ? existingConversation.source_type || sourceType : sourceType,
        )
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
      } else if (pendingUploadedFiles.length > 0 && !pendingLinks.length && !inputWasUrl) {
        batchTimestamp = batchTimestamp || new Date().toISOString()
        const attachments = pendingUploadedFiles.map(file => ({ ...file, createdAt: batchTimestamp }))
        if (inputText && hasNewContent && textToRefract) {
          attachments.push({ type: "text", text: textToRefract, createdAt: batchTimestamp })
        }
        sourceUrl = serializeConversationSourceAttachments(attachments)
        sourceType = resolveConversationSourceType(attachments, "paste")
      } else if (hasNewContent && textToRefract) {
        batchTimestamp = new Date().toISOString()
        sourceUrl = serializeConversationSourceAttachments([{
          type: "text",
          text: textToRefract,
          createdAt: batchTimestamp,
        }])
        sourceType = "paste"
      }

      const importLimitReason = getImportLimitBlockReason(user, planUsage, textToRefract.length)
      if (importLimitReason) {
        openPlanLimitModal(setPlanLimitModal, {
          limitKey: importLimitReason,
          limits: user
            ? (planUsage?.limits ?? getAccountLimits(user, profile))
            : getGuestImportLimits(),
          message: !user && importLimitReason === 'maxCharsPerImport'
            ? `Imports are limited to ${getGuestImportLimits().maxCharsPerImport?.toLocaleString()} characters while trying Prism.`
            : "",
          showComingSoon: Boolean(user),
        })
        setLoading(false)
        setLoadingMessage("")
        return
      }

      setTranscript(text)
      setLoadingMessage("Extracting topics...")
      const appendedAt = batchTimestamp || new Date().toISOString()
      const resolvedSplitMode = splitMode || DEFAULT_SPLIT_MODE
      const displayResult = []

      let streamedConversationTitle = ""
      let sessionHeroTitleLocked = false

      const applySessionHeroTitle = (title, { force = false } = {}) => {
        const trimmed = typeof title === "string" ? title.trim() : ""
        if (!trimmed || isContinuingSession) return
        if (sessionHeroTitleLocked && !force) return
        if (force) sessionHeroTitleLocked = true
        setSessionHeroTitle(trimmed)
      }

      const handleStreamedNote = (note) => {
        const displayNote = { ...note, createdAt: appendedAt, detailLevel, splitMode: resolvedSplitMode }
        displayResult.push(displayNote)

        if (displayResult.length === 1) {
          setLoading(false)
          setLoadingMessage("")
          setInputCollapsed(true)
          setInputCollapseEnabled(true)
          clearConversationSearch()
          // Same heading for every split mode: thematic conversationTitle when ready,
          // otherwise the first note until that title streams in.
          if (streamedConversationTitle) {
            applySessionHeroTitle(streamedConversationTitle, { force: true })
          } else {
            applySessionHeroTitle(displayNote.title)
          }
        }

        setNotes(isContinuingSession ? [...existingNotes, ...displayResult] : [...displayResult])
        if (displayResult.length === 1) {
          setNoteColors(isContinuingSession ? existingNoteColors : {})
        }
        revealNotesAfterScroll([displayNote])
      }

      await refractStream(textToRefract, detailLevel, {
        mode: resolvedSplitMode,
        customKeywords,
      }, {
        onNote: handleStreamedNote,
        onConversationTitle: (title) => {
          streamedConversationTitle = title
          // Prefer the thematic chat title as soon as it arrives (all split modes).
          if (displayResult.length >= 1) {
            applySessionHeroTitle(title, { force: true })
          }
        },
        requestHeaders: apiRequestHeaders,
        onDone: (event) => {
          if (typeof event?.conversationTitle === "string" && event.conversationTitle.trim()) {
            streamedConversationTitle = event.conversationTitle.trim()
            applySessionHeroTitle(streamedConversationTitle, { force: true })
          }
          if (!user && event?.guestUsage) {
            void refreshGuestUsageAfterSplit(event.guestUsage)
          }
          if (user) {
            applyPlanUsageUpdate(setPlanUsage, event?.planUsage)
            void refreshPlanUsage(setPlanUsage)
          }
        },
      })

      if (displayResult.length === 0) {
        throw new Error("The split did not return any notes. Try again, or adjust the detail level.")
      }

      completedDisplayResult = displayResult

      // Notes are already in React state, so clear the composer and let the
      // cards reveal immediately. The Supabase write runs in the background.
      resetPasteInput("")
      setUploadedFileAttachments([])

      if (user) {
        // Every split mode uses the same thematic conversationTitle for the chat heading.
        const conversationTitle = streamedConversationTitle
        const savePromise = continuingConversationId
          ? appendConversationWithCards({
            id: continuingConversationId,
            transcript: text,
            notes: displayResult,
            noteColors: {},
            sourceType,
            sourceUrl,
          })
          : saveConversationWithCards({
            transcript: text,
            notes: displayResult,
            noteColors: {},
            sourceType,
            sourceUrl,
            ...(conversationTitle ? { title: conversationTitle } : {}),
          })

        savePromise
          .then(conversation => {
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
            setSessionHeroTitle("")
            conversationCacheRef.current.delete(conversation.id)
          })
          .catch(err => {
            setError(`Your split is shown, but saving to history failed: ${err.message}`)
          })
      } else {
        if (sourceUrl) {
          const attachments = parseConversationSourceAttachments(sourceUrl)
          if (attachments.length > 0) {
            setSessionSourceAttachments(attachments)
          }
        }
      }
      splitCompleted = true
    } catch (err) {
      if (isGuestLimitError(err)) {
        if (err.guestUsage) {
          void refreshGuestUsageAfterSplit(err.guestUsage)
        }
        setGuestLimitModalOpen(true)
      } else if (isGuestCharLimitError(err)) {
        openPlanLimitModal(setPlanLimitModal, {
          limitKey: err.limitKey ?? 'maxCharsPerImport',
          limits: err.limits ?? getGuestImportLimits(),
          message: err.message,
          showComingSoon: false,
        })
      } else if (applyPlanLimitError(err, { setPlanLimitModal, setPlanUsage })) {
        // Plan limit modal opened.
      } else if (isGuestBlockedError(err)) {
        setError("Something went wrong. Please try again in a few minutes.")
      } else if (isGuestCaptchaError(err)) {
        resetGuestCaptcha()
        setError(err.message)
      } else if (err?.isLinkFetchError) {
        setPasteBoxLinkError(err.linkErrorMessage || err.message)
      } else {
        setError(err.message)
      }
    } finally {
      setLoading(false)
      setLoadingMessage("")
      if (splitCompleted) {
        setInputCollapsed(true)
        setInputCollapseEnabled(true)
      }
    }
  }

  function handleUploadButtonClick() {
    if (loading) return
    setUploadBtnPop(true)
  }

  async function handleFileUpload(event) {
    const file = event.target.files?.[0]
    if (!file) return

    setLoading(true)
    setLoadingMessage("Importing file...")
    setError(null)
    setPasteBoxLinkError(null)

    try {
      const text = await extractTextFromUpload(file)
      if (!text) throw new Error("Could not extract any readable text from this file.")

      const extension = getFileExtension(file.name).toUpperCase()
      const lineCount = text.split("\n").filter(line => line.trim()).length
      const isFreshUpload = uploadedFileAttachments.length === 0
        && !transcript.trim()
        && !activeConversationId
        && notes.length === 0

      setUploadedFileAttachments(prev => [
        ...prev,
        {
          id: `${file.name}-${Date.now()}`,
          fileName: file.name,
          extension,
          lineCount,
          text,
        },
      ])
      setPasteInputRevision(revision => revision + 1)
      setInputCollapsed(false)

      if (isFreshUpload) {
        setTranscript("")
        setNotes([])
        setNoteColors({})
        clearConversationSearch()
        setActiveConversationId(null)
        setInputCollapseEnabled(false)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
      setLoadingMessage("")
      event.target.value = ""
    }
  }

  function handleRemoveUploadedFile(fileId) {
    setUploadedFileAttachments(prev => prev.filter(file => file.id !== fileId))
  }

  const handleOpenImportedLink = useCallback((url) => {
    if (!url) return
    window.open(url, "_blank", "noopener,noreferrer")
  }, [])

  const fetchLinkTranscript = useCallback(async (url) => {
    if (!url) return ""
    if (
      !user &&
      guestCaptchaEnabled &&
      !guestCaptchaSessionRef.current &&
      !guestCaptchaTokenRef.current
    ) {
      throw new Error("Complete the verification check before fetching links.")
    }
    const apiRequestHeaders = await buildPrismApiHeaders({
      guest: !user,
      captchaToken: guestCaptchaTokenRef.current,
      captchaSession: guestCaptchaSessionRef.current,
    })
    const res = await fetch(fetchChatApiPath(url), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...apiRequestHeaders,
      },
      body: JSON.stringify({ url }),
    })
    const sessionToken = res.headers.get("X-Prism-Captcha-Session")
    if (!user && sessionToken) {
      applyGuestCaptchaSession(sessionToken)
    }
    const data = await readJsonResponse(res)
    if (!res.ok) {
      throw new Error(data?.error || "Failed to fetch conversation.")
    }
    return typeof data?.transcript === "string" ? data.transcript : ""
  }, [applyGuestCaptchaSession, guestCaptchaEnabled, user])

  function handleNewChat() {
    closeMobileSidebar()
    setHistoryActiveTab("chats")
    setHistoryTabPath("chats", { replace: true })
    resetPasteInput("")
    setTranscript("")
    setNotes([])
    setConversationNotesTotal(null)
    setConversationNotesOffset(0)
    setConversationNotesLoadingMore(false)
    setNoteColors({})
    clearConversationSearch()
    setError(null)
    setPasteBoxLinkError(null)
    setActiveConversationId(null)
    setSessionHeroTitle("")
    clusterLoadSeqRef.current += 1
    activeClusterIdRef.current = null
    activeClusterNotesCountRef.current = 0
    setActiveCluster(null)
    setFocusedNoteKey(null)
    setSelectedNoteKeys([])
    setEditRequestNoteKey(null)
    setExpandedFeedIndex(null)
    setModalOpen(false)
    resetNoteEnterAnimations()
    setInputCollapsed(false)
    setInputCollapseEnabled(false)
    setUploadedFileAttachments([])
    setSessionSourceAttachments([])
  }

  const openClusterProgressively = useCallback((cluster, { ensureIndex = null, animate = true } = {}) => {
    clusterLoadSeqRef.current += 1
    const seq = clusterLoadSeqRef.current

    if (!cluster) {
      activeClusterIdRef.current = null
      activeClusterNotesCountRef.current = 0
      setActiveCluster(null)
      setConversationNotesTotal(null)
      setConversationNotesOffset(0)
      setConversationNotesLoadingMore(false)
      return
    }

    activeClusterIdRef.current = cluster.id
    const allNotes = Array.isArray(cluster.notes) ? cluster.notes : []
    const total = Math.max(cluster.noteCount ?? 0, allNotes.length)
    const pageSize = getNotesFeedPageSize()
    const minInitial = ensureIndex != null && Number.isFinite(ensureIndex) && ensureIndex >= 0
      ? Math.min(allNotes.length, Math.max(pageSize, ensureIndex + 1))
      : Math.min(pageSize, allNotes.length)

    if (allNotes.length <= minInitial) {
      activeClusterNotesCountRef.current = allNotes.length
      setActiveCluster(cluster)
      setConversationNotesTotal(total || allNotes.length)
      setConversationNotesOffset(0)
      setConversationNotesLoadingMore(false)
      if (animate && allNotes.length > 0) {
        scheduleNotesEnterAnimation(allNotes)
      } else if (allNotes.length > 0) {
        markNotesAsSeen(allNotes)
      }
      return
    }

    let loaded = minInitial
    const firstNotes = allNotes.slice(0, loaded)
    activeClusterNotesCountRef.current = loaded
    setActiveCluster({
      ...cluster,
      notes: firstNotes,
      noteCount: total,
    })
    setConversationNotesTotal(total)
    setConversationNotesOffset(0)
    setConversationNotesLoadingMore(true)

    if (animate) {
      scheduleNotesEnterAnimation(firstNotes)
      markNotesAsSeen(allNotes.slice(loaded))
    } else {
      markNotesAsSeen(allNotes)
    }

    const appendMore = () => {
      if (seq !== clusterLoadSeqRef.current) return
      if (activeClusterIdRef.current !== cluster.id) return

      loaded = Math.min(loaded + pageSize, allNotes.length)
      activeClusterNotesCountRef.current = loaded
      const nextNotes = allNotes.slice(0, loaded)
      const loadingMore = loaded < allNotes.length

      setActiveCluster(
        loadingMore
          ? { ...cluster, notes: nextNotes, noteCount: total }
          : cluster
      )
      setConversationNotesLoadingMore(loadingMore)

      if (loadingMore) {
        requestAnimationFrame(() => {
          setTimeout(appendMore, 0)
        })
      }
    }

    requestAnimationFrame(() => {
      setTimeout(appendMore, 0)
    })
  }, [scheduleNotesEnterAnimation, markNotesAsSeen])

  const handleSelectCluster = useCallback((cluster) => {
    closeMobileSidebar()
    if (activeClusterIdRef.current !== cluster?.id) {
      openClusterProgressively(cluster, { animate: true })
    }
    setFocusedNoteKey(null)
    setSelectedNoteKeys([])
    setConversationQuery("")
    setConversationSearchError("")
    setConversationSearchResult(null)
  }, [closeMobileSidebar, openClusterProgressively])

  const handleSelectClusterNote = useCallback((cluster, note, noteIndex) => {
    closeMobileSidebar()
    if (activeClusterIdRef.current !== cluster?.id) {
      openClusterProgressively(cluster, {
        ensureIndex: noteIndex,
        animate: true,
      })
    } else if (
      noteIndex != null
      && noteIndex >= 0
      && noteIndex >= activeClusterNotesCountRef.current
    ) {
      openClusterProgressively(cluster, {
        ensureIndex: noteIndex,
        animate: false,
      })
    }
    setFocusedNoteKey(
      noteIndex != null && noteIndex >= 0 ? getNoteColorKey(note, noteIndex) : null
    )
    setSelectedNoteKeys(
      isMobileViewport && noteIndex != null && noteIndex >= 0
        ? [getNoteColorKey(note, noteIndex)]
        : []
    )
    setConversationQuery("")
    setConversationSearchError("")
    setConversationSearchResult(null)
  }, [closeMobileSidebar, openClusterProgressively, isMobileViewport])

  useEffect(() => {
    if (!isMobileViewport || selectedNoteKeys.length !== 1) return undefined

    const key = selectedNoteKeys[0]
    const frame = requestAnimationFrame(() => {
      document
        .getElementById(`note-card-${key}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" })
    })

    return () => cancelAnimationFrame(frame)
  }, [isMobileViewport, selectedNoteKeys, curatedDisplayedNotes])

  useEffect(() => {
    if (isMobileViewport || !focusedNoteKey) return undefined

    const frame = requestAnimationFrame(() => {
      document
        .getElementById(`note-card-${focusedNoteKey}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" })
    })

    return () => cancelAnimationFrame(frame)
  }, [isMobileViewport, focusedNoteKey, curatedDisplayedNotes])

  async function handleSelectConversation(id) {
    closeMobileSidebar()
    clusterLoadSeqRef.current += 1
    activeClusterIdRef.current = null
    activeClusterNotesCountRef.current = 0
    setActiveCluster(null)
    setConversationNotesLoadingMore(false)
    setFocusedNoteKey(null)
    setSelectedNoteKeys([])
    if (id === activeConversationId) return

    setHistoryError("")
    activeConversationIdRef.current = id
    setActiveConversationId(id)

    const cached = conversationCacheRef.current.get(id)
    if (cached) {
      setConversationLoadingId(null)
      applyConversationViewState(cached)
      deferMarkConversationViewed(id)
      conversationLoadSeqRef.current += 1
      const seq = conversationLoadSeqRef.current
      void loadAndApplyConversation(id, seq, { silent: true }).catch((error) => {
        if (seq !== conversationLoadSeqRef.current) return
        if (activeConversationIdRef.current === id) {
          setHistoryError(error.message)
        }
      })
      return
    }

    setNotes([])
    setConversationNotesTotal(null)
    setConversationNotesOffset(0)
    setConversationNotesLoadingMore(false)
    setNoteColors({})
    setConversationLoadingId(id)

    conversationLoadSeqRef.current += 1
    const seq = conversationLoadSeqRef.current

    try {
      await loadAndApplyConversation(id, seq, {
        onFirstPaint: () => {
          if (seq === conversationLoadSeqRef.current) {
            setConversationLoadingId(null)
          }
        },
      })
    } catch (error) {
      if (seq !== conversationLoadSeqRef.current) return
      setHistoryError(error.message)
      if (activeConversationIdRef.current === id) {
        setActiveConversationId(null)
      }
    } finally {
      if (seq === conversationLoadSeqRef.current) {
        setConversationLoadingId(null)
      }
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
      setDeletedConversations(prev => prev.map(item =>
        item.id === conversation.id ? { ...item, starred: nextStarred } : item
      ))
    } catch (error) {
      setHistoryError(error.message)
    }
  }

  async function handleRenameConversation(conversation, nextTitle) {
    const trimmed = String(nextTitle || "").trim()
    if (!trimmed || trimmed === conversation.title) return

    setHistoryError("")
    try {
      await updateConversationTitle(conversation.id, trimmed)
      conversationCacheRef.current.delete(conversation.id)
      setConversations(prev => prev.map(item =>
        item.id === conversation.id ? { ...item, title: trimmed } : item
      ))
      setDeletedConversations(prev => prev.map(item =>
        item.id === conversation.id ? { ...item, title: trimmed } : item
      ))
    } catch (error) {
      setHistoryError(error.message)
    }
  }

  async function handleLabelConversation(conversation, colorId) {
    const isValidOption = colorId === "none" || CHAT_LABEL_COLORS.some(color => color.id === colorId)
    if (!isValidOption) return

    const storedColor = colorId === "none" ? null : colorId

    setHistoryError("")
    try {
      await updateConversationLabelColor(conversation.id, storedColor)
      conversationCacheRef.current.delete(conversation.id)
      setConversations(prev => prev.map(item =>
        item.id === conversation.id ? { ...item, label_color: storedColor } : item
      ))
      setDeletedConversations(prev => prev.map(item =>
        item.id === conversation.id ? { ...item, label_color: storedColor } : item
      ))
    } catch (error) {
      setHistoryError(error.message)
    }
  }

  async function handleDeleteConversation(conversation) {
    setHistoryError("")
    try {
      const { deleted_at: deletedAt } = await softDeleteConversation(conversation.id)
      conversationCacheRef.current.delete(conversation.id)
      const deletedConversation = { ...conversation, deleted_at: deletedAt }
      setConversations(prev => prev.filter(item => item.id !== conversation.id))
      setDeletedConversations(prev => [deletedConversation, ...prev.filter(item => item.id !== conversation.id)])

      if (conversation.id === activeConversationId) {
        handleNewChat()
      }
    } catch (error) {
      setHistoryError(error.message)
    }
  }

  function requestDeleteConversation(conversation) {
    setDeleteConfirm({ itemType: "chat", mode: "soft", item: conversation })
  }

  async function handleRestoreConversation(conversation) {
    setHistoryError("")
    try {
      await restoreConversation(conversation.id)
      const restoredConversation = { ...conversation, deleted_at: null }
      setDeletedConversations(prev => prev.filter(item => item.id !== conversation.id))
      setConversations(prev => [
        restoredConversation,
        ...prev.filter(item => item.id !== conversation.id),
      ])
    } catch (error) {
      setHistoryError(error.message)
    }
  }

  async function handlePermanentDeleteConversation(conversation) {
    setHistoryError("")
    try {
      await deleteConversation(conversation.id)
      conversationCacheRef.current.delete(conversation.id)
      setDeletedConversations(prev => prev.filter(item => item.id !== conversation.id))

      if (conversation.id === activeConversationId) {
        handleNewChat()
      }
    } catch (error) {
      setHistoryError(error.message)
    }
  }

  function requestPermanentDeleteConversation(conversation) {
    setDeleteConfirm({ itemType: "chat", mode: "permanent", item: conversation })
  }

  async function handleConfirmChatDelete() {
    if (!deleteConfirm) return
    if (deleteConfirm.itemType !== "notes" && !deleteConfirm.item) return

    setDeleteConfirming(true)
    try {
      if (deleteConfirm.itemType === "notes") {
        const items = [...deleteConfirm.items].sort((a, b) => b.index - a.index)
        for (const entry of items) {
          await handleDeleteNote(entry.note, entry.index)
        }
        clearNoteSelection()
      } else if (deleteConfirm.itemType === "note") {
        await handleDeleteNote(deleteConfirm.item, deleteConfirm.index)
        clearNoteSelection()
      } else if (deleteConfirm.mode === "permanent") {
        await handlePermanentDeleteConversation(deleteConfirm.item)
      } else {
        await handleDeleteConversation(deleteConfirm.item)
      }
      setDeleteConfirm(null)
    } finally {
      setDeleteConfirming(false)
    }
  }

  function isSameNote(item, itemIndex, note, index) {
    if (note.id != null && item.id != null) return item.id === note.id
    return itemIndex === index
  }

  function patchNoteList(items, note, index, patch) {
    return items.map((item, itemIndex) => (
      isSameNote(item, itemIndex, note, index) ? { ...item, ...patch } : item
    ))
  }

  function removeNoteFromList(items, note, index) {
    return items.filter((item, itemIndex) => !isSameNote(item, itemIndex, note, index))
  }

  async function handleRenameNote(note, index, { title, content }) {
    if (activeCluster) {
      setActiveCluster(prev => (
        prev ? { ...prev, notes: patchNoteList(prev.notes, note, index, { title, content }) } : prev
      ))
    } else {
      setNotes(prev => patchNoteList(prev, note, index, { title, content }))
    }

    if (note.id && user) {
      setError(null)
      try {
        await updateCard(note.id, { title, content })
        if (activeConversationId) {
          conversationCacheRef.current.delete(activeConversationId)
        }
      } catch (renameError) {
        const revert = { title: note.title, content: note.content }
        if (activeCluster) {
          setActiveCluster(prev => (
            prev ? { ...prev, notes: patchNoteList(prev.notes, note, index, revert) } : prev
          ))
        } else {
          setNotes(prev => patchNoteList(prev, note, index, revert))
        }
        setError(renameError.message)
      }
    }
  }

  async function handleDeleteNote(note, index) {
    const colorKey = getNoteColorKey(note, index)
    const previousColor = noteColors[colorKey]

    if (activeCluster) {
      setActiveCluster(prev => (
        prev ? { ...prev, notes: removeNoteFromList(prev.notes, note, index) } : prev
      ))
    } else {
      setNotes(prev => removeNoteFromList(prev, note, index))
    }

    setNoteColors(prev => {
      const next = { ...prev }
      delete next[colorKey]
      return next
    })
    clearConversationSearch()

    if (note.id && user) {
      setError(null)
      try {
        await deleteCard(note.id)
        if (activeConversationId) {
          conversationCacheRef.current.delete(activeConversationId)
        }
      } catch (deleteError) {
        if (activeCluster) {
          setActiveCluster(prev => {
            if (!prev) return prev
            const nextNotes = [...prev.notes]
            nextNotes.splice(index, 0, note)
            return { ...prev, notes: nextNotes }
          })
        } else {
          setNotes(prev => {
            const nextNotes = [...prev]
            nextNotes.splice(index, 0, note)
            return nextNotes
          })
        }
        if (previousColor !== undefined) {
          setNoteColors(prev => ({ ...prev, [colorKey]: previousColor }))
        }
        setError(deleteError.message)
      }
    }
  }

  function requestDeleteNote(note, index) {
    setDeleteConfirm({ itemType: "note", mode: "permanent", item: note, index })
  }

  async function ensureExportAllowed() {
    if (!user) return true

    if (planUsage && planUsage.guest === false && planUsage.features?.export === false) {
      openPlanLimitModal(setPlanLimitModal, {
        limitKey: "export",
        limits: planUsage.limits ?? getAccountLimits(user, profile),
      })
      return false
    }

    try {
      const data = await authorizeExportFromServer()
      if (data?.planUsage) {
        applyPlanUsageUpdate(setPlanUsage, data.planUsage)
      }
      return true
    } catch (error) {
      if (applyPlanLimitError(error, { setPlanLimitModal, setPlanUsage })) {
        return false
      }
      openPlanLimitModal(setPlanLimitModal, {
        limitKey: "export",
        message: error.message,
        limits: planUsage?.limits ?? getAccountLimits(user, profile),
      })
      return false
    }
  }

  async function handleShareConversation(conversation, destination) {
    setHistoryError("")
    try {
      if (!(await ensureExportAllowed())) return null

      if (destination === "logseq") {
        await openLogseqExport(conversation, { skipAuthorize: true })
        return null
      }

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

  function buildNotionExportNote(note, index, conversation) {
    const noteColorKey = getNoteColorKey(note, index)
    const platform = collectConversationPlatforms({
      ...conversation,
      transcript: conversation?.transcript || transcript,
    })[0]

    return {
      id: note.id ?? null,
      title: note.title,
      content: note.content,
      source: note.source ?? "",
      colorIndex: noteColors[noteColorKey] ?? note.colorIndex ?? note.color_index ?? null,
      splitMode: note.splitMode ?? note.split_mode ?? null,
      conversationId: note.conversationId ?? note.conversation_id ?? conversation?.id ?? null,
      conversationTitle: conversation?.title || "Prism notes",
      conversationSourceType: conversation?.source_type ?? conversation?.sourceType ?? null,
      conversationSourceUrl: conversation?.source_url ?? conversation?.sourceUrl ?? null,
      platform: platform ? PLATFORM_LABELS[platform] || "Other" : "Other",
      createdAt: note.createdAt ?? note.created_at ?? conversation?.created_at ?? null,
    }
  }

  function buildNotionExportContextForActiveConversation(conversation) {
    const storedConversation = conversation?.id
      ? conversations.find(item => item.id === conversation.id)
      : null
    const exportConversation = {
      ...(storedConversation || {}),
      ...(conversation || {}),
      title: storedConversation?.title ?? conversation?.title ?? "Prism notes",
      cards: notes,
      transcript,
    }

    return {
      conversation: conversation || { id: null, title: "Prism notes" },
      title: exportConversation.title || "Prism notes",
      notes: notes.map((note, index) => buildNotionExportNote(note, index, exportConversation)),
    }
  }

  function enrichObsidianExportNotes(exportNotes) {
    const clusterMap = buildClusterTitleMap(
      readCachedClusterSnapshot(user?.id) ?? [],
      exportNotes.map(note => note.id).filter(Boolean)
    )

    return exportNotes.map(note => {
      const color = getNoteCardColor(note.colorIndex)
      return {
        ...note,
        cluster: note.id ? clusterMap.get(String(note.id)) ?? null : null,
        colorName: note.colorIndex == null || color.name === "Default" ? "None" : color.name,
        splitModeLabel: getSplitModeLabel(note.splitMode) || "By Content",
      }
    })
  }

  function resolveExportNoteEntries(selectedEntries) {
    if (selectedEntries?.length) return selectedEntries
    if (activeCluster?.notes?.length) {
      return activeCluster.notes.map(note => {
        const index = notes.findIndex(item => item.id && note.id && item.id === note.id)
        return { note, index: index >= 0 ? index : 0 }
      })
    }
    return notes.map((note, index) => ({ note, index }))
  }

  function buildObsidianExportContext(conversation, { selectedEntries = null } = {}) {
    const exportEntries = resolveExportNoteEntries(selectedEntries)
    let context

    if (!conversation?.id || (conversation.id === activeConversationId && exportEntries.length > 0)) {
      const storedConversation = conversation?.id
        ? conversations.find(item => item.id === conversation.id)
        : null
      const exportConversation = {
        ...(storedConversation || {}),
        ...(conversation || {}),
        title: activeCluster?.title ?? storedConversation?.title ?? conversation?.title ?? "Prism notes",
        cards: notes,
        transcript,
      }
      const exportNotes = exportEntries.map(({ note, index }) =>
        buildNotionExportNote(note, index, exportConversation)
      )
      context = {
        conversation: conversation || { id: null, title: "Prism notes" },
        title: selectedEntries?.length
          ? (exportNotes.length === 1 ? exportNotes[0].title : `${exportNotes.length} notes`)
          : exportConversation.title || "Prism notes",
        notes: enrichObsidianExportNotes(exportNotes),
      }
    } else {
      return null
    }

    return context
  }

  function buildLogseqExportContext(conversation, { selectedEntries = null } = {}) {
    const context = buildObsidianExportContext(conversation, { selectedEntries })
    if (!context) return null

    return {
      ...context,
      clusterName: !selectedEntries?.length && activeCluster?.title ? activeCluster.title : null,
    }
  }

  async function openLogseqExport(conversation, { selectedEntries = null, skipAuthorize = false } = {}) {
    setHistoryError("")
    try {
      if (!skipAuthorize && !(await ensureExportAllowed())) return

      let context = buildLogseqExportContext(conversation, { selectedEntries })

      if (!context) {
        const fullConversation = await loadConversation(conversation.id)
        const shareNotes = fullConversation.cards.map((card, index) =>
          buildNotionExportNote(card, index, fullConversation)
        )
        context = {
          conversation,
          title: fullConversation.title,
          notes: enrichObsidianExportNotes(shareNotes),
          clusterName: null,
        }
      }

      if (!context.notes.length) {
        setHistoryError("This chat has no notes to share yet.")
        return
      }

      setLogseqExportContext(context)
    } catch (error) {
      setHistoryError(error.message)
    }
  }

  async function openObsidianExport(conversation, { selectedEntries = null, skipAuthorize = false } = {}) {
    setHistoryError("")
    try {
      if (!skipAuthorize && !(await ensureExportAllowed())) return

      let context = buildObsidianExportContext(conversation, { selectedEntries })

      if (!context) {
        const fullConversation = await loadConversation(conversation.id)
        const shareNotes = fullConversation.cards.map((card, index) =>
          buildNotionExportNote(card, index, fullConversation)
        )
        context = {
          conversation,
          title: fullConversation.title,
          notes: enrichObsidianExportNotes(shareNotes),
        }
      }

      if (!context.notes.length) {
        setHistoryError("This chat has no notes to share yet.")
        return
      }

      setObsidianExportContext(context)
    } catch (error) {
      setHistoryError(error.message)
    }
  }

  async function openNotionExport(conversation, { autoExportAfterConnect = false } = {}) {
    if (!user) {
      openAuthModal()
      return
    }

    if (!(await ensureExportAllowed())) return

    setHistoryError("")
    try {
      let context

      if (conversation.id === activeConversationId && notes.length > 0) {
        context = buildNotionExportContextForActiveConversation(conversation)
      } else {
        const fullConversation = await loadConversation(conversation.id)
        const shareNotes = fullConversation.cards.map((card, index) =>
          buildNotionExportNote(card, index, fullConversation)
        )
        context = {
          conversation,
          title: fullConversation.title,
          notes: shareNotes,
        }
      }

      if (!context.notes.length) {
        setHistoryError("This chat has no notes to share yet.")
        return
      }

      setNotionExportContext({
        ...context,
        autoExportAfterConnect,
      })
    } catch (error) {
      setHistoryError(error.message)
    }
  }

  async function openGoogleDocsExport(conversation, { autoExportAfterConnect = false } = {}) {
    if (!user) {
      openAuthModal()
      return
    }

    if (!(await ensureExportAllowed())) return

    setHistoryError("")
    try {
      let context

      if (!conversation?.id || (conversation.id === activeConversationId && notes.length > 0)) {
        context = buildNotionExportContextForActiveConversation(conversation)
      } else {
        const fullConversation = await loadConversation(conversation.id)
        const shareNotes = fullConversation.cards.map((card, index) =>
          buildNotionExportNote(card, index, fullConversation)
        )
        context = {
          conversation,
          title: fullConversation.title,
          notes: shareNotes,
        }
      }

      if (!context.notes.length) {
        setHistoryError("This chat has no notes to share yet.")
        return
      }

      setGoogleDocsExportContext({
        ...context,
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

  async function handleNotesPanelShare(conversation, destination) {
    if (!notes.length) return

    if (conversation?.id && conversation.id === activeConversationId) {
      await handleCanvasShare(conversation, destination)
      return
    }

    if (conversation?.id && user) {
      await handleCanvasShare(conversation, destination)
      return
    }

    if (!(await ensureExportAllowed())) return

    setHistoryError("")
    try {
      const title = conversation?.title || "Prism notes"
      const createdAt = conversation?.created_at || notes[0]?.createdAt || notes[0]?.created_at
      const shareNotes = notes.map(note => ({
        title: note.title,
        content: note.content,
      }))

      await exportConversationShare({
        title,
        notes: shareNotes,
        createdAt,
        destination,
      })

      const message = getShareSuccessMessage(destination)
      setCanvasShareStatus({ id: conversation?.id ?? "guest-session", message })
      window.setTimeout(() => {
        setCanvasShareStatus(current => (
          current?.id === (conversation?.id ?? "guest-session") ? null : current
        ))
      }, 2200)
    } catch (error) {
      setHistoryError(error.message)
    }
  }

  async function handleNotesPanelNotionExport(conversation) {
    if (!user) {
      openAuthModal()
      return
    }

    if (!notes.length) {
      setHistoryError("This chat has no notes to share yet.")
      return
    }

    if (!(await ensureExportAllowed())) return

    if (!conversation?.id || conversation.id === activeConversationId) {
      const context = buildNotionExportContextForActiveConversation(conversation)
      if (!context.notes.length) {
        setHistoryError("This chat has no notes to share yet.")
        return
      }

      setNotionExportContext({
        ...context,
        autoExportAfterConnect: false,
      })
      return
    }

    await openNotionExport(conversation)
  }

  async function handleNotesPanelGoogleDocsExport(conversation) {
    if (!user) {
      openAuthModal()
      return
    }

    if (!notes.length) {
      setHistoryError("This chat has no notes to share yet.")
      return
    }

    if (!(await ensureExportAllowed())) return

    if (!conversation?.id || conversation.id === activeConversationId) {
      const context = buildNotionExportContextForActiveConversation(conversation)
      if (!context.notes.length) {
        setHistoryError("This chat has no notes to share yet.")
        return
      }

      setGoogleDocsExportContext({
        ...context,
        autoExportAfterConnect: false,
      })
      return
    }

    await openGoogleDocsExport(conversation)
  }

  async function handleNavLogseqExport(conversation) {
    await openLogseqExport(conversation, {
      selectedEntries: selectedNoteEntries.length > 0 ? selectedNoteEntries : null,
    })
  }

  async function handleNotesPanelLogseqExport(conversation) {
    if (!notes.length) {
      setHistoryError("This chat has no notes to share yet.")
      return
    }

    if (!(await ensureExportAllowed())) return

    const selectedEntries = selectedNoteEntries.length > 0 ? selectedNoteEntries : null

    if (!conversation?.id || conversation.id === activeConversationId) {
      const context = buildLogseqExportContext(conversation, { selectedEntries })
      if (!context?.notes.length) {
        setHistoryError("This chat has no notes to share yet.")
        return
      }

      setLogseqExportContext(context)
      return
    }

    await openLogseqExport(conversation, { selectedEntries, skipAuthorize: true })
  }

  async function handleNavObsidianExport(conversation) {
    await openObsidianExport(conversation, {
      selectedEntries: selectedNoteEntries.length > 0 ? selectedNoteEntries : null,
    })
  }

  async function handleNotesPanelObsidianExport(conversation) {
    if (!notes.length) {
      setHistoryError("This chat has no notes to share yet.")
      return
    }

    if (!(await ensureExportAllowed())) return

    const selectedEntries = selectedNoteEntries.length > 0 ? selectedNoteEntries : null

    if (!conversation?.id || conversation.id === activeConversationId) {
      const context = buildObsidianExportContext(conversation, { selectedEntries })
      if (!context?.notes.length) {
        setHistoryError("This chat has no notes to share yet.")
        return
      }

      setObsidianExportContext(context)
      return
    }

    await openObsidianExport(conversation, { selectedEntries, skipAuthorize: true })
  }

  async function handleExportSingleNote(note, destination) {
    await handleExportNotes([note], destination)
  }

  async function handleExportNotes(notes, destination) {
    const noteList = Array.isArray(notes) ? notes : [notes]
    if (!noteList.length) return

    if (!isExportDestinationEnabled(destination, exportPreferences)) return

    if (!(await ensureExportAllowed())) return

    if (destination === "notion") {
      if (!user) {
        openAuthModal()
        return
      }

      setNotionExportContext({
        conversation: activeConversation || { id: noteList[0].id, title: noteList[0].title },
        title: noteList.length === 1 ? noteList[0].title : `${noteList.length} notes`,
        notes: noteList.map((note, index) => buildNotionExportNote(note, index, activeConversation)),
      })
      return
    }

    if (destination === "google-docs") {
      if (!user) {
        openAuthModal()
        return
      }

      setGoogleDocsExportContext({
        conversation: activeConversation || { id: noteList[0].conversationId ?? noteList[0].conversation_id ?? null, title: noteList[0].title },
        title: noteList.length === 1 ? noteList[0].title : `${noteList.length} notes`,
        notes: noteList.map((note, index) => buildNotionExportNote(note, index, activeConversation)),
      })
      return
    }

    if (destination === "obsidian") {
      const context = buildObsidianExportContext(activeConversation, {
        selectedEntries: noteList.map((note, index) => ({ note, index })),
      })
      if (!context?.notes.length) {
        setHistoryError("No notes to export.")
        return
      }
      setObsidianExportContext(context)
      return
    }

    if (destination === "logseq") {
      const context = buildLogseqExportContext(activeConversation, {
        selectedEntries: noteList.map((note, index) => ({ note, index })),
      })
      if (!context?.notes.length) {
        setHistoryError("No notes to export.")
        return
      }
      setLogseqExportContext(context)
      return
    }

    setHistoryError("")
    try {
      await exportConversationShare({
        title: noteList.length === 1 ? noteList[0].title : `${noteList.length} notes`,
        notes: noteList.map(note => ({ title: note.title, content: note.content })),
        createdAt: noteList[0].createdAt || noteList[0].created_at || activeConversation?.created_at,
        destination,
      })
    } catch (error) {
      setHistoryError(error.message)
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
      const { conversationId, returnTo } = JSON.parse(saved)
      if (returnTo === "settings") {
        setSettingsOpen(true)
        return
      }

      const conversation = conversations.find(item => item.id === conversationId)
      if (conversation) {
        openNotionExport(conversation, { autoExportAfterConnect: true })
      }
    } catch {
      // Ignore malformed OAuth return state.
    }
  }, [user, conversations, activeConversationId, notes])

  useEffect(() => {
    if (!user) return

    const params = new URLSearchParams(window.location.search)
    const googleDocsStatus = params.get("google_docs")
    if (!googleDocsStatus) return

    const googleDocsMessage = params.get("google_docs_message")
    params.delete("google_docs")
    params.delete("google_docs_message")
    const nextSearch = params.toString()
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}`
    window.history.replaceState({}, "", nextUrl)

    if (googleDocsStatus === "error") {
      setHistoryError(googleDocsMessage || "Could not connect Google Docs.")
      sessionStorage.removeItem(GOOGLE_DOCS_RETURN_STORAGE_KEY)
      return
    }

    if (googleDocsStatus !== "connected") return

    const saved = sessionStorage.getItem(GOOGLE_DOCS_RETURN_STORAGE_KEY)
    sessionStorage.removeItem(GOOGLE_DOCS_RETURN_STORAGE_KEY)
    if (!saved) return

    try {
      const { conversationId, returnTo } = JSON.parse(saved)
      if (returnTo === "settings") {
        setSettingsOpen(true)
        return
      }

      const conversation = conversations.find(item => item.id === conversationId)
      if (conversation) {
        openGoogleDocsExport(conversation, { autoExportAfterConnect: true })
      }
    } catch {
      // Ignore malformed OAuth return state.
    }
  }, [user, conversations, activeConversationId, notes])

  const activeConversation = activeConversationId
    ? conversations.find(conversation => conversation.id === activeConversationId)
    : null
  const heroTitleRef = useRef(null)
  const authenticatedHeroTitle = user
    ? `Hello, ${getHistoryAccountMeta(user, profile).displayName}`
    : ""
  const resolvedHeroTitle = activeCluster?.title
    || (activeConversationId && activeConversation?.title)
    || sessionHeroTitle
    || ""
  const isGuestHeroTitle = !user && !resolvedHeroTitle
  const fittedHeroTitleText = resolvedHeroTitle || authenticatedHeroTitle
  useFitWrappedText(
    heroTitleRef,
    !isGuestHeroTitle,
    fittedHeroTitleText,
    isMobileViewport ? 2 : 1
  )
  const activeSourceAttachments = activeConversation
    ? parseConversationSourceAttachments(activeConversation.source_url, {
      sourceType: activeConversation.source_type,
    })
    : sessionSourceAttachments
  const pasteBoxSourceAttachments = useMemo(
    () => backfillAttachmentTranscripts(transcript, activeSourceAttachments),
    [transcript, activeSourceAttachments],
  )
  const activeImportedLinkUrls = activeSourceAttachments
    .filter(item => item.type === "link")
    .map(item => item.url)
  const activeImportedLinkUrl = activeImportedLinkUrls[0] || ""
  const pasteBoxCollapsed = inputCollapseEnabled && inputCollapsed
  const isGuestLanding = !user && !activeConversationId
  // Keep the paste box mounted on desktop clusters to avoid remount thrash;
  // hide it visually instead. Mobile always shows it.
  const hidePasteInputForClusters = historyActiveTab === "clusters" && !isMobileViewport
  const pasteTutorialAvailable = !hidePasteInputForClusters && (isGuestLanding || Boolean(user))
  const activeGuestNavHref = useGuestLandingNavSpy(isGuestLanding, { syncUrl: !authOpen })

  useEffect(() => {
    if (!pasteTutorialAvailable) setGuestPasteTutorialStep(0)
  }, [pasteTutorialAvailable])

  useEffect(() => {
    if (!pasteTutorialAvailable) return

    const params = new URLSearchParams(window.location.search)
    const tutorial = params.get("tutorial")
    if (tutorial !== "1" && tutorial !== "paste") return

    params.delete("tutorial")
    const nextSearch = params.toString()
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash || ""}`
    window.history.replaceState({}, "", nextUrl)
    setGuestPasteTutorialStep(1)
  }, [pasteTutorialAvailable])

  useEffect(() => {
    if (!guestPasteTutorialStep) return undefined

    const handlePointerDown = (event) => {
      const inputBox = guestPasteBlockRef.current?.querySelector(".input-box--tutorial")
      if (inputBox?.contains(event.target)) return
      handleGuestPasteTutorialComplete({ resetDefaults: true })
    }

    document.addEventListener("pointerdown", handlePointerDown)
    return () => document.removeEventListener("pointerdown", handlePointerDown)
  }, [guestPasteTutorialStep, handleGuestPasteTutorialComplete])

  useEffect(() => {
    if (!isGuestLanding) return undefined

    const openGuestPath = (options = {}) => {
      const { scroll = true, replace = false } = options
      const path = getGuestLandingPathFromLocation()
      if (!path) return

      if (!isGuestLandingPath(window.location.pathname) && !window.location.hash) {
        return
      }

      if (path === GUEST_SIGN_IN_PATH) {
        setAuthOpen(true)
        setGuestLandingPath(GUEST_SIGN_IN_PATH, { replace })
        return
      }

      setAuthOpen(false)
      setGuestLandingPath(path, { replace })
      if (scroll) {
        scrollGuestSectionIntoView(path)
      }
    }

    openGuestPath({ scroll: true, replace: true })

    const onPopState = () => {
      openGuestPath({ scroll: true, replace: false })
    }
    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [isGuestLanding])

  useEffect(() => {
    if (!user) {
      if (getHistoryTabFromPath()) {
        setGuestLandingPath(GUEST_HOME_PATH, { replace: true })
      }
      return undefined
    }

    const tabFromPath = getHistoryTabFromPath()
    if (tabFromPath) {
      setHistoryActiveTab(tabFromPath)
    } else {
      setHistoryTabPath(historyActiveTab, { replace: true })
    }

    const onPopState = () => {
      const tab = getHistoryTabFromPath()
      if (tab) setHistoryActiveTab(tab)
    }
    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
    // Only re-bind when auth identity changes; avoid rewriting URL on every tab change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const handleViewActiveAttachment = useCallback((attachmentIndex) => {
    openAttachmentConversationModal(attachmentIndex, activeSourceAttachments)
  }, [activeSourceAttachments, notes, transcript])

  const handleViewUploadedFile = useCallback((fileId) => {
    const file = uploadedFileAttachments.find(item => item.id === fileId)
    if (!file?.text?.trim()) return
    openConversationModal([{ transcript: normalizeImportedText(file.text) }])
  }, [uploadedFileAttachments])

  const handleTogglePasteCollapsed = useCallback(() => {
    setInputCollapsed(prev => !prev)
  }, [])

  const handleExpandPasteBox = useCallback(() => {
    setInputCollapsed(false)
  }, [])
  const noteFeedTotalCount = Math.max(conversationNotesTotal ?? 0, visibleNotes.length)
  const noteFeedSourceOffset = activeCluster ? 0 : conversationNotesOffset
  const notesCountLabel = conversationSearchResult && conversationShowRelevantNotesOnly
    ? `${displayedNotes.length} relevant · ${noteFeedTotalCount} notes`
    : `${noteFeedTotalCount} notes`
  const renderNotesBatchStart = (note) => (
    <>
      <NoteBatchMeta
        note={note}
        compact={isMobileViewport}
        countLabel={notesCountLabel}
        showBatchDetails={cardDensity !== "compact"}
      />
      <div className="note-batch-start-rule" aria-hidden="true" />
      <NotesBatchColorFilter
        value={notesColorFilter}
        onChange={(nextFilter) => {
          startTransition(() => {
            setNotesColorFilter(nextFilter)
          })
        }}
        showViewMenu={isMobileViewport}
        viewValue={notesFeedView}
        onViewChange={(nextView) => {
          setNotesFeedView(nextView)
          if (typeof localStorage !== "undefined") {
            localStorage.setItem(NOTES_FEED_VIEW_STORAGE_KEY, nextView)
          }
        }}
      />
    </>
  )
  const notesPanelConversation = activeConversation || {
    id: null,
    title: "Prism notes",
    created_at: notes[0]?.createdAt || notes[0]?.created_at || null,
  }
  const canViewNotesPanelConversation = Boolean(
    getConversationSegmentsForView(transcript, activeSourceAttachments, notes).length,
  )
  const isMobileNotesSelectionActive = isMobileViewport && selectedNoteEntries.length > 0
  const notesFeedRevealKey = [
    activeCluster?.id ?? activeConversationId ?? "session",
    notesColorFilter ?? "all",
    conversationShowRelevantNotesOnly ? "relevant" : "all",
  ].join(":")
  notesFeedHandlersRef.current = {
    onExpandInFeed: handleExpandInFeed,
    onFocusNote: handleFocusNote,
    onToggleSelect: handleToggleNoteSelection,
    onEditRequestConsumed: () => setEditRequestNoteKey(null),
    onEnterAnimationEnd: clearNoteEnterAnimation,
    onColorChange: (noteColorKey, nextColorIndex) => {
      setNoteColors(prev => {
        const next = { ...prev }
        if (nextColorIndex == null) {
          delete next[noteColorKey]
        } else {
          next[noteColorKey] = nextColorIndex
        }
        return next
      })
      if (activeConversationId) {
        writeStoredNoteColor(activeConversationId, noteColorKey, nextColorIndex)
      }
    },
    onViewConversation: handleViewNoteConversation,
    onExportDestination: handleExportSingleNote,
    onAuthorizeExport: ensureExportAllowed,
    onRename: handleRenameNote,
    onDelete: requestDeleteNote,
  }
  const selectedNotesHeaderToolbar = (
    <SelectedNotesHeaderToolbar
      selectedEntries={selectedNoteEntries}
      noteColors={noteColors}
      onColorChange={(nextColorIndex) => {
        setNoteColors(prev => {
          const next = { ...prev }
          for (const { key } of selectedNoteEntries) {
            if (nextColorIndex == null) {
              delete next[key]
            } else {
              next[key] = nextColorIndex
            }
          }
          return next
        })
        if (activeConversationId) {
          for (const { key } of selectedNoteEntries) {
            writeStoredNoteColor(activeConversationId, key, nextColorIndex)
          }
        }
      }}
      onViewConversation={handleViewSelectedNotesConversation}
      onDelete={() => {
        if (selectedNoteEntries.length === 1) {
          requestDeleteNote(selectedNoteEntries[0].note, selectedNoteEntries[0].index)
          return
        }
        setDeleteConfirm({
          itemType: "notes",
          mode: "permanent",
          items: selectedNoteEntries,
          itemTitle: `${selectedNoteEntries.length} notes`,
        })
      }}
    />
  )
  const notesPanel = visibleNotes.length > 0 ? (
    <div
      id="notes-panel"
      className="notes-panel"
    >
      <div className="notes-header" ref={notesHeaderRef}>
        <div className="notes-header-actions">
          {isMobileNotesSelectionActive ? (
            selectionToolbarPin ? (
              <div className="notes-header-selection-spacer" aria-hidden="true" />
            ) : (
              selectedNotesHeaderToolbar
            )
          ) : (
          <form
            className={`input-box notes-search-form notes-search-form-inline${conversationQuery.trim() || conversationSearchFocused ? " notes-search-form-inline--expanded" : ""}`}
            onSubmit={handleConversationNotesSearch}
          >
          <img
            className="notes-search-input-icon"
            src={aiStarIcon}
            alt=""
            aria-hidden="true"
          />
          <input
            className="notes-search-input"
            value={conversationQuery}
            onChange={(e) => {
              const value = e.target.value
              setConversationQuery(value)
              if (!value.trim()) {
                setConversationSearchError("")
                setConversationSearchResult(null)
                setConversationShowRelevantNotesOnly(false)
              }
            }}
            onFocus={() => setConversationSearchFocused(true)}
            onBlur={() => setConversationSearchFocused(false)}
            placeholder="Ask your notes"
            aria-label="Ask your notes"
            disabled={conversationSearchLoading}
          />
          <button
            className="notes-search-button"
            type="submit"
            disabled={conversationSearchLoading || !conversationQuery.trim()}
          >
            {conversationSearchLoading && <span className="spinner" />}
            {conversationSearchLoading ? "Searching..." : "Ask"}
          </button>
        </form>
          )}
        {!user && !isMobileViewport && (
          <div className="notes-header-secondary-actions">
            <button
              type="button"
              className="notes-header-view-chat-button"
              onClick={openFullConversationModal}
              disabled={!canViewNotesPanelConversation}
              aria-label="View chat"
              title="View chat"
            >
              <img className="notes-header-view-chat-icon" src={eyeIcon} alt="" aria-hidden="true" />
            </button>
            <ShareMenu
              variant="notes-header"
              conversation={notesPanelConversation}
              onShare={handleNotesPanelShare}
              onOpenNotionExport={handleNotesPanelNotionExport}
              onOpenGoogleDocsExport={handleNotesPanelGoogleDocsExport}
              onOpenObsidianExport={handleNotesPanelObsidianExport}
              onOpenLogseqExport={handleNotesPanelLogseqExport}
              shareStatus={canvasShareStatus}
              exportPreferences={exportPreferences}
            />
          </div>
        )}
        </div>
      </div>

      <NotesSelectionToolbarPortal pinStyle={isMobileNotesSelectionActive ? selectionToolbarPin : null}>
        {selectedNotesHeaderToolbar}
      </NotesSelectionToolbarPortal>

      {conversationSearchError && (
        <div className="error-box notes-search-error">{conversationSearchError}</div>
      )}

      {conversationSearchResult && (
        <div className="notes-search-results notes-search-results-inline">
          <div className="notes-search-answer">
            <p className="notes-search-answer-label">Answer</p>
            <p className="notes-search-answer-text">{conversationSearchResult.answer}</p>
            <div className="notes-search-answer-actions">
              <button
                type="button"
                className={`notes-search-copy-button${conversationAnswerCopied ? " notes-search-copy-button-copied" : ""}`}
                onClick={async () => {
                  const answer = conversationSearchResult.answer?.trim()
                  if (!answer) return
                  await navigator.clipboard.writeText(answer)
                  setConversationAnswerCopied(true)
                  setTimeout(() => setConversationAnswerCopied(false), 2000)
                }}
                aria-label={conversationAnswerCopied ? "Copied answer" : "Copy answer"}
                title={conversationAnswerCopied ? "Copied" : "Copy answer"}
              >
                <CopyIcon />
              </button>
              {conversationSearchResult.relevantNotes.length > 0 &&
                conversationSearchResult.relevantNotes.length < visibleNotes.length && (
                <button
                  type="button"
                  className="notes-search-view-notes-button"
                  onClick={() => setConversationShowRelevantNotesOnly(prev => !prev)}
                >
                  <span className="notes-search-view-notes-label">
                    {conversationShowRelevantNotesOnly ? "Show all notes" : "View notes"}
                  </span>
                  {!conversationShowRelevantNotesOnly && (
                    <img className="notes-search-view-notes-icon" src={eyeIcon} alt="" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <NotesFeedFromDisplayed
        className={[
          isMobileViewport ? `notes-feed--${notesFeedView}` : "",
          cardDensity === "compact" ? "notes-feed--density-compact" : "notes-feed--density-comfortable",
        ].filter(Boolean).join(" ")}
        masonry={isMobileViewport && notesFeedView === "grid"}
        displayedNotes={curatedDisplayedNotes}
        progressiveRevealKey={notesFeedRevealKey}
        rowCapacity={noteFeedRowCapacity}
        includeBatchDividers={cardDensity !== "compact"}
        renderBatchStart={renderNotesBatchStart}
        renderBatchDivider={(note) => (
          <NoteBatchMeta
            note={note}
            compact={isMobileViewport}
            showBatchDetails={cardDensity !== "compact"}
          />
        )}
        renderNote={({ note, index, size, feedIndex }) => {
          const noteColorKey = getNoteColorKey(note, index)
          const animationKey = getNoteAnimationKey(note)
          return (
            <NotesFeedNoteCard
              key={note.id ?? index}
              note={note}
              index={index}
              size={size}
              feedIndex={feedIndex}
              noteColorKey={noteColorKey}
              animationKey={animationKey}
              number={activeCluster
                ? getNoteFeedDisplayNumber(index, noteFeedTotalCount, {
                    // Clusters: newest→oldest source → invert so oldest = #1.
                    invert: true,
                    sourceOffset: noteFeedSourceOffset,
                  })
                // Chats: newest split first, chronological within — number by
                // display order so the first note of the latest split is #1.
                : getNoteFeedDisplayNumber(feedIndex, noteFeedTotalCount)}
              colorIndex={noteColors[noteColorKey]}
              selectionMode={isMobileViewport && selectedNoteKeys.length > 0}
              highlighted={
                isMobileViewport
                  ? selectedNoteKeys.includes(noteColorKey)
                  : noteColorKey === focusedNoteKey
              }
              editRequested={editRequestNoteKey === noteColorKey}
              enterDelay={noteEnterDelaysRef.current[animationKey]}
              awaitingReveal={awaitingRevealNoteKeysRef.current.has(animationKey)}
              enableFocusNote={!isMobileViewport}
              handlers={notesFeedHandlers}
            />
          )
        }}
      />

      {conversationNotesLoadingMore && (
        <div className="conversation-notes-loading-more" aria-live="polite">
          <span className="spinner conversation-loading-spinner" aria-hidden="true" />
          <span>
            Loading notes… {visibleNotes.length}/{noteFeedTotalCount}
          </span>
        </div>
      )}

      {expandedFeedEntry && expandedFeedIndex != null && createPortal(
        <NoteCardExpandedModal
          entry={expandedFeedEntry}
          feedIndex={expandedFeedIndex}
          number={activeCluster
            ? getNoteFeedDisplayNumber(expandedFeedEntry.index, noteFeedTotalCount, {
                invert: true,
                sourceOffset: noteFeedSourceOffset,
              })
            : getNoteFeedDisplayNumber(expandedFeedIndex, noteFeedTotalCount)}
          canNavigatePrev={expandedFeedIndex > 0}
          canNavigateNext={expandedFeedIndex < curatedDisplayedNotes.length - 1}
          onClose={() => setExpandedFeedIndex(null)}
          onNavigatePrev={() => setExpandedFeedIndex(prev => {
            if (prev == null || prev <= 0) return prev
            return prev - 1
          })}
          onNavigateNext={() => setExpandedFeedIndex(prev => {
            if (prev == null || prev >= curatedDisplayedNotes.length - 1) return prev
            return prev + 1
          })}
          colorIndex={noteColors[getNoteColorKey(expandedFeedEntry.note, expandedFeedEntry.index)]}
          onColorChange={(nextColorIndex) => {
            const noteColorKey = getNoteColorKey(expandedFeedEntry.note, expandedFeedEntry.index)
            setNoteColors(prev => {
              const next = { ...prev }
              if (nextColorIndex == null) {
                delete next[noteColorKey]
              } else {
                next[noteColorKey] = nextColorIndex
              }
              return next
            })
            if (activeConversationId) {
              writeStoredNoteColor(activeConversationId, noteColorKey, nextColorIndex)
            }
          }}
          onViewConversation={() => handleViewNoteConversation(expandedFeedEntry.note)}
          onExportDestination={(destination) => handleExportSingleNote(expandedFeedEntry.note, destination)}
          onAuthorizeExport={ensureExportAllowed}
          onRename={(nextValues) => handleRenameNote(expandedFeedEntry.note, expandedFeedEntry.index, nextValues)}
          onDelete={() => requestDeleteNote(expandedFeedEntry.note, expandedFeedEntry.index)}
        />,
        document.body
      )}

      {conversationSearchResult && displayedNotes.length === 0 && (
        <p className="notes-empty">No notes in this chat match your question</p>
      )}
    </div>
  ) : null

  if (!authReady) {
    const authReturnPending = typeof sessionStorage !== "undefined"
      && sessionStorage.getItem("prism-auth-return") === "1"

    return (
      <div className="app app-auth-bootstrapping">
        <div className="auth-bootstrap-shell" role="status" aria-live="polite">
          <img className="auth-bootstrap-logo" src={prismLogo} alt="" aria-hidden="true" />
          <span className="auth-bootstrap-spinner" aria-hidden="true" />
          <p className="auth-bootstrap-text">
            {authReturnPending ? "Signing you in…" : "Loading…"}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div
      className={`app${!user ? " app-guest" : ""}${historyActiveTab === "clusters" && !isMobileViewport ? " app-history-clusters" : ""}`}
      data-theme={user ? resolvedTheme : undefined}
    >
      <ConversationModal
        open={modalOpen}
        segments={modalSegments}
        onClose={() => setModalOpen(false)}
      />
      <AuthModal open={authOpen} onClose={closeAuthModal} />
      <GuestLimitModal
        open={guestLimitModalOpen}
        onClose={() => setGuestLimitModalOpen(false)}
      />
      <PlanLimitModal
        open={Boolean(planLimitModal)}
        onClose={() => setPlanLimitModal(null)}
        limitKey={planLimitModal?.limitKey ?? null}
        message={planLimitModal?.message ?? ""}
        limits={planLimitModal?.limits ?? planUsage?.limits ?? null}
        showComingSoon={planLimitModal?.showComingSoon ?? true}
      />
      <SettingsModal
        open={settingsOpen}
        onClose={closeSettingsModal}
        initialSection={settingsSection}
        view={settingsView}
        onEnableNotion={openNotionConnectFromSettings}
        onEnableGoogleDocs={openGoogleDocsConnectFromSettings}
        user={user}
        profile={profile}
        onProfileChange={setProfile}
        planUsage={planUsage}
        onSignOut={handleSignOut}
        theme={appTheme}
        onThemeChange={setAppTheme}
        density={cardDensity}
        onDensityChange={setCardDensity}
        defaultDetailLevel={defaultDetailLevel}
        onDefaultDetailLevelChange={setDefaultDetailLevel}
        defaultSplitMode={defaultSplitMode}
        onDefaultSplitModeChange={setDefaultSplitMode}
        obsidianEnabled={obsidianEnabled}
        onObsidianEnabledChange={setObsidianEnabled}
        logseqEnabled={logseqEnabled}
        onLogseqEnabledChange={setLogseqEnabled}
        onExportData={handleExportAllData}
        onRefreshPlanUsage={handleRefreshPlanUsage}
      />
      {deleteConfirm && (
        <HistoryDeleteConfirmModal
          itemType={deleteConfirm.itemType}
          mode={deleteConfirm.mode}
          itemTitle={deleteConfirm.itemType === "notes" ? deleteConfirm.itemTitle : deleteConfirm.item.title}
          confirming={deleteConfirming}
          onConfirm={() => { void handleConfirmChatDelete() }}
          onCancel={() => {
            if (!deleteConfirming) setDeleteConfirm(null)
          }}
        />
      )}
      {notionExportContext && (
        <NotionExportModal
          exportContext={notionExportContext}
          onClose={() => setNotionExportContext(null)}
        />
      )}
      {googleDocsExportContext && (
        <GoogleDocsExportModal
          exportContext={googleDocsExportContext}
          onClose={() => setGoogleDocsExportContext(null)}
        />
      )}
      {obsidianExportContext && (
        <ObsidianExportModal
          exportContext={obsidianExportContext}
          onClose={() => setObsidianExportContext(null)}
        />
      )}
      {logseqExportContext && (
        <LogseqExportModal
          exportContext={logseqExportContext}
          onClose={() => setLogseqExportContext(null)}
        />
      )}
      <SearchModalFlow
        open={searchOpen}
        onClose={closeSearchModal}
        onCloseStart={collapseSearchSessions}
        searchSessions={searchSessions}
        onToggleSearchSession={toggleSearchSession}
        query={aiQuery}
        onQueryChange={setAiQuery}
        onSubmit={handleAiSearch}
        loading={aiSearchLoading}
        error={aiSearchError}
        signedIn={Boolean(user)}
        onSignIn={() => {
          openAuthModal()
        }}
        onViewConversation={handleViewNoteConversation}
        onExportDestination={handleExportSingleNote}
        onAuthorizeExport={ensureExportAllowed}
      />

      <div
        className={`app-body${user ? " app-body-authenticated" : ""}${
          user && isMobileViewport && !mobileSidebarOpen ? " app-mobile-sidebar-closed" : ""
        }${mobileSidebarOpen ? " app-mobile-sidebar-open" : ""}${
          mobileSidebarDragging ? " app-mobile-sidebar-dragging" : ""
        }${
          user && isMobileViewport && mobileSidebarTransitionReady ? " app-mobile-sidebar-ready" : ""
        }`}
      >
        {user && isMobileViewport && (
          <button
            type="button"
            className="mobile-sidebar-backdrop"
            aria-label="Close sidebar"
            aria-hidden={!mobileSidebarOpen}
            tabIndex={mobileSidebarOpen ? 0 : -1}
            onClick={closeMobileSidebar}
          />
        )}
        <div className="app-mobile-slide-track" ref={mobileSlideTrackRef}>
        {user && (
          <HistoryPanel
            user={user}
            profile={profile}
            conversations={conversations}
            deletedConversations={deletedConversations}
            activeId={activeConversationId}
            loading={historyLoading}
            error={historyError}
            collapsed={isMobileViewport ? false : historyCollapsed}
            isMobileDrawer={isMobileViewport}
            mobileDrawerOpen={mobileSidebarOpen}
            mobileSwipeHandlers={mobileSidebarSwipeHandlers}
            onToggleCollapsed={handleToggleHistoryCollapsed}
            onNewChat={handleNewChat}
            onSelectConversation={handleSelectConversation}
            onSelectCluster={handleSelectCluster}
            onSelectClusterNote={handleSelectClusterNote}
            activeClusterId={activeCluster?.id ?? null}
            focusedNoteKey={focusedNoteKey}
            onRenameConversation={handleRenameConversation}
            onLabelConversation={handleLabelConversation}
            onDeleteConversation={requestDeleteConversation}
            onPermanentDeleteConversation={requestPermanentDeleteConversation}
            onRestoreConversation={handleRestoreConversation}
            onToggleStar={handleToggleStar}
            onOpenAccount={openAccountModal}
            onOpenSettings={openSettingsModal}
            onActiveTabChange={handleHistoryActiveTabChange}
            syncedActiveTab={historyActiveTab}
            theme={appTheme}
            onThemeChange={setAppTheme}
          />
        )}

        <div className="app-mobile-main-column">
        <nav className={`nav${!user ? " nav-guest" : " nav-authenticated"}${guestNavOpen ? " nav-guest-menu-open" : ""}`}>
          {user && isMobileViewport && (
            <div className="nav-mobile-start">
              <button
                type="button"
                className="nav-sidebar-toggle"
                aria-label={mobileSidebarOpen ? "Close sidebar" : "Open sidebar"}
                aria-expanded={mobileSidebarOpen}
                onClick={() => (mobileSidebarOpen ? closeMobileSidebar() : openMobileSidebar())}
              >
                <img className="nav-sidebar-toggle-icon" src={triDropdownIcon} alt="" aria-hidden="true" />
              </button>
              <NavMobileLogoMenu />
            </div>
          )}
          {!user && (
            <div className="nav-start">
              <div className="nav-logo">
                <PrismLogo homeHref={GUEST_HOME_PATH} />
              </div>
            </div>
          )}
          {!user && (
            <div className="nav-guest-menu">
              <button
                type="button"
                className="nav-guest-menu-toggle"
                aria-label={guestNavOpen ? "Close menu" : "Open menu"}
                aria-expanded={guestNavOpen}
                aria-controls="guest-nav-sections"
                onClick={() => setGuestNavOpen(prev => !prev)}
              >
                <NavMenuIcon />
              </button>
              <div id="guest-nav-sections" className="nav-sections" aria-label="Page sections">
                {GUEST_NAV_SECTIONS.map(({ label, href }) => (
                  <a
                    key={href}
                    className={`nav-section-link${activeGuestNavHref === href ? " nav-section-link--active" : ""}`}
                    href={href}
                    aria-current={activeGuestNavHref === href ? "true" : undefined}
                    onClick={(event) => {
                      handleGuestNavSectionClick(event, href)
                      setGuestNavOpen(false)
                    }}
                  >
                    {label}
                  </a>
                ))}
              </div>
            </div>
          )}
          <div className="nav-actions">
            {!user && (
              <button
                type="button"
                className="btn-refract btn-refract-idle nav-sign-in-btn"
                onClick={() => openAuthModal()}
              >
                Sign in
              </button>
            )}
            {user && isMobileViewport && (activeConversationId || activeCluster) && (
              <HistoryThemeToggleButton
                theme={appTheme}
                onThemeChange={setAppTheme}
                className="nav-theme-button"
                iconClassName="nav-theme-button-icon"
              />
            )}
            {user && isMobileViewport && (activeConversationId || activeCluster) && (
              <button
                type="button"
                className="nav-new-chat-button"
                onClick={handleNewChat}
                aria-label="New chat"
                title="New chat"
              >
                <img className="nav-new-chat-icon" src={addIcon} alt="" aria-hidden="true" />
              </button>
            )}
            {user && (activeConversationId || activeCluster) && (
              <button
                type="button"
                className="nav-view-chats-button"
                onClick={openFullConversationModal}
                aria-label="View Chats"
                title="View Chats"
              >
                <img className="nav-view-chats-icon" src={eyeIcon} alt="" aria-hidden="true" />
              </button>
            )}
            {isMobileViewport ? (
              user && (activeConversationId || activeCluster) && visibleNotes.length > 0 && (
                <div className="nav-export-slot">
                  <ShareMenu
                    variant="nav"
                    conversation={notesPanelConversation}
                    onShare={handleCanvasShare}
                    onOpenNotionExport={openNotionExport}
                    onOpenGoogleDocsExport={openGoogleDocsExport}
                    onOpenObsidianExport={handleNavObsidianExport}
                    onOpenLogseqExport={handleNavLogseqExport}
                    shareStatus={canvasShareStatus}
                    exportPreferences={exportPreferences}
                  />
                </div>
              )
            ) : (
              user && (activeConversationId || activeCluster) && visibleNotes.length > 0 && (
                <ShareMenu
                  variant="nav"
                  conversation={notesPanelConversation}
                  onShare={handleCanvasShare}
                  onOpenNotionExport={openNotionExport}
                  onOpenGoogleDocsExport={openGoogleDocsExport}
                  onOpenObsidianExport={handleNavObsidianExport}
                  onOpenLogseqExport={handleNavLogseqExport}
                  shareStatus={canvasShareStatus}
                  exportPreferences={exportPreferences}
                />
              )
            )}
            {user && (
              <>
                {isMobileViewport && !(activeConversationId || activeCluster) && (
                  <HistoryThemeToggleButton
                    theme={appTheme}
                    onThemeChange={setAppTheme}
                    className="nav-theme-button"
                    iconClassName="nav-theme-button-icon"
                  />
                )}
                <button
                  className="nav-search-button"
                  onClick={openSearchModal}
                  aria-label="Search notes"
                  title="Search notes"
                >
                  <SearchIcon />
                </button>
              </>
            )}
          </div>
        </nav>

        <main className="container">
        <div className="hero">
          <h1
            ref={heroTitleRef}
            className={`hero-title${
              isGuestHeroTitle ? " hero-title-guest" : ""
            }`}
          >
            {resolvedHeroTitle
              ? resolvedHeroTitle
              : user
                ? authenticatedHeroTitle
                : (
                  <span className="hero-title-guest-line2 hero-title-guest-line2--semibold">
                    Remember{" "}
                    <span className="hero-title-guest-line2-accent">Everything</span>
                  </span>
                )}
          </h1>
          {!activeConversationId && !activeCluster && !sessionHeroTitle && (
            <p className="hero-subtitle">
              {user ? "What do you want to remember today?" : (
                <>
                  Split your long AI chats to manageable, structured notes.
                  <br />
                  Try below.
                </>
              )}
            </p>
          )}
        </div>

        <div
          ref={pasteTutorialAvailable ? guestPasteBlockRef : undefined}
          className={isGuestLanding
            ? `guest-paste-block${guestPasteTutorialStep > 0 ? " guest-paste-block--tutorial" : ""}`
            : `input-box-host${guestPasteTutorialStep > 0 ? " guest-paste-block--tutorial" : ""}${
              hidePasteInputForClusters ? " input-box-host--clusters-hidden" : ""
            }`}
          aria-hidden={hidePasteInputForClusters ? true : undefined}
        >
          <PasteInputBox
            revision={pasteInputRevision}
            initialInput={pasteInputSeed}
            activeSourceAttachments={pasteBoxSourceAttachments}
            activeImportedLinkUrl={activeImportedLinkUrl}
            transcript={transcript}
            uploadedFileAttachments={uploadedFileAttachments}
            onRemoveUploadedFile={handleRemoveUploadedFile}
            onViewUploadedFile={handleViewUploadedFile}
            pasteBoxCollapsed={pasteBoxCollapsed}
            inputCollapseEnabled={inputCollapseEnabled}
            onToggleCollapsed={handleTogglePasteCollapsed}
            onExpand={handleExpandPasteBox}
            hasContinuingTranscript={Boolean(
              (activeConversationId && transcript.trim()) ||
              (!user && transcript.trim() && (notes.length > 0 || sessionSourceAttachments.length > 0)),
            )}
            loading={loading}
            loadingMessage={loadingMessage}
            detailLevel={detailLevel}
            onDetailLevelChange={setDetailLevel}
            splitMode={splitMode}
            customKeywords={customKeywords}
            onSplitModeChange={setSplitMode}
            onCustomKeywordsChange={setCustomKeywords}
            onRefract={handleRefract}
            onFileUpload={handleFileUpload}
            onOpenLink={handleOpenImportedLink}
            onFetchLinkTranscript={fetchLinkTranscript}
            onViewActiveAttachment={handleViewActiveAttachment}
            formatTimestamp={formatHistoryTimestamp}
            uploadBtnPop={uploadBtnPop}
            onUploadBtnAnimationEnd={() => setUploadBtnPop(false)}
            onUploadButtonClick={handleUploadButtonClick}
            guestMode={!user}
            guestCaptchaEnabled={guestCaptchaEnabled}
            guestCaptchaReady={guestCaptchaReady}
            guestCaptchaResetKey={guestCaptchaResetKey}
            onGuestCaptchaToken={handleGuestCaptchaToken}
            onGuestCaptchaExpired={handleGuestCaptchaExpired}
            onGuestCaptchaError={handleGuestCaptchaError}
            linkError={pasteBoxLinkError}
            onLinkErrorClear={() => setPasteBoxLinkError(null)}
            {...(pasteTutorialAvailable ? {
              guestPasteTutorialStep,
              onGuestPasteTutorialStart: () => setGuestPasteTutorialStep(1),
              onGuestPasteTutorialAdvance: () => setGuestPasteTutorialStep(prev => prev + 1),
              onGuestPasteTutorialComplete: handleGuestPasteTutorialComplete,
            } : {})}
          />

        {isGuestLanding && notesPanel}
        {isGuestLanding && (
          <>
            <div className="guest-frame-lines">
              <div className="hero-line" aria-hidden="true" />
              <div className="guest-works-with-band">
                <GuestWordmarkMarquee />
              </div>
            </div>
            <div className="hero-line hero-line-bottom" aria-hidden="true" />
            <section id="what-is-prism" className="guest-what-is-prism">
              <p className="guest-what-is-prism-text">
                <span className="guest-what-is-prism-lead">Your Second Brain.</span>
              </p>
              <p className="guest-what-is-prism-text guest-what-is-prism-text--secondary">
                <span className="guest-what-is-prism-lead">
                  <span className="guest-what-is-prism-emphasis">Prism turns</span> every scattered conversation
                  <br className="guest-what-is-br guest-what-is-br--mobile" />
                  {" "}into <span className="guest-what-is-prism-emphasis">structured</span>,
                  <br className="guest-what-is-br guest-what-is-br--desktop" />
                  {" "}<span className="guest-what-is-prism-emphasis">searchable notes.</span>
                  <br className="guest-what-is-br guest-what-is-br--mobile" />
                  {" "}<span className="guest-what-is-prism-emphasis">All AI chats in one place.</span>
                  <br />
                  Designed for the <span className="guest-what-is-prism-emphasis">multi AI life we live today.</span>
                </span>
              </p>
            </section>
            <section id="features" className="guest-features" aria-label="Features">
              <GuestFeatures />
            </section>
            <GuestPrivacy />
            <GuestPricing onSignIn={() => openAuthModal()} />
            <GuestConnect />
          </>
        )}
        </div>

        {error && <div className="error-box">{error}</div>}

        {conversationLoadingId && activeConversationId === conversationLoadingId && (
          <div className="conversation-loading" aria-live="polite">
            <span className="spinner conversation-loading-spinner" aria-hidden="true" />
            <span className="conversation-loading-label">Loading chat…</span>
          </div>
        )}

        {!isGuestLanding && notesPanel}
        </main>
        </div>
        </div>
      </div>
    </div>
  )
}
