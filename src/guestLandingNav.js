export const GUEST_NAV_SECTIONS = [
  { label: "What", href: "#what-is-prism" },
  { label: "Features", href: "#features" },
  { label: "Privacy", href: "#privacy" },
  { label: "Pricing", href: "#pricing" },
  { label: "Connect", href: "#connect" },
]

const MAIN_SECTION_IDS = [
  "what-is-prism",
  "features",
  "privacy",
  "pricing",
  "connect",
]

export const GUEST_LANDING_NAV_CLICK_EVENT = "guest-landing-nav-click"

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
      return `#${section.id}`
    }
  }

  return ""
}

export function resolveActiveGuestNavHref() {
  if (shouldActivateLastSection()) {
    return `#${MAIN_SECTION_IDS[MAIN_SECTION_IDS.length - 1]}`
  }

  return findSectionAtViewportCenter()
}

export function scrollGuestSectionIntoView(hash) {
  if (!hash?.startsWith("#")) return false

  const id = hash.slice(1)
  const target = getGuestScrollTarget(id)
  if (!target) return false

  if (hash === "#features" || hash === "#pricing") {
    const navHeight = getNavHeight()
    const top = target.getBoundingClientRect().top + window.scrollY - navHeight
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" })
    return true
  }

  target.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" })
  return true
}

export function handleGuestNavSectionClick(event, href) {
  if (!href.startsWith("#")) return
  event.preventDefault()
  window.dispatchEvent(new CustomEvent(GUEST_LANDING_NAV_CLICK_EVENT, { detail: { href } }))
  if (scrollGuestSectionIntoView(href)) {
    window.history.pushState(null, "", href)
  }
}
