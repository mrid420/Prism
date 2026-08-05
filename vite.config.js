import path from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', chunk => { raw += chunk })
    req.on('end', () => {
      try {
        const json = raw ? JSON.parse(raw) : {}
        resolve({ raw, json })
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', reject)
  })
}

function createResponseAdapter(res) {
  const adapter = {
    statusCode: 200,
    headers: {},
    status(code) {
      this.statusCode = code
      return this
    },
    setHeader(key, value) {
      this.headers[key] = value
      return this
    },
    flushHeaders() {
      if (res.headersSent) return
      res.statusCode = this.statusCode
      for (const [key, value] of Object.entries(this.headers)) {
        res.setHeader(key, value)
      }
    },
    write(chunk) {
      if (!res.headersSent) this.flushHeaders()
      res.write(chunk)
      return true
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
      if (!res.headersSent) this.flushHeaders()
      if (body !== undefined) res.end(body)
      else res.end()
    },
    get headersSent() {
      return res.headersSent
    },
  }
  return adapter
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
      routesPromise = import('./lib/api/routes.js').then(module => module.loadApiRoutes())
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
        const { raw, json } = await readJsonBody(nodeReq)
        req.body = json
        req.rawBody = raw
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

        const invalidateRoutes = (file) => {
          if (typeof file !== 'string') return
          const normalized = file.split(path.sep).join('/')
          if (normalized.includes('/server/') || normalized.includes('/api/')) {
            routesPromise = null
          }
        }
        server.watcher.on('add', invalidateRoutes)
        server.watcher.on('unlink', invalidateRoutes)

        server.middlewares.use(handleApiRequest)
      },
    },
  }
}

function supabasePreconnectPlugin(env) {
  return {
    name: 'supabase-preconnect',
    transformIndexHtml(html) {
      const url = env.VITE_SUPABASE_URL
      if (!url) return html

      try {
        const origin = new URL(url).origin
        return html.replace(
          '</head>',
          `    <link rel="preconnect" href="${origin}" crossorigin />\n    <link rel="dns-prefetch" href="${origin}" />\n  </head>`,
        )
      } catch {
        return html
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  Object.assign(process.env, env)

  return {
    plugins: [react(), localApiPlugin(), supabasePreconnectPlugin(env)],
    build: {
      modulePreload: {
        resolveDependencies(_filename, deps) {
          return deps.filter((dep) =>
            !dep.includes('markdown')
            && !dep.includes('export-')
            && !dep.includes('mammoth')
            && !dep.includes('P1SequenceLoader')
            && !dep.includes('exportNoteCardPng')
            && !dep.includes('messageMarkdown'),
          )
        },
      },
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return

            if (id.includes('@supabase/supabase-js')) return 'supabase'
            if (
              id.includes('react-markdown')
              || id.includes('remark-')
              || id.includes('micromark')
              || id.includes('mdast-')
              || id.includes('unist-')
            ) {
              return 'markdown'
            }
            if (id.includes('html-to-image')) return 'export'
            if (id.includes('mammoth')) return 'mammoth'
            if (id.includes('react-dom') || id.includes('/react/')) return 'react-vendor'
          },
        },
      },
    },
  }
})
