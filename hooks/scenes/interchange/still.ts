// interchange.ts - "Interchange": an invented city's transit map, as one
// CSS-animated glyph SVG. Dependency-free, deterministic: interchangeSvg()
// always returns the same string.
//
// Six lines run on 45/90-degree paths. Every straight piece of a line is ONE
// <text> run of heavy box-drawing glyphs, rotated and stretched into place by
// CSS; ordinary stations are tick glyphs inside that run, so they cost no
// elements. Interchanges are <use> copies of one rimmed disc. The river and
// the park are glyph rows. A soft mask dims every line that passes under the
// chat column below the top band.
//
// Host budget (same as forest.ts): every <text> is attribute-less, its place,
// color and motion come from a `parent>:nth-child(i)` rule; glows are CSS
// drop-shadow; no ( ) [ ] { } and no comment markers after </style>.
// @ts-nocheck

const W = 1600
const H = 900

// ------------------------------------------------------------------ utils
const f1 = (v: number) => {
  const s = String(Math.round(v * 10) / 10)
  return s === '-0' ? '0' : s
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}

// ------------------------------------------------------------------ palette
// pp paper, ink type, fa faint type, rim station rim, sc station core,
// l1..l6 lines, rv/rv2 river, pk/pk2 park, tr/trs train fill/outline,
// lgb legend ground, calm the mask gray under the chat column.
const LIGHT: Record<string, string> = {
  pp: '#f7f3ea', ink: '#1d1d1f', fa: '#9a9284', rim: '#ffffff', sc: '#1d1d1f',
  l1: '#d8332c', l2: '#1f62c4', l3: '#1c9a4c', l4: '#ef8a06', l5: '#8a43ad', l6: '#0e9fa3',
  rv: '#b4d0e4', rv2: '#cfe0ec', pk: '#6fae6a', pk2: '#a9cf9c',
  tr: '#1d1d1f', trs: '#ffffff', lgb: '#fbf8f1', gl: 'transparent', calm: '#4a4a4a',
}
const DARK: Record<string, string> = {
  pp: '#131519', ink: '#e9e6dc', fa: '#5d636d', rim: '#131519', sc: '#f4f1e6',
  l1: '#ff5b50', l2: '#4f8fff', l3: '#3fd27e', l4: '#ffac30', l5: '#c27dff', l6: '#2fdcd2',
  rv: '#2c4c69', rv2: '#213a52', pk: '#3a7a50', pk2: '#25503a',
  tr: '#fffbea', trs: 'transparent', lgb: '#17191e', gl: 'rgba(255,240,205,.6)', calm: '#555555',
}

// ------------------------------------------------------------------ CSS sink
const css: string[] = []
const add = (s: string) => css.push(s)

// ------------------------------------------------------------------ network
type P = [number, number]
type Line = { k: string; name: string; pts: P[] }
const LINES: Line[] = [
  { k: 'l1', name: 'Lantern Line', pts: [[-30, 300], [190, 300], [340, 150], [1630, 150]] },
  { k: 'l2', name: 'Tideway Line', pts: [[-30, 70], [480, 70], [560, 150], [640, 230], [960, 230], [1120, 70], [1630, 70]] },
  { k: 'l3', name: 'Orchard Line', pts: [[800, -30], [800, 930]] },
  { k: 'l4', name: 'Foundry Line', pts: [[330, 930], [330, 380], [560, 150], [670, 40], [930, 40], [1040, 150], [1290, 400], [1290, 930]] },
  { k: 'l5', name: 'Meridian Line', pts: [[-30, 480], [1630, 480]] },
  { k: 'l6', name: 'Spindle Line', pts: [[1450, -30], [1450, 560], [1630, 740]] },
]

// anchors: s start, m middle, e end. lab = [dx, dy, anchor]
type St = { p: P; n: string; ix?: boolean; on?: string; t?: 'u' | 'd'; lab?: [number, number, string] }
const STATIONS: St[] = [
  // interchanges
  { p: [560, 150], n: 'Salt Market', ix: true, lab: [0, 54, 'm'] },
  { p: [800, 150], n: 'Lantern Quay', ix: true, lab: [16, -16, 's'] },
  { p: [1040, 150], n: 'Glassworks', ix: true, lab: [0, 54, 'm'] },
  { p: [800, 230], n: 'Nine Bells', ix: true, lab: [16, -16, 's'] },
  { p: [800, 40], n: 'Orchard Gate', ix: true, lab: [16, 24, 's'] },
  { p: [330, 480], n: 'Heron Steps', ix: true, lab: [16, -16, 's'] },
  { p: [1290, 480], n: 'Tide Mill', ix: true, lab: [-16, -16, 'e'] },
  { p: [1450, 480], n: 'Copper Yard', ix: true, lab: [16, -16, 's'] },
  { p: [1450, 150], n: 'Moon Dock', ix: true, lab: [16, -16, 's'] },
  { p: [1450, 70], n: 'Signal Box', ix: true, lab: [16, -16, 's'] },
  // ordinary stations (ticks inside the line run)
  { p: [265, 225], n: 'Bramble Hill', on: 'l1', t: 'd', lab: [12, 14, 's'] },
  { p: [440, 150], n: 'Kiln Street', on: 'l1', t: 'u', lab: [0, -22, 'm'] },
  { p: [680, 150], n: 'Tallow Lane', on: 'l1', t: 'd', lab: [0, 26, 'm'] },
  { p: [920, 150], n: 'Ferry Row', on: 'l1', t: 'd', lab: [0, 26, 'm'] },
  { p: [1250, 150], n: 'North Arches', on: 'l1', t: 'u', lab: [0, -22, 'm'] },
  { p: [200, 70], n: 'Rope Walk', on: 'l2', t: 'd', lab: [0, 26, 'm'] },
  { p: [370, 70], n: 'Chandlers', on: 'l2', t: 'd', lab: [0, 26, 'm'] },
  { p: [720, 230], n: 'Weavers', on: 'l2', t: 'd', lab: [0, 26, 'm'] },
  { p: [890, 230], n: 'Lamplight', on: 'l2', t: 'd', lab: [0, 26, 'm'] },
  { p: [1290, 70], n: 'Starling Row', on: 'l2', t: 'd', lab: [0, 26, 'm'] },
  { p: [800, 95], n: 'Hayloft', on: 'l3', t: 'u', lab: [14, 4, 's'] },
  { p: [800, 370], on: 'l3', t: 'u', n: '' },
  { p: [800, 640], on: 'l3', t: 'u', n: '' },
  { p: [800, 820], on: 'l3', t: 'u', n: '' },
  { p: [445, 265], n: 'Bellows Yard', on: 'l4', t: 'u', lab: [-14, -4, 'e'] },
  { p: [740, 40], n: 'Gilders', on: 'l4', t: 'd', lab: [0, 26, 'm'] },
  { p: [1165, 275], n: 'Quarry Hill', on: 'l4', t: 'u', lab: [14, 4, 's'] },
  { p: [330, 720], n: 'Millrace', on: 'l4', t: 'd', lab: [14, 4, 's'] },
  { p: [330, 840], n: 'Linden Cross', on: 'l4', t: 'd', lab: [14, 4, 's'] },
  { p: [1290, 650], n: 'Kestrel Wharf', on: 'l4', t: 'u', lab: [14, 4, 's'] },
  { p: [1290, 820], n: 'Lampwick', on: 'l4', t: 'd', lab: [-14, 4, 'e'] },
  { p: [130, 480], n: 'Ash Grove', on: 'l5', t: 'u', lab: [0, -22, 'm'] },
  { p: [580, 480], on: 'l5', t: 'u', n: '' },
  { p: [1030, 480], on: 'l5', t: 'u', n: '' },
  { p: [1370, 480], n: 'Wren Gate', on: 'l5', t: 'd', lab: [0, 26, 'm'] },
  { p: [1450, 300], n: 'Observatory', on: 'l6', t: 'u', lab: [14, 4, 's'] },
  { p: [1540, 650], n: 'Saltmarsh', on: 'l6', t: 'd', lab: [-12, 14, 'e'] },
]

// ------------------------------------------------------------------ lines
// A segment is one run of heavy box glyphs, stretched to its exact length.
const LF = 18 // run font size
const ADV = LF * 0.6
const EXT = 0.8 // overlap at joints
const tickAt = new Map<St, P>() // where each tick really landed

function buildLines(): string {
  const kids: string[] = []
  for (const ln of LINES) {
    for (let i = 0; i + 1 < ln.pts.length; i++) {
      const [ax, ay] = ln.pts[i]
      const [bx, by] = ln.pts[i + 1]
      const L = Math.hypot(bx - ax, by - ay)
      const ux = (bx - ax) / L
      const uy = (by - ay) / L
      const n = Math.max(1, Math.round((L + 2 * EXT) / ADV))
      const sx = (L + 2 * EXT) / (n * ADV)
      const run = Array(n).fill('━')
      for (const st of STATIONS) {
        if (st.on !== ln.k || !st.t) continue
        const d = (st.p[0] - ax) * ux + (st.p[1] - ay) * uy
        const off = Math.abs((st.p[0] - ax) * uy - (st.p[1] - ay) * ux)
        if (d < 0 || d > L || off > 0.5) continue
        const idx = Math.min(n - 1, Math.max(0, Math.round((d + EXT) / (ADV * sx) - 0.5)))
        run[idx] = st.t === 'u' ? '┻' : '┳'
        const dd = (idx + 0.5) * ADV * sx - EXT
        tickAt.set(st, [ax + ux * dd, ay + uy * dd])
      }
      kids.push(`<text>${run.join('')}</text>`)
      const ang = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI
      add(
        `.ln>:nth-child(${kids.length}){color:var(--${ln.k});transform:translate(${f1(ax)}px,${f1(ay)}px) rotate(${f1(ang)}deg) translate(${-EXT}px,0) scale(${sx.toFixed(4)},1)}`,
      )
    }
  }
  return `<g class="ln">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ river
const RF = 14
const RADV = RF * 0.6
const RLH = 9.5
function riverY(x: number) {
  return 642 + 22 * Math.sin((x + 120) / 170) - 0.07 * (x - 800)
}
// Emit a glyph field as rows: one <text> per (row, role).
function rows(sel: string, cell: (x: number, y: number, c: number, r: number) => { ch: string; ro: string } | null, x0: number, x1: number, y0: number, y1: number, adv: number, lh: number): string {
  const kids: string[] = []
  const nC = Math.floor((x1 - x0) / adv)
  for (let r = 0; y0 + r * lh <= y1; r++) {
    const y = y0 + r * lh
    const roles = new Map<string, Map<number, string>>()
    for (let c = 0; c < nC; c++) {
      const x = x0 + (c + 0.5) * adv
      const v = cell(x, y, c, r)
      if (!v || v.ch === ' ') continue
      if (!roles.has(v.ro)) roles.set(v.ro, new Map())
      roles.get(v.ro)!.set(c, v.ch)
    }
    for (const [ro, m] of roles) {
      const cs = [...m.keys()]
      const a = Math.min(...cs)
      const b = Math.max(...cs)
      let s = ''
      for (let c = a; c <= b; c++) s += m.get(c) || ' '
      kids.push(`<text>${esc(s)}</text>`)
      add(`.${sel}>:nth-child(${kids.length}){transform:translate(${f1(x0 + a * adv)}px,${f1(y)}px);fill:var(--${ro})}`)
    }
  }
  return `<g class="${sel}">${kids.join('')}</g>`
}

function buildRiver(): string {
  const HW = 24
  return rows(
    'rv',
    (x, y, c, r) => {
      const d = Math.abs(y - riverY(x))
      if (d > HW) return null
      const core = d < HW * 0.6
      const h = hash(c, r, 3)
      if (core) return { ch: h < 0.05 ? ' ' : h < 0.8 ? '≈' : '~', ro: 'rv' }
      return { ch: h < 0.25 ? ' ' : '~', ro: 'rv2' }
    },
    -10, W + 10, 540, 760, RADV, RLH,
  )
}

// ------------------------------------------------------------------ park
function buildPark(): string {
  const CX = 1370
  const CY = 318
  return rows(
    'pk',
    (x, y, c, r) => {
      const dx = (x - CX) / 60
      const dy = (y - CY) / 84
      const wob = 0.12 * Math.sin(y / 23 + x / 31)
      const d = Math.hypot(dx, dy) + wob
      if (d > 1) return null
      // keep the label clearing in the middle
      if (Math.abs(y - CY) < 16 && Math.abs(x - CX) < 40) return null
      const h = hash(c, r, 11)
      if (d < 0.9 && h < 0.42) return { ch: '♣', ro: 'pk' }
      if (h < 0.85) return { ch: '·', ro: 'pk2' }
      return null
    },
    1300, 1440, 236, 404, 8.4, 12,
  )
}

// ------------------------------------------------------------------ labels
type Lab = { x: number; y: number; s: string; a: string; cls: string }
function buildLabels(): string {
  const labs: Lab[] = []
  for (const st of STATIONS) {
    if (!st.lab || !st.n) continue
    const [px, py] = tickAt.get(st) || st.p
    labs.push({ x: px + st.lab[0], y: py + st.lab[1], s: st.n, a: st.lab[2], cls: st.ix ? 'b' : '' })
  }
  // park, river and district names
  labs.push({ x: 1370, y: 314, s: 'Wildwood', a: 'm', cls: 'pn' })
  labs.push({ x: 1370, y: 327, s: 'Common', a: 'm', cls: 'pn' })
  labs.push({ x: 1180, y: riverY(1180) - 32, s: 'the  slow  water', a: 'm', cls: 'rn' })
  labs.push({ x: 420, y: riverY(420) - 32, s: 'the  slow  water', a: 'm', cls: 'rn' })
  const AN: Record<string, string> = { s: 'start', m: 'middle', e: 'end' }
  const kids: string[] = []
  labs.forEach((l, i) => {
    kids.push(`<text>${esc(l.s)}</text>`)
    let ex = ''
    if (l.cls === 'b') ex = ';font-weight:700'
    if (l.cls === 'pn') ex = ';fill:var(--pk);font-style:italic;font-size:10px'
    if (l.cls === 'rn') ex = ';fill:var(--rvt);font-style:italic;letter-spacing:.18em'
    add(`.lb>:nth-child(${i + 1}){transform:translate(${f1(l.x)}px,${f1(l.y)}px);text-anchor:${AN[l.a]}${ex}}`)
  })
  return `<g class="lb">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ interchanges
function buildStations(): string {
  const ix = STATIONS.filter((s) => s.ix)
  const uses = ix.map(() => `<use href="#ix-st"/>`)
  ix.forEach((s, i) => {
    add(`.ix>:nth-child(${i + 1}){translate:${s.p[0]}px ${s.p[1]}px;animation-delay:${f1(-i * 1.37)}s}`)
  })
  const def = `<defs><g id="ix-st"><text>●</text><text>●</text><text>●</text></g></defs>`
  return def + `<g class="ix">${uses.join('')}</g>`
}

// ------------------------------------------------------------------ trains
// Trains glide along a whole line, slow into each station, dwell, leave.
const SPEED = 52 // px per second
const DWELL = 1.8
function trainKeys(name: string, line: Line, reverse: boolean): { kf: string; T: number } {
  const pts = reverse ? [...line.pts].reverse() : line.pts
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const total = cum[cum.length - 1]
  const at = (d: number): P => {
    for (let i = 1; i < pts.length; i++) {
      if (d <= cum[i] + 1e-6) {
        const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1])
        return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]
      }
    }
    return pts[pts.length - 1]
  }
  // stop distances: every station that lies on this route
  const stops: number[] = []
  for (const st of STATIONS) {
    if (!st.n) continue
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1]
      const [bx, by] = pts[i]
      const L = cum[i] - cum[i - 1]
      const ux = (bx - ax) / L
      const uy = (by - ay) / L
      const d = (st.p[0] - ax) * ux + (st.p[1] - ay) * uy
      const off = Math.abs((st.p[0] - ax) * uy - (st.p[1] - ay) * ux)
      if (d >= 0 && d <= L && off < 0.5) {
        stops.push(cum[i - 1] + d)
        break
      }
    }
  }
  const events = [...new Set([...stops.map((d) => Math.round(d * 10) / 10)])].sort((a, b) => a - b)
  const verts = cum.slice(1, -1)
  // timeline
  const keys: { t: number; d: number }[] = [{ t: 0, d: 0 }]
  let t = 0
  let d = 0
  const marks = [...new Set([...events, ...verts.map((v) => Math.round(v * 10) / 10), Math.round(total * 10) / 10])].sort((a, b) => a - b)
  for (const m of marks) {
    t += (m - d) / SPEED
    d = m
    keys.push({ t, d })
    if (events.includes(m)) {
      t += DWELL
      keys.push({ t, d })
    }
  }
  const T = t
  const body = keys
    .map((k) => {
      const [x, y] = at(k.d)
      return `${f1((k.t / T) * 100)}%{translate:${f1(x)}px ${f1(y)}px}`
    })
    .join('')
  return { kf: `@keyframes ${name}{${body}}`, T }
}

function buildTrains(): string {
  const plan: [string, boolean, number][] = [
    ['l1', false, 0.05], ['l1', true, 0.55], ['l2', false, 0.3], ['l2', true, 0.8],
    ['l3', false, 0.12], ['l4', false, 0.4], ['l4', true, 0.9], ['l5', true, 0.62], ['l6', false, 0.2],
  ]
  const kids: string[] = []
  plan.forEach(([k, rev, ph], i) => {
    const line = LINES.find((l) => l.k === k)!
    const name = `t${i}`
    const { kf, T } = trainKeys(name, line, rev)
    add(kf)
    kids.push(`<text>●</text>`)
    add(`.tr>:nth-child(${i + 1}){--lc:var(--${k});animation:${name} ${f1(T)}s linear ${f1(-ph * T)}s infinite}`)
  })
  return `<g class="tr">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ chrome: frame, grid refs, compass, legend
function buildFrame(): string {
  const kids: string[] = []
  // grid reference letters along the top, one per 200px column
  kids.push(`<text>ABCDEFGH</text>`)
  add(`.fr>:nth-child(1){transform:translate(97px,30px);letter-spacing:194px}`)
  // thin double rule around the sheet: four stretched runs
  const runs: [number, number, number, number][] = [
    [10, 12, W - 20, 0], [10, H - 12, W - 20, 0], [12, 10, H - 20, 90], [W - 12, 10, H - 20, 90],
  ]
  for (const [x, y, L, a] of runs) {
    const n = Math.round(L / 6)
    kids.push(`<text>${'═'.repeat(n)}</text>`)
    add(`.fr>:nth-child(${kids.length}){transform:translate(${x}px,${y}px) rotate(${a}deg) scale(${(L / (n * 6)).toFixed(4)},1)}`)
  }
  return `<g class="fr">${kids.join('')}</g>`
}

function buildCompass(): string {
  const CX = 1528
  const CY = 392
  const k: [string, number, number, string, number?][] = [
    ['○', 0, 0, 'font-size:104px;fill:var(--fa);opacity:.55'],
    ['✦', 0, 0, 'font-size:50px;fill:var(--fa)', 45],
    ['✦', 0, 0, 'font-size:84px;fill:var(--ink)'],
    ['N', 0, -48, 'font-size:13px;font-weight:700;fill:var(--l1)'],
    ['S', 0, 48, 'font-size:10px;fill:var(--fa)'],
    ['E', 48, 0, 'font-size:10px;fill:var(--fa)'],
    ['W', -48, 0, 'font-size:10px;fill:var(--fa)'],
  ]
  const kids = k.map(([g]) => `<text>${g}</text>`)
  k.forEach(([, dx, dy, s, rot], i) => add(`.cp>:nth-child(${i + 1}){transform:translate(${CX + dx}px,${CY + dy}px)${rot ? ` rotate(${rot}deg)` : ''};${s}}`))
  return `<g class="cp">${kids.join('')}</g>`
}

function buildLegend(): string {
  const X = 1336
  const Y = 708
  const kids: string[] = [`<rect/>`, `<text>Interchange</text>`, `<text>city network  ·  not to scale</text>`]
  add(`.lg>:nth-child(1){x:${X}px;y:${Y}px;width:248px;height:176px;fill:var(--lgb);stroke:var(--ink);stroke-width:1.2px}`)
  add(`.lg>:nth-child(2){transform:translate(${X + 14}px,${Y + 24}px);font-size:14px;font-weight:700;letter-spacing:.22em;font-variant:small-caps}`)
  add(`.lg>:nth-child(3){transform:translate(${X + 14}px,${Y + 40}px);font-size:9.5px;fill:var(--fa);letter-spacing:.06em}`)
  kids.push(`<text>◉ change    ┻ stop    ● train</text>`)
  add(`.lg>:nth-child(4){transform:translate(${X + 14}px,${Y + 160}px);font-size:10.5px;fill:var(--fa)}`)
  LINES.forEach((ln, i) => {
    const y = Y + 62 + i * 16
    kids.push(`<text>━━━━</text>`)
    add(`.lg>:nth-child(${kids.length}){transform:translate(${X + 14}px,${y}px);color:var(--${ln.k});fill:currentColor;stroke:currentColor;stroke-width:1.4px;font-size:14px}`)
    kids.push(`<text>${ln.name}</text>`)
    add(`.lg>:nth-child(${kids.length}){transform:translate(${X + 60}px,${y}px)}`)
  })
  return `<g class="lg">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ build
export function interchangeSvg(): string {
  css.length = 0
  tickAt.clear()
  const lines = buildLines()
  const river = buildRiver()
  const park = buildPark()
  const stations = buildStations()
  const trains = buildTrains()
  const labels = buildLabels()
  const frame = buildFrame()
  const compass = buildCompass()
  const legend = buildLegend()

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)};--rvt:#7fa6c2}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)};--rvt:#3c5c78}` +
    `.ln>text{filter:drop-shadow(0 0 5px currentColor)}` +
    `.tr>text{filter:drop-shadow(0 0 3px var(--lc)) drop-shadow(0 0 6px var(--lc))}` +
    `.ix{filter:drop-shadow(0 0 5px var(--gl))}}` +
    `text{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;white-space:pre;fill:var(--ink)}` +
    `.bg-paper{fill:var(--pp)}` +
    `.ln>text,.tr>text,#ix-st>text,.cp>text{dominant-baseline:central}` +
    `.ln>text{font-size:${LF}px;fill:currentColor;stroke:currentColor;stroke-width:2.2px;stroke-linejoin:round}` +
    `.mk{mask:url(#calm-mask)}` +
    `#calm-mask>:nth-child(1){fill:#fff}` +
    `#calm-mask>:nth-child(2){fill:var(--calm);x:470px;y:282px;width:660px;height:700px;filter:blur(26px)}` +
    `.rv>text,.pk>text{font-size:${RF}px}` +
    `.lb>text{font-variant:small-caps;letter-spacing:.06em;paint-order:stroke;stroke:var(--pp);stroke-width:3.5px;stroke-linejoin:round}` +
    `.fr>text{fill:var(--fa);font-size:10px;opacity:.8}` +
    `.cp>text{text-anchor:middle}` +
    `#ix-st>text{text-anchor:middle}` +
    `#ix-st>:nth-child(1){font-size:38px;fill:var(--rim)}` +
    `#ix-st>:nth-child(2){font-size:28px;fill:var(--sc)}` +
    `#ix-st>:nth-child(3){font-size:17px;fill:var(--rim)}` +
    `.ix>use{animation:pulse 4.2s ease-in-out infinite}` +
    `@keyframes pulse{0%,100%{scale:1}50%{scale:1.14}}` +
    `.tr>text{font-size:13px;text-anchor:middle;fill:var(--tr);stroke:var(--trs);stroke-width:2.4px;paint-order:stroke}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
  const body = [
    `<rect class="bg-paper" width="${W}" height="${H}"/>`,
    `<defs><mask id="calm-mask" maskUnits="userSpaceOnUse"><rect width="${W}" height="${H}"/><rect/></mask></defs>`,
    river,
    park,
    `<g class="mk">${lines}</g>`,
    stations,
    `<g class="mk">${trains}</g>`,
    labels,
    compass,
    frame,
    legend,
  ]
  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${head}${css.join('')}${reduce}</style>${body.join('')}</svg>`
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/+').replace(/\*\//g, '+/')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
