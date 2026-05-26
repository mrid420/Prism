import { createClient } from "@supabase/supabase-js"

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !key) {
  console.warn("Supabase env vars are missing. Saving/auth will not work.")
}

export const supabase = createClient(url ?? "", key ?? "")

function requireUser(user) {
  if (!user) throw new Error("Not signed in")
  return user
}

function titleFromNotes(notes, fallback = "Untitled chat") {
  const firstTitle = notes.find(note => note.title?.trim())?.title.trim()
  return firstTitle || fallback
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

export async function loadProfile() {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle()

  if (error) throw error
  if (data) return data

  const username = user.user_metadata?.username || user.email?.split("@")[0] || "user"
  const { data: createdProfile, error: createError } = await supabase
    .from("profiles")
    .upsert({ id: user.id, username }, { onConflict: "id" })
    .select("*")
    .single()

  if (createError) throw createError
  return createdProfile
}

export async function saveTopicCards(notes, noteColors) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const rows = notes.map((note, i) => ({
    user_id: user.id,
    title: note.title,
    content: note.content,
    source: note.source ?? "",
    color_index: noteColors[i] ?? i,
    position: i,
  }))

  const { error } = await supabase.from("topic_cards").insert(rows)
  if (error) throw error
}

export async function saveConversationWithCards({ transcript, notes, noteColors, sourceType, sourceUrl }) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const { data: conversation, error: conversationError } = await supabase
    .from("conversations")
    .insert({
      user_id: user.id,
      title: titleFromNotes(notes),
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
      color_index: noteColors[i] ?? i,
      position: i,
      detail_level: note.detailLevel ?? null,
    }))

    const { error: cardsError } = await supabase.from("topic_cards").insert(rows)
    if (cardsError) throw cardsError
  }

  return conversation
}

export async function updateConversationWithCards({ id, transcript, notes, noteColors, sourceType, sourceUrl }) {
  const { data: { user } } = await supabase.auth.getUser()
  requireUser(user)

  const { data: conversation, error: conversationError } = await supabase
    .from("conversations")
    .update({
      title: titleFromNotes(notes),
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

  if (notes.length > 0) {
    const rows = notes.map((note, i) => ({
      user_id: user.id,
      conversation_id: conversation.id,
      title: note.title,
      content: note.content,
      source: note.source ?? "",
      color_index: noteColors[i] ?? i,
      position: i,
      detail_level: note.detailLevel ?? null,
    }))

    const { error: cardsError } = await supabase.from("topic_cards").insert(rows)
    if (cardsError) throw cardsError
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
      color_index: noteColors[i] ?? startPosition + i,
      position: startPosition + i,
      detail_level: note.detailLevel ?? null,
    }))

    const { error: cardsError } = await supabase.from("topic_cards").insert(rows)
    if (cardsError) throw cardsError
  }

  return conversation
}

export async function loadConversations() {
  const { data, error } = await supabase
    .from("conversations")
    .select("id, title, source_type, source_url, created_at, updated_at")
    .order("updated_at", { ascending: false })

  if (error) throw error
  return data ?? []
}

export async function loadConversation(id) {
  const { data: conversation, error: conversationError } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", id)
    .single()

  if (conversationError) throw conversationError

  const { data: cards, error: cardsError } = await supabase
    .from("topic_cards")
    .select("*")
    .eq("conversation_id", id)
    .order("position", { ascending: true })

  if (cardsError) throw cardsError

  return { ...conversation, cards: cards ?? [] }
}

export async function deleteConversation(id) {
  const { error } = await supabase.from("conversations").delete().eq("id", id)
  if (error) throw error
}

export async function loadSavedCards() {
  const { data, error } = await supabase
    .from("topic_cards")
    .select("*")
    .order("created_at", { ascending: false })
    .order("position", { ascending: true })

  if (error) throw error
  return data ?? []
}

export async function deleteCard(id) {
  const { error } = await supabase.from("topic_cards").delete().eq("id", id)
  if (error) throw error
}
