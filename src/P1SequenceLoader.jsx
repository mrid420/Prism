import { useEffect, useState } from "react"
import anim2 from "../assets/anim2.webp"

const WORD_DURATION_MS = 2000

const LOADING_WORDS = [
  "Refracting...",
  "Splitting...",
  "Diffracting...",
  "Scattering...",
  "Dispersing...",
  "Diverging...",
  "Parsing...",
  "Sorting...",
]

/** Warm the animated WebP into cache so the first extract paint is instant. */
function warmExtractionAnim() {
  if (typeof window === "undefined") return
  const img = new Image()
  img.decoding = "async"
  img.src = anim2
  if (typeof img.decode === "function") {
    void img.decode().catch(() => {})
  }
}

warmExtractionAnim()

function pickNextWord(current) {
  const options = LOADING_WORDS.filter((word) => word !== current)
  return options[Math.floor(Math.random() * options.length)] ?? LOADING_WORDS[0]
}

export default function P1SequenceLoader({ className }) {
  const [word, setWord] = useState(() => pickNextWord(""))

  useEffect(() => {
    let cancelled = false
    let timeoutId = 0

    const scheduleNext = () => {
      timeoutId = window.setTimeout(() => {
        if (cancelled) return
        setWord((current) => pickNextWord(current))
        scheduleNext()
      }, WORD_DURATION_MS)
    }

    scheduleNext()

    return () => {
      cancelled = true
      window.clearTimeout(timeoutId)
    }
  }, [])

  return (
    <div className="input-textarea-extraction-loader">
      <img
        src={anim2}
        alt=""
        className={className}
        draggable={false}
        decoding="async"
        fetchPriority="high"
      />
      <p className="input-textarea-extraction-status">
        <span className="input-textarea-extraction-status__base">{word}</span>
        {/* Dark mode uses gradient clip on this node; light mode uses the inner track window */}
        <span className="input-textarea-extraction-status__sheen" aria-hidden="true">
          <span className="input-textarea-extraction-status__sheen-text">{word}</span>
        </span>
      </p>
    </div>
  )
}
