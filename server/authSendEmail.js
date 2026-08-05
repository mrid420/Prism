/**
 * Supabase Auth "Send Email" HTTPS hook → Resend.
 *
 * Setup:
 * 1. Deploy this API route (production URL: https://goprism.io/api/auth/send-email).
 * 2. Supabase Dashboard → Authentication → Hooks → Send Email:
 *      - Hook type: HTTPS
 *      - URL: https://goprism.io/api/auth/send-email
 *      - Generate secret
 * 3. Add to Vercel / .env:
 *      SEND_EMAIL_HOOK_SECRET=v1,whsec_<secret from step 2>
 *      AUTH_FROM_EMAIL=Prism <hello@goprism.io>   (optional; falls back to CONTACT_FROM_EMAIL)
 *      RESEND_API_KEY=re_...                       (already used by contact + welcome)
 * 4. Auth → Rate Limits: raise email sent limits above the built-in 2/hour default.
 *
 * Alternate (no hook): Authentication → Email → SMTP Settings → Resend SMTP
 *   host smtp.resend.com, port 465, user resend, pass = RESEND_API_KEY.
 */
import { Webhook } from 'standardwebhooks'
import { sendError } from '../lib/api/auth.js'
import { readRawBody } from '../lib/api/localApi.js'
import {
  getAuthFromEmail,
  getResendApiKey,
  getSendEmailHookSecret,
  getSupabaseUrl,
} from '../lib/api/serverEnv.js'

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function normalizeHookSecret(secret) {
  return String(secret || '').replace(/^v1,whsec_/, '').trim()
}

function getHeader(headers, name) {
  if (!headers || typeof headers !== 'object') return ''
  const target = name.toLowerCase()
  for (const [key, value] of Object.entries(headers)) {
    if (String(key).toLowerCase() === target) {
      return Array.isArray(value) ? String(value[0] || '') : String(value || '')
    }
  }
  return ''
}

async function readPayload(req) {
  if (typeof req.rawBody === 'string') return req.rawBody
  if (Buffer.isBuffer(req.body)) {
    const raw = req.body.toString('utf8')
    req.rawBody = raw
    return raw
  }
  if (typeof req.body === 'string') {
    req.rawBody = req.body
    return req.body
  }
  const raw = await readRawBody(req)
  req.rawBody = raw
  return raw
}

function buildVerifyUrl({ supabaseUrl, tokenHash, emailActionType, redirectTo }) {
  const base = String(supabaseUrl || '').replace(/\/$/, '')
  const params = new URLSearchParams({
    token: tokenHash,
    type: emailActionType,
  })
  if (redirectTo) params.set('redirect_to', redirectTo)
  return `${base}/auth/v1/verify?${params.toString()}`
}

function emailCopy(emailActionType) {
  switch (emailActionType) {
    case 'signup':
    case 'invite':
      return {
        subject: 'Confirm your Prism email',
        heading: 'Confirm your email',
        body: 'Confirm your email address to finish creating your Prism account.',
        cta: 'Confirm email',
      }
    case 'recovery':
      return {
        subject: 'Reset your Prism password',
        heading: 'Reset your password',
        body: 'Use the link below to choose a new password for your Prism account.',
        cta: 'Reset password',
      }
    case 'magiclink':
      return {
        subject: 'Your Prism sign-in link',
        heading: 'Sign in to Prism',
        body: 'Use the link below to sign in. It expires shortly.',
        cta: 'Sign in',
      }
    case 'email_change':
    case 'email_change_current':
    case 'email_change_new':
      return {
        subject: 'Confirm your new Prism email',
        heading: 'Confirm email change',
        body: 'Confirm this email address to update your Prism account.',
        cta: 'Confirm email',
      }
    case 'reauthentication':
      return {
        subject: 'Your Prism verification code',
        heading: 'Verification code',
        body: 'Use this code to continue in Prism.',
        cta: null,
      }
    default:
      return {
        subject: 'Prism verification',
        heading: 'Verify your email',
        body: 'Use the link or code below to continue with Prism.',
        cta: 'Continue',
      }
  }
}

function buildAuthEmailBodies({ emailActionType, verifyUrl, token }) {
  const copy = emailCopy(emailActionType)
  const textLines = [
    copy.heading,
    '',
    copy.body,
  ]
  if (verifyUrl && copy.cta) {
    textLines.push('', `${copy.cta}: ${verifyUrl}`)
  }
  if (token) {
    textLines.push('', `Code: ${token}`)
  }
  textLines.push('', 'If you did not request this, you can ignore this email.')

  const htmlParts = [
    `<div style="font-family: ui-sans-serif, system-ui, sans-serif; line-height: 1.55; color: #111; max-width: 560px;">`,
    `<p style="margin: 0 0 16px; font-size: 18px; font-weight: 600;">${escapeHtml(copy.heading)}</p>`,
    `<p style="margin: 0 0 16px;">${escapeHtml(copy.body)}</p>`,
  ]
  if (verifyUrl && copy.cta) {
    htmlParts.push(
      `<p style="margin: 0 0 20px;"><a href="${escapeHtml(verifyUrl)}" style="display: inline-block; padding: 12px 18px; border-radius: 10px; background: #111; color: #fff; text-decoration: none; font-weight: 600;">${escapeHtml(copy.cta)}</a></p>`,
      `<p style="margin: 0 0 16px; font-size: 13px; color: #555; word-break: break-all;">Or open this link:<br />${escapeHtml(verifyUrl)}</p>`,
    )
  }
  if (token) {
    htmlParts.push(
      `<p style="margin: 0 0 8px;">Your code:</p>`,
      `<p style="margin: 0 0 16px; font-family: ui-monospace, Menlo, monospace; font-size: 22px; letter-spacing: 0.12em;">${escapeHtml(token)}</p>`,
    )
  }
  htmlParts.push(
    `<p style="margin: 0; color: #777; font-size: 13px;">If you did not request this, you can ignore this email.</p>`,
    `</div>`,
  )

  return {
    subject: copy.subject,
    text: textLines.join('\n'),
    html: htmlParts.join('\n'),
  }
}

async function sendAuthEmailViaResend({ to, subject, text, html }) {
  const apiKey = getResendApiKey()
  if (!apiKey) {
    const error = new Error('Auth email is not configured yet.')
    error.statusCode = 503
    error.code = 'AUTH_EMAIL_UNAVAILABLE'
    throw error
  }

  const from = getAuthFromEmail()
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      text,
      html,
    }),
  })

  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = typeof result?.message === 'string' ? result.message : 'Failed to send auth email.'
    const error = new Error(detail)
    error.statusCode = response.status >= 400 && response.status < 500 ? 400 : 502
    error.code = 'AUTH_EMAIL_FAILED'
    throw error
  }

  return result
}

function hookErrorResponse(res, status, message) {
  return res.status(status).json({
    error: {
      http_code: status,
      message,
    },
  })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const hookSecret = normalizeHookSecret(getSendEmailHookSecret())
  if (!hookSecret) {
    return hookErrorResponse(res, 503, 'Send email hook secret is not configured.')
  }

  let payload
  try {
    const raw = await readPayload(req)
    const headers = {
      'webhook-id': getHeader(req.headers, 'webhook-id'),
      'webhook-timestamp': getHeader(req.headers, 'webhook-timestamp'),
      'webhook-signature': getHeader(req.headers, 'webhook-signature'),
    }
    const wh = new Webhook(hookSecret)
    payload = wh.verify(raw, headers)
  } catch (error) {
    return hookErrorResponse(res, 401, error?.message || 'Invalid webhook signature.')
  }

  try {
    const user = payload?.user || {}
    const emailData = payload?.email_data || {}
    const email = String(user.email || '').trim().toLowerCase()
    if (!email) {
      return hookErrorResponse(res, 400, 'Missing user email.')
    }

    const emailActionType = String(emailData.email_action_type || 'signup')
    const token = String(emailData.token || '')
    const tokenHash = String(emailData.token_hash || '')
    const redirectTo = String(emailData.redirect_to || '')
    const supabaseUrl = getSupabaseUrl()

    const verifyUrl = tokenHash
      ? buildVerifyUrl({
          supabaseUrl,
          tokenHash,
          emailActionType,
          redirectTo,
        })
      : ''

    const { subject, text, html } = buildAuthEmailBodies({
      emailActionType,
      verifyUrl,
      token,
    })

    await sendAuthEmailViaResend({ to: email, subject, text, html })
    return res.status(200).json({})
  } catch (error) {
    if (error?.code === 'AUTH_EMAIL_UNAVAILABLE' || error?.code === 'AUTH_EMAIL_FAILED') {
      return hookErrorResponse(res, error.statusCode || 502, error.message)
    }
    return sendError(res, error, 'Failed to send auth email.')
  }
}
