import { createClient } from "@supabase/supabase-js"

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !key) {
  console.warn("Supabase env vars are missing. Saving/auth will not work.")
}

export const supabase = createClient(url ?? "", key ?? "", {
  auth: {
    flowType: "pkce",
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
  },
})

const SAVED_CARDS_CACHE_TTL_MS = 60_000
let savedCardsCache = { data: null, fetchedAt: 0 }

function invalidateSavedCardsCache() {
  savedCardsCache = { data: null, fetchedAt: 0 }
}

function requireUser(user) {
  if (!user) throw new Error("Not signed in")
  return user
}

function titleFromNotes(notes, fallback = "Untitled chat") {
  const firstTitle = notes.find(note => note.title?.trim())?.title.trim()
  return firstTitle || fallback
}

function supabaseErrorText(error) {
  return [error?.message, error?.details, error?.hint, error?.code]
    .filter(Boolean)
    .join(" ")
}

function isMissingColumnError(error, column) {
  const message = supabaseErrorText(error).toLowerCase()
  const columnName = String(column).toLowerCase()
  return message.includes(columnName) &&
    (message.includes("schema cache") ||
      message.includes("does not exist") ||
      message.includes("could not find"))
}

const TOPIC_CARD_OPTIONAL_COLUMNS = ["split_mode", "detail_level"]

let topicCardsOptionalColumnsSupported

async function topicCardsSupportOptionalColumns() {
  if (topicCardsOptionalColumnsSupported !== undefined) {
    return topicCardsOptionalColumnsSupported
  }

  const { error } = await supabase
    .from("topic_cards")
    .select("split_mode, detail_level")
    .limit(0)

  if (!error) {
    topicCardsOptionalColumnsSupported = true
    return true
  }

  if (TOPIC_CARD_OPTIONAL_COLUMNS.some(column => isMissingColumnError(error, column))) {
    topicCardsOptionalColumnsSupported = false
    return false
  }

  throw error
}

function stripOptionalTopicCardFields(row) {
  const next = { ...row }
  for (const column of TOPIC_CARD_OPTIONAL_COLUMNS) {
    delete next[column]
  }
  return next
}

async function insertTopicCards(rows) {
  const includeOptional = await topicCardsSupportOptionalColumns()
  let payload = includeOptional
    ? rows.map(row => ({ ...row }))
    : rows.map(stripOptionalTopicCardFields)

  while (true) {
    const { error } = await supabase.from("topic_cards").insert(payload)
    if (!error) {
      invalidateSavedCardsCache()
      return
    }

    const missingColumn = TOPIC_CARD_OPTIONAL_COLUMNS.find(
      column => isMissingColumnError(error, column) && payload.some(row => column in row)
    )
    if (!missingColumn) throw error

    topicCardsOptionalColumnsSupported = false
    payload = payload.map(stripOptionalTopicCardFields)
  }
}

export async function signUpWithProfile({ username, email, password }) {
  const cleanUsername = username.trim()
  const cleanEmail = email.trim()

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: { username: cleanUsername },
    },
  })

  if (error) throw error

  if (data.session?.user) {
    const { error: profileError } = await supabase
      .from("profiles")
      .upsert(
        { id: data.session.user.id, username: cleanUsername },
        { onConflict: "id" }
      )

    if (profileError) throw profileError
  }

  return data
}

export async function signInWithPassword({ email, password }) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  })

  if (error) throw error
  return data
}

function usernameFromEmail(email) {
  const local = String(email || "").split("@")[0]?.trim()
  return local || "user"
}

function isAlreadyRegisteredError(error) {
  const message = String(error?.message || "").toLowerCase()
  return (
    error?.status === 422 ||
    message.includes("already registered") ||
    message.includes("already been registered") ||
    message.includes("user already exists")
  )
}

function isInvalidCredentialsError(error) {
  const message = String(error?.message || "").toLowerCase()
  return message.includes("invalid login") || message.includes("invalid credentials")
}

function isEmailNotConfirmedError(error) {
  const message = String(error?.message || "").toLowerCase()
  return message.includes("email not confirmed") || message.includes("not confirmed")
}

const EMAIL_AUTH_TIMEOUT_MS = 20_000

function withTimeout(promise, ms, message) {
  let timeoutId
  const timeout = new Promise((_, reject) => {
    timeoutId = window.setTimeout(() => {
      const error = new Error(message)
      error.code = "AUTH_TIMEOUT"
      reject(error)
    }, ms)
  })

  return Promise.race([promise, timeout]).finally(() => {
    window.clearTimeout(timeoutId)
  })
}

/**
 * Email auth for the guest modal:
 * 1. Sign in if the account already exists
 * 2. Otherwise create the account (username from email local-part)
 */
export async function continueWithEmail({ email, password }) {
  const cleanEmail = email.trim()
  if (!cleanEmail) throw new Error("Enter your email address.")
  if (!password) throw new Error("Enter a password.")
  if (password.length < 6) throw new Error("Password must be at least 6 characters.")

  const username = usernameFromEmail(cleanEmail)

  return withTimeout((async () => {
    // Existing email → sign in with the password they entered.
    try {
      const data = await signInWithPassword({ email: cleanEmail, password })
      if (data?.session) return { kind: "session", data }
      return { kind: "confirm_email", data }
    } catch (signInError) {
      if (isEmailNotConfirmedError(signInError)) {
        return { kind: "confirm_email", data: null }
      }
      // Invalid credentials means wrong password OR no account yet — try signup next.
      if (!isInvalidCredentialsError(signInError)) {
        throw signInError
      }
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: { username },
        emailRedirectTo: getAuthRedirectTo(),
      },
    })

    if (!error) {
      if (data.session) {
        return { kind: "session", data }
      }

      const identities = data.user?.identities ?? []
      // New signup awaiting email confirmation.
      if (data.user && identities.length > 0) {
        return { kind: "confirm_email", data }
      }

      // Anti-enumeration / repeated signup: account exists, password was wrong.
      throw new Error("Incorrect password. Try again.")
    }

    if (isAlreadyRegisteredError(error)) {
      throw new Error("Incorrect password. Try again.")
    }

    const message = String(error?.message || "").toLowerCase()
    if (message.includes("rate limit") || error?.code === "over_email_send_rate_limit") {
      throw new Error("Too many confirmation emails sent. Wait a bit, then try again.")
    }

    throw error
  })(), EMAIL_AUTH_TIMEOUT_MS, "Email signup is taking too long. Check that Resend auth email is configured, then try again.")
}

export async function changePassword({ email, currentPassword, newPassword }) {
  const cleanEmail = email.trim()
  const cleanCurrent = currentPassword
  const cleanNew = newPassword

  if (!cleanEmail) throw new Error("Email is required.")
  if (!cleanCurrent) throw new Error("Enter your current password.")
  if (!cleanNew) throw new Error("Enter a new password.")
  if (cleanNew.length < 6) throw new Error("New password must be at least 6 characters.")

  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password: cleanCurrent,
  })

  if (signInError) {
    throw new Error("Current password is incorrect.")
  }

  const { error } = await supabase.auth.updateUser({ password: cleanNew })
  if (error) throw error
}

export async function deleteAccount() {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error

  const token = data.session?.access_token
  if (!token) throw new Error("Sign in to continue.")

  const response = await fetch("/api/account/delete", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload.error || "Could not delete account.")
  }

  return payload
}

function authProviderFromUser(user) {
  return user.app_metadata?.provider || user.identities?.[0]?.provider || "email"
}

function profileFieldsFromUser(user) {
  const meta = user.user_metadata ?? {}
  const email = user.email || meta.email || null
  const fullName = meta.full_name || meta.name || null
  const avatarUrl = meta.avatar_url || meta.picture || null
  const username =
    meta.username ||
    (email ? email.split("@")[0] : null) ||
    (fullName ? fullName.replace(/\s+/g, "").toLowerCase().slice(0, 24) : null) ||
    "user"

  return {
    id: user.id,
    username,
    full_name: fullName,
    email,
    avatar_url: avatarUrl,
    auth_provider: authProviderFromUser(user),
    last_login_at: new Date().toISOString(),
  }
}

export async function syncProfileFromAuth(user) {
  requireUser(user)

  const fields = profileFieldsFromUser(user)
  const { data: existing, error: existingError } = await supabase
    .from("profiles")
    .select("id, username, created_at")
    .eq("id", user.id)
    .maybeSingle()

  if (existingError) throw existingError

  const oauthFields = {
    full_name: fields.full_name,
    email: fields.email,
    avatar_url: fields.avatar_url,
    auth_provider: fields.auth_provider,
    last_login_at: fields.last_login_at,
  }

  if (existing) {
    const { data, error } = await supabase
      .from("profiles")
      .update(oauthFields)
      .eq("id", user.id)
      .select("*")
      .single()

    if (error) throw error
    return data
  }

  const { data, error } = await supabase
    .from("profiles")
    .insert({
      id: fields.id,
      username: fields.username,
      ...oauthFields,
    })
    .select("*")
    .single()

  if (error) throw error
  return data
}

function getAuthRedirectTo() {
  // Trailing slash so this matches allow-list entries like https://goprism.io/**
  // (bare origin https://goprism.io does not match /** and falls back to Site URL).
  return `${window.location.origin}/`
}

export async function getGoogleOAuthRedirectUrl() {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: getAuthRedirectTo(),
      scopes: "email profile",
      queryParams: {
        prompt: "select_account",
      },
      skipBrowserRedirect: true,
    },
  })

  if (error) throw error
  if (!data?.url) throw new Error("Could not start Google sign-in.")
  return data.url
}

export async function signInWithGoogle() {
  const url = await getGoogleOAuthRedirectUrl()
  try {
    sessionStorage.setItem("prism-auth-return", "1")
  } catch {
    // Ignore storage failures.
  }
  window.location.assign(url)
  return { url }
}

export async function loadProfile() {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  return syncProfileFromAuth(user)
}

export async function updateProfileUsername(username) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const cleanUsername = username.trim()
  if (!cleanUsername) throw new Error("Username cannot be empty.")

  const authProvider = authProviderFromUser(user)
  const updatePayload = { username: cleanUsername }
  if (authProvider !== "google") {
    updatePayload.full_name = cleanUsername
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(updatePayload)
    .eq("id", user.id)
    .select("*")
    .single()

  if (error) {
    const message = supabaseErrorText(error).toLowerCase()
    if (error.code === "23505" || message.includes("unique") || message.includes("duplicate")) {
      throw new Error("That username is already taken.")
    }
    throw error
  }

  const metadataPatch = { username: cleanUsername }
  if (authProvider !== "google") {
    metadataPatch.full_name = cleanUsername
  }

  const { error: metadataError } = await supabase.auth.updateUser({
    data: metadataPatch,
  })
  if (metadataError) {
    console.warn("Profile username saved, but auth metadata sync failed:", metadataError.message)
  }

  return data
}

export async function saveTopicCards(notes, noteColors) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const rows = notes.map((note, i) => ({
    user_id: user.id,
    title: note.title,
    content: note.content,
    source: note.source ?? "",
    color_index: noteColors[i] ?? null,
    position: i,
  }))

  const { error } = await supabase.from("topic_cards").insert(rows)
  if (error) throw error
  invalidateSavedCardsCache()
}

export async function saveConversationWithCards({
  transcript,
  notes,
  noteColors,
  sourceType,
  sourceUrl,
  title,
}) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const conversationTitle = typeof title === "string" && title.trim()
    ? title.trim()
    : titleFromNotes(notes)

  const { data: conversation, error: conversationError } = await supabase
    .from("conversations")
    .insert({
      user_id: user.id,
      title: conversationTitle,
      source_type: sourceType,
      source_url: sourceUrl,
      transcript,
    })
    .select("*")
    .single()

  if (conversationError) throw conversationError

  if (notes.length > 0) {
    const rows = notes.map((note, i) => ({
      user_id: user.id,
      conversation_id: conversation.id,
      title: note.title,
      content: note.content,
      source: note.source ?? "",
      color_index: noteColors[i] ?? null,
      position: i,
      detail_level: note.detailLevel ?? null,
      split_mode: note.splitMode ?? null,
    }))

    await insertTopicCards(rows)
  }

  return conversation
}

export async function updateConversationWithCards({
  id,
  transcript,
  notes,
  noteColors,
  sourceType,
  sourceUrl,
  title,
}) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const conversationTitle = typeof title === "string" && title.trim()
    ? title.trim()
    : titleFromNotes(notes)

  const { data: conversation, error: conversationError } = await supabase
    .from("conversations")
    .update({
      title: conversationTitle,
      source_type: sourceType,
      source_url: sourceUrl,
      transcript,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single()

  if (conversationError) throw conversationError

  const { error: deleteCardsError } = await supabase
    .from("topic_cards")
    .delete()
    .eq("conversation_id", id)
    .eq("user_id", user.id)

  if (deleteCardsError) throw deleteCardsError
  invalidateSavedCardsCache()

  if (notes.length > 0) {
    const rows = notes.map((note, i) => ({
      user_id: user.id,
      conversation_id: conversation.id,
      title: note.title,
      content: note.content,
      source: note.source ?? "",
      color_index: noteColors[i] ?? null,
      position: i,
      detail_level: note.detailLevel ?? null,
      split_mode: note.splitMode ?? null,
    }))

    await insertTopicCards(rows)
  }

  return conversation
}

export async function appendConversationWithCards({ id, transcript, notes, noteColors, sourceType, sourceUrl }) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const { data: conversation, error: conversationError } = await supabase
    .from("conversations")
    .update({
      source_type: sourceType,
      source_url: sourceUrl,
      transcript,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single()

  if (conversationError) throw conversationError

  const { data: existingCards, error: countCardsError } = await supabase
    .from("topic_cards")
    .select("position")
    .eq("conversation_id", id)
    .eq("user_id", user.id)
    .order("position", { ascending: false })
    .limit(1)

  if (countCardsError) throw countCardsError

  const startPosition = (existingCards?.[0]?.position ?? -1) + 1

  if (notes.length > 0) {
    const rows = notes.map((note, i) => ({
      user_id: user.id,
      conversation_id: conversation.id,
      title: note.title,
      content: note.content,
      source: note.source ?? "",
      color_index: noteColors[i] ?? null,
      position: startPosition + i,
      detail_level: note.detailLevel ?? null,
      split_mode: note.splitMode ?? null,
    }))

    await insertTopicCards(rows)
  }

  return conversation
}

function isMissingClusterSnapshotsTableError(error) {
  const message = String(error?.message ?? "").toLowerCase()
  return message.includes("note_cluster_snapshots") &&
    (message.includes("does not exist") ||
      message.includes("could not find") ||
      message.includes("schema cache"))
}

function normalizeConversationRow(row) {
  const labelColor = row.label_color ?? null
  const normalizedLabelColor = labelColor === "none" || labelColor === "neutral" ? null : labelColor

  return {
    id: row.id,
    title: row.title,
    source_type: row.source_type,
    source_url: row.source_url,
    created_at: row.created_at,
    updated_at: row.updated_at,
    starred: row.starred ?? false,
    last_viewed_at: row.last_viewed_at ?? null,
    label_color: normalizedLabelColor,
    deleted_at: row.deleted_at ?? null,
    topic_count: row.topic_count ?? row.topic_cards?.[0]?.count ?? 0,
  }
}

async function attachTopicCounts(conversations) {
  if (conversations.length === 0) return conversations

  const ids = conversations.map(conversation => conversation.id)
  const { data: cards, error } = await supabase
    .from("topic_cards")
    .select("conversation_id")
    .in("conversation_id", ids)

  if (error) {
    return conversations.map(conversation => ({ ...conversation, topic_count: 0 }))
  }

  const counts = {}
  for (const card of cards ?? []) {
    counts[card.conversation_id] = (counts[card.conversation_id] ?? 0) + 1
  }

  return conversations.map(conversation => ({
    ...conversation,
    topic_count: counts[conversation.id] ?? 0,
  }))
}

export async function loadConversations() {
  let query = supabase
    .from("conversations")
    .select(`
      id,
      title,
      source_type,
      source_url,
      created_at,
      updated_at,
      starred,
      last_viewed_at,
      label_color,
      deleted_at,
      topic_cards (count)
    `)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })

  const { data, error } = await query

  if (!error) {
    return (data ?? []).map(normalizeConversationRow)
  }

  if (isMissingColumnError(error, "deleted_at")) {
    const { data: legacyData, error: legacyError } = await supabase
      .from("conversations")
      .select(`
        id,
        title,
        source_type,
        source_url,
        created_at,
        updated_at,
        starred,
        last_viewed_at,
        label_color,
        topic_cards (count)
      `)
      .order("created_at", { ascending: false })

    if (legacyError) {
      return loadConversationsLegacyFallback(error)
    }

    return (legacyData ?? []).map(normalizeConversationRow)
  }

  if (isMissingColumnError(error, "starred") || isMissingColumnError(error, "last_viewed_at") || isMissingColumnError(error, "label_color")) {
    return loadConversationsLegacyFallback(error)
  }

  throw error
}

async function loadConversationsLegacyFallback(originalError) {
  const { data: basicData, error: basicError } = await supabase
    .from("conversations")
    .select("id, title, source_type, source_url, created_at, updated_at, starred, last_viewed_at")
    .order("created_at", { ascending: false })

  if (basicError) {
    const { data: legacyData, error: legacyError } = await supabase
      .from("conversations")
      .select("id, title, source_type, source_url, created_at, updated_at")
      .order("created_at", { ascending: false })

    if (legacyError) throw legacyError

    const withCounts = await attachTopicCounts(legacyData ?? [])
    return withCounts.map(row => normalizeConversationRow({
      ...row,
      starred: false,
      last_viewed_at: null,
      label_color: null,
      deleted_at: null,
    }))
  }

  const withCounts = await attachTopicCounts(basicData ?? [])
  return withCounts.map(row => normalizeConversationRow({
    ...row,
    label_color: isMissingColumnError(originalError, "label_color") ? null : (row.label_color ?? null),
    deleted_at: null,
  }))
}

export async function loadDeletedConversations() {
  const { data, error } = await supabase
    .from("conversations")
    .select(`
      id,
      title,
      source_type,
      source_url,
      created_at,
      updated_at,
      starred,
      last_viewed_at,
      label_color,
      deleted_at,
      topic_cards (count)
    `)
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false })

  if (!error) {
    return (data ?? []).map(normalizeConversationRow)
  }

  if (isMissingColumnError(error, "deleted_at")) {
    return []
  }

  throw error
}

export async function purgeExpiredDeletedConversations() {
  const { error } = await supabase.rpc("purge_expired_deleted_conversations")
  if (!error) return

  const message = supabaseErrorText(error).toLowerCase()
  if (message.includes("purge_expired_deleted_conversations") &&
    (message.includes("does not exist") || message.includes("could not find"))) {
    return
  }

  throw error
}

export async function toggleConversationStar(id, starred) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const { data, error } = await supabase
    .from("conversations")
    .update({ starred })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, starred")
    .single()

  if (error) {
    if (isMissingColumnError(error, "starred")) {
      throw new Error("Starring requires a database update. Run supabase/migration-star-sort.sql in the Supabase SQL editor.")
    }
    throw error
  }
  return data
}

export async function markConversationViewed(id) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const viewedAt = new Date().toISOString()
  const { data, error } = await supabase
    .from("conversations")
    .update({ last_viewed_at: viewedAt })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, last_viewed_at")
    .single()

  if (error) {
    if (isMissingColumnError(error, "last_viewed_at")) {
      return { id, last_viewed_at: viewedAt }
    }
    throw error
  }
  return data
}

export async function loadConversation(id) {
  const { data, error } = await supabase
    .from("conversations")
    .select(`
      *,
      topic_cards (*)
    `)
    .eq("id", id)
    .single()

  if (error) throw error
  return normalizeConversationWithCards(data)
}

/** Conversation row only — use with paginated card fetches for faster first paint. */
export async function loadConversationMeta(id) {
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", id)
    .single()

  if (error) throw error
  return data
}

export async function countConversationCards(conversationId) {
  const { count, error } = await supabase
    .from("topic_cards")
    .select("id", { count: "exact", head: true })
    .eq("conversation_id", conversationId)

  if (error) throw error
  return count ?? 0
}

/**
 * Page of topic cards for a conversation.
 * `newestFirst: true` returns newest→oldest (for progressive chat open).
 * `newestFirst: false` returns oldest→newest (canonical storage order).
 */
export async function loadConversationCardsPage(
  conversationId,
  { from = 0, to = 19, newestFirst = false } = {}
) {
  const safeFrom = Math.max(0, from)
  const safeTo = Math.max(safeFrom, to)

  let query = supabase
    .from("topic_cards")
    .select("*")
    .eq("conversation_id", conversationId)

  if (newestFirst) {
    query = query
      .order("position", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
  } else {
    query = query
      .order("position", { ascending: true })
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
  }

  const { data, error } = await query.range(safeFrom, safeTo)
  if (error) throw error
  return data ?? []
}

function sortConversationCards(cards) {
  return [...(cards ?? [])].sort((a, b) => {
    if (a.position !== b.position) return a.position - b.position
    const timeDiff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    if (timeDiff !== 0) return timeDiff
    return String(a.id).localeCompare(String(b.id))
  })
}

function normalizeConversationWithCards(row) {
  const cards = sortConversationCards(row.topic_cards)
  const { topic_cards: _topicCards, ...conversation } = row
  return { ...conversation, cards }
}

export async function loadAllConversationsForExport() {
  let { data, error } = await supabase
    .from("conversations")
    .select(`
      *,
      topic_cards (*)
    `)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })

  if (error && isMissingColumnError(error, "deleted_at")) {
    ({ data, error } = await supabase
      .from("conversations")
      .select(`
        *,
        topic_cards (*)
      `)
      .order("created_at", { ascending: false }))
  }

  if (error) throw error
  return (data ?? []).map(normalizeConversationWithCards)
}

export async function updateConversationTitle(id, title) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const trimmed = String(title || "").trim()
  if (!trimmed) throw new Error("Title cannot be empty.")

  const { data, error } = await supabase
    .from("conversations")
    .update({ title: trimmed })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single()

  if (error) throw error
  return data
}

export async function updateConversationLabelColor(id, labelColor) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const storedColor = labelColor == null || labelColor === "none" || labelColor === "neutral"
    ? null
    : labelColor

  const { data, error } = await supabase
    .from("conversations")
    .update({ label_color: storedColor })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, label_color")
    .single()

  if (error) {
    if (isMissingColumnError(error, "label_color")) {
      throw new Error("Labels require a database update. Run supabase/migration-chat-labels.sql in the Supabase SQL editor.")
    }
    throw error
  }
  return data
}

export async function softDeleteConversation(id) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const deletedAt = new Date().toISOString()
  const { data, error } = await supabase
    .from("conversations")
    .update({ deleted_at: deletedAt })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, deleted_at")
    .single()

  if (error) {
    if (isMissingColumnError(error, "deleted_at")) {
      throw new Error("Trash requires a database update. Run supabase/migration-deleted-chats.sql in the Supabase SQL editor.")
    }
    throw error
  }
  return data
}

export async function restoreConversation(id) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const { data, error } = await supabase
    .from("conversations")
    .update({ deleted_at: null })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, deleted_at")
    .single()

  if (error) {
    if (isMissingColumnError(error, "deleted_at")) {
      throw new Error("Trash requires a database update. Run supabase/migration-deleted-chats.sql in the Supabase SQL editor.")
    }
    throw error
  }
  return data
}

export async function deleteConversation(id) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const { error } = await supabase
    .from("conversations")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)

  if (error) throw error
  invalidateSavedCardsCache()
}

export async function loadSavedCards({ force = false } = {}) {
  const now = Date.now()
  if (
    !force &&
    savedCardsCache.data &&
    now - savedCardsCache.fetchedAt < SAVED_CARDS_CACHE_TTL_MS
  ) {
    return savedCardsCache.data
  }

  const { data, error } = await supabase
    .from("topic_cards")
    .select("*")
    .order("created_at", { ascending: false })
    .order("position", { ascending: true })

  if (error) throw error
  const cards = data ?? []
  savedCardsCache = { data: cards, fetchedAt: now }
  return cards
}

export async function loadSavedCardsWithConversations() {
  const { data, error } = await supabase
    .from("topic_cards")
    .select(`
      *,
      conversations ( id, title )
    `)
    .order("created_at", { ascending: false })
    .order("position", { ascending: true })

  if (error) throw error
  return data ?? []
}

const SAVED_CARDS_BY_ID_BATCH_SIZE = 100

export async function loadSavedCardsByIds(noteIds) {
  const uniqueIds = [...new Set((noteIds ?? []).map(id => String(id)).filter(Boolean))]
  if (uniqueIds.length === 0) return []

  const batches = []
  for (let index = 0; index < uniqueIds.length; index += SAVED_CARDS_BY_ID_BATCH_SIZE) {
    batches.push(uniqueIds.slice(index, index + SAVED_CARDS_BY_ID_BATCH_SIZE))
  }

  const cards = []
  const responses = await Promise.all(
    batches.map(batch =>
      supabase
        .from("topic_cards")
        .select(`
          *,
          conversations ( id, title )
        `)
        .in("id", batch)
    )
  )

  for (const { data, error } of responses) {
    if (error) throw error
    if (data?.length) cards.push(...data)
  }

  return cards
}

export async function updateCard(id, { title, content }) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const trimmedTitle = String(title || "").trim()
  const trimmedContent = String(content || "").trim()
  if (!trimmedTitle) throw new Error("Title cannot be empty.")

  const { data, error } = await supabase
    .from("topic_cards")
    .update({ title: trimmedTitle, content: trimmedContent })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single()

  if (error) throw error
  invalidateSavedCardsCache()
  return data
}

export async function deleteCard(id) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const { error } = await supabase
    .from("topic_cards")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)

  if (error) throw error
  invalidateSavedCardsCache()
}

export async function loadNoteClusterSnapshot() {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const { data, error } = await supabase
    .from("note_cluster_snapshots")
    .select("clusters, generated_at")
    .eq("user_id", user.id)
    .maybeSingle()

  if (error) {
    if (isMissingClusterSnapshotsTableError(error)) return null
    throw error
  }

  if (!data) return null
  return {
    clusters: Array.isArray(data.clusters) ? data.clusters : [],
    generatedAt: data.generated_at,
  }
}

export async function saveNoteClusterSnapshot(clusters) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const { error } = await supabase
    .from("note_cluster_snapshots")
    .upsert(
      {
        user_id: user.id,
        clusters,
        generated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    )

  if (error) {
    if (isMissingClusterSnapshotsTableError(error)) {
      throw new Error("Saving clusters requires a database update. Run supabase/migration-note-clusters.sql in the Supabase SQL editor.")
    }
    throw error
  }
}
