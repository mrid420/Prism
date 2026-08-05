import { readJsonBody } from '../lib/api/localApi.js'
import { loadApiRoutes } from '../lib/api/routes.js'

export const config = {
  maxDuration: 300,
}

let routesPromise = null

function getRoutes() {
  if (!routesPromise) routesPromise = loadApiRoutes()
  return routesPromise
}

function getRequestQuery(req) {
  if (req.query && typeof req.query === 'object') return req.query

  const rawUrl = req.url || '/'
  const queryIndex = rawUrl.indexOf('?')
  if (queryIndex === -1) return {}

  return Object.fromEntries(new URLSearchParams(rawUrl.slice(queryIndex + 1)))
}

function resolveApiPath(req) {
  const query = getRequestQuery(req)
  const routeParam = query.route
  if (typeof routeParam === 'string' && routeParam.trim()) {
    return `/api/${routeParam.replace(/^\/+/, '')}`
  }

  const rawUrl = req.url || '/'
  const pathname = rawUrl.startsWith('http')
    ? new URL(rawUrl).pathname
    : rawUrl.split('?')[0]

  if (pathname === '/api/index' || pathname === '/api') {
    return null
  }

  return pathname
}

export default async function handler(req, res) {
  const pathname = resolveApiPath(req)
  if (!pathname) {
    return res.status(404).json({ error: 'API route not found.' })
  }

  const routes = await getRoutes()
  const routeHandler = routes[pathname]
  if (!routeHandler) {
    return res.status(404).json({ error: 'API route not found.' })
  }

  if (req.method === 'POST') {
    try {
      if (typeof req.rawBody === 'string') {
        if (!req.body || typeof req.body !== 'object') {
          req.body = req.rawBody ? JSON.parse(req.rawBody) : {}
        }
      } else if (Buffer.isBuffer(req.body)) {
        req.rawBody = req.body.toString('utf8')
        req.body = req.rawBody ? JSON.parse(req.rawBody) : {}
      } else if (typeof req.body === 'string') {
        req.rawBody = req.body
        req.body = req.rawBody ? JSON.parse(req.rawBody) : {}
      } else if (!req.body || typeof req.body !== 'object') {
        req.body = await readJsonBody(req)
      }
    } catch {
      return res.status(400).json({ error: 'Invalid JSON body.' })
    }
  }

  return routeHandler(req, res)
}
