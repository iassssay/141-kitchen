import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, type Plugin } from 'vite'

// Same-origin tile proxy with in-memory cache so map tiles always load inside sandboxed Preview iframes
// without triggering external img-src CSP blocks or OSM Referer throttling.
function osmTileProxyPlugin(): Plugin {
  const tileCache = new Map<string, { body: Buffer; contentType: string }>()

  const handler = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = req.url || ''
    const match = url.match(/\/tiles\/osm\/(\d+)\/(\d+)\/(\d+)\.png(?:\?.*)?$/)
    if (!match) {
      next()
      return
    }

    const [, z, x, y] = match
    const cacheKey = `${z}/${x}/${y}`
    const cached = tileCache.get(cacheKey)
    if (cached) {
      res.statusCode = 200
      res.setHeader('Content-Type', cached.contentType)
      res.setHeader('Cache-Control', 'public, max-age=86400')
      res.end(cached.body)
      return
    }

    const sources = [
      {
        url: `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
        headers: {
          'User-Agent': '141KitchenOpsGIS/1.0 (+https://localhost)',
          Accept: 'image/png,image/*;q=0.8',
        },
      },
      {
        url: `https://mt1.google.com/vt/lyrs=m&hl=zh-TW&x=${x}&y=${y}&z=${z}`,
        headers: {
          'User-Agent': 'Mozilla/5.0',
          Accept: 'image/png,image/*;q=0.8',
        },
      },
    ]

    for (const src of sources) {
      try {
        const upstream = await fetch(src.url, { headers: src.headers })
        if (upstream.ok) {
          const buf = Buffer.from(await upstream.arrayBuffer())
          const contentType = upstream.headers.get('content-type') || 'image/png'
          if (buf.length > 200) {
            if (tileCache.size > 600) {
              const firstKey = tileCache.keys().next().value
              if (firstKey) tileCache.delete(firstKey)
            }
            tileCache.set(cacheKey, { body: buf, contentType })
            res.statusCode = 200
            res.setHeader('Content-Type', contentType)
            res.setHeader('Cache-Control', 'public, max-age=86400')
            res.end(buf)
            return
          }
        }
      } catch {
        // Try next tile source
      }
    }

    res.statusCode = 502
    res.end('Tile unavailable')
  }

  return {
    name: 'osm-same-origin-tile-proxy',
    configureServer(server) {
      server.middlewares.use(handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler)
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), osmTileProxyPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
  },
})
