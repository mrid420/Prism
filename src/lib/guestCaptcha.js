export function getTurnstileSiteKey() {
  return import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || ''
}

export function isGuestCaptchaEnabled() {
  return Boolean(getTurnstileSiteKey())
}
