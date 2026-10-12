const $ = s => document.querySelector(s)
const svg = $('#plan')
const panel = $('#panel')
const { PI, cos, sin, atan2, hypot, round, abs, max, min } = Math

let plan = null
let items = []
let bg = null
let sel = null
let tool = 'select'
let view = { x: 0, y: 0, scale: 1 }
let drag = null
let measure = null
let ghost = null
let snapOn = true
let showBg = false
try { showBg = localStorage.getItem('showBg') === '1' } catch {}

const COLORS = ['#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f',
  '#edc948', '#b07aa1', '#ff9da7', '#9c755f']
let colorIdx = 0
const nextColor = () => COLORS[colorIdx++ % COLORS.length]

const PRESETS = {
  Beds: [['King bed', 76, 80], ['Queen bed', 60, 80], ['Full bed', 54, 75], ['Twin bed', 38, 75]],
  Seating: [['Sofa', 84, 38], ['Loveseat', 64, 36], ['Armchair', 34, 34], ['Ottoman', 24]],
  Tables: [['Coffee table', 48, 24], ['Dining table', 72, 36], ['Round table', 48],
    ['Desk', 60, 30], ['Side table', 20], ['Nightstand', 22, 18]],
  Storage: [['Dresser', 60, 20], ['Bookshelf', 36, 12], ['TV stand', 60, 18]],
  Rugs: [['Rug 5×8', 60, 96], ['Rug 8×10', 96, 120], ['Round rug', 72]],
}

// ---- feet and inches ----

const FRAC = { 0.25: '¼', 0.5: '½', 0.75: '¾' }
const fmt = v => {
  const neg = v < 0
  let q = round(abs(v) * 4) / 4
  const ft = Math.floor(q / 12)
  const inch = q - ft * 12
  const whole = Math.floor(inch)
  const frac = FRAC[inch - whole] ?? ''
  const i = whole || frac ? `${whole || ''}${frac}"`.replace(/^"/, '0"') : ''
  const s = ft ? (i ? `${ft}' ${i}` : `${ft}'`) : (i || '0"')
  return (neg ? '-' : '') + s
}

const num = t => {
  t = t.trim()
  if (!t) return 0
  let total = 0
  for (const p of t.split(/\s+/)) {
    const f = p.match(/^(\d+)\/(\d+)$/)
    if (f) total += f[1] / f[2]
    else if (/^\d*\.?\d+$/.test(p)) total += Number(p)
    else return NaN
  }
  return total
}

const parse = str => {
  let s = String(str).trim().toLowerCase()
    .replace(/¼/g, ' 1/4').replace(/½/g, ' 1/2').replace(/¾/g, ' 3/4')
    .replace(/[′’‘]/g, "'").replace(/[″“”]/g, '"')
  if (!s) return NaN
  const neg = s.startsWith('-')
  if (neg) s = s.slice(1)
  const inch = /\s*(?:"|in|inch|inches)?$/
  let m = s.match(new RegExp(`^(.*?)\\s*(?:'|ft|feet|foot)\\s*-?\\s*(.*?)${inch.source}`))
  let v = m ? num(m[1]) * 12 + num(m[2])
    : (m = s.match(new RegExp(`^(\\d+)-(.+?)${inch.source}`))) ? num(m[1]) * 12 + num(m[2])
    : num(s.replace(inch, ''))
  return neg ? -v : v
}

// ---- geometry ----

const rad = d => d * PI / 180
const toLocal = (p, it) => {
  const a = rad(-(it.rotation || 0)), dx = p.x - it.x, dy = p.y - it.y
  return { x: dx * cos(a) - dy * sin(a), y: dx * sin(a) + dy * cos(a) }
}
const toWorld = (l, it) => {
  const a = rad(it.rotation || 0)
  return { x: it.x + l.x * cos(a) - l.y * sin(a), y: it.y + l.x * sin(a) + l.y * cos(a) }
}
const snap = v => snapOn ? round(v) : v
const wallLen = w => hypot(w.x2 - w.x1, w.y2 - w.y1)
const norm = d => ((d % 360) + 360) % 360

const nearestWall = p => {
  let best = null
  for (const w of items) {
    if (w.kind !== 'wall') continue
    const dx = w.x2 - w.x1, dy = w.y2 - w.y1, L2 = dx * dx + dy * dy
    if (!L2) continue
    const t = max(0, min(1, ((p.x - w.x1) * dx + (p.y - w.y1) * dy) / L2))
    const x = w.x1 + t * dx, y = w.y1 + t * dy, dist = hypot(p.x - x, p.y - y)
    if (!best || dist < best.dist) {
      best = { x, y, dist, wall: w, angle: norm(atan2(dy, dx) * 180 / PI) % 180 }
    }
  }
  return best
}

// put doors and windows onto the closest wall
const attach = it => {
  const n = nearestWall(it)
  if (!n || n.dist > 18) return
  it.x = n.x
  it.y = n.y
  if (abs(norm(it.rotation - n.angle) - 180) > 1) it.rotation = n.angle
  it.thickness = n.wall.thickness + 0.5
}

// snap a point to a nearby wall end, or to the grid
const snapPt = (p, skip) => {
  const r = 10 / view.scale
  for (const w of items) {
    if (w.kind !== 'wall' || w === skip) continue
    for (const [x, y] of [[w.x1, w.y1], [w.x2, w.y2]]) {
      if (hypot(p.x - x, p.y - y) < r) return { x, y }
    }
  }
  return { x: snap(p.x), y: snap(p.y) }
}

const ortho = (from, p, e) => {
  if (e.shiftKey) return p
  return abs(p.x - from.x) > abs(p.y - from.y)
    ? { x: p.x, y: from.y } : { x: from.x, y: p.y }
}

// ---- server ----

const api = (method, path, body) => fetch(path, {
  method, headers: { 'content-type': 'application/json' },
  body: body && JSON.stringify(body),
}).then(r => r.json())

const planApi = (method, path, body) => api(method, `/api/plans/${plan}${path}`, body)

const timers = {}
const save = it => {
  const path = `/api/plans/${plan}/items/${it.id}`
  clearTimeout(timers[path])
  timers[path] = setTimeout(() => api('PUT', path, it), 250)
}

const create = async obj => {
  const it = await planApi('POST', '/items', obj)
  items.push(it)
  select(it.id)
  return it
}

const remove = it => {
  items = items.filter(i => i !== it)
  if (sel === it.id) sel = null
  planApi('DELETE', `/items/${it.id}`)
  update()
}

const byId = id => items.find(i => i.id === id)
const selected = () => byId(sel)

// ---- rendering ----

const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const order = { wall: 0, window: 1, door: 1, rect: 2, circle: 2, label: 3 }

const doorSvg = d => {
  const w = d.width, t = d.thickness, s = d.side || 1
  let g = `<rect class="cut" x="${-w / 2}" y="${-t / 2}" width="${w}" height="${t}"/>`
  if (d.style === 'sliding') {
    const pw = w / 2 + 2, ph = min(1.5, t / 3)
    g += `<rect class="pane" x="${-w / 2}" y="${-ph}" width="${pw}" height="${ph}"/>`
    g += `<rect class="pane" x="${w / 2 - pw}" y="0" width="${pw}" height="${ph}"/>`
    return g + `<rect class="hit" x="${-w / 2}" y="${-t / 2}" width="${w}" height="${t}"/>`
  }
  const leaves = d.style === 'double'
    ? [[-w / 2, w / 2], [w / 2, w / 2]]
    : [[d.hinge === 'end' ? w / 2 : -w / 2, w]]
  for (const [hx, L] of leaves) {
    const dir = hx < 0 ? 1 : -1
    const sweep = dir * s > 0 ? 1 : 0
    g += `<line class="leaf" x1="${hx}" y1="0" x2="${hx}" y2="${s * L}"/>`
    g += `<path class="swing" d="M ${hx + dir * L} 0 A ${L} ${L} 0 0 ${sweep} ${hx} ${s * L}"/>`
  }
  const L = leaves[0][1]
  return g + `<rect class="hit" x="${-w / 2}" y="${s > 0 ? -t / 2 : -L}" width="${w}" height="${L + t / 2}"/>`
}

const windowSvg = d => {
  const w = d.width, t = d.thickness
  return `<rect class="pane" x="${-w / 2}" y="${-t / 2}" width="${w}" height="${t}"/>` +
    `<line class="glass" x1="${-w / 2}" y1="0" x2="${w / 2}" y2="0"/>`
}

const labelSvg = (it, lines) => {
  const fs = 12 / view.scale
  const y0 = it.y - (lines.length - 1) * fs * 0.6
  return lines.map(([cls, text], i) =>
    `<text class="lbl ${cls}" x="${it.x}" y="${y0 + i * fs * 1.2}" font-size="${fs}">${esc(text)}</text>`
  ).join('')
}

const itemSvg = it => {
  const tr = `transform="translate(${it.x} ${it.y}) rotate(${it.rotation || 0})"`
  const id = `data-id="${it.id}"`
  switch (it.kind) {
    case 'wall':
      return `<line class="wall" ${id} x1="${it.x1}" y1="${it.y1}" x2="${it.x2}" y2="${it.y2}" stroke-width="${it.thickness}"/>`
    case 'door': return `<g ${id} ${tr}>${doorSvg(it)}</g>`
    case 'window': return `<g ${id} ${tr}>${windowSvg(it)}<rect class="hit" x="${-it.width / 2}" y="${-it.thickness / 2}" width="${it.width}" height="${it.thickness}"/></g>`
    case 'rect':
      return `<g class="${it.locked ? 'locked' : ''}" ${id}><rect class="shape" ${tr} x="${-it.w / 2}" y="${-it.h / 2}" width="${it.w}" height="${it.h}" fill="${it.color}" stroke="${it.color}"/></g>` +
        labelSvg(it, [['name', it.name || ''], ['', `${fmt(it.w)} × ${fmt(it.h)}`]].filter(l => l[1]))
    case 'circle':
      return `<g class="${it.locked ? 'locked' : ''}" ${id}><circle class="shape" cx="${it.x}" cy="${it.y}" r="${it.d / 2}" fill="${it.color}" stroke="${it.color}"/></g>` +
        labelSvg(it, [['name', it.name || ''], ['', `⌀ ${fmt(it.d)}`]].filter(l => l[1]))
    case 'label':
      return `<text class="room" ${id} x="${it.x}" y="${it.y}" font-size="${it.size || 9}">${esc(it.text)}</text>`
  }
  return ''
}

const handle = (name, p) =>
  `<circle class="handle" data-handle="${name}" cx="${p.x}" cy="${p.y}" r="${6 / view.scale}"/>`

const selectionSvg = it => {
  const px = 1 / view.scale
  switch (it.kind) {
    case 'wall': {
      const mx = (it.x1 + it.x2) / 2, my = (it.y1 + it.y2) / 2
      return handle('p1', { x: it.x1, y: it.y1 }) + handle('p2', { x: it.x2, y: it.y2 }) +
        `<text class="mtext" x="${mx}" y="${my - 10 * px}" font-size="${13 * px}">${fmt(wallLen(it))}</text>`
    }
    case 'rect': {
      const tr = `transform="translate(${it.x} ${it.y}) rotate(${it.rotation || 0})"`
      let h = `<rect class="outline" ${tr} x="${-it.w / 2}" y="${-it.h / 2}" width="${it.w}" height="${it.h}"/>`
      if (it.locked) return h
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        h += handle(`c${sx},${sy}`, toWorld({ x: sx * it.w / 2, y: sy * it.h / 2 }, it))
      }
      return h + handle('rot', toWorld({ x: 0, y: -it.h / 2 - 24 * px }, it))
    }
    case 'circle':
      return `<circle class="outline" cx="${it.x}" cy="${it.y}" r="${it.d / 2}"/>` +
        (it.locked ? '' : handle('rad', { x: it.x + it.d / 2, y: it.y }))
    case 'door': case 'window': {
      const tr = `transform="translate(${it.x} ${it.y}) rotate(${it.rotation || 0})"`
      return `<rect class="outline" ${tr} x="${-it.width / 2}" y="${-it.thickness / 2}" width="${it.width}" height="${it.thickness}"/>`
    }
    case 'label': {
      const el = svg.querySelector(`[data-id="${it.id}"]`)
      if (!el) return ''
      const b = el.getBBox()
      return `<rect class="outline" x="${b.x - 2}" y="${b.y - 2}" width="${b.width + 4}" height="${b.height + 4}"/>`
    }
  }
  return ''
}

const measureSvg = (m, cls) => {
  const px = 1 / view.scale
  const mx = (m.x1 + m.x2) / 2, my = (m.y1 + m.y2) / 2
  const len = hypot(m.x2 - m.x1, m.y2 - m.y1)
  return `<line class="${cls}" x1="${m.x1}" y1="${m.y1}" x2="${m.x2}" y2="${m.y2}" stroke-width="${m.thickness ?? ''}"/>` +
    `<text class="mtext" x="${mx}" y="${my - 10 * px}" font-size="${13 * px}">${fmt(len)}</text>`
}

const render = () => {
  const r = svg.getBoundingClientRect()
  const vw = r.width / view.scale, vh = r.height / view.scale
  svg.setAttribute('viewBox', `${view.x} ${view.y} ${vw} ${vh}`)
  const px = 1 / view.scale
  let h = `<defs>
    <pattern id="g1" width="1" height="1" patternUnits="userSpaceOnUse"><path class="grid1" d="M1 0H0V1" fill="none" stroke-width="${px}"/></pattern>
    <pattern id="g12" width="12" height="12" patternUnits="userSpaceOnUse"><path class="grid12" d="M12 0H0V12" fill="none" stroke-width="${px}"/></pattern>
  </defs>`
  if (view.scale > 6) h += `<rect x="${view.x}" y="${view.y}" width="${vw}" height="${vh}" fill="url(#g1)"/>`
  h += `<rect x="${view.x}" y="${view.y}" width="${vw}" height="${vh}" fill="url(#g12)"/>`
  if (showBg && bg) {
    h += `<image href="${bg.src}" x="${bg.x}" y="${bg.y}" width="${bg.w}" height="${bg.h}" preserveAspectRatio="none" opacity=".5"/>`
  }
  const sorted = [...items].sort((a, b) =>
    order[a.kind] - order[b.kind] || (a.z || 0) - (b.z || 0) || a.id - b.id)
  h += sorted.map(itemSvg).join('')
  if (ghost) h += measureSvg(ghost, 'ghost')
  if (measure) h += measureSvg(measure, 'measure')
  svg.innerHTML = h
  const s = selected()
  if (s) svg.insertAdjacentHTML('beforeend', selectionSvg(s))
}

// ---- side panel ----

const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props)
  e.append(...kids)
  return e
}

const row = (label, input) => el('div', { className: 'row' }, el('span', { textContent: label }), input)

const changed = it => { save(it); update() }

const dimField = (label, it, get, set) => row(label, el('input', {
  type: 'text', value: fmt(get()),
  onchange: e => {
    const v = parse(e.target.value)
    if (Number.isFinite(v)) { set(v); changed(it) } else renderPanel()
  },
}))

const textField = (label, it, key) => row(label, el('input', {
  type: 'text', value: it[key] ?? '',
  oninput: e => { it[key] = e.target.value; save(it); render() },
}))

const angleField = (it) => row('Rotation', el('input', {
  type: 'number', value: round((it.rotation || 0) * 10) / 10, step: 15,
  onchange: e => { it.rotation = norm(Number(e.target.value) || 0); changed(it) },
}))

const btn = (text, onclick) => el('button', { textContent: text, onclick })

const presetButtons = () => {
  const box = el('div')
  for (const [group, list] of Object.entries(PRESETS)) {
    box.append(el('h4', { textContent: group }))
    box.append(el('div', { className: 'presets' }, ...list.map(([name, w, h]) =>
      btn(h ? `${name} ${fmt(w)}×${fmt(h)}` : `${name} ⌀${fmt(w)}`, () => addPreset(name, w, h)))))
  }
  return box
}

const renderPanel = () => {
  const it = selected()
  panel.replaceChildren()
  if (!it) {
    panel.append(
      el('h3', { textContent: 'Furniture' }),
      el('p', { className: 'tip', textContent: 'Click a preset to add it in the middle of the view. Drag to move. Drag the top dot to rotate (Shift for 1° steps). R turns 90°. Arrows nudge 1" (Shift 6"). Pinch or Ctrl+scroll to zoom, scroll or drag empty space to pan.' }),
      presetButtons(),
    )
    return
  }
  const title = { wall: 'Wall', door: 'Door', window: 'Window', rect: 'Rectangle', circle: 'Circle', label: 'Text' }[it.kind]
  panel.append(el('h3', { textContent: title }))
  const buttons = el('div', { className: 'buttons' })
  switch (it.kind) {
    case 'rect':
    case 'circle':
      panel.append(textField('Name', it, 'name'))
      panel.append(row('Color', el('input', {
        type: 'color', value: it.color, oninput: e => { it.color = e.target.value; save(it); render() },
      })))
      if (it.kind === 'rect') {
        panel.append(dimField('Width', it, () => it.w, v => it.w = max(1, v)))
        panel.append(dimField('Depth', it, () => it.h, v => it.h = max(1, v)))
        panel.append(angleField(it))
        buttons.append(btn('Turn 90°', () => turn(it)))
      } else {
        panel.append(dimField('Diameter', it, () => it.d, v => it.d = max(1, v)))
      }
      panel.append(dimField('X', it, () => it.x, v => it.x = v))
      panel.append(dimField('Y', it, () => it.y, v => it.y = v))
      panel.append(row('Locked', el('input', {
        type: 'checkbox', checked: !!it.locked, onchange: e => { it.locked = e.target.checked; changed(it) },
      })))
      buttons.append(
        btn('Duplicate', () => duplicate(it)),
        btn('To front', () => { it.z = max(0, ...items.map(i => i.z || 0)) + 1; changed(it) }),
        btn('To back', () => { it.z = min(0, ...items.map(i => i.z || 0)) - 1; changed(it) }),
      )
      break
    case 'wall':
      panel.append(dimField('Length', it, () => wallLen(it), v => {
        const L = wallLen(it) || 1
        it.x2 = it.x1 + (it.x2 - it.x1) * v / L
        it.y2 = it.y1 + (it.y2 - it.y1) * v / L
      }))
      panel.append(dimField('Thickness', it, () => it.thickness, v => it.thickness = max(0.5, v)))
      buttons.append(btn('Duplicate', () => duplicate(it)))
      break
    case 'door':
      panel.append(row('Style', el('select', {
        onchange: e => { it.style = e.target.value; changed(it) },
      }, ...['swing', 'double', 'sliding'].map(v => el('option', { value: v, textContent: v, selected: it.style === v })))))
      panel.append(dimField('Width', it, () => it.width, v => it.width = max(1, v)))
      panel.append(dimField('Wall', it, () => it.thickness, v => it.thickness = max(0.5, v)))
      panel.append(angleField(it))
      buttons.append(
        btn('Flip hinge', () => { it.hinge = it.hinge === 'end' ? 'start' : 'end'; changed(it) }),
        btn('Flip swing', () => { it.side = -(it.side || 1); changed(it) }),
        btn('Duplicate', () => duplicate(it)),
      )
      break
    case 'window':
      panel.append(dimField('Width', it, () => it.width, v => it.width = max(1, v)))
      panel.append(dimField('Wall', it, () => it.thickness, v => it.thickness = max(0.5, v)))
      panel.append(angleField(it))
      buttons.append(btn('Duplicate', () => duplicate(it)))
      break
    case 'label':
      panel.append(textField('Text', it, 'text'))
      panel.append(dimField('Size', it, () => it.size || 9, v => it.size = max(1, v)))
      break
  }
  buttons.append(btn('Delete', () => remove(it)))
  panel.append(buttons)
  panel.append(el('h3', { textContent: 'Furniture', style: 'margin-top:20px' }), presetButtons())
}

const update = () => { render(); renderPanel() }
const select = id => { sel = id; update() }

// ---- actions ----

const viewCenter = () => {
  const r = svg.getBoundingClientRect()
  return { x: round(view.x + r.width / view.scale / 2), y: round(view.y + r.height / view.scale / 2) }
}

const addPreset = (name, w, h) => {
  const c = viewCenter()
  const rug = name.toLowerCase().includes('rug')
  const base = { name, x: c.x, y: c.y, color: nextColor(), z: rug ? -10 : 0 }
  create(h ? { kind: 'rect', ...base, w, h, rotation: 0 } : { kind: 'circle', ...base, d: w })
}

const duplicate = it => {
  const { id, ...copy } = it
  if (it.kind === 'wall') {
    Object.assign(copy, { x1: it.x1 + 12, y1: it.y1 + 12, x2: it.x2 + 12, y2: it.y2 + 12 })
  } else {
    copy.x += 12
    copy.y += 12
  }
  copy.locked = false
  create(copy)
}

const turn = (it, by = 90) => {
  it.rotation = norm((it.rotation || 0) + by)
  changed(it)
}

const move = (it, dx, dy) => {
  if (it.kind === 'wall') {
    it.x1 += dx; it.y1 += dy; it.x2 += dx; it.y2 += dy
  } else {
    it.x += dx; it.y += dy
  }
}

const addAt = (kind, p) => {
  const x = snap(p.x), y = snap(p.y)
  switch (kind) {
    case 'door': {
      const d = { kind, x, y, width: 32, rotation: 0, hinge: 'start', side: 1, style: 'swing', thickness: 5 }
      attach(d)
      return create(d)
    }
    case 'window': {
      const d = { kind, x, y, width: 36, rotation: 0, thickness: 5 }
      attach(d)
      return create(d)
    }
    case 'rect': return create({ kind, x, y, w: 36, h: 24, rotation: 0, name: '', color: nextColor() })
    case 'circle': return create({ kind, x, y, d: 24, name: '', color: nextColor() })
    case 'label': {
      const text = prompt('Label text')
      if (text) return create({ kind, x, y, text })
    }
  }
}

const setTool = t => {
  tool = t
  for (const b of document.querySelectorAll('[data-tool]')) b.classList.toggle('on', b.dataset.tool === t)
  svg.classList.toggle('adding', t !== 'select')
  if (t !== 'measure') measure = null
  render()
}

// ---- pointer input ----

const world = e => {
  const r = svg.getBoundingClientRect()
  return { x: view.x + (e.clientX - r.left) / view.scale, y: view.y + (e.clientY - r.top) / view.scale }
}

let spaceDown = false

svg.addEventListener('pointerdown', e => {
  const p = world(e)
  svg.setPointerCapture(e.pointerId)
  const startPan = () => {
    drag = { type: 'pan', sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y }
    svg.classList.add('panning')
  }
  if (e.button === 1 || spaceDown) return startPan()
  if (tool === 'wall' || tool === 'measure') {
    const a = tool === 'wall' ? snapPt(p) : p
    const line = { x1: a.x, y1: a.y, x2: a.x, y2: a.y }
    if (tool === 'wall') ghost = { ...line, thickness: 4.5 }
    else measure = line
    drag = { type: tool }
    return render()
  }
  if (tool !== 'select') {
    addAt(tool, p)
    return setTool('select')
  }
  const h = e.target.closest('[data-handle]')
  if (h) {
    const it = selected()
    drag = { type: 'handle', handle: h.dataset.handle, it, orig: { ...it }, start: p }
    return
  }
  const t = e.target.closest('[data-id]')
  if (t) {
    const it = byId(Number(t.dataset.id))
    sel = it.id
    if (!it.locked) drag = { type: 'move', it, orig: { ...it }, start: p }
    return update()
  }
  if (sel) { sel = null; renderPanel() }
  startPan()
})

svg.addEventListener('pointermove', e => {
  const p = world(e)
  $('#status').textContent = `${fmt(p.x)} across, ${fmt(p.y)} down`
  if (!drag) return
  const { it, orig } = drag
  switch (drag.type) {
    case 'pan':
      view.x = drag.vx - (e.clientX - drag.sx) / view.scale
      view.y = drag.vy - (e.clientY - drag.sy) / view.scale
      break
    case 'wall': {
      const q = ortho({ x: ghost.x1, y: ghost.y1 }, snapPt(p), e)
      ghost.x2 = q.x; ghost.y2 = q.y
      break
    }
    case 'measure':
      measure.x2 = p.x; measure.y2 = p.y
      break
    case 'move': {
      Object.assign(it, orig)
      move(it, snap(p.x - drag.start.x), snap(p.y - drag.start.y))
      if (it.kind === 'door' || it.kind === 'window') attach(it)
      drag.moved = true
      break
    }
    case 'handle':
      dragHandle(drag, p, e)
      drag.moved = true
      break
  }
  render()
})

const dragHandle = ({ handle, it, orig }, p, e) => {
  if (handle === 'rot') {
    const a = atan2(p.y - it.y, p.x - it.x) * 180 / PI + 90
    const step = e.shiftKey ? 1 : 15
    it.rotation = norm(round(a / step) * step)
  } else if (handle === 'rad') {
    it.d = max(1, snap(2 * hypot(p.x - it.x, p.y - it.y)))
  } else if (handle === 'p1' || handle === 'p2') {
    const [k, o] = handle === 'p1' ? ['1', '2'] : ['2', '1']
    const q = ortho({ x: it['x' + o], y: it['y' + o] }, snapPt(p, it), e)
    it['x' + k] = q.x
    it['y' + k] = q.y
  } else if (handle[0] === 'c') {
    const [sx, sy] = handle.slice(1).split(',').map(Number)
    const fx = -sx * orig.w / 2, fy = -sy * orig.h / 2
    const q = toLocal(p, orig)
    const w = max(1, snap(abs(q.x - fx))), h = max(1, snap(abs(q.y - fy)))
    const c = toWorld({ x: fx + sx * w / 2, y: fy + sy * h / 2 }, orig)
    Object.assign(it, { x: c.x, y: c.y, w, h })
  }
}

svg.addEventListener('pointerup', () => {
  if (!drag) return
  svg.classList.remove('panning')
  if (drag.type === 'wall') {
    const g = ghost
    ghost = null
    if (wallLen(g) >= 1) create({ kind: 'wall', ...g })
    else render()
  } else if (drag.moved) {
    save(drag.it)
    renderPanel()
  }
  drag = null
})

const zoomAt = (factor, cx, cy) => {
  const r = svg.getBoundingClientRect()
  const ns = max(0.3, min(40, view.scale * factor))
  const wx = view.x + (cx - r.left) / view.scale, wy = view.y + (cy - r.top) / view.scale
  view.scale = ns
  view.x = wx - (cx - r.left) / ns
  view.y = wy - (cy - r.top) / ns
  render()
}

svg.addEventListener('wheel', e => {
  e.preventDefault()
  if (e.ctrlKey || e.metaKey) return zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY)
  view.x += e.deltaX / view.scale
  view.y += e.deltaY / view.scale
  render()
}, { passive: false })

const fit = () => {
  const r = svg.getBoundingClientRect()
  const walls = items.filter(i => i.kind === 'wall')
  const xs = walls.flatMap(w => [w.x1, w.x2]), ys = walls.flatMap(w => [w.y1, w.y2])
  const x0 = min(...xs) - 30, y0 = min(...ys) - 30
  const b = { x: x0, y: y0, w: max(...xs) + 30 - x0, h: max(...ys) + 30 - y0 }
  view.scale = min(r.width / b.w, r.height / b.h)
  view.x = b.x + b.w / 2 - r.width / view.scale / 2
  view.y = b.y + b.h / 2 - r.height / view.scale / 2
  render()
}

// ---- keyboard ----

const TOOL_KEYS = { v: 'select', w: 'wall', d: 'door', n: 'window', b: 'rect', c: 'circle', t: 'label', m: 'measure' }

addEventListener('keydown', e => {
  if (e.target.closest('input, select, textarea')) return
  if (e.key === ' ') { spaceDown = true; e.preventDefault(); return }
  const it = selected()
  if ((e.metaKey || e.ctrlKey) && e.key === 'd') {
    e.preventDefault()
    if (it) duplicate(it)
    return
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (e.key === 'Escape') {
    sel = null; measure = null; ghost = null; drag = null
    setTool('select')
    return renderPanel()
  }
  if (it && !it.locked) {
    const step = e.shiftKey ? 6 : 1
    const arrows = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    if (arrows[e.key]) {
      e.preventDefault()
      move(it, ...arrows[e.key])
      return changed(it)
    }
    if (e.key === 'Delete' || e.key === 'Backspace') return remove(it)
    if (e.key === 'r' && 'rotation' in it) return turn(it, e.shiftKey ? -90 : 90)
  }
  if (TOOL_KEYS[e.key]) setTool(TOOL_KEYS[e.key])
})
addEventListener('keyup', e => { if (e.key === ' ') spaceDown = false })

// ---- header ----

for (const b of document.querySelectorAll('[data-tool]')) b.onclick = () => setTool(b.dataset.tool)
$('#showBg').checked = showBg
$('#showBg').onchange = e => {
  showBg = e.target.checked
  try { localStorage.setItem('showBg', showBg ? '1' : '0') } catch {}
  render()
}
$('#snap').onchange = e => { snapOn = e.target.checked }
$('#zoomIn').onclick = () => { const r = svg.getBoundingClientRect(); zoomAt(1.25, r.left + r.width / 2, r.top + r.height / 2) }
$('#zoomOut').onclick = () => { const r = svg.getBoundingClientRect(); zoomAt(0.8, r.left + r.width / 2, r.top + r.height / 2) }
$('#fit').onclick = fit
$('#reset').onclick = async () => {
  if (!confirm('Delete everything and load the original plan again?')) return
  items = (await planApi('POST', '/reset')).items
  sel = null
  update()
}
addEventListener('resize', render)

const load = async id => {
  plan = id
  $('#planSel').value = id
  const state = await planApi('GET', '/state')
  items = state.items
  bg = state.background
  sel = null
  measure = null
  setTool('select')
  fit()
  renderPanel()
}

const plans = await api('GET', '/api/plans')
$('#planSel').append(...plans.map(p => el('option', { value: p.id, textContent: p.name })))
$('#planSel').onchange = e => { location.hash = e.target.value }
const fromHash = () => {
  const id = decodeURIComponent(location.hash.slice(1))
  return load(plans.some(p => p.id === id) ? id : plans[0].id)
}
addEventListener('hashchange', fromHash)
await fromHash()
