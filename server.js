import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { extname, join, normalize } from 'node:path'
import { seed, background } from './seed.js'

const PORT = Number(process.env.PORT) || 3000
const PUBLIC = join(import.meta.dirname, 'public')

const db = new DatabaseSync(join(import.meta.dirname, '2316-lakeshore-6.db'))
db.exec(`CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  data TEXT NOT NULL
)`)

const insert = db.prepare('INSERT INTO items (kind, data) VALUES (?, ?)')
const update = db.prepare('UPDATE items SET kind = ?, data = ? WHERE id = ?')
const remove = db.prepare('DELETE FROM items WHERE id = ?')
const all = db.prepare('SELECT id, kind, data FROM items ORDER BY id')

const save = ({ id, kind, ...data }) => {
  const r = insert.run(kind, JSON.stringify(data))
  return { id: Number(r.lastInsertRowid), kind, ...data }
}

const reset = () => {
  db.exec('DELETE FROM items')
  for (const item of seed) save(item)
}

if (!db.prepare('SELECT 1 FROM items LIMIT 1').get()) reset()

const list = () =>
  all.all().map(r => ({ id: r.id, kind: r.kind, ...JSON.parse(r.data) }))

const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
}

const body = async req => {
  let s = ''
  for await (const c of req) s += c
  return s ? JSON.parse(s) : {}
}

const send = (res, code, obj) => {
  res.writeHead(code, { 'content-type': 'application/json' })
  res.end(JSON.stringify(obj))
}

createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://x')
    const m = pathname.match(/^\/api\/items(?:\/(\d+))?$/)
    if (pathname === '/api/state' && req.method === 'GET') {
      return send(res, 200, { items: list(), background })
    }
    if (pathname === '/api/reset' && req.method === 'POST') {
      reset()
      return send(res, 200, { items: list() })
    }
    if (m && req.method === 'POST' && !m[1]) {
      return send(res, 200, save(await body(req)))
    }
    if (m && req.method === 'PUT' && m[1]) {
      const { id, kind, ...data } = await body(req)
      update.run(kind, JSON.stringify(data), Number(m[1]))
      return send(res, 200, { ok: true })
    }
    if (m && req.method === 'DELETE' && m[1]) {
      remove.run(Number(m[1]))
      return send(res, 200, { ok: true })
    }
    if (req.method !== 'GET') return send(res, 404, { error: 'not found' })

    const file = normalize(join(PUBLIC, pathname === '/' ? 'index.html' : pathname))
    if (!file.startsWith(PUBLIC)) return send(res, 403, { error: 'forbidden' })
    const data = await readFile(file).catch(() => null)
    if (!data) return send(res, 404, { error: 'not found' })
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
    res.end(data)
  } catch (er) {
    send(res, 500, { error: String(er) })
  }
}).listen(PORT, () => console.log(`floorplan: http://localhost:${PORT}`))
