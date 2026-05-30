import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', chunk => { raw += chunk })
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {})
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', reject)
  })
}

function createResponseAdapter(res) {
  return {
    statusCode: 200,
    headers: {},
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      if (!res.headersSent) {
        res.statusCode = this.statusCode
        res.setHeader('Content-Type', 'application/json')
        for (const [key, value] of Object.entries(this.headers)) {
          res.setHeader(key, value)
        }
        res.end(JSON.stringify(payload))
      }
      return this
    },
    writeHead(code, headers) {
      res.writeHead(code, headers)
    },
    end(body) {
      if (body !== undefined) res.end(body)
      else res.end()
    },
    get headersSent() {
      return res.headersSent
    },
  }
}

function createRequestAdapter(req, url) {
  const parsedUrl = new URL(url, 'http://localhost')
  return {
    method: req.method,
    headers: req.headers,
    query: Object.fromEntries(parsedUrl.searchParams.entries()),
    body: undefined,
  }
}

function localApiPlugin() {
  let routesPromise = null

  async function getRoutes() {
    if (!routesPromise) {
      routesPromise = Promise.all([
        import('./api/fetchChat.js'),
        import('./api/notion/oauth/start.js'),
        import('./api/notion/oauth/callback.js'),
        import('./api/notion/status.js'),
        import('./api/notion/destinations.js'),
        import('./api/notion/export.js'),
      ]).then(([
        fetchChatModule,
        notionOauthStartModule,
        notionOauthCallbackModule,
        notionStatusModule,
        notionDestinationsModule,
        notionExportModule,
      ]) => ({
        '/api/fetchChat': fetchChatModule.default,
        '/api/notion/oauth/start': notionOauthStartModule.default,
        '/api/notion/oauth/callback': notionOauthCallbackModule.default,
        '/api/notion/status': notionStatusModule.default,
        '/api/notion/destinations': notionDestinationsModule.default,
        '/api/notion/export': notionExportModule.default,
      }))
    }
    return routesPromise
  }

  async function handleApiRequest(nodeReq, nodeRes, next) {
    const pathname = nodeReq.url?.split('?')[0]
    if (!pathname?.startsWith('/api/')) return next()

    const routes = await getRoutes()
    const handler = routes[pathname]
    if (!handler) {
      nodeRes.statusCode = 404
      nodeRes.setHeader('Content-Type', 'application/json')
      nodeRes.end(JSON.stringify({ error: 'API route not found.' }))
      return
    }

    try {
      const req = createRequestAdapter(nodeReq, nodeReq.url || '/')
      const res = createResponseAdapter(nodeRes)

      if (req.method === 'POST') {
        req.body = await readJsonBody(nodeReq)
      }

      await handler(req, res)
    } catch (error) {
      if (!nodeRes.headersSent) {
        nodeRes.statusCode = error.statusCode || 500
        nodeRes.setHeader('Content-Type', 'application/json')
        nodeRes.end(JSON.stringify({ error: error.message || 'Local API failed.' }))
      }
    }
  }

  return {
    name: 'local-api',
    configureServer: {
      order: 'pre',
      handler(server) {
        const env = loadEnv(server.config.mode, server.config.envDir || process.cwd(), '')
        Object.assign(process.env, env)
        server.middlewares.use(handleApiRequest)
      },
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  Object.assign(process.env, env)

  return {
    plugins: [react(), localApiPlugin()],
  }
})
