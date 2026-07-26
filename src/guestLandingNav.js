export const GUEST_HOME_PATH = "/"
export const GUEST_SIGN_IN_PATH = "/sign-in"

/** Old bookmark / share links; normalized to `/` in the address bar. */
const LEGACY_HOME_PATH = "/home"

export const GUEST_NAV_SECTIONS = [
  { label: "What", href: "/what", sectionId: "what-is-prism" },
  { label: "Features", href: "/features", sectionId: "features" },
  { label: "Privacy", href: "/privacy", sectionId: "privacy" },
  { label: "Pricing", href: "/pricing", sectionId: "pricing" },
  { label: "Connect", href: "/connect", sectionId: "connect" },
]

const MAIN_SECTION_IDS = GUEST_NAV_SECTIONS.map((section) => section.sectionId)

const PATH_BY_SECTION_ID = Object.fromEntries(
  GUEST_NAV_SECTIONS.map((section) => [section.sectionId, section.href]),
)

const SECTION_BY_PATH = Object.fromEntries(
  GUEST_NAV_SECTIONS.map((section) => [section.href, section]),
)

const LEGACY_HASH_TO_PATH = {
  "#what-is-prism": "/what",
  "#features": "/features",
  "#privacy": "/privacy",
  "#pricing": "/pricing",
  "#connect": "/connect",
  "#home": GUEST_HOME_PATH,
  "#sign-in": GUEST_SIGN_IN_PATH,
}

const GUEST_LANDING_PATHS = new Set([
  GUEST_HOME_PATH,
  LEGACY_HOME_PATH,
  GUEST_SIGN_IN_PATH,
  ...GUEST_NAV_SECTIONS.map((section) => section.href),
])

export const GUEST_LANDING_NAV_CLICK_EVENT = "guest-landing-nav-click"

function normalizeGuestLandingPath(path) {
  if (!path || path === LEGACY_HOME_PATH) return GUEST_HOME_PATH
  return path
}

export function isGuestLandingPath(pathname = window.location.pathname) {
  return GUEST_LANDING_PATHS.has(pathname)
}

export function getGuestLandingPathFromLocation(
  pathname = window.location.pathname,
  hash = window.location.hash,
) {
  if (hash && LEGACY_HASH_TO_PATH[hash]) return LEGACY_HASH_TO_PATH[hash]
  if (pathname === GUEST_SIGN_IN_PATH) return GUEST_SIGN_IN_PATH
  if (pathname === GUEST_HOME_PATH || pathname === LEGACY_HOME_PATH) return GUEST_HOME_PATH
  if (SECTION_BY_PATH[pathname]) return pathname
  return ""
}

function getNavHeight() {
  const nav = document.querySelector(".nav")
  return nav?.getBoundingClientRect().height ?? 0
}

function getGuestScrollTarget(id) {
  const section = document.getElementById(id)
  if (!section) return null

  if (id === "features") {
    return section.querySelector(".guest-features-grid") ?? section
  }

  if (id === "pricing") {
    return section.querySelector(".guest-pricing-panel") ?? section
  }

  if (id === "connect") {
    return section.querySelector(".guest-connect-cta") ?? section
  }

  return section
}

function getViewportCenterY() {
  return window.innerHeight / 2
}

function shouldActivateLastSection() {
  const lastId = MAIN_SECTION_IDS[MAIN_SECTION_IDS.length - 1]
  const section = document.getElementById(lastId)
  if (!section) return false

  const scrollBottom = window.scrollY + window.innerHeight
  const docHeight = document.documentElement.scrollHeight
  if (docHeight - scrollBottom <= 1) return true

  const rect = section.getBoundingClientRect()
  return rect.top < window.innerHeight && rect.bottom >= window.innerHeight - 2
}

function findSectionAtViewportCenter() {
  const centerY = getViewportCenterY()

  for (let index = MAIN_SECTION_IDS.length - 1; index >= 0; index -= 1) {
    const section = document.getElementById(MAIN_SECTION_IDS[index])
    if (!section) continue
    const rect = section.getBoundingClientRect()
    if (centerY >= rect.top && centerY <= rect.bottom) {
      return PATH_BY_SECTION_ID[section.id] ?? ""
    }
  }

  return ""
}

export function resolveActiveGuestNavHref() {
  if (shouldActivateLastSection()) {
    return PATH_BY_SECTION_ID[MAIN_SECTION_IDS[MAIN_SECTION_IDS.length - 1]] ?? ""
  }

  return findSectionAtViewportCenter() || GUEST_HOME_PATH
}

export function setGuestLandingPath(path, { replace = false } = {}) {
  const nextPath = normalizeGuestLandingPath(path)
  if (!isGuestLandingPath(nextPath)) return

  const currentPath = window.location.pathname
  const hasHash = Boolean(window.location.hash)
  if (currentPath === nextPath && !hasHash) return

  const url = `${nextPath}${window.location.search}`
  if (replace) {
    window.history.replaceState(null, "", url)
  } else {
    window.history.pushState(null, "", url)
  }
}

export function openGuestSignInPath() {
  setGuestLandingPath(GUEST_SIGN_IN_PATH)
}

export function closeGuestSignInPath() {
  if (window.location.pathname !== GUEST_SIGN_IN_PATH) return
  setGuestLandingPath(resolveActiveGuestNavHref() || GUEST_HOME_PATH, { replace: true })
}

export function scrollGuestSectionIntoView(pathOrHash) {
  if (!pathOrHash) return false

  let path = pathOrHash
  if (pathOrHash.startsWith("#")) {
    path = LEGACY_HASH_TO_PATH[pathOrHash] ?? ""
  }

  if (path === GUEST_HOME_PATH || path === LEGACY_HOME_PATH) {
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" })
    return true
  }

  const section = SECTION_BY_PATH[path]
  if (!section) return false

  const target = getGuestScrollTarget(section.sectionId)
  if (!target) return false

  if (
    section.sectionId === "features" ||
    section.sectionId === "pricing" ||
    section.sectionId === "connect"
  ) {
    const navHeight = getNavHeight()
    const top = target.getBoundingClientRect().top + window.scrollY - navHeight
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" })
    return true
  }

  target.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" })
  return true
}

export function handleGuestNavSectionClick(event, href) {
  if (!href?.startsWith("/")) return
  event.preventDefault()
  window.dispatchEvent(new CustomEvent(GUEST_LANDING_NAV_CLICK_EVENT, { detail: { href } }))
  setGuestLandingPath(href)
  scrollGuestSectionIntoView(href)
}

export function handleGuestHomeClick(event) {
  event?.preventDefault?.()
  window.dispatchEvent(
    new CustomEvent(GUEST_LANDING_NAV_CLICK_EVENT, { detail: { href: GUEST_HOME_PATH } }),
  )
  setGuestLandingPath(GUEST_HOME_PATH)
  scrollGuestSectionIntoView(GUEST_HOME_PATH)
}
