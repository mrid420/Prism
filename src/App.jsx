import { useState, useEffect, useRef } from "react"
import { refract } from "./lib/refract"
import { supabase, saveTopicCards, loadSavedCards, deleteCard } from "./lib/supabase"

const TOPIC_COLORS = [
  { name: "Blue",   colorClass: "color-blue",   tagClass: "tag-blue",   dot: "#4a6aaa" },
  { name: "Green",  colorClass: "color-green",  tagClass: "tag-green",  dot: "#4a8c4a" },
  { name: "Red",    colorClass: "color-red",    tagClass: "tag-red",    dot: "#8a4a4a" },
  { name: "Amber",  colorClass: "color-amber",  tagClass: "tag-amber",  dot: "#8a6a3a" },
  { name: "Teal",   colorClass: "color-teal",   tagClass: "tag-teal",   dot: "#3a8a8a" },
  { name: "Purple", colorClass: "color-purple", tagClass: "tag-purple", dot: "#7a4a9a" },
  { name: "Grey",   colorClass: "color-grey",   tagClass: "tag-grey",   dot: "#6a6a6a" },
]

function PrismLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 22 22" fill="none">
      <polygon points="11,2 20,18 2,18" fill="none" stroke="#c8b89a" strokeWidth="1"/>
      <line x1="11" y1="2" x2="8" y2="18" stroke="#c8b89a" strokeWidth="0.5" opacity="0.5"/>
      <line x1="11" y1="2" x2="14" y2="18" stroke="#c8b89a" strokeWidth="0.5" opacity="0.5"/>
      <line x1="11" y1="2" x2="5" y2="13" stroke="#c8b89a" strokeWidth="0.5" opacity="0.3"/>
      <line x1="11" y1="2" x2="17" y2="13" stroke="#c8b89a" strokeWidth="0.5" opacity="0.3"/>
    </svg>
  )
}

function ContextMenu({ x, y, onSelectColor, onClose }) {
  const menuRef = useRef(null)

  useEffect(() => {
    function handleClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) onClose()
    }
    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [onClose])

  return (
    <div ref={menuRef} className="context-menu" style={{ top: y, left: x }}>
      <p className="context-menu-label">Labels</p>
      {TOPIC_COLORS.map((color, i) => (
        <button
          key={i}
          className="context-menu-item"
          onClick={() => { onSelectColor(i); onClose() }}
        >
          <span className="context-menu-dot" style={{ background: color.dot }} />
          <span className="context-menu-item-text">{color.name}</span>
        </button>
      ))}
    </div>
  )
}

function ConversationModal({ transcript, onClose }) {
  useEffect(() => {
    const handleKey = (e) => { if (e.key === "Escape") onClose() }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose])

  if (!transcript) return null

  const messages = []

  // Claude format: "Claude responded:" and "You said:"
  if (transcript.includes("Claude responded:") || transcript.includes("You said:")) {
    const turns = transcript.split(/(?=Claude responded:|You said:)/)
    for (const turn of turns) {
      const trimmed = turn.trim()
      if (!trimmed) continue
      if (trimmed.startsWith("Claude responded:")) {
        const text = trimmed.replace(/^Claude responded:\s*/, "").trim()
        if (text) messages.push({ role: "ai", text })
      } else if (trimmed.startsWith("You said:")) {
        const text = trimmed.replace(/^You said:\s*/, "").trim()
        if (text) messages.push({ role: "human", text })
      }
    }
  }
  // Legacy format: "Human:" / "Claude:" / "ChatGPT:" etc
  else if (/^(Human|User|You|Claude|ChatGPT|Assistant|AI):/m.test(transcript)) {
    const lines = transcript.split("\n")
    let current = null
    for (const line of lines) {
      const humanMatch = line.match(/^(Human|User|You):\s*(.*)/)
      const aiMatch = line.match(/^(Claude|ChatGPT|Assistant|AI):\s*(.*)/)
      if (humanMatch) {
        if (current) messages.push(current)
        current = { role: "human", text: humanMatch[2] }
      } else if (aiMatch) {
        if (current) messages.push(current)
        current = { role: "ai", text: aiMatch[2] }
      } else if (current) {
        current.text += "\n" + line
      }
    }
    if (current) messages.push(current)
  }
  // ChatGPT / plain format: alternate paragraphs
  else {
    const blocks = transcript.split(/\n{2,}/).filter(b => b.trim())
    blocks.forEach((block, i) => {
      messages.push({ role: i % 2 === 0 ? "human" : "ai", text: block.trim() })
    })
  }

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal">
        <div className="modal-header">
          <span className="modal-title">Original Conversation</span>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          {messages.length > 0 ? messages.map((msg, i) => (
            <div key={i} className={msg.role === "human" ? "msg-row-human" : "msg-row-ai"}>
              <div className={`msg-bubble ${msg.role === "human" ? "msg-bubble-human" : "msg-bubble-ai"}`}>
                <span className={`msg-role ${msg.role === "human" ? "msg-role-human" : "msg-role-ai"}`}>
                  {msg.role === "human" ? "You" : "AI"}
                </span>
                {msg.text}
              </div>
            </div>
          )) : (
            <p className="modal-plain-text">{transcript}</p>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}

function NoteCard({ title, content, source, colorIndex, onColorChange, onViewConversation }) {
  const [copied, setCopied] = useState(false)
  const [contextMenu, setContextMenu] = useState(null)
  const color = TOPIC_COLORS[colorIndex % TOPIC_COLORS.length]

  function handleCopy() {
    navigator.clipboard.writeText(`${title}\n\n${content}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleRightClick(e) {
    e.preventDefault()
    setContextMenu({ x: e.clientX, y: e.clientY })
  }

  return (
    <>
      <div className={`note-card ${color.colorClass}`} onContextMenu={handleRightClick}>
        <span className={`note-tag ${color.tagClass}`}>Topic</span>
        <h2 className="note-title">{title}</h2>
        <p className="note-content">{content}</p>
        <div className="note-footer">
          <span className="note-hint">Right click to label</span>
          <div className="note-actions">
            <button className="btn-card" onClick={() => onViewConversation(source)}>View chat</button>
            <button
              className="btn-card"
              style={copied ? { color: color.dot } : {}}
              onClick={handleCopy}
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      </div>

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onSelectColor={onColorChange}
          onClose={() => setContextMenu(null)}
        />
      )}
    </>
  )
}

function AuthModal({ onClose }) {
  const [email, setEmail] = useState("")
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState("")
  const ref = useRef(null)

  useEffect(() => {
    const handleKey = (e) => { if (e.key === "Escape") onClose() }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose])

  async function handleSend(e) {
    e.preventDefault()
    setLoading(true)
    setErr("")
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    })
    setLoading(false)
    if (error) { setErr(error.message); return }
    setSent(true)
  }

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal" ref={ref} style={{ maxWidth: 400 }}>
        <div className="modal-header">
          <span className="modal-title">Sign in to Prism</span>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          {sent ? (
            <p style={{ color: "var(--text-muted)", lineHeight: 1.6 }}>
              Check your inbox — we sent a magic link to <strong>{email}</strong>.
              Click it to sign in and your topic cards will sync automatically.
            </p>
          ) : (
            <form onSubmit={handleSend} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <p style={{ color: "var(--text-muted)", margin: 0 }}>
                Enter your email and we'll send you a magic link — no password needed.
              </p>
              <input
                className="search-input"
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ width: "100%", boxSizing: "border-box" }}
              />
              {err && <p style={{ color: "#c07070", margin: 0, fontSize: 13 }}>{err}</p>}
              <button className="btn-accent" type="submit" disabled={loading} style={{ alignSelf: "flex-end" }}>
                {loading ? "Sending…" : "Send magic link"}
              </button>
            </form>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}

function SavedNoteCard({ card, onDelete }) {
  const [copied, setCopied] = useState(false)
  const color = TOPIC_COLORS[card.color_index % TOPIC_COLORS.length]

  function handleCopy() {
    navigator.clipboard.writeText(`${card.title}\n\n${card.content}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className={`note-card ${color.colorClass}`}>
      <span className={`note-tag ${color.tagClass}`}>Saved</span>
      <h2 className="note-title">{card.title}</h2>
      <p className="note-content">{card.content}</p>
      <div className="note-footer">
        <span className="note-hint" style={{ color: "var(--text-muted)", fontSize: 11 }}>
          {new Date(card.created_at).toLocaleDateString()}
        </span>
        <div className="note-actions">
          <button className="btn-card" style={copied ? { color: color.dot } : {}} onClick={handleCopy}>
            {copied ? "Copied" : "Copy"}
          </button>
          <button className="btn-card" style={{ color: "#c07070" }} onClick={() => onDelete(card.id)}>
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}

function isUrl(str) {
  try {
    const url = new URL(str.trim())
    return url.protocol === "http:" || url.protocol === "https:"
  } catch { return false }
}

export default function App() {
  const [input, setInput] = useState("")
  const [notes, setNotes] = useState([])
  const [noteColors, setNoteColors] = useState({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState("")
  const [loadingMessage, setLoadingMessage] = useState("")
  const [transcript, setTranscript] = useState("")
  const [modalSource, setModalSource] = useState("")
  const [modalOpen, setModalOpen] = useState(false)

  const [user, setUser] = useState(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState("")
  const [savedCards, setSavedCards] = useState([])
  const [savedView, setSavedView] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) fetchSaved()
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      if (session?.user) fetchSaved()
      else setSavedCards([])
    })
    return () => subscription.unsubscribe()
  }, [])

  async function fetchSaved() {
    try {
      const cards = await loadSavedCards()
      setSavedCards(cards)
    } catch { /* ignore */ }
  }

  async function handleSave() {
    setSaving(true)
    setSaveMsg("")
    try {
      await saveTopicCards(notes, noteColors)
      setSaveMsg("Saved!")
      fetchSaved()
    } catch (e) {
      setSaveMsg(e.message)
    } finally {
      setSaving(false)
      setTimeout(() => setSaveMsg(""), 3000)
    }
  }

  async function handleDeleteCard(id) {
    try {
      await deleteCard(id)
      setSavedCards(prev => prev.filter(c => c.id !== id))
    } catch { /* ignore */ }
  }

  async function handleSignOut() {
    await supabase.auth.signOut()
    setSavedView(false)
  }

  const filteredNotes = notes.filter(note =>
    note.title.toLowerCase().includes(search.toLowerCase()) ||
    note.content.toLowerCase().includes(search.toLowerCase())
  )

  async function handleRefract() {
    if (!input.trim()) return
    setLoading(true)
    setError(null)
    setNotes([])
    setNoteColors({})

    try {
      let text = input.trim()

      if (isUrl(text)) {
        setLoadingMessage("Fetching conversation...")
        const res = await fetch("/api/fetchChat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: text })
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || "Failed to fetch conversation")
        text = data.transcript
      }

      setTranscript(text)
      setLoadingMessage("Extracting topics...")
      const result = await refract(text)
      setNotes(result)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
      setLoadingMessage("")
    }
  }

  function handleExport() {
    const text = notes.map(n => `# ${n.title}\n\n${n.content}`).join("\n\n---\n\n")
    const blob = new Blob([text], { type: "text/plain" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "prism-notes.txt"
    a.click()
    URL.revokeObjectURL(url)
  }

  const inputIsUrl = isUrl(input.trim())

  return (
    <div className="app">
      {modalOpen && (
        <ConversationModal
          transcript={modalSource}
          onClose={() => setModalOpen(false)}
        />
      )}
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}

      <nav className="nav">
        <div className="nav-logo">
          <PrismLogo />
          <span className="nav-logo-text">Prism</span>
        </div>
        <div className="nav-actions">
          {user && (
            <button
              className="btn-ghost"
              onClick={() => setSavedView(v => !v)}
              style={savedView ? { opacity: 1, borderBottom: "1px solid var(--accent)" } : {}}
            >
              Saved {savedCards.length > 0 && `(${savedCards.length})`}
            </button>
          )}
          {transcript && !savedView && (
            <button className="btn-ghost" onClick={() => { setModalSource(transcript); setModalOpen(true) }}>
              View conversation
            </button>
          )}
          {notes.length > 0 && !savedView && (
            <button className="btn-accent" onClick={handleExport}>
              Export all
            </button>
          )}
          {user ? (
            <button className="btn-ghost" onClick={handleSignOut} style={{ fontSize: 12, opacity: 0.7 }}>
              {user.email?.split("@")[0]} · Sign out
            </button>
          ) : (
            <button className="btn-ghost" onClick={() => setAuthOpen(true)}>
              Sign in
            </button>
          )}
        </div>
      </nav>

      <div className="container">

        <div className="hero">
          <h1 className="hero-title">
            Paste a chat. <em>Find the signal.</em>
          </h1>
          <p className="hero-subtitle">
            Paste a transcript or drop a share link — Prism splits it into clean topic notes.
          </p>
        </div>

        <div className="input-box">
          <div className="input-header">
            <span className="input-label">
              {inputIsUrl ? "Link detected" : "Paste transcript"}
            </span>
            {inputIsUrl && (
              <span className="input-link-badge">Will fetch automatically</span>
            )}
          </div>

          <textarea
            className="input-textarea"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={"Paste your AI chat transcript here...\n\nOr paste a Claude.ai or ChatGPT share link."}
          />

          <div className="input-footer">
            <span className="input-char-count">
              {input.length > 0 ? `${input.length} characters` : "Any AI conversation works"}
            </span>
            <button
              className="btn-refract"
              onClick={handleRefract}
              disabled={loading || !input.trim()}
            >
              {loading && <span className="spinner" />}
              {loading ? loadingMessage || "Refracting..." : "Refract"}
            </button>
          </div>
        </div>

        {error && <div className="error-box">{error}</div>}

        {savedView ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div className="notes-header">
              <span className="notes-count">{savedCards.length} saved card{savedCards.length !== 1 ? "s" : ""}</span>
            </div>
            {savedCards.length === 0 ? (
              <p className="notes-empty">No saved cards yet. Refract a conversation and hit Save.</p>
            ) : (
              <div className="notes-grid">
                {savedCards.map(card => (
                  <SavedNoteCard key={card.id} card={card} onDelete={handleDeleteCard} />
                ))}
              </div>
            )}
          </div>
        ) : notes.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div className="notes-header">
              <span className="notes-count">
                {filteredNotes.length} of {notes.length} topics
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {user && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {saveMsg && <span style={{ fontSize: 12, color: saveMsg === "Saved!" ? "#4a8c4a" : "#c07070" }}>{saveMsg}</span>}
                    <button className="btn-ghost" onClick={handleSave} disabled={saving}>
                      {saving ? "Saving…" : "Save"}
                    </button>
                  </div>
                )}
                <input
                  className="search-input"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search notes..."
                />
              </div>
            </div>

            <div className="notes-grid">
              {filteredNotes.map((note, i) => (
                <NoteCard
                  key={i}
                  title={note.title}
                  content={note.content}
                  source={note.source}
                  colorIndex={noteColors[i] !== undefined ? noteColors[i] : i}
                  onColorChange={(colorIndex) => setNoteColors(prev => ({ ...prev, [i]: colorIndex }))}
                  onViewConversation={(source) => { setModalSource(source); setModalOpen(true) }}
                />
              ))}
            </div>

            {filteredNotes.length === 0 && (
              <p className="notes-empty">No notes match your search</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
