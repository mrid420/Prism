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

function getViewportAnchor() {
  const nav = document.querySelector(".nav")
  const navHeight = nav?.getBoundingClientRect().height ?? 0
  return {
    y: navHeight + (window.innerHeight - navHeight) / 2,
  }
}

export function resolveActiveGuestNavHref() {
  const { y } = getViewportAnchor()

  for (let index = MAIN_SECTION_IDS.length - 1; index >= 0; index -= 1) {
    const section = document.getElementById(MAIN_SECTION_IDS[index])
    if (!section) continue
    const rect = section.getBoundingClientRect()
    if (y >= rect.top && y <= rect.bottom) {
      return `#${section.id}`
    }
  }

  return "#what-is-prism"
}

export function scrollGuestSectionIntoView(hash) {
  if (!hash?.startsWith("#")) return false

  const target = document.getElementById(hash.slice(1))
  if (!target) return false

  if (hash === "#features") {
    const scrollTarget = target.querySelector(".guest-features-grid") ?? target
    const nav = document.querySelector(".nav")
    const navHeight = nav?.getBoundingClientRect().height ?? 0
    const top = scrollTarget.getBoundingClientRect().top + window.scrollY - navHeight
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" })
    return true
  }

  if (hash === "#pricing") {
    const scrollTarget = target.querySelector(".guest-pricing-panel") ?? target
    const nav = document.querySelector(".nav")
    const navHeight = nav?.getBoundingClientRect().height ?? 0
    const top = scrollTarget.getBoundingClientRect().top + window.scrollY - navHeight
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" })
    return true
  }

  target.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" })
  return true
}

export function handleGuestNavSectionClick(event, href) {
  if (!href.startsWith("#")) return
  event.preventDefault()
  if (scrollGuestSectionIntoView(href)) {
    window.history.pushState(null, "", href)
  }
}
