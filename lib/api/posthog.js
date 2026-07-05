import process from 'node:process'
import { PostHog } from 'posthog-node'

export function createPostHogClient() {
  return new PostHog(process.env.POSTHOG_API_KEY, {
    host: process.env.POSTHOG_HOST || 'https://us.i.posthog.com',
    flushAt: 1,
    flushInterval: 0,
    enableExceptionAutocapture: true,
  })
}

export function resolveDistinctId(req, user, fingerprintHash) {
  return (
    req.headers?.['x-posthog-distinct-id'] ||
    user?.id ||
    fingerprintHash ||
    null
  )
}

export function resolveSessionId(req) {
  return req.headers?.['x-posthog-session-id'] || null
}
