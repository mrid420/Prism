import { sendError } from '../lib/api/auth.js'
import { readJsonBody } from '../lib/api/localApi.js'
import { enforceContactIpRateLimit } from '../lib/api/ipRateLimit.js'
import {
  getContactFromEmail,
  getContactToEmail,
  getResendApiKey,
} from '../lib/api/serverEnv.js'

const ALLOWED_JOB_TITLES = new Set([
  'Researcher',
  'Student',
  'Professional',
  'Founder / Builder',
  'Writer / Creator',
  'Just exploring',
])

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_FIELD_LENGTH = 200
const MAX_MESSAGE_LENGTH = 5000

function isValidEmail(value) {
  return EMAIL_PATTERN.test(String(value || '').trim())
}

function trimField(value, maxLength) {
  return String(value ?? '').trim().slice(0, maxLength)
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function buildEmailBodies({ name, jobTitle, email, phone, message }) {
  const lines = [
    'New contact form submission from Prism',
    '',
    `Name: ${name}`,
    `Job title: ${jobTitle}`,
    `Email: ${email}`,
    `Phone: ${phone || '—'}`,
    '',
    'Message:',
    message || '—',
  ]
  const text = lines.join('\n')

  const html = `
    <div style="font-family: ui-sans-serif, system-ui, sans-serif; line-height: 1.5; color: #111;">
      <p style="margin: 0 0 16px;"><strong>New contact form submission from Prism</strong></p>
      <p style="margin: 0 0 8px;"><strong>Name:</strong> ${escapeHtml(name)}</p>
      <p style="margin: 0 0 8px;"><strong>Job title:</strong> ${escapeHtml(jobTitle)}</p>
      <p style="margin: 0 0 8px;"><strong>Email:</strong> ${escapeHtml(email)}</p>
      <p style="margin: 0 0 16px;"><strong>Phone:</strong> ${escapeHtml(phone || '—')}</p>
      <p style="margin: 0 0 8px;"><strong>Message:</strong></p>
      <p style="margin: 0; white-space: pre-wrap;">${escapeHtml(message || '—')}</p>
    </div>
  `.trim()

  return { text, html }
}

async function sendContactEmail(payload) {
  const apiKey = getResendApiKey()
  if (!apiKey) {
    const error = new Error('Contact email is not configured yet.')
    error.statusCode = 503
    error.code = 'CONTACT_EMAIL_UNAVAILABLE'
    throw error
  }

  const to = getContactToEmail()
  const from = getContactFromEmail()
  const { text, html } = buildEmailBodies(payload)

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: payload.email,
      subject: `Prism contact: ${payload.name}`,
      text,
      html,
    }),
  })

  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = typeof result?.message === 'string' ? result.message : 'Failed to send message.'
    const error = new Error(detail)
    error.statusCode = response.status >= 400 && response.status < 500 ? 400 : 502
    error.code = 'CONTACT_EMAIL_FAILED'
    throw error
  }

  return result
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
    await enforceContactIpRateLimit(req)

    const name = trimField(req.body?.name, MAX_FIELD_LENGTH)
    const jobTitle = trimField(req.body?.jobTitle, MAX_FIELD_LENGTH)
    const email = trimField(req.body?.email, MAX_FIELD_LENGTH).toLowerCase()
    const phoneCountryCode = trimField(req.body?.phoneCountryCode, 16)
    const phone = trimField(req.body?.phone, MAX_FIELD_LENGTH)
    const message = trimField(req.body?.message, MAX_MESSAGE_LENGTH)

    if (!name) {
      return res.status(400).json({ error: 'Enter your name.' })
    }
    if (!jobTitle || !ALLOWED_JOB_TITLES.has(jobTitle)) {
      return res.status(400).json({ error: 'Select a job title.' })
    }
    if (!email) {
      return res.status(400).json({ error: 'Enter your email ID.' })
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Enter a valid email address.' })
    }

    const fullPhone = phone
      ? `${phoneCountryCode ? `${phoneCountryCode} ` : ''}${phone}`.trim()
      : ''

    await sendContactEmail({
      name,
      jobTitle,
      email,
      phone: fullPhone,
      message,
    })

    return res.status(200).json({ ok: true })
  } catch (error) {
    return sendError(res, error, 'Failed to send message. Please try again.')
  }
}
