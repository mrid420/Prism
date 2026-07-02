export const GATE_COOKIE_NAME = 'prism_site_gate'
export const GATE_COOKIE_MAX_AGE = 60 * 60 * 24 * 30

export async function gateToken(password) {
  const data = new TextEncoder().encode(password)
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('')
}

export function buildGateCookie(token) {
  return [
    `${GATE_COOKIE_NAME}=${token}`,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=Lax',
    `Max-Age=${GATE_COOKIE_MAX_AGE}`,
  ].join('; ')
}
