import { createClient } from "@supabase/supabase-js"

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !key) {
  console.warn("Supabase env vars are missing. Saving/auth will not work.")
}

export const supabase = createClient(url ?? "", key ?? "")

export async function saveTopicCards(notes, noteColors) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("Not signed in")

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
