import { createClient } from '@supabase/supabase-js'
import { getSupabaseAnonKey, getSupabaseUrl } from './serverEnv.js'

export function getBearerToken(req) {
  const header = req.headers?.authorization || req.headers?.Authorization || ''
  const match = String(header).match(/^Bearer\s+(.+)$/i)
  return match?.[1]?.trim() || ''
}

export async function requireAuthUser(req) {
  const token = getBearerToken(req)
  if (!token) {
    const error = new Error('Sign in to continue.')
    error.statusCode = 401
    throw error
  }

  const url = getSupabaseUrl()
  const anonKey = getSupabaseAnonKey()

  if (!url || !anonKey) {
    const error = new Error('Supabase auth configuration is missing.')
    error.statusCode = 500
    throw error
  }

  const supabase = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data, error } = await supabase.auth.getUser(token)
  if (error || !data.user) {
    const authError = new Error('Your session expired. Sign in again.')
    authError.statusCode = 401
    throw authError
  }

  return data.user
}

export function sendError(res, error, fallbackMessage = 'Request failed.') {
  const statusCode = error.statusCode || 500
  res.status(statusCode).json({
    error: error.message || fallbackMessage,
    ...(error.code ? { code: error.code } : {}),
  })
}
