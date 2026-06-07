import chatWordmark from "../assets/AI_wordmarks/chat_W.png"
import claudeWordmark from "../assets/AI_wordmarks/claude_W.png"
import deepseekWordmark from "../assets/AI_wordmarks/deepseek_W.png"
import geminiWordmark from "../assets/AI_wordmarks/gemini_W.png"
import grokWordmark from "../assets/AI_wordmarks/Grok_W.png"
import kimiWordmark from "../assets/AI_wordmarks/Kimi_W.png"
import metaWordmark from "../assets/AI_wordmarks/Meta_W.png"
import perplexityWordmark from "../assets/AI_wordmarks/perp_W.png"

const GUEST_WORDMARKS = [
  { src: chatWordmark, label: "ChatGPT" },
  { src: claudeWordmark, label: "Claude" },
  { src: geminiWordmark, label: "Gemini" },
  { src: grokWordmark, label: "Grok" },
  { src: kimiWordmark, label: "Kimi" },
  { src: metaWordmark, label: "Meta AI" },
  { src: perplexityWordmark, label: "Perplexity" },
  { src: deepseekWordmark, label: "DeepSeek" },
]

export default function GuestWordmarkMarquee() {
  const loop = [...GUEST_WORDMARKS, ...GUEST_WORDMARKS]

  return (
    <div className="guest-wordmark-marquee" aria-hidden="true">
      <div className="guest-wordmark-marquee-track">
        {loop.map((wordmark, index) => (
          <img
            key={`${wordmark.label}-${index}`}
            className="guest-wordmark-marquee-logo"
            src={wordmark.src}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
          />
        ))}
      </div>
    </div>
  )
}
