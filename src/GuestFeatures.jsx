import { useEffect, useRef, useState } from "react"
import LottieImport from "lottie-react"
import feature1Artwork from "../assets/features/1.png"
import feature2Artwork from "../assets/features/2.png"
import feature3Artwork from "../assets/features/3.png"
import feature4Artwork from "../assets/features/4.png"
import shareAni from "../assets/share_ani.json"

// Vite serves lottie-react as a CJS module object; unwrap the real component.
const Lottie = typeof LottieImport === "function" ? LottieImport : LottieImport?.default

const SHARE_ANI_IDLE_FRAME = 55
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
    },
    {
      id: "semantic-search",
      lead: true,
      image: feature2Artwork,
      imageAlt: "Abstract prism geometry representing semantic search",
      text: "Ask Your Notes",
    },
  ],
  [
    {
      id: "clustering",
      lead: true,
      image: feature3Artwork,
      imageAlt: "Abstract prism geometry representing note clustering",
      text: "Auto Clusters",
    },
    {
      id: "split-controls",
      lead: true,
      image: feature4Artwork,
      imageAlt: "Abstract prism geometry representing split controls",
      text: "Intuitive Controls",
    },
    {
      id: "export",
      lead: true,
      animation: shareAni,
      text: "Share",
      // Replace with final copy when ready
      backText:
        "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.",
    },
  ],
]

function FeatureLottie({ animationData, playing }) {
  const lottieRef = useRef(null)
  const playingRef = useRef(playing)
  playingRef.current = playing

  useEffect(() => {
    const api = lottieRef.current
    if (!api) return

    if (playing) {
      api.play()
    } else {
      api.goToAndStop(SHARE_ANI_IDLE_FRAME, true)
    }
  }, [playing])

  if (!Lottie) return null

  return (
    <Lottie
      lottieRef={lottieRef}
      className="guest-features-card__art guest-features-card__art--lottie"
      animationData={animationData}
      loop
      autoplay={false}
      onDOMLoaded={() => {
        if (playingRef.current) {
          lottieRef.current?.play()
        } else {
          lottieRef.current?.goToAndStop(SHARE_ANI_IDLE_FRAME, true)
        }
      }}
      aria-hidden="true"
    />
  )
}

function FeatureCardArt({ feature, playing }) {
  if (feature.animation) {
    return <FeatureLottie animationData={feature.animation} playing={playing} />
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
  const canFlip = Boolean(feature.backText)
  const playing = hasAnimation && !flipped && (isMobile || hovered)

  const handleToggleFlip = () => {
    if (!canFlip) return
    setFlipped((value) => !value)
    setHovered(false)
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
        feature.wide ? "guest-features-card--wide" : "",
        hasArt ? "guest-features-card--has-art" : "",
        canFlip ? "guest-features-card--flippable" : "",
        flipped ? "guest-features-card--flipped" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      onMouseEnter={hasAnimation && !flipped && !isMobile ? () => setHovered(true) : undefined}
      onMouseLeave={hasAnimation && !isMobile ? () => setHovered(false) : undefined}
      onClick={canFlip ? handleToggleFlip : undefined}
      onKeyDown={canFlip ? handleKeyDown : undefined}
      role={canFlip ? "button" : undefined}
      tabIndex={canFlip ? 0 : undefined}
      aria-pressed={canFlip ? flipped : undefined}
      aria-label={canFlip ? `${feature.text}. Click to ${flipped ? "close" : "read more"}` : undefined}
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
