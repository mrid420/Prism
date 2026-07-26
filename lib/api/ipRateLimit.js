/* global process */
import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'
import { getUpstashRedisConfig } from './serverEnv.js'

const GUEST_IP_LIMIT = 20
const GUEST_IP_WINDOW = '1 h'
const CONTACT_IP_LIMIT = 5
const CONTACT_IP_WINDOW = '1 h'

let guestIpRateLimiter = null
let guestIpRateLimiterUnavailable = false
let contactIpRateLimiter = null
let contactIpRateLimiterUnavailable = false

function createIpRateLimiter({ limit, window, prefix }) {
  const config = getUpstashRedisConfig()
  if (!config) return null

  const redis = new Redis({
    url: config.url,
    token: config.token,
  })

  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(limit, window),
    prefix,
    analytics: false,
  })
}

function createGuestIpRateLimiter() {
  return createIpRateLimiter({
    limit: GUEST_IP_LIMIT,
    window: GUEST_IP_WINDOW,
    prefix: 'prism:guest-ip',
  })
}

function getGuestIpRateLimiter() {
  if (guestIpRateLimiterUnavailable) return null
  if (guestIpRateLimiter) return guestIpRateLimiter

  guestIpRateLimiter = createGuestIpRateLimiter()
  if (!guestIpRateLimiter) {
    guestIpRateLimiterUnavailable = true
  }

  return guestIpRateLimiter
}

function getContactIpRateLimiter() {
  if (contactIpRateLimiterUnavailable) return null
  if (contactIpRateLimiter) return contactIpRateLimiter

  contactIpRateLimiter = createIpRateLimiter({
    limit: CONTACT_IP_LIMIT,
    window: CONTACT_IP_WINDOW,
    prefix: 'prism:contact-ip',
  })
  if (!contactIpRateLimiter) {
    contactIpRateLimiterUnavailable = true
  }

  return contactIpRateLimiter
}

export function getClientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for'] || req.headers?.['X-Forwarded-For']
  if (forwarded) {
    return String(forwarded).split(',')[0].trim()
  }

  const realIp = req.headers?.['x-real-ip'] || req.headers?.['X-Real-Ip']
  if (realIp) return String(realIp).trim()

  return req.socket?.remoteAddress || 'unknown'
}

function isProductionRuntime() {
  return Boolean(
    process.env.VERCEL ||
    process.env.NODE_ENV === 'production',
  )
}

export async function enforceGuestIpRateLimit(req) {
  const limiter = getGuestIpRateLimiter()
  if (!limiter) {
    // Fail closed in production so missing Upstash config cannot open unlimited guest traffic.
    if (isProductionRuntime()) {
      const error = new Error('Something went wrong. Please try again in a few minutes.')
      error.statusCode = 503
      error.code = 'GUEST_REQUEST_BLOCKED'
      throw error
    }
    return { success: true, skipped: true }
  }

  const ip = getClientIp(req)
  const result = await limiter.limit(ip)

  if (!result.success) {
    const error = new Error('Something went wrong. Please try again in a few minutes.')
    error.statusCode = 503
    error.code = 'GUEST_REQUEST_BLOCKED'
    throw error
  }

  return result
}

export async function enforceContactIpRateLimit(req) {
  const limiter = getContactIpRateLimiter()
  if (!limiter) {
    // Contact form can still work without Redis; Resend remains the hard dependency.
    return { success: true, skipped: true }
  }

  const ip = getClientIp(req)
  const result = await limiter.limit(ip)

  if (!result.success) {
    const error = new Error('Too many messages sent. Please try again later.')
    error.statusCode = 429
    error.code = 'CONTACT_RATE_LIMITED'
    throw error
  }

  return result
}
