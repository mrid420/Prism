import { useEffect, useRef, useState } from "react"
import LottieImport from "lottie-react"
import feature1Artwork from "../assets/JSONs/f1.webp"
import aynAni from "../assets/JSONs/ayn_ani.json"
import clusterAni from "../assets/JSONs/cluster_ani.json"
import controlsAni from "../assets/JSONs/controls_ani.json"
import shareAni from "../assets/JSONs/share_ani.json"

// Vite serves lottie-react as a CJS module object; unwrap the real component.
const Lottie = typeof LottieImport === "function" ? LottieImport : LottieImport?.default

const DEFAULT_ANI_IDLE_FRAME = 0
const SHARE_ANI_IDLE_FRAME = 55
const CONTROLS_ANI_IDLE_FRAME = 64
const MOBILE_LAYOUT_QUERY = "(max-width: 767px)"

function useIsMobileLayout() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(MOBILE_LAYOUT_QUERY).matches : false,
  )

  useEffect(() => {
    const mediaQuery = window.matchMedia(MOBILE_LAYOUT_QUERY)
    const handleChange = () => setIsMobile(mediaQuery.matches)
    handleChange()
    mediaQuery.addEventListener("change", handleChange)
    return () => mediaQuery.removeEventListener("change", handleChange)
  }, [])

  return isMobile
}

const GUEST_FEATURE_ROWS = [
  [
    {
      id: "split-notes",
      wide: true,
      lead: true,
      image: feature1Artwork,
      imageAlt: "Light passing through a prism and splitting into notes",
      lines: [
        "Split AI Chats",
        "To Notes",
      ],
      backText: (
        <>
          <strong className="guest-features-card__back-text-emphasis">
            Paste any AI conversation or share chat link from any AI tool - Claude, ChatGPT, Gemini and more. Prism automatically splits it into clean, organised notes.
          </strong>{" "}
          <span className="guest-features-card__back-text-muted">
            No more infinite scrolling old chats. Prism works with any piece of text.
          </span>
        </>
      ),
    },
    {
      id: "semantic-search",
      lead: true,
      animation: aynAni,
      text: "Ask Your Notes",
      backText: (
        <>
          <strong className="guest-features-card__back-text-emphasis">
            Semantic search understands what you mean, not just what you type.
          </strong>{" "}
          <span className="guest-features-card__back-text-muted">
            Ask a question and Prism searches across every note in your database and pulls the answer for
            you.
          </span>
        </>
      ),
    },
  ],
  [
    {
      id: "clustering",
      lead: true,
      animation: clusterAni,
      text: "Auto Clusters",
      backText: (
        <>
          <strong className="guest-features-card__back-text-emphasis">
            Prism's robust cluster function automatically groups related notes across every chat you've
            imported,
          </strong>{" "}
          <span className="guest-features-card__back-text-muted">
            so your thinking on any topic builds over time instead of scattering across separate threads.
          </span>
        </>
      ),
    },
    {
      id: "split-controls",
      lead: true,
      animation: controlsAni,
      idleFrame: CONTROLS_ANI_IDLE_FRAME,
      text: "Intuitive Controls",
      backText: (
        <>
          <strong className="guest-features-card__back-text-emphasis">
            Control exactly how Prism reads your chat.
          </strong>{" "}
          <span className="guest-features-card__back-text-muted">
            Broader creates fewer, bigger notes and Granular creates more, smaller notes. Then pick how
            it splits with different split modes.
          </span>
        </>
      ),
    },
    {
      id: "export",
      lead: true,
      animation: shareAni,
      idleFrame: SHARE_ANI_IDLE_FRAME,
      text: "Share",
      backText: (
        <>
          <strong className="guest-features-card__back-text-emphasis">Share your notes</strong>
          <span className="guest-features-card__back-text-muted">
            {" "}
            across a multitude of platforms, namely{" "}
          </span>
          <strong className="guest-features-card__back-text-emphasis">
            Notion, Obsidian, Docs, Logseq or download as text, markdown or png files.
          </strong>
        </>
      ),
    },
  ],
]

function FeatureLottie({ animationData, playing, idleFrame = DEFAULT_ANI_IDLE_FRAME }) {
  const lottieRef = useRef(null)
  const playingRef = useRef(playing)
  playingRef.current = playing

  useEffect(() => {
    const api = lottieRef.current
    if (!api) return

    if (playing) {
      api.play()
    } else {
      api.goToAndStop(idleFrame, true)
    }
  }, [playing, idleFrame])

  if (!Lottie) return null

  return (
    <Lottie
      lottieRef={lottieRef}
      className="guest-features-card__art guest-features-card__art--lottie"
      animationData={animationData}
      loop
      autoplay={false}
      rendererSettings={{
        preserveAspectRatio: "xMidYMid slice",
      }}
      style={{ width: "100%", height: "100%" }}
      onDOMLoaded={() => {
        if (playingRef.current) {
          lottieRef.current?.play()
        } else {
          lottieRef.current?.goToAndStop(idleFrame, true)
        }
      }}
      aria-hidden="true"
    />
  )
}

function FeatureCardArt({ feature, playing }) {
  if (feature.animation) {
    return (
      <FeatureLottie
        animationData={feature.animation}
        playing={playing}
        idleFrame={feature.idleFrame}
      />
    )
  }

  if (feature.image) {
    return (
      <img
        className="guest-features-card__art"
        src={feature.image}
        alt={feature.imageAlt ?? ""}
        loading="lazy"
        decoding="async"
        draggable={false}
      />
    )
  }

  return null
}

function FeatureCardFront({ feature, playing }) {
  return (
    <>
      <FeatureCardArt feature={feature} playing={playing} />
      <p
        className={`guest-features-card__text${feature.lead ? " guest-features-card__text--lead" : ""}`}
      >
        {feature.lines
          ? feature.lines.map((line, lineIndex) => (
              <span key={lineIndex}>
                {lineIndex > 0 ? <br /> : null}
                {line}
              </span>
            ))
          : feature.text}
      </p>
    </>
  )
}

function FeatureCard({ feature }) {
  const isMobile = useIsMobileLayout()
  const [hovered, setHovered] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const hasArt = Boolean(feature.image || feature.animation)
  const hasAnimation = Boolean(feature.animation)
  const labelText = feature.text
    || (Array.isArray(feature.lines) ? feature.lines.join(" ") : "Feature")
  const canFlip = Boolean(feature.backText)
  const playing = hasAnimation && !flipped && (isMobile || hovered)

  const handleToggleFlip = () => {
    if (!canFlip) return
    setFlipped((value) => !value)
    setHovered(false)
  }

  const handleMouseEnter = () => {
    if (isMobile || !hasAnimation || flipped) return
    setHovered(true)
  }

  const handleMouseLeave = () => {
    if (isMobile) return
    setHovered(false)
    if (canFlip) setFlipped(false)
  }

  const handleKeyDown = (event) => {
    if (!canFlip) return
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      handleToggleFlip()
    }
  }

  return (
    <article
      className={[
        "guest-features-card",
        feature.id === "clustering" ? "guest-features-card--clustering" : "",
        feature.wide ? "guest-features-card--wide" : "",
        hasArt ? "guest-features-card--has-art" : "",
        canFlip ? "guest-features-card--flippable" : "",
        flipped ? "guest-features-card--flipped" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      onMouseEnter={!isMobile && (hasAnimation || canFlip) ? handleMouseEnter : undefined}
      onMouseLeave={!isMobile && (hasAnimation || canFlip) ? handleMouseLeave : undefined}
      onClick={canFlip ? handleToggleFlip : undefined}
      onKeyDown={canFlip ? handleKeyDown : undefined}
      role={canFlip ? "button" : undefined}
      tabIndex={canFlip ? 0 : undefined}
      aria-pressed={canFlip ? flipped : undefined}
      aria-label={canFlip ? `${labelText}. Click to ${flipped ? "close" : "read more"}` : undefined}
    >
      {canFlip ? (
        <div className="guest-features-card__flipper">
          <div className="guest-features-card__face guest-features-card__face--front">
            <FeatureCardFront feature={feature} playing={playing} />
          </div>
          <div className="guest-features-card__face guest-features-card__face--back">
            <p className="guest-features-card__back-text">{feature.backText}</p>
          </div>
        </div>
      ) : (
        <FeatureCardFront feature={feature} playing={playing} />
      )}
    </article>
  )
}

export default function GuestFeatures() {
  return (
    <div className="guest-features-grid">
      {GUEST_FEATURE_ROWS.map((row, rowIndex) => (
        <div
          key={rowIndex}
          className={`guest-features-row${rowIndex === 0 ? " guest-features-row--top" : ""}`}
        >
          {row.map((feature) => (
            <FeatureCard key={feature.id} feature={feature} />
          ))}
        </div>
      ))}
    </div>
  )
}
