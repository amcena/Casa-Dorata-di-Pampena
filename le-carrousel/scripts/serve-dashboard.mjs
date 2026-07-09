// Minimal static server for the Ledger dashboard. Zero dependencies.
// Serves the project root so dashboard.html can fetch ./data/ledger.json.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const PORT = Number(process.env.PORT ?? 4173)

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
}

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent((req.url ?? '/').split('?')[0])
    if (path === '/') path = '/dashboard.html'
    const abs = normalize(join(ROOT, path))
    if (!abs.startsWith(ROOT)) {
      res.writeHead(403).end('Forbidden')
      return
    }
    const body = await readFile(abs)
    res.writeHead(200, { 'Content-Type': TYPES[extname(abs)] ?? 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404).end('Not found')
  }
}).listen(PORT, () => {
  console.log(`🎠  Le Carrousel Ledger dashboard → http://localhost:${PORT}`)
})
