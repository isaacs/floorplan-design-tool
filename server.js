import { createServer } from 'node:http'
import { createServer as createSecureServer } from 'node:https'
import { readFile } from 'node:fs/promises'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { extname, join, normalize } from 'node:path'

const PORT = Number(process.env.PORT) || 3000
const PUBLIC = join(import.meta.dirname, 'public')
const PLANS = join(import.meta.dirname, 'plans')
const TLS = join(import.meta.dirname, 'tls')

// Serve HTTPS if tls/key.pem and tls/cert.pem exist
const tls = existsSync(join(TLS, 'key.pem')) && existsSync(join(TLS, 'cert.pem'))
  ? { key: readFileSync(join(TLS, 'key.pem')), cert: readFileSync(join(TLS, 'cert.pem')) }
  : null

// One plan per file in plans/, stored in <plan id>.db
const openPlan = async file => {
  const id = file.replace(/\.js$/, '')
  const { name, seed, background: b } = await import(join(PLANS, file))
  const db = new DatabaseSync(join(import.meta.dirname, `${id}.db`))
  db.exec(`CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    data TEXT NOT NULL
  )`)

  const insert = db.prepare('INSERT INTO items (kind, data) VALUES (?, ?)')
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

  return {
    id, name, save, reset,
    update: db.prepare('UPDATE items SET kind = ?, data = ? WHERE id = ?'),
    remove: db.prepare('DELETE FROM items WHERE id = ?'),
    list: () => all.all().map(r => ({ id: r.id, kind: r.kind, ...JSON.parse(r.data) })),
    // image placement in inches
    background: {
      src: b.src,
      x: -b.originX / b.pxPerInch,
      y: -b.originY / b.pxPerInch,
      w: b.width / b.pxPerInch,
      h: b.height / b.pxPerInch,
    },
  }
}

const plans = {}
for (const f of readdirSync(PLANS).filter(f => f.endsWith('.js')).sort()) {
  const p = await openPlan(f)
  plans[p.id] = p
}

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

const handler = async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://x')
    if (pathname === '/api/plans' && req.method === 'GET') {
      return send(res, 200, Object.values(plans).map(({ id, name }) => ({ id, name })))
    }
    const m = pathname.match(/^\/api\/plans\/([^/]+)\/(state|reset|items)(?:\/(\d+))?$/)
    const plan = m && plans[m[1]]
    if (m && !plan) return send(res, 404, { error: 'no such plan' })
    if (m?.[2] === 'state' && req.method === 'GET') {
      return send(res, 200, { items: plan.list(), background: plan.background })
    }
    if (m?.[2] === 'reset' && req.method === 'POST') {
      plan.reset()
      return send(res, 200, { items: plan.list() })
    }
    if (m?.[2] === 'items' && req.method === 'POST' && !m[3]) {
      return send(res, 200, plan.save(await body(req)))
    }
    if (m?.[2] === 'items' && req.method === 'PUT' && m[3]) {
      const { id, kind, ...data } = await body(req)
      plan.update.run(kind, JSON.stringify(data), Number(m[3]))
      return send(res, 200, { ok: true })
    }
    if (m?.[2] === 'items' && req.method === 'DELETE' && m[3]) {
      plan.remove.run(Number(m[3]))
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
}

const server = tls ? createSecureServer(tls, handler) : createServer(handler)
server.listen(PORT, () =>
  console.log(`floorplan: ${tls ? 'https' : 'http'}://localhost:${PORT}`))
