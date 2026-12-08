// Vercel Serverless Function: Same-origin map tile proxy with Edge CDN caching & automatic fallback
export default async function handler(req, res) {
  const { z, x, y } = req.query || {}

  if (
    !/^\d{1,2}$/.test(String(z ?? '')) ||
    !/^\d{1,7}$/.test(String(x ?? '')) ||
    !/^\d{1,7}$/.test(String(y ?? ''))
  ) {
    res.status(400).send('Invalid tile coordinates')
    return
  }

  const sources = [
    {
      url: `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
      headers: {
        'User-Agent': '141KitchenOpsGIS/1.0 (+https://github.com/iassssay/141-kitchen)',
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
        if (buf.length > 200) {
          const contentType = upstream.headers.get('content-type') || 'image/png'
          res.setHeader('Content-Type', contentType)
          res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400')
          res.status(200).send(buf)
          return
        }
      }
    } catch {
      // Fall through to secondary tile source
    }
  }

  res.status(502).send('Tile unavailable')
}
