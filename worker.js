// Cloudflare Worker. Static files in public/ are served by the assets
// binding. This script handles the API, with items stored in D1.

import * as p2316 from './plans/2316-lakeshore-8.js'
import * as p2324 from './plans/2324-lakeshore-6.js'

const plans = {
  '2316-lakeshore-8': p2316,
  '2324-lakeshore-6': p2324,
}

const send = (code, obj) => Response.json(obj, { status: code })

// image placement in inches
const background = b => ({
  src: b.src,
  x: -b.originX / b.pxPerInch,
  y: -b.originY / b.pxPerInch,
  w: b.width / b.pxPerInch,
  h: b.height / b.pxPerInch,
})

const list = async (db, plan) => {
  const { results } = await db
    .prepare('SELECT id, kind, data FROM items WHERE plan = ? ORDER BY id')
    .bind(plan)
    .all()
  return results.map(r => ({ id: r.id, kind: r.kind, ...JSON.parse(r.data) }))
}

const insert = (db, plan, { id, kind, ...data }) =>
  db.prepare('INSERT INTO items (plan, kind, data) VALUES (?, ?, ?)')
    .bind(plan, kind, JSON.stringify(data))

const reset = (db, plan) => db.batch([
  db.prepare('DELETE FROM items WHERE plan = ?').bind(plan),
  ...plans[plan].seed.map(item => insert(db, plan, item)),
])

export default {
  async fetch(req, env) {
    try {
      const db = env.DB
      const { pathname } = new URL(req.url)
      if (pathname === '/api/plans' && req.method === 'GET') {
        return send(200, Object.entries(plans).map(([id, { name }]) => ({ id, name })))
      }
      const m = pathname.match(/^\/api\/plans\/([^/]+)\/(state|reset|items)(?:\/(\d+))?$/)
      const plan = m?.[1]
      if (!m || !Object.hasOwn(plans, plan)) return send(404, { error: 'not found' })
      if (m[2] === 'state' && req.method === 'GET') {
        let items = await list(db, plan)
        // a plan with no items gets its seed
        if (!items.length) {
          await reset(db, plan)
          items = await list(db, plan)
        }
        return send(200, { items, background: background(plans[plan].background) })
      }
      if (m[2] === 'reset' && req.method === 'POST') {
        await reset(db, plan)
        return send(200, { items: await list(db, plan) })
      }
      if (m[2] === 'items' && req.method === 'POST' && !m[3]) {
        const { id, kind, ...data } = await req.json()
        const r = await insert(db, plan, { kind, ...data }).run()
        return send(200, { id: r.meta.last_row_id, kind, ...data })
      }
      if (m[2] === 'items' && req.method === 'PUT' && m[3]) {
        const { id, kind, ...data } = await req.json()
        await db.prepare('UPDATE items SET kind = ?, data = ? WHERE id = ? AND plan = ?')
          .bind(kind, JSON.stringify(data), Number(m[3]), plan)
          .run()
        return send(200, { ok: true })
      }
      if (m[2] === 'items' && req.method === 'DELETE' && m[3]) {
        await db.prepare('DELETE FROM items WHERE id = ? AND plan = ?')
          .bind(Number(m[3]), plan)
          .run()
        return send(200, { ok: true })
      }
      return send(404, { error: 'not found' })
    } catch (er) {
      return send(500, { error: String(er) })
    }
  },
}
