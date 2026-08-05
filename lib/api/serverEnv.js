/* global process */
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'

let dotEnvLoaded = false

function loadDotEnvFallback() {
  if (dotEnvLoaded) return
  dotEnvLoaded = true

  const envPath = resolve(process.cwd(), '.env')
  if (!existsSync(envPath)) return

  const contents = readFileSync(envPath, 'utf8')
  for (const line of contents.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    const separatorIndex = trimmed.indexOf('=')
    if (separatorIndex === -1) continue

    const key = trimmed.slice(0, separatorIndex).trim()
    let value = trimmed.slice(separatorIndex + 1).trim()

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }

    if (key && !String(process.env[key] ?? '').trim()) {
      process.env[key] = value
    }
  }
}

export function getSupabaseUrl() {
  loadDotEnvFallback()
  return process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || ''
}

export function getSupabaseAnonKey() {
  loadDotEnvFallback()
  return process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || ''
}

export function getSupabaseServiceRoleKey() {
  loadDotEnvFallback()
  return process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ''
}

export function getAppOrigin() {
  loadDotEnvFallback()
  return process.env.APP_ORIGIN?.trim() || 'http://localhost:5173'
}

export function getNotionRedirectUri() {
  loadDotEnvFallback()
  const appOrigin = process.env.APP_ORIGIN?.trim()
  if (appOrigin) {
    return `${appOrigin.replace(/\/$/, '')}/api/notion/oauth/callback`
  }
  return process.env.NOTION_REDIRECT_URI?.trim() ||
    'http://localhost:5173/api/notion/oauth/callback'
}

export function getNotionClientId() {
  loadDotEnvFallback()
  return process.env.NOTION_CLIENT_ID?.trim() || ''
}

export function getNotionClientSecret() {
  loadDotEnvFallback()
  return process.env.NOTION_CLIENT_SECRET?.trim() || ''
}

export function getGoogleDocsRedirectUri() {
  loadDotEnvFallback()
  const appOrigin = process.env.APP_ORIGIN?.trim()
  if (appOrigin) {
    return `${appOrigin.replace(/\/$/, '')}/api/google-docs/oauth/callback`
  }
  return process.env.GOOGLE_DOCS_REDIRECT_URI?.trim() ||
    process.env.GOOGLE_REDIRECT_URI?.trim() ||
    'http://localhost:5173/api/google-docs/oauth/callback'
}

export function getGoogleDocsClientId() {
  loadDotEnvFallback()
  return process.env.GOOGLE_DOCS_CLIENT_ID?.trim() ||
    process.env.GOOGLE_CLIENT_ID?.trim() ||
    ''
}

export function getGoogleDocsClientSecret() {
  loadDotEnvFallback()
  return process.env.GOOGLE_DOCS_CLIENT_SECRET?.trim() ||
    process.env.GOOGLE_CLIENT_SECRET?.trim() ||
    ''
}

export function getOpenAIApiKey() {
  loadDotEnvFallback()
  const apiKey = process.env.OPENAI_API_KEY?.trim()
  if (!apiKey) {
    throw new Error('Missing OPENAI_API_KEY environment variable.')
  }
  return apiKey
}

export function getTurnstileSecretKey() {
  loadDotEnvFallback()
  return process.env.TURNSTILE_SECRET_KEY?.trim() || ''
}

export function getResendApiKey() {
  loadDotEnvFallback()
  return process.env.RESEND_API_KEY?.trim() || ''
}

export function getContactToEmail() {
  loadDotEnvFallback()
  return process.env.CONTACT_TO_EMAIL?.trim() || 'hello@goprism.io'
}

export function getContactFromEmail() {
  loadDotEnvFallback()
  return process.env.CONTACT_FROM_EMAIL?.trim() || 'Prism <hello@goprism.io>'
}

export function getWelcomeFromEmail() {
  loadDotEnvFallback()
  return process.env.WELCOME_FROM_EMAIL?.trim() || getContactFromEmail()
}

export function getAuthFromEmail() {
  loadDotEnvFallback()
  return process.env.AUTH_FROM_EMAIL?.trim() || getWelcomeFromEmail()
}

export function getWelcomeEmailWebhookSecret() {
  loadDotEnvFallback()
  return process.env.WELCOME_EMAIL_WEBHOOK_SECRET?.trim() || ''
}

/** Supabase Auth Send Email hook secret (`v1,whsec_...`). */
export function getSendEmailHookSecret() {
  loadDotEnvFallback()
  return process.env.SEND_EMAIL_HOOK_SECRET?.trim() || ''
}

export function getUpstashRedisConfig() {
  loadDotEnvFallback()
  const url = process.env.KV_REST_API_URL?.trim() ||
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    ''
  const token = process.env.KV_REST_API_TOKEN?.trim() ||
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    ''

  if (!url || !token) return null
  return { url, token }
}
