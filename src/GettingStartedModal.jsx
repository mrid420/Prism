import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"

const SECTIONS = [
  {
    heading: "Importing your chat",
    content:
      "Prism accepts three types of input. You can paste a chat transcript directly (a chrome extension to automate this will be released soon), just copy your entire conversation from any AI platform and paste it in. You can also paste a share link from any AI platform (except Perplexity) and Prism will fetch the conversation automatically. If you have a saved chat file, click the upload icon to import it directly. Any AI platform works — Claude, ChatGPT, Gemini, Perplexity, or anything else.",
  },
  {
    heading: "Granularity",
    content:
      "The granularity slider controls how finely Prism splits your conversation. Drag toward Broad and Prism will group your chat into fewer larger notes covering the main themes — good for a quick overview. Drag toward Granular and Prism will create more notes with greater detail, capturing every specific subtopic discussed — good for research or reference. Start in the middle and adjust based on how detailed you want your notes.",
  },
  {
    heading: "Split Mode",
    content:
      "Split mode tells Prism what to look for when reading your chat. By Topic groups everything by subject matter and is the default. By Action Items extracts only tasks, decisions and next steps. By Q&A pairs each question you asked with its answer. By Importance pulls out only the most valuable insights and ignores filler. By Custom Keywords lets you type your own categories separated by commas and Prism organises the chat around those topics.",
  },
]

export default function GettingStartedModal({ onClose }) {
  const scrollYRef = useRef(0)

  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose])

  useEffect(() => {
    const alreadyLocked = document.body.classList.contains("modal-open")
    if (!alreadyLocked) {
      scrollYRef.current = window.scrollY
      document.body.classList.add("modal-open")
      document.body.style.top = `-${scrollYRef.current}px`
    }

    return () => {
      if (alreadyLocked) return
      const scrollY = scrollYRef.current
      document.body.classList.remove("modal-open")
      document.body.style.top = ""
      window.scrollTo(0, scrollY)
    }
  }, [])

  return createPortal(
    <div
      className="modal-overlay modal-overlay-front"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="modal getting-started-modal" role="dialog" aria-labelledby="getting-started-title">
        <div className="modal-header">
          <span className="modal-title" id="getting-started-title">Getting Started</span>
          <button
            className="modal-close"
            type="button"
            onClick={onClose}
            aria-label="Close getting started guide"
          >
            ×
          </button>
        </div>

        <div className="modal-body getting-started-body">
          {SECTIONS.map((section) => (
            <section key={section.heading} className="getting-started-section">
              <h3 className="getting-started-section-heading">{section.heading}</h3>
              <p className="getting-started-section-text">{section.content}</p>
            </section>
          ))}
        </div>

        <div className="modal-footer">
          <button className="btn-accent" type="button" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
