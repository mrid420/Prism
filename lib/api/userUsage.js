import { getSupabaseAdmin } from './supabaseAdmin.js'

function normalizeUsageRow(row, { importsLimit, searchesLimit }) {
  const importsCount = row?.imports_count ?? 0
  const searchesCount = row?.searches_count ?? 0

  return {
    periodStart: row?.period_start ?? null,
    imports: {
      count: importsCount,
      remaining: row?.imports_remaining ?? (
        importsLimit === null ? null : Math.max(importsLimit - importsCount, 0)
      ),
      limitReached: Boolean(row?.imports_limit_reached ?? (
        importsLimit !== null && importsCount >= importsLimit
      )),
      limit: importsLimit,
    },
    searches: {
      count: searchesCount,
      remaining: row?.searches_remaining ?? (
        searchesLimit === null ? null : Math.max(searchesLimit - searchesCount, 0)
      ),
      limitReached: Boolean(row?.searches_limit_reached ?? (
        searchesLimit !== null && searchesCount >= searchesLimit
      )),
      limit: searchesLimit,
    },
  }
}

export async function getUserUsage(userId, { importsLimit, searchesLimit }) {
  if (!userId) {
    return normalizeUsageRow(null, { importsLimit, searchesLimit })
  }

  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase.rpc('get_user_usage', {
    p_user_id: userId,
    p_imports_limit: importsLimit,
    p_searches_limit: searchesLimit,
  })

  if (error) throw error

  const row = Array.isArray(data) ? data[0] : data
  return normalizeUsageRow(row, { importsLimit, searchesLimit })
}

export async function consumeUserImport(userId, {
  importsLimit,
  charCount = 0,
  maxChars = null,
}) {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase.rpc('consume_user_import', {
    p_user_id: userId,
    p_imports_limit: importsLimit,
    p_char_count: charCount,
    p_max_chars: maxChars,
  })

  if (error) throw error

  const row = Array.isArray(data) ? data[0] : data
  return {
    allowed: Boolean(row?.allowed),
    importsCount: row?.imports_count ?? 0,
    importsRemaining: row?.imports_remaining ?? 0,
    periodStart: row?.period_start ?? null,
  }
}

export async function consumeUserSearch(userId, { searchesLimit }) {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase.rpc('consume_user_search', {
    p_user_id: userId,
    p_searches_limit: searchesLimit,
  })

  if (error) throw error

  const row = Array.isArray(data) ? data[0] : data
  return {
    allowed: Boolean(row?.allowed),
    searchesCount: row?.searches_count ?? 0,
    searchesRemaining: row?.searches_remaining ?? 0,
    periodStart: row?.period_start ?? null,
  }
}

export async function loadUserProfile(userId) {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, subscription_tier, role')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw error
  return data
}

export async function countActiveClusters(userId) {
  const supabase = getSupabaseAdmin()
  const { data, error } = await supabase
    .from('note_cluster_snapshots')
    .select('clusters')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw error

  const clusters = Array.isArray(data?.clusters) ? data.clusters : []
  return clusters.filter(cluster => !cluster?.deleted_at).length
}
