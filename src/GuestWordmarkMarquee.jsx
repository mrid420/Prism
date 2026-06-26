import { useLayoutEffect, useRef } from "react"
import chatWordmark from "../assets/AI_wordmarks/chat_W.png"
import claudeWordmark from "../assets/AI_wordmarks/claude_W.png"
import deepseekWordmark from "../assets/AI_wordmarks/deepseek_W.png"
import geminiWordmark from "../assets/AI_wordmarks/gemini_W.png"
import grokWordmark from "../assets/AI_wordmarks/Grok_W.png"
import kimiWordmark from "../assets/AI_wordmarks/Kimi_W.png"
import metaWordmark from "../assets/AI_wordmarks/Meta_W.png"
import perplexityWordmark from "../assets/AI_wordmarks/perp_W.png"

const GUEST_WORDMARKS = [
  { src: chatWordmark, label: "ChatGPT", scale: 1 },
  { src: claudeWordmark, label: "Claude", scale: 1 },
  { src: geminiWordmark, label: "Gemini", scale: 1 },
  { src: grokWordmark, label: "Grok", scale: 1.2 },
  { src: kimiWordmark, label: "Kimi", scale: 1.1 },
  { src: metaWordmark, label: "Meta AI", scale: 0.9 },
  { src: perplexityWordmark, label: "Perplexity", scale: 1.1 },
  { src: deepseekWordmark, label: "DeepSeek", scale: 1 },
]

function WordmarkSet({ copyIndex, setRef }) {
  return (
    <div
      ref={setRef}
      className="guest-wordmark-marquee-set"
      aria-hidden={copyIndex > 0}
    >
      {GUEST_WORDMARKS.map((wordmark) => (
        <img
          key={`${copyIndex}-${wordmark.label}`}
          className="guest-wordmark-marquee-logo"
          src={wordmark.src}
          alt=""
          loading="eager"
          decoding="async"
          draggable={false}
          style={{ "--wordmark-scale": wordmark.scale }}
        />
      ))}
    </div>
  )
}

export default function GuestWordmarkMarquee() {
  const trackRef = useRef(null)
  const loopSetRef = useRef(null)

  useLayoutEffect(() => {
    const track = trackRef.current
    const loopSet = loopSetRef.current
    if (!track || !loopSet) return undefined

    const syncScrollDistance = () => {
      track.style.setProperty("--guest-wordmark-scroll-distance", `${loopSet.offsetWidth}px`)
    }

    syncScrollDistance()

    const observer = new ResizeObserver(syncScrollDistance)
    observer.observe(loopSet)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="guest-wordmark-marquee" aria-hidden="true">
      <div ref={trackRef} className="guest-wordmark-marquee-track">
        <WordmarkSet copyIndex={0} setRef={loopSetRef} />
        <WordmarkSet copyIndex={1} />
      </div>
    </div>
  )
}
