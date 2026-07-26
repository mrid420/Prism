import { next } from '@vercel/functions'
import { GATE_COOKIE_NAME, gateToken } from './lib/api/siteGate.js'

const PUBLIC_PATHS = new Set([
  '/api/dev-unlock',
  '/favicon.ico',
  '/favicon.svg',
  '/og.png',
  '/sitemap.xml',
  '/robots.txt',
])

/** Link-preview crawlers need the real HTML + og image without the password gate. */
const SOCIAL_CRAWLER_UA =
  /Twitterbot|facebookexternalhit|Facebot|LinkedInBot|Slackbot|Discordbot|TelegramBot|WhatsApp|redditbot|Pinterest|Embedly|Quora Link Preview|SkypeUriPreview|vkShare|Iframely/i

const OG_TITLE = 'Prism | Remember everything'
const OG_DESCRIPTION =
  'Prism turns AI conversations into clean, organised notes. Paste a chat or share link from Claude, ChatGPT, Gemini, and more — no more infinite scrolling.'
const OG_IMAGE = 'https://goprism.io/og.png'

function getPassword() {
  return process.env.DEV_SITE_PASSWORD?.trim() || ''
}

function isPublicAsset(pathname) {
  return pathname.startsWith('/assets/')
}

function isPublicPath(pathname) {
  return PUBLIC_PATHS.has(pathname) || isPublicAsset(pathname)
}

function isSocialCrawler(request) {
  const ua = request.headers.get('user-agent') || ''
  return SOCIAL_CRAWLER_UA.test(ua)
}

/** Supabase PKCE / OAuth return — must reach the SPA or the session is never created. */
function isAuthCallback(request) {
  const url = new URL(request.url)
  return (
    url.searchParams.has('code') ||
    url.searchParams.has('error') ||
    url.searchParams.has('error_code') ||
    url.searchParams.has('error_description')
  )
}

function readGateCookie(request) {
  if (request.cookies?.get) {
    const value = request.cookies.get(GATE_COOKIE_NAME)
    if (typeof value === 'string') return value
    if (value && typeof value.value === 'string') return value.value
  }

  const header = request.headers.get('cookie') || ''
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === GATE_COOKIE_NAME) {
      return decodeURIComponent(rest.join('='))
    }
  }

  return ''
}

function gatePage(errorMessage = '', returnPath = '/') {
  const errorHtml = errorMessage
    ? `<p class="error" role="alert">${errorMessage}</p>`
    : ''
  const safeReturnPath = JSON.stringify(returnPath || '/')

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${OG_TITLE}</title>
    <meta name="description" content="${OG_DESCRIPTION}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="https://goprism.io/" />
    <meta property="og:title" content="${OG_TITLE}" />
    <meta property="og:description" content="${OG_DESCRIPTION}" />
    <meta property="og:image" content="${OG_IMAGE}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${OG_TITLE}" />
    <meta name="twitter:description" content="${OG_DESCRIPTION}" />
    <meta name="twitter:image" content="${OG_IMAGE}" />
    <style>
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        font-family: "Manrope Variable", Manrope, system-ui, sans-serif;
        background: #0b0d12;
        color: #f4f6fb;
      }
      main {
        width: min(100%, 22rem);
        padding: 2rem;
      }
      h1 {
        margin: 0 0 0.5rem;
        font-size: 1.5rem;
        font-weight: 600;
      }
      p {
        margin: 0 0 1.5rem;
        color: #9aa3b2;
        line-height: 1.5;
      }
      label {
        display: block;
        margin-bottom: 0.5rem;
        font-size: 0.875rem;
        color: #c5cad3;
      }
      input {
        width: 100%;
        padding: 0.75rem 0.875rem;
        border: 1px solid #2a3140;
        border-radius: 0.75rem;
        background: #12151c;
        color: #f4f6fb;
        font: inherit;
      }
      input:focus {
        outline: 2px solid #5b8cff;
        outline-offset: 2px;
      }
      button {
        width: 100%;
        margin-top: 1rem;
        padding: 0.75rem 1rem;
        border: 0;
        border-radius: 0.75rem;
        background: #5b8cff;
        color: #fff;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      button:disabled {
        opacity: 0.7;
        cursor: wait;
      }
      .error {
        margin: 0 0 1rem;
        color: #ff8f8f;
        font-size: 0.875rem;
      }
    </style>
  </head>
  <body>
    <main>
      <h1>Prism</h1>
      <p>Enter the site password to continue.</p>
      ${errorHtml}
      <form id="gate-form">
        <label for="password">Password</label>
        <input id="password" name="password" type="password" autocomplete="current-password" required />
        <button type="submit" id="submit">Continue</button>
      </form>
    </main>
    <script>
      const form = document.getElementById('gate-form')
      const submit = document.getElementById('submit')
      const passwordInput = document.getElementById('password')
      const returnPath = ${safeReturnPath}

      form.addEventListener('submit', async (event) => {
        event.preventDefault()
        submit.disabled = true

        try {
          const response = await fetch('/api/dev-unlock', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: passwordInput.value }),
          })

          if (response.ok) {
            window.location.replace(returnPath)
            return
          }

          const data = await response.json().catch(() => ({}))
          let error = document.querySelector('.error')
          if (!error) {
            error = document.createElement('p')
            error.className = 'error'
            error.setAttribute('role', 'alert')
            form.parentElement.insertBefore(error, form)
          }
          error.textContent = data.error || 'Incorrect password.'
        } catch {
          let error = document.querySelector('.error')
          if (!error) {
            error = document.createElement('p')
            error.className = 'error'
            error.setAttribute('role', 'alert')
            form.parentElement.insertBefore(error, form)
          }
          error.textContent = 'Could not verify password. Try again.'
        } finally {
          submit.disabled = false
        }
      })
    </script>
  </body>
</html>`
}

export default async function middleware(request) {
  const password = getPassword()
  if (!password) {
    return next()
  }

  const url = new URL(request.url)
  if (
    isPublicPath(url.pathname) ||
    isAuthCallback(request) ||
    isSocialCrawler(request)
  ) {
    return next()
  }

  const cookie = readGateCookie(request)
  const expectedToken = await gateToken(password)

  if (cookie === expectedToken) {
    return next()
  }

  const returnPath = `${url.pathname}${url.search}` || '/'

  return new Response(gatePage('', returnPath), {
    status: 401,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
}
