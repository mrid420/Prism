import { createClient } from '@supabase/supabase-js'
import { getSupabaseServiceRoleKey, getSupabaseUrl } from './serverEnv.js'

let adminClient = null

export function getSupabaseAdmin() {
  if (adminClient) return adminClient

  const url = getSupabaseUrl()
  const serviceRoleKey = getSupabaseServiceRoleKey()

  if (!url || !serviceRoleKey) {
    const error = new Error(
      'Supabase service role configuration is missing. Add SUPABASE_SERVICE_ROLE_KEY (your Supabase secret key) to .env and restart the dev server.'
    )
    error.statusCode = 500
    throw error
  }

  adminClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  return adminClient
}
