import { timingSafeEqual } from 'node:crypto'
import { sendError } from '../lib/api/auth.js'
import { readJsonBody } from '../lib/api/localApi.js'
import { getSupabaseAdmin } from '../lib/api/supabaseAdmin.js'
import {
  getAppOrigin,
  getResendApiKey,
  getWelcomeEmailWebhookSecret,
  getWelcomeFromEmail,
} from '../lib/api/serverEnv.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function isValidEmail(value) {
  return EMAIL_PATTERN.test(String(value || '').trim())
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function timingSafeEqualString(a, b) {
  const left = Buffer.from(String(a ?? ''), 'utf8')
  const right = Buffer.from(String(b ?? ''), 'utf8')
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

function getProvidedWebhookSecret(req) {
  const authHeader = String(req.headers?.authorization || '').trim()
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim()
  }

  return String(
    req.headers?.['x-webhook-secret'] ||
    req.headers?.['x-supabase-webhook-secret'] ||
    ''
  ).trim()
}

function authorizeWebhook(req) {
  const expected = getWelcomeEmailWebhookSecret()
  if (!expected) {
    const error = new Error('Welcome email webhook is not configured yet.')
    error.statusCode = 503
    error.code = 'WELCOME_EMAIL_UNAVAILABLE'
    throw error
  }

  const provided = getProvidedWebhookSecret(req)
  if (!provided || !timingSafeEqualString(provided, expected)) {
    const error = new Error('Unauthorized')
    error.statusCode = 401
    error.code = 'WELCOME_EMAIL_UNAUTHORIZED'
    throw error
  }
}

function firstNonEmpty(...values) {
  for (const value of values) {
    const trimmed = String(value ?? '').trim()
    if (trimmed) return trimmed
  }
  return ''
}

function extractSignupRecord(body) {
  const record = body?.record && typeof body.record === 'object'
    ? body.record
    : body && typeof body === 'object'
      ? body
      : null

  if (!record) return null

  const meta = record.raw_user_meta_data && typeof record.raw_user_meta_data === 'object'
    ? record.raw_user_meta_data
    : {}

  const userId = firstNonEmpty(record.id, record.user_id)
  const email = firstNonEmpty(record.email, body?.email).toLowerCase()
  const name = firstNonEmpty(
    record.full_name,
    record.name,
    meta.full_name,
    meta.name,
    meta.user_name,
    email.split('@')[0]
  )

  if (!userId && !email) return null

  return { userId, email, name }
}

function buildWelcomeBodies({ name, appOrigin }) {
  const displayName = name || 'there'
  const ctaUrl = appOrigin.replace(/\/$/, '')
  const tutorialBase = /localhost|127\.0\.0\.1/.test(ctaUrl) ? 'https://goprism.io' : ctaUrl
  const tutorialUrl = `${tutorialBase}/chats?tutorial=1`

  const text = [
    `Hello ${displayName},`,
    '',
    'Welcome!',
    'My name is Mridul Bhagat and I am the founder of Prism.',
    'We started Prism because we wanted a better way to organise AI conversations.',
    'Prism lets you split your long chat threads into manageable chunks.',
    `Follow this tutorial ${tutorialUrl}`,
    '',
    '',
    '',
    'Thank you.',
  ].join('\n')
  const html = `
    <div style="font-family: ui-sans-serif, system-ui, sans-serif; line-height: 1.55; color: #111; max-width: 560px;">
      <p style="margin: 0 0 16px;">Hello ${escapeHtml(displayName)},</p>
      <p style="margin: 0 0 16px;">Welcome!</p>
      <p style="margin: 0 0 16px;">My name is Mridul Bhagat and I am the founder of Prism.</p>
      <p style="margin: 0 0 16px;">We started Prism because we wanted a better way to organise AI conversations.</p>
      <p style="margin: 0 0 16px;">Prism lets you split your long chat threads into manageable chunks.</p>
      <p style="margin: 0 0 24px;">
        <a href="${escapeHtml(tutorialUrl)}" style="color: #111; text-decoration: underline;">Follow this tutorial</a>
      </p>
      <p style="margin: 0;">Thank you.</p>
    </div>
  `.trim()

  return { text, html }
}

async function sendWelcomeEmail({ email, name }) {
  const apiKey = getResendApiKey()
  if (!apiKey) {
    const error = new Error('Welcome email is not configured yet.')
    error.statusCode = 503
    error.code = 'WELCOME_EMAIL_UNAVAILABLE'
    throw error
  }

  const from = getWelcomeFromEmail()
  const appOrigin = getAppOrigin()
  const { text, html } = buildWelcomeBodies({ name, appOrigin })

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: 'Welcome to Prism',
      text,
      html,
    }),
  })

  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = typeof result?.message === 'string' ? result.message : 'Failed to send welcome email.'
    const error = new Error(detail)
    error.statusCode = response.status >= 400 && response.status < 500 ? 400 : 502
    error.code = 'WELCOME_EMAIL_FAILED'
    throw error
  }

  return result
}

async function claimWelcomeSend(userId) {
  if (!userId) return { claimed: true, skipped: false }

  const admin = getSupabaseAdmin()
  const now = new Date().toISOString()

  const { data, error } = await admin
    .from('profiles')
    .update({ welcome_email_sent_at: now })
    .eq('id', userId)
    .is('welcome_email_sent_at', null)
    .select('id')
    .maybeSingle()

  if (error) {
    // Column missing or profile not ready yet — still allow send without claim.
    if (error.code === 'PGRST204' || error.message?.includes('welcome_email_sent_at')) {
      return { claimed: false, skipped: false }
    }
    const claimError = new Error(error.message || 'Could not claim welcome email send.')
    claimError.statusCode = 500
    throw claimError
  }

  if (!data) {
    const { data: existing, error: existingError } = await admin
      .from('profiles')
      .select('id, welcome_email_sent_at')
      .eq('id', userId)
      .maybeSingle()

    if (existingError) {
      const lookupError = new Error(existingError.message || 'Could not look up profile.')
      lookupError.statusCode = 500
      throw lookupError
    }

    if (existing?.welcome_email_sent_at) {
      return { claimed: false, skipped: true }
    }

    // Profile row may not exist yet on auth.users webhook; proceed without claim.
    return { claimed: false, skipped: false }
  }

  return { claimed: true, skipped: false }
}

async function releaseWelcomeClaim(userId) {
  if (!userId) return
  try {
    const admin = getSupabaseAdmin()
    await admin
      .from('profiles')
      .update({ welcome_email_sent_at: null })
      .eq('id', userId)
  } catch {
    // Best-effort rollback so a later retry can send.
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  if (req.body === undefined) {
    try {
      req.body = await readJsonBody(req)
    } catch {
      return res.status(400).json({ error: 'Invalid JSON body.' })
    }
  }

  try {
    authorizeWebhook(req)

    const type = String(req.body?.type || 'INSERT').toUpperCase()
    if (type && type !== 'INSERT') {
      return res.status(200).json({ ok: true, skipped: true, reason: 'not_insert' })
    }

    const signup = extractSignupRecord(req.body)
    if (!signup?.email || !isValidEmail(signup.email)) {
      return res.status(400).json({ error: 'Missing or invalid signup email.' })
    }

    const { claimed, skipped } = await claimWelcomeSend(signup.userId)
    if (skipped) {
      return res.status(200).json({ ok: true, skipped: true, reason: 'already_sent' })
    }

    try {
      await sendWelcomeEmail({
        email: signup.email,
        name: signup.name,
      })
    } catch (error) {
      if (claimed) {
        await releaseWelcomeClaim(signup.userId)
      }
      throw error
    }

    return res.status(200).json({ ok: true, emailed: signup.email })
  } catch (error) {
    return sendError(res, error, 'Failed to send welcome email.')
  }
}
