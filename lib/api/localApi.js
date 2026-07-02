export function readJsonBody(req) {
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

export function createApiHandler(handler) {
  return async (req, res) => {
    try {
      await handler(req, res)
    } catch (error) {
      const statusCode = error.statusCode || 500
      if (!res.headersSent) {
        res.statusCode = statusCode
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({ error: error.message || 'Request failed.' }))
      }
    }
  }
}

export function attachLocalApiRoutes(server, routes) {
  for (const [path, handler] of Object.entries(routes)) {
    server.middlewares.use(path, createApiHandler(handler))
  }
}
