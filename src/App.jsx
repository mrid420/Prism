import { useState, useEffect, useRef } from "react"
import prismLogo from "../assets/Prism_white.png"
import { refract } from "./lib/refract"
import {
  supabase,
  signUpWithProfile,
  signInWithPassword,
  loadProfile,
  saveConversationWithCards,
  loadConversations,
  loadConversation,
} from "./lib/supabase"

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
    <img className="nav-logo-image" src={prismLogo} alt="Prism" />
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
  const [mode, setMode] = useState("signin")
  const [username, setUsername] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState("")
  const ref = useRef(null)

  useEffect(() => {
    const handleKey = (e) => { if (e.key === "Escape") onClose() }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose])

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setErr("")

    try {
      if (mode === "signup") {
        await signUpWithProfile({ username, email, password })
      } else {
        await signInWithPassword({ email, password })
      }
      onClose()
    } catch (error) {
      setErr(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal" ref={ref} style={{ maxWidth: 400 }}>
        <div className="modal-header">
          <span className="modal-title">{mode === "signup" ? "Create your Prism account" : "Sign in to Prism"}</span>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <p style={{ color: "rgba(255,255,255,0.45)", margin: 0, lineHeight: 1.6 }}>
                {mode === "signup"
                  ? "Choose a username and password. Your chats and cards will save to this account automatically."
                  : "Use your email and password to reopen your saved chats."}
              </p>
              {mode === "signup" && (
                <input
                  className="search-input"
                  type="text"
                  required
                  minLength={3}
                  placeholder="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  style={{ width: "100%", boxSizing: "border-box" }}
                />
              )}
              <input
                className="search-input"
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ width: "100%", boxSizing: "border-box" }}
              />
              <input
                className="search-input"
                type="password"
                required
                minLength={6}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: "100%", boxSizing: "border-box" }}
              />
              {err && <p style={{ color: "#c07070", margin: 0, fontSize: 13 }}>{err}</p>}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <button
                  className="btn-ghost"
                  type="button"
                  onClick={() => {
                    setMode(mode === "signup" ? "signin" : "signup")
                    setErr("")
                  }}
                >
                  {mode === "signup" ? "I already have an account" : "Create account"}
                </button>
                <button className="btn-accent" type="submit" disabled={loading}>
                  {loading ? "Working…" : mode === "signup" ? "Create account" : "Sign in"}
                </button>
              </div>
            </form>
        </div>
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}

function HistoryPanel({
  user,
  profile,
  conversations,
  activeId,
  loading,
  error,
  collapsed,
  onToggleCollapsed,
  onNewChat,
  onSelectConversation,
}) {
  if (collapsed) {
    return (
      <aside className="history-panel history-panel-collapsed">
        <button
          className="history-arrow-button"
          onClick={onToggleCollapsed}
          aria-expanded="false"
          aria-label="Open history panel"
          title="Open history panel"
        >
          ›
        </button>
      </aside>
    )
  }

  return (
    <aside className="history-panel">
      <div className="history-header">
        <div>
          <p className="history-eyebrow">History</p>
          <h2 className="history-title">Your chats</h2>
        </div>
        <div className="history-header-actions">
          {user && (
            <button className="btn-card" onClick={onNewChat}>
              New
            </button>
          )}
          <button
            className="history-arrow-button"
            onClick={onToggleCollapsed}
            aria-expanded="true"
            aria-label="Collapse history panel"
            title="Collapse history panel"
          >
            ‹
          </button>
        </div>
      </div>

      {user ? (
        <>
          <div className="history-user">
            <span className="history-avatar">{(profile?.username || user.email || "?").slice(0, 1).toUpperCase()}</span>
            <div>
              <p className="history-username">{profile?.username || user.email?.split("@")[0]}</p>
              <p className="history-subtext">{conversations.length} saved chat{conversations.length !== 1 ? "s" : ""}</p>
            </div>
          </div>

          {error && <p className="history-error">{error}</p>}
          {loading && <p className="history-empty">Loading chats...</p>}
          {!loading && conversations.length === 0 && (
            <p className="history-empty">Refract a chat and it will appear here automatically.</p>
          )}

          <div className="history-list">
            {conversations.map(conversation => (
              <button
                key={conversation.id}
                className={`history-item ${conversation.id === activeId ? "history-item-active" : ""}`}
                onClick={() => onSelectConversation(conversation.id)}
              >
                <span className="history-item-title">{conversation.title}</span>
                <span className="history-item-meta">
                  {conversation.source_type === "url" ? "Imported link" : "Pasted chat"} ·{" "}
                  {new Date(conversation.created_at).toLocaleDateString()}
                </span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="history-empty">Sign in to save chats and see your personal history.</p>
      )}
    </aside>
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
  const [inputCollapsed, setInputCollapsed] = useState(false)
  const [inputCollapseEnabled, setInputCollapseEnabled] = useState(false)

  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [saveMsg, setSaveMsg] = useState("")
  const [conversations, setConversations] = useState([])
  const [activeConversationId, setActiveConversationId] = useState(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState("")
  const [historyCollapsed, setHistoryCollapsed] = useState(false)

  async function fetchAccount() {
    setHistoryLoading(true)
    setHistoryError("")
    try {
      const [profileData, conversationData] = await Promise.all([
        loadProfile(),
        loadConversations(),
      ])
      setProfile(profileData)
      setConversations(conversationData)
    } catch (error) {
      setHistoryError(error.message)
    } finally {
      setHistoryLoading(false)
    }
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) fetchAccount()
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      if (session?.user) fetchAccount()
      else {
        setProfile(null)
        setConversations([])
        setActiveConversationId(null)
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  async function handleSignOut() {
    await supabase.auth.signOut()
  }

  const filteredNotes = notes
    .map((note, index) => ({ note, index }))
    .filter(({ note }) =>
      note.title.toLowerCase().includes(search.toLowerCase()) ||
      note.content.toLowerCase().includes(search.toLowerCase())
  )

  async function handleRefract() {
    if (!input.trim()) return
    setLoading(true)
    setError(null)
    setNotes([])
    setNoteColors({})
    setSaveMsg("")
    setActiveConversationId(null)
    setInputCollapsed(false)
    setInputCollapseEnabled(false)

    try {
      let text = input.trim()
      let sourceType = "paste"
      let sourceUrl = null

      if (isUrl(text)) {
        sourceType = "url"
        sourceUrl = text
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

      if (user) {
        setSaveMsg("Saving to history...")
        const conversation = await saveConversationWithCards({
          transcript: text,
          notes: result,
          noteColors: {},
          sourceType,
          sourceUrl,
        })
        setConversations(prev => [conversation, ...prev.filter(item => item.id !== conversation.id)])
        setActiveConversationId(conversation.id)
        setSaveMsg("Saved to history")
        setTimeout(() => setSaveMsg(""), 3000)
      }
    } catch (err) {
      setError(err.message)
      setSaveMsg("")
    } finally {
      setLoading(false)
      setLoadingMessage("")
    }
  }

  function handleNewChat() {
    setInput("")
    setTranscript("")
    setNotes([])
    setNoteColors({})
    setSearch("")
    setError(null)
    setSaveMsg("")
    setActiveConversationId(null)
    setInputCollapsed(false)
    setInputCollapseEnabled(false)
  }

  async function handleSelectConversation(id) {
    setHistoryLoading(true)
    setHistoryError("")
    try {
      const conversation = await loadConversation(id)
      const restoredNotes = conversation.cards.map(card => ({
        title: card.title,
        content: card.content,
        source: card.source,
      }))
      const restoredColors = conversation.cards.reduce((acc, card, index) => {
        acc[index] = card.color_index ?? index
        return acc
      }, {})

      setActiveConversationId(conversation.id)
      setTranscript(conversation.transcript)
      setInput(conversation.source_url || conversation.transcript)
      setNotes(restoredNotes)
      setNoteColors(restoredColors)
      setSearch("")
      setError(null)
      setSaveMsg("")
      setInputCollapsed(true)
      setInputCollapseEnabled(true)
    } catch (error) {
      setHistoryError(error.message)
    } finally {
      setHistoryLoading(false)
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
  const pasteBoxCollapsed = inputCollapseEnabled && inputCollapsed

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
        </div>
        <div className="nav-actions">
          {transcript && (
            <button className="btn-ghost" onClick={() => { setModalSource(transcript); setModalOpen(true) }}>
              View conversation
            </button>
          )}
          {notes.length > 0 && (
            <button className="btn-accent" onClick={handleExport}>
              Export all
            </button>
          )}
          {user ? (
            <button className="btn-ghost" onClick={handleSignOut} style={{ fontSize: 12, opacity: 0.7 }}>
              {profile?.username || user.email?.split("@")[0]} · Sign out
            </button>
          ) : (
            <button className="btn-ghost" onClick={() => setAuthOpen(true)}>
              Sign in
            </button>
          )}
        </div>
      </nav>

      <div className="app-body">
        <HistoryPanel
          user={user}
          profile={profile}
          conversations={conversations}
          activeId={activeConversationId}
          loading={historyLoading}
          error={historyError}
          collapsed={historyCollapsed}
          onToggleCollapsed={() => setHistoryCollapsed(prev => !prev)}
          onNewChat={handleNewChat}
          onSelectConversation={handleSelectConversation}
        />

        <main className="container">

        <div className="hero">
          <h1 className="hero-title">
            Paste a chat.
          </h1>
          <p className="hero-subtitle">
            Paste a transcript or drop a share link — Prism splits it into clean topic notes.
          </p>
        </div>

        <div className={`input-box ${pasteBoxCollapsed ? "input-box-collapsed" : ""}`}>
          <div className="input-header">
            <span className="input-label">
              {inputIsUrl ? "Link detected" : "Paste transcript"}
            </span>
            <div className="input-header-actions">
              {inputIsUrl && (
                <span className="input-link-badge">Will fetch automatically</span>
              )}
              {inputCollapseEnabled && (
                <button
                  className="input-collapse-button"
                  onClick={() => setInputCollapsed(prev => !prev)}
                  aria-expanded={!pasteBoxCollapsed}
                  aria-label={pasteBoxCollapsed ? "Expand paste transcript box" : "Collapse paste transcript box"}
                  title={pasteBoxCollapsed ? "Expand paste transcript box" : "Collapse paste transcript box"}
                >
                  <span className={`input-collapse-chevron ${pasteBoxCollapsed ? "input-collapse-chevron-down" : ""}`} />
                </button>
              )}
            </div>
          </div>

          {!pasteBoxCollapsed && (
            <>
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
            </>
          )}
        </div>

        {error && <div className="error-box">{error}</div>}

        {notes.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div className="notes-header">
              <span className="notes-count">
                {filteredNotes.length} of {notes.length} topics
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {saveMsg && (
                  <span style={{ fontSize: 12, color: saveMsg === "Saved to history" ? "#4a8c4a" : "rgba(255,255,255,0.35)" }}>
                    {saveMsg}
                  </span>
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
              {filteredNotes.map(({ note, index }) => (
                <NoteCard
                  key={index}
                  title={note.title}
                  content={note.content}
                  source={note.source}
                  colorIndex={noteColors[index] !== undefined ? noteColors[index] : index}
                  onColorChange={(colorIndex) => setNoteColors(prev => ({ ...prev, [index]: colorIndex }))}
                  onViewConversation={(source) => { setModalSource(source); setModalOpen(true) }}
                />
              ))}
            </div>

            {filteredNotes.length === 0 && (
              <p className="notes-empty">No notes match your search</p>
            )}
          </div>
        )}
        </main>
      </div>
    </div>
  )
}
