import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fetchChat from './api/fetchChat.js'

function localApiPlugin() {
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use('/api/fetchChat', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Method not allowed' }))
          return
        }

        try {
          const body = await new Promise((resolve, reject) => {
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

          await fetchChat(
            { method: req.method, body },
            {
              status(code) {
                res.statusCode = code
                return this
              },
              json(payload) {
                res.setHeader('Content-Type', 'application/json')
                res.end(JSON.stringify(payload))
              },
            }
          )
        } catch (error) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: error.message || 'Local API failed.' }))
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localApiPlugin()],
})
