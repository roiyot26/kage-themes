// hive.ts - "Hive": inside a beehive, as one CSS-animated glyph SVG.
// Dependency-free, deterministic: hiveSvg() always returns the same string.
//
// The scene is a 149 x 45 grid of monospace glyphs (18px, 10.8px advance,
// 20px rows). A flat-top honeycomb is drawn with ╱ ╲ _ walls, 6 columns
// apart and 4 rows tall. The built comb hangs from the top edge and runs
// down both side margins; in the middle it stops at a ragged edge that drips
// honey, and below that only the faint wax foundation lattice is left, so
// the chat column sits on quiet ground. Cells are capped honey ▓, open
// honey ░ with a glint, pollen ▒ and pale brood ▒. Bees, a marked queen with
// her court, two flyers on dotted flight paths and three live drips sit on top.
//
// Host budget (same as forest.ts): every glyph row is one attribute-less
// <text> whose position, color and motion come from a `parent>:nth-child(i)`
// rule. A row with several colors is drawn as one <text> per color, laid on
// the same baseline with spaces where the other colors go. Repeats are <use>.
// No ( ) [ ] { } and no comment markers may reach the markup after </style>.
// @ts-nocheck

const W = 1600
const H = 900
const FS = 18
const CW = 10.8
const LH = 20
const COLS = 149
const ROWS = 45
const BASE = 15.4 // baseline offset inside a row

// ------------------------------------------------------------------ utils
function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}
const f1 = (v: number) => {
  const s = String(Math.round(v * 10) / 10)
  return s === '-0' ? '0' : s
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

// ------------------------------------------------------------------ palette
// bg/bg2 ground (radial), wx built wall, wm half-built wall, fw foundation,
// hn honey, gn glint, pl pollen, br brood, bgd/bbk bee gold/black, wg wing,
// qm queen mark, rim bee outline glow, glo honey glow, shd bee shadow.
const LIGHT: Record<string, string> = {
  bg: '#f2dfa8', bg2: '#fdf6e2', wx: '#b9862f', wm: '#d6b46c', fw: '#ecdcb0',
  hn: '#d38e24', gn: '#fff8e2', pl: '#d97436', br: '#e3c78f',
  bgd: '#e7a51c', bbk: '#24180a', wg: '#fffdf6', qm: '#2a66d4',
  rim: 'rgba(70,40,0,.55)', glo: 'rgba(255,200,90,.0)', fl: '#a8792c',
}
const DARK: Record<string, string> = {
  bg: '#0c0703', bg2: '#2a1808', wx: '#5e3f1b', wm: '#3d2912', fw: '#22160b',
  hn: '#b8680f', gn: '#ffd88a', pl: '#a4521d', br: '#4a2f14',
  bgd: '#5a3d12', bbk: '#060402', wg: 'rgba(255,214,140,.22)', qm: '#6fa0ff',
  rim: 'rgba(255,190,80,.95)', glo: 'rgba(255,140,20,.5)', fl: '#7a5420',
}

// ------------------------------------------------------------------ CSS sink
const css: string[] = []
const add = (s: string) => css.push(s)

type Cell = { ch: string; ro: string }
type Grid = (Cell | null)[][]
const newGrid = (): Grid => Array.from({ length: ROWS }, () => Array(COLS).fill(null))
const put = (g: Grid, c: number, r: number, ch: string, ro: string) => {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS || ch === ' ') return
  g[r][c] = { ch, ro }
}

// Emit a grid as layered rows: one <text> per (row, color role).
function layered(cls: string, g: Grid, extra: (ro: string, r: number, i: number) => string = () => '', sy = 1): string {
  const kids: string[] = []
  for (let r = 0; r < ROWS; r++) {
    const roles = new Map<string, number[]>()
    g[r].forEach((cell, c) => {
      if (!cell) return
      if (!roles.has(cell.ro)) roles.set(cell.ro, [])
      roles.get(cell.ro)!.push(c)
    })
    for (const [ro, cols] of roles) {
      const a = cols[0]
      const b = cols[cols.length - 1]
      let s = ''
      for (let c = a; c <= b; c++) s += g[r][c] && g[r][c]!.ro === ro ? g[r][c]!.ch : ' '
      kids.push(`<text>${esc(s)}</text>`)
      const ex = extra(ro, r, kids.length)
      const t = sy === 1 ? `translate(${f1(a * CW)}px,${f1(r * LH + BASE)}px)` : `translate(${f1(a * CW)}px,${f1(r * LH + 10)}px) scale(1,${sy}) translate(0,${f1(BASE - 10)}px)`
      add(`.${cls}>:nth-child(${kids.length}){transform:${t};fill:var(--${ro})${ex ? ';' + ex : ''}}`)
    }
  }
  return `<g class="${cls}">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ comb
// Cell (i, j): box origin col 6i + OX, row 4j + 2*(i odd) + OY; 8 cols x 5 rows
// box, walls on its outline, interior rows 1..4. Center in px:
// x = (c0 + 4) * CW, y = (r0 + 3) * LH.
const OX = -3
const OY = -3
type HexCell = { c0: number; r0: number; x: number; y: number; kind: string; wall: string; i: number; j: number }

// how far down the built comb reaches at a given x (px)
function edgeY(x: number, i: number): number {
  const side = smooth(330, 400, Math.abs(x - 800))
  const ragged = 205 + 70 * hash(i, 3, 11) + 40 * Math.sin(x / 140)
  return ragged * (1 - side) + 1100 * side
}

// The frame's honey arch: a capped band along the top, open honey under it,
// a pollen ring, then brood down the sides with a few honey cells mixed in.
function stateOf(x: number, y: number, i: number, j: number): string {
  const h = hash(i * 7 + 3, j * 13 + 5, 5)
  const mid = Math.abs(x - 800) < 330
  if (y < 95) return h < (mid ? 0.55 : 0.85) ? 'cap' : h < 0.93 ? 'open' : 'half'
  if (y < 175) return h < (mid ? 0.25 : 0.5) ? 'cap' : h < 0.85 ? 'open' : 'half'
  if (mid) return h < 0.45 ? 'half' : h < 0.7 ? 'open' : 'empty'
  if (y < 300) return h < 0.15 ? 'cap' : h < 0.6 ? 'open' : h < 0.8 ? 'half' : 'empty'
  if (y < 420) return h < 0.45 ? 'pollen' : h < 0.65 ? 'open' : 'empty'
  if (y < 760) return h < 0.1 ? 'pollen' : h < 0.72 ? 'brood' : h < 0.82 ? 'open' : 'empty'
  return h < 0.4 ? 'brood' : h < 0.6 ? 'cap' : h < 0.72 ? 'open' : 'empty'
}

function buildCells(): HexCell[] {
  const cells: HexCell[] = []
  for (let i = 0; i <= Math.ceil(COLS / 6) + 1; i++) {
    for (let j = -1; j <= Math.ceil(ROWS / 4) + 1; j++) {
      const c0 = 6 * i + OX
      const r0 = 4 * j + 2 * (i % 2) + OY
      const x = (c0 + 4) * CW
      const y = (r0 + 3) * LH
      if (x < -60 || x > W + 60 || y < -60 || y > H + 60) continue
      const ey = edgeY(x, i)
      let wall = 'fw'
      let kind = 'none'
      if (y < ey) {
        wall = 'wx'
        kind = stateOf(x, y, i, j)
      } else if (y < ey + 85) wall = 'wm'
      cells.push({ c0, r0, x, y, kind, wall, i, j })
    }
  }
  return cells
}

const ROWW = [
  [2, 5],
  [1, 6],
  [1, 6],
  [2, 5],
] // interior span per interior row 1..4

function drawWalls(g: Grid, cells: HexCell[]) {
  const rank: Record<string, number> = { fw: 0, wm: 1, wx: 2 }
  const sorted = [...cells].sort((a, b) => rank[a.wall] - rank[b.wall])
  for (const h of sorted) {
    const { c0, r0, wall: ro } = h
    for (let c = 2; c <= 5; c++) {
      put(g, c0 + c, r0, '_', ro)
      put(g, c0 + c, r0 + 4, '_', ro)
    }
    put(g, c0 + 1, r0 + 1, '╱', ro)
    put(g, c0, r0 + 2, '╱', ro)
    put(g, c0, r0 + 3, '╲', ro)
    put(g, c0 + 1, r0 + 4, '╲', ro)
    put(g, c0 + 6, r0 + 1, '╲', ro)
    put(g, c0 + 7, r0 + 2, '╲', ro)
    put(g, c0 + 7, r0 + 3, '╱', ro)
    put(g, c0 + 6, r0 + 4, '╱', ro)
  }
}

// per kind: the glyph for interior rows 1..4 (space = none), role, inset
const FILL: Record<string, { g: string; ro: string; inset: number }> = {
  cap: { g: '▄██▀', ro: 'hn', inset: 0 },
  open: { g: ' ▒▒ ', ro: 'hn', inset: 0 },
  half: { g: '  ▒ ', ro: 'hn', inset: 0 },
  pollen: { g: ' ▓▓ ', ro: 'pl', inset: 0 },
  brood: { g: '▄▒▒▀', ro: 'br', inset: 0 },
}
function fillCell(h: HexCell, honey: Grid, other: Grid, glint: Grid) {
  const { c0, r0, kind } = h
  const f = FILL[kind]
  if (!f) return
  const grid = f.ro === 'hn' ? honey : other
  for (let k = 0; k < 4; k++) {
    const [a, b] = ROWW[k]
    for (let c = a + f.inset; c <= b - f.inset; c++) put(grid, c0 + c, r0 + 1 + k, f.g[k], f.ro)
  }
  if (kind === 'open' || kind === 'half') {
    const gx = c0 + 2 + Math.floor(hash(h.i, h.j, 9) * 3)
    put(glint, gx, r0 + (kind === 'open' ? 2 : 3), hash(h.i, h.j, 4) < 0.5 ? '◦' : '•', 'gn')
  }
  // domed caps: a glossy arc on the upper left of the dome
  if (kind === 'cap') {
    put(glint, c0 + 2, r0 + 2, '╭', 'gn')
    put(glint, c0 + 3, r0 + 2, '─', 'gn')
  }
}

// static drips under the ragged edge in the middle: a heavy strand that
// thins to a drop
const STATIC_DRIPS = [
  { x: 610, len: 3 },
  { x: 700, len: 2 },
  { x: 990, len: 4 },
  { x: 1100, len: 2 },
]
const LIVE_X = [520, 850, 1045]
// a honey cell on the ragged middle edge: built, with no built cell under it
const usedI = new Set<number>()
function edgeCell(cells: HexCell[], tx: number): HexCell | undefined {
  const built = new Set(cells.filter((h) => h.wall === 'wx').map((h) => h.i + ',' + h.j))
  const cand = cells.filter((h) => ['cap', 'open', 'half'].includes(h.kind) && Math.abs(h.x - 800) < 330 && !built.has(h.i + ',' + (h.j + 1)) && !usedI.has(h.i))
  cand.sort((p, q) => Math.abs(p.x - tx) - Math.abs(q.x - tx))
  if (cand[0]) usedI.add(cand[0].i)
  return cand[0]
}

// ------------------------------------------------------------------ bees
// A bee is drawn pointing up, centered on its thorax. The flyer is the same
// bee with fluttering wings.
function beeDefs(): string {
  // wings, thorax, abdomen, stripes, head
  const parts = ['<text>ʚɞ</text>', '<text>●</text>', '<text>⬮</text>', '<text>≡</text>', '<text>•</text>']
  const rules = [
    'font-size:13px;transform:translate(-7.8px,2px);fill:var(--wg)',
    'font-size:9px;transform:translate(-2.7px,3px);fill:var(--bbk)',
    'font-size:13px;transform:translate(-3.9px,14.5px);fill:var(--bgd)',
    'font-size:11px;transform:translate(-3.3px,12.5px);fill:var(--bbk)',
    'font-size:11px;transform:translate(-3.3px,-1.5px);fill:var(--bbk)',
  ]
  rules.forEach((r, k) => add(`#b-ee>:nth-child(${k + 1}),#b-fly>:nth-child(${k + 1}){${r}}`))
  add('#b-fly>:nth-child(1){animation:flt .11s linear infinite alternate;transform-box:fill-box;transform-origin:50% 60%}')
  add('@keyframes flt{from{scale:1 1;opacity:.95}to{scale:1 .35;opacity:.55}}')
  // queen: longer abdomen and a marked thorax
  const q = ['<text>ʚɞ</text>', '<text>●</text>', '<text>⬮</text>', '<text>⬮</text>', '<text>≡</text>', '<text>•</text>', '<text>•</text>']
  const qr = [
    'font-size:14px;transform:translate(-8.4px,2px);fill:var(--wg)',
    'font-size:10px;transform:translate(-3px,3.4px);fill:var(--bbk)',
    'font-size:14px;transform:translate(-4.2px,15px);fill:var(--bgd)',
    'font-size:14px;transform:translate(-4.2px,22px);fill:var(--bgd)',
    'font-size:12px;transform:translate(-3.6px,20px) scale(1,1.5);fill:var(--bbk)',
    'font-size:12px;transform:translate(-3.6px,-1.5px);fill:var(--bbk)',
    'font-size:9px;transform:translate(-2.7px,4.2px);fill:var(--qm)',
  ]
  qr.forEach((r, k) => add(`#q-ueen>:nth-child(${k + 1}){${r}}`))
  return `<defs><g id="b-ee">${parts.join('')}</g><g id="b-fly">${parts.join('')}</g><g id="q-ueen">${q.join('')}</g>` +
    `<path id="f-a" d="${loopD(LOOP_A)}"/><path id="f-b" d="${loopD(LOOP_B)}"/></defs>`
}

// crawl: pause, turn, scuttle - three legs around a small loop, back home
type Crawler = { x: number; y: number; a: number; s: number; r: number; t: number }
const CRAWLERS: Crawler[] = [
  { x: 120, y: 70, a: 40, s: 1.3, r: 18, t: 13 },
  { x: 360, y: 150, a: -70, s: 1.3, r: 20, t: 11 },
  { x: 610, y: 52, a: 110, s: 1.25, r: 16, t: 15 },
  { x: 905, y: 128, a: -20, s: 1.25, r: 22, t: 12 },
  { x: 1090, y: 60, a: 200, s: 1.3, r: 18, t: 14 },
  { x: 1430, y: 110, a: 150, s: 1.3, r: 20, t: 10 },
  { x: 330, y: 420, a: 20, s: 1.3, r: 18, t: 12 },
  { x: 395, y: 615, a: -140, s: 1.3, r: 16, t: 14 },
  { x: 300, y: 800, a: 70, s: 1.3, r: 20, t: 11 },
  { x: 1210, y: 300, a: 100, s: 1.3, r: 18, t: 13 },
  { x: 1525, y: 470, a: -30, s: 1.3, r: 20, t: 12 },
  { x: 1200, y: 760, a: 210, s: 1.3, r: 18, t: 15 },
  { x: 1500, y: 820, a: -80, s: 1.3, r: 16, t: 11 },
]
// queen and her court, facing her
const QUEEN = { x: 1360, y: 590, a: -25 }
const COURT = [0, 60, 130, 195, 260, 315]

function tf(x: number, y: number, a: number, s: number) {
  return `translate(${f1(x)}px,${f1(y)}px) rotate(${f1(a)}deg) scale(${s})`
}
function turnTo(from: number, to: number) {
  let d = ((to - from) % 360 + 540) % 360 - 180
  return from + d
}

function buildBees(): string {
  const kids: string[] = []
  CRAWLERS.forEach((b, k) => {
    kids.push('<use href="#b-ee"/>')
    // three waypoints around home
    const pts = [0, 1, 2].map((m) => {
      if (m === 0) return { x: b.x, y: b.y }
      const ang = (b.a + m * 125 + 360 * hash(k, m, 21) * 0.2) * Math.PI / 180
      return { x: b.x + b.r * Math.sin(ang) * m * 0.8, y: b.y - b.r * Math.cos(ang) * m * 0.8 }
    })
    pts.push(pts[0])
    let a = b.a
    const frames: string[] = [`0%{transform:${tf(b.x, b.y, a, b.s)}}`]
    const leg = 100 / 3
    for (let m = 0; m < 3; m++) {
      const p = pts[m]
      const q = pts[m + 1]
      const head = (Math.atan2(q.x - p.x, -(q.y - p.y)) * 180) / Math.PI
      const na = turnTo(a, head)
      const t0 = m * leg
      frames.push(`${f1(t0 + leg * 0.5)}%{transform:${tf(p.x, p.y, a, b.s)}}`)
      frames.push(`${f1(t0 + leg * 0.62)}%{transform:${tf(p.x, p.y, na, b.s)}}`)
      // scuttle in two hops
      const mx = (p.x + q.x) / 2
      const my = (p.y + q.y) / 2
      frames.push(`${f1(t0 + leg * 0.74)}%{transform:${tf(mx, my, na, b.s)}}`)
      frames.push(`${f1(t0 + leg * 0.82)}%{transform:${tf(mx, my, na + 8, b.s)}}`)
      frames.push(`${f1(t0 + leg * 0.94)}%{transform:${tf(q.x, q.y, na, b.s)}}`)
      a = na
    }
    const back = turnTo(a, b.a)
    frames.push(`100%{transform:${tf(b.x, b.y, back, b.s)}}`)
    add(`@keyframes c${k}{${frames.join('')}}`)
    add(`.bz>:nth-child(${kids.length}){transform:${tf(b.x, b.y, b.a, b.s)};animation:c${k} ${b.t}s ease-in-out ${f1(-hash(k, 1, 33) * b.t)}s infinite}`)
  })
  // court
  COURT.forEach((deg, k) => {
    kids.push('<use href="#b-ee"/>')
    const rad = (deg * Math.PI) / 180
    const R = 40
    const x = QUEEN.x + R * Math.sin(rad)
    const y = QUEEN.y + 10 - R * Math.cos(rad)
    const a = deg + 180
    add(`.bz>:nth-child(${kids.length}){transform:${tf(x, y, a, 1.2)};animation:nd ${f1(1.6 + k * 0.23)}s ease-in-out ${f1(-k * 0.7)}s infinite alternate}`)
  })
  add('@keyframes nd{from{translate:0 0}to{translate:0 1.5px}}')
  kids.push('<use href="#q-ueen"/>')
  add(`.bz>:nth-child(${kids.length}){transform:${tf(QUEEN.x, QUEEN.y, QUEEN.a, 1.35)}}`)
  return `<g class="bz">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ flyers
type Loop = { cx: number; cy: number; rx: number; ry: number; tilt: number; eight: boolean; T: number }
const LOOP_A: Loop = { cx: 1330, cy: 365, rx: 125, ry: 52, tilt: -12, eight: false, T: 9 }
const LOOP_B: Loop = { cx: 360, cy: 300, rx: 70, ry: 42, tilt: 8, eight: true, T: 11 }
function loopAt(L: Loop, t: number) {
  const u = t * Math.PI * 2
  let x = L.rx * Math.cos(u)
  let y = L.eight ? L.ry * Math.sin(2 * u) : L.ry * Math.sin(u) + 10 * Math.sin(3 * u)
  const r = (L.tilt * Math.PI) / 180
  return { x: L.cx + x * Math.cos(r) - y * Math.sin(r), y: L.cy + x * Math.sin(r) + y * Math.cos(r) }
}
function loopD(L: Loop): string {
  const N = 48
  let d = ''
  for (let k = 0; k <= N; k++) {
    const p = loopAt(L, k / N)
    d += `${k ? 'L' : 'M'}${f1(p.x)} ${f1(p.y)}`
  }
  return d + 'Z'
}
function buildFlyers(): string {
  const kids: string[] = []
  const trails: string[] = []
  ;[LOOP_A, LOOP_B].forEach((L, k) => {
    const id = k ? 'f-b' : 'f-a'
    trails.push(`<text><textPath href="#${id}">${'•  '.repeat(L.eight ? 40 : 50)}</textPath></text>`)
    kids.push('<use href="#b-fly"/>')
    const N = 36
    let prev = 0
    const fr: string[] = []
    for (let s = 0; s <= N; s++) {
      const t = s / N
      const p = loopAt(L, t)
      const q = loopAt(L, t + 0.004)
      let a = (Math.atan2(q.x - p.x, -(q.y - p.y)) * 180) / Math.PI
      if (s) a = turnTo(prev, a)
      prev = a
      fr.push(`${f1(t * 100)}%{transform:${tf(p.x, p.y, a, 1.3)}}`)
    }
    add(`@keyframes fy${k}{${fr.join('')}}`)
    add(`.fy>:nth-child(${kids.length}){animation:fy${k} ${L.T}s linear ${-k * 3}s infinite}`)
  })
  add('.tr>text{font-size:9px;fill:var(--fl);opacity:.8}')
  return `<g class="tr">${trails.join('')}</g><g class="fy">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ live drips
const LIVE = [
  { x: 0, y: 0, T: 9, d: 0 },
  { x: 0, y: 0, T: 12, d: -5 },
  { x: 0, y: 0, T: 10, d: -2 },
]
function buildLiveDrips(cells: HexCell[]): string {
  const kids: string[] = []
  LIVE_X.forEach((tx, k) => {
    const h = edgeCell(cells, tx)
    if (!h) return
    const x = (h.c0 + 3) * CW
    const y = (h.r0 + 5) * LH
    const L = LIVE[k]
    kids.push('<text>┃</text>', '<text>●</text>')
    const n = kids.length
    // strand: glyph top at y, grows down; tip = y + 15.5 * s
    const st = (s: number) => `translate(${f1(x)}px,${f1(y)}px) scale(1,${s}) translate(0,12px)`
    add(`.dr>:nth-child(${n - 1}){font-size:15px;fill:var(--hn);transform:${st(0.6)};animation:ds${k} ${L.T}s ease-in ${L.d}s infinite}`)
    add(`@keyframes ds${k}{0%{transform:${st(0.6)}}70%{transform:${st(3.2)}}74%{transform:${st(0.9)}}100%{transform:${st(0.6)}}}`)
    // drop: centered on the strand, its top on the tip
    const dp = (tip: number, s: number) => `translate(${f1(x + 4.5)}px,${f1(tip)}px) scale(${s}) translate(-4.2px,9.2px)`
    const top = y + 15.5 * 0.6
    const bot = y + 15.5 * 3.2
    add(`.dr>:nth-child(${n}){font-size:14px;fill:var(--hn);transform:${dp(top, 0.7)};animation:dd${k} ${L.T}s ease-in ${L.d}s infinite}`)
    add(`@keyframes dd${k}{0%{transform:${dp(top, 0.7)};opacity:1}70%{transform:${dp(bot, 1)};opacity:1}84%{transform:${dp(bot + 170, 1.1)};opacity:0}85%{transform:${dp(top, 0.3)};opacity:0}100%{transform:${dp(top, 0.7)};opacity:1}}`)
  })
  return `<g class="dr">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ build
export function hiveSvg(): string {
  css.length = 0
  const cells = buildCells()
  const walls = newGrid()
  const honey = newGrid()
  const other = newGrid()
  const glint = newGrid()
  drawWalls(walls, cells)
  for (const h of cells) if (h.kind !== 'none') fillCell(h, honey, other, glint)
  // static drips: under the bottom wall of the lowest built middle cell in a column
  usedI.clear()
  for (const d of STATIC_DRIPS) {
    const col = edgeCell(cells, d.x)
    if (!col) continue
    const c = col.c0 + 3 + (col.i % 2)
    const r = col.r0 + 5
    for (let k = 0; k < d.len; k++) put(honey, c, r + k, k === 0 ? '┃' : k === d.len - 1 ? '╿' : '│', 'hn')
    put(honey, c, r + d.len, '●', 'hn')
  }


  const gOther = layered('ot', other, undefined, 1.1)
  const gHoney = layered('hy', honey, undefined, 1.1)
  const gWalls = layered('wl', walls)
  const gGlint = layered('gl', glint, (_ro, r, i) =>
    `animation:tw ${f1(2.6 + hash(r, i, 40) * 3.4)}s ease-in-out ${f1(-hash(i, r, 41) * 6)}s infinite alternate`)
  const defs = beeDefs()
  const drips = buildLiveDrips(cells)
  const flyers = buildFlyers()
  const bees = buildBees()

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}.hy,.dr{filter:drop-shadow(0 0 3px var(--glo))}.gl{filter:drop-shadow(0 0 2px var(--glo))}}` +
    `text{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:${FS}px;white-space:pre}` +
    `.bk{fill:var(--bg)}.gw{fill:url(#g-lo)}#g-lo>:nth-child(1){stop-color:var(--bg2)}#g-lo>:nth-child(2){stop-color:var(--bg)}` +
    `.bz,.fy{filter:drop-shadow(0 0 .7px var(--rim)) drop-shadow(0 1px 1px var(--rim))}` +
    `@keyframes tw{0%,30%{opacity:.35}100%{opacity:1}}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
  const body = [
    `<radialGradient id="g-lo" cx="800" cy="160" r="900" gradientUnits="userSpaceOnUse"><stop offset="0"/><stop offset="1"/></radialGradient>`,
    `<rect class="bk" width="${W}" height="${H}"/>`,
    `<rect class="gw" width="${W}" height="${H}"/>`,
    defs,
    gOther,
    gHoney,
    gWalls,
    gGlint,
    drips,
    flyers,
    bees,
  ]
  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${head}${css.join('')}${reduce}</style>${body.join('')}</svg>`
  // sanitize the art: no comment markers, no bracket characters after </style>
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/+').replace(/\*\//g, '+/')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
