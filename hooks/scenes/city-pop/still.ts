// @ts-nocheck
// city-pop.ts - "City Pop": an 80s neon megacity seen from a rooftop at the
// city's edge, drawn in block and box glyphs as one CSS-animated SVG.
// Dependency-free, deterministic: cityPopSvg() returns the same string on
// every call.
//
// Composition (1600x900, far shore at y 400):
//  - top band: a wide sunset sky with streak clouds and a striped retro sun
//    (light) or stars and a moon (dark); the far skyline across the bay; a
//    viaduct bridge with an elevated train that crosses and loops
//  - side margins: near tower clusters with lit windows, vertical neon blade
//    signs, a rooftop billboard and a radio tower on the left; expressway
//    ramps with streaming light trails in the lower corners; our own rooftop
//    with a water tank and an antenna in the lower right
//  - the middle-lower area is open bay water: calm, low contrast
// Light: city-pop sunset, pastel pink and peach sky, glossy towers, signs
// painted but unlit. Dark: night, magenta / cyan / amber neon, lit windows.
//
// Host budget (same as forest.ts): every glyph row is one attribute-less
// <text> placed and colored by a `parent>:nth-child(i)` rule, glows are CSS
// drop-shadow, and no ( ) [ ] { } or comment markers reach the markup after
// </style>. Grid metrics follow Menlo: advance .602em, full block from .77em
// above the baseline to .25em below.

const W = 1600
const H = 900
const HZ = 400 // far shore waterline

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
const DEG = 180 / Math.PI

// ------------------------------------------------------------------ CSS sink
let css: string[] = []
const add = (s: string) => css.push(s)

// a free-form group: each child is one <text>, placed by an nth-child rule
function box(cls: string) {
  const kids: string[] = []
  const at = (x: number, y: number, s: string, decl = '', rot?: number) => {
    kids.push(`<text>${esc(s)}</text>`)
    add(
      `.${cls}>:nth-child(${kids.length}){transform:translate(${f1(x)}px,${f1(y)}px)` +
        `${rot === undefined ? '' : ` rotate(${f1(rot)}deg)`}${decl ? ';' + decl : ''}}`,
    )
  }
  return { at, html: () => `<g class="${cls}">${kids.join('')}</g>`, n: () => kids.length }
}

// a glyph grid with named color layers; each layer emits one <text> per
// non-empty row, trimmed to its first and last glyph
function grid(prefix: string, fs: number, ox = 0, oy = 0) {
  const cw = fs * 0.602
  const lh = fs
  const cols = Math.ceil((W - ox) / cw) + 1
  const rows = Math.ceil((H - oy) / lh) + 1
  const layers: Record<string, string[]> = {}
  const L = (n: string) => (layers[n] ||= Array(cols * rows).fill(' '))
  const ok = (c: number, r: number) => c >= 0 && r >= 0 && c < cols && r < rows
  const put = (n: string, c: number, r: number, ch: string) => {
    if (ok(c, r)) L(n)[r * cols + c] = ch
  }
  const get = (n: string, c: number, r: number) => (ok(c, r) && layers[n] ? layers[n][r * cols + c] : ' ')
  const emit = (n: string, decl: (r: number, i: number) => string = () => '') => {
    const g = L(n)
    const b = box(`${prefix}-${n}`)
    let i = 0
    for (let r = 0; r < rows; r++) {
      let a = -1
      let e = -1
      for (let c = 0; c < cols; c++) {
        if (g[r * cols + c] === ' ') continue
        if (a < 0) a = c
        e = c
      }
      if (a < 0) continue
      b.at(ox + a * cw, oy + r * lh + fs * 0.77, g.slice(r * cols + a, r * cols + e + 1).join(''), decl(r, i++))
    }
    add(`.${prefix}-${n}{fill:var(--${n});font-size:${fs}px}`)
    return b.html()
  }
  return { fs, cw, lh, cols, rows, put, get, emit, col: (x: number) => Math.round((x - ox) / cw), row: (y: number) => Math.round((y - oy) / lh) }
}

// ------------------------------------------------------------------ palette
const LIGHT: Record<string, string> = {
  k0: '#f2a3c4', k1: '#f8b6c0', k2: '#ffc8a6', k3: '#ffdc9c',
  s0: '#f8cbb0', s1: '#ecb8c4', s2: '#cdb6de',
  su1: '#fff2a6', su2: '#ff8a86', suo: '1', moo: '0', sto: '0',
  cl: '#fff3ea', cl2: '#f59ab8', clo: '.85',
  fb: '#d39cc4', fw: '#fbd6e2', fbc: '#ff7a8e',
  bd: '#a988c4', bl: '#c3a6d6',
  tb: '#fff7ee', tw: '#6f86cf', ts: '#ff6f96', tf: '#c8bde0',
  rs: '#fff4b8', rc: '#fff4b8', rso: '.9', rco: '0',
  nb: '#8b8fd8', nh: '#c7b4e6', nw: '#dfe6ff', nc: '#e7f4ff', nm: '#ffe4ef', bko: '.55',
  bc: '#ff6a7e', rt: '#f2627a', rt2: '#fff4ee',
  hd: '#9a8fd0', hb: '#efe4f6', t1: '#ff6f82', t2: '#fff6dc', tro: '.95',
  rf: '#b98aa8', rf2: '#9c6f90', tk: '#79cfc4', tk2: '#57b2aa', tr: '#ff8f7c', tl: '#6a5a96', an: '#6a5a96',
  // signs: plate, letters, glow
  pk: '#ff7ab4', lk: '#fff7ea', pc: '#3fb4c6', lc: '#fff7ea', pa: '#ffb347', la: '#6b3a8e',
  pm: '#6d4fa8', lm: '#ffd36e', pb: '#ff8a5c', lb: '#fff7ea', bb: '#5d4d92', bt: '#fff1c4', bt2: '#ffd0e4',
  gk: 'none', gs: 'none', gc: 'none', ga: 'none', gm: 'none', gw: 'none', gt: 'none', fk: '1', rim: 'none',
}
const DARK: Record<string, string> = {
  k0: '#06051a', k1: '#120f3a', k2: '#35145a', k3: '#7c2470',
  s0: '#2c0f44', s1: '#110c2e', s2: '#06051a',
  su1: '#ff7ab4', su2: '#7c2470', suo: '0', moo: '1', sto: '1',
  cl: '#3a2c70', cl2: '#6a2a78', clo: '.4',
  fb: '#1c1640', fw: '#ffb45c', fbc: '#ff3b5c',
  bd: '#0e0b26', bl: '#ffd27a',
  tb: '#2a2558', tw: '#ffe3a2', ts: '#ff3fa4', tf: '#3c3672',
  rs: '#ff7ab4', rc: '#ffb45c', rso: '0', rco: '.7',
  nb: '#1c1846', nh: '#241f56', nw: '#ffc46b', nc: '#46f0e0', nm: '#ff5fc0', bko: '.05',
  bc: '#ff3b5c', rt: '#3a3170', rt2: '#2a2458',
  hd: '#0f0c26', hb: '#2d2860', t1: '#ff3b5c', t2: '#fff0c4', tro: '1',
  rf: '#0c0a22', rf2: '#141034', tk: '#16123a', tk2: '#1e1848', tr: '#241c52', tl: '#0c0a22', an: '#2a2458',
  pk: '#16102c', lk: '#ff4fb4', pc: '#0f1430', lc: '#46f0e0', pa: '#1a1226', la: '#ffbd4a',
  pm: '#140f2c', lm: '#ff8ad8', pb: '#1a1226', lb: '#ffbd4a', bb: '#120e28', bt: '#46f0e0', bt2: '#ff4fb4',
  gk: 'drop-shadow(0 0 3px #ff3fa4) drop-shadow(0 0 14px #ff3fa4aa)',
  gs: 'drop-shadow(0 0 2px #ff3fa4) drop-shadow(0 0 7px #ff3fa455)',
  gc: 'drop-shadow(0 0 3px #1ff0dc) drop-shadow(0 0 14px #1ff0dcaa)',
  ga: 'drop-shadow(0 0 3px #ffa62a) drop-shadow(0 0 14px #ffa62aaa)',
  gm: 'drop-shadow(0 0 3px #ff6ad0) drop-shadow(0 0 12px #ff6ad099)',
  gw: 'drop-shadow(0 0 5px #ffb14e88)',
  gt: 'drop-shadow(0 0 3px #ff3b5c) drop-shadow(0 0 9px #ff3b5c88)',
  fk: '.12', rim: 'drop-shadow(0 0 1.5px #ff4fb488)',
}

// ------------------------------------------------------------------ sky
function buildSky(): string {
  const out: string[] = []
  // stars (dark only): three sparse rows
  const st = box('st')
  for (let k = 0; k < 3; k++) {
    let s = ''
    const n = 200
    for (let c = 0; c < n; c++) {
      const h = hash(c, k, 41)
      s += h < 0.05 ? '·' : h < 0.062 ? '+' : ' '
    }
    st.at(0, 22 + k * 64 + hash(k, 1, 4) * 20, s.replace(/\s+$/, ''), `animation:tw ${f1(3 + k * 1.3)}s ease-in-out ${f1(-k)}s infinite alternate`)
  }
  add('.st{font-size:12px;fill:#f6e9ff;opacity:var(--sto)}@keyframes tw{from{opacity:1}to{opacity:.35}}')
  out.push(st.html())

  // moon (dark only)
  const mo = box('mo')
  mo.at(1015, 112, '●', '')
  add('.mo{font-size:64px;fill:#ffeeda;opacity:var(--moo);filter:drop-shadow(0 0 10px #ffd9f0aa) drop-shadow(0 0 40px #ff9ad566)}')
  out.push(mo.html())

  // retro striped sun (light only), rows clipped at the far shore
  const su = box('su')
  const cx = 800
  const cy = 286
  const r = 142
  const fs = 16
  const cw = fs * 0.602
  const rows: { y: number; g: string }[] = []
  const lower = ['█', '█', '▀', '█', '▀', '▀', '▀', '▀', '▀', '▀']
  for (let y = cy - r + 6; y < HZ; y += fs) {
    const yc = y + fs * 0.25
    const d = yc - cy
    if (Math.abs(d) >= r) continue
    const hc = Math.sqrt(r * r - d * d)
    const n = Math.max(1, Math.round((2 * hc) / cw))
    const k = Math.floor((d + 4) / fs)
    const g = k < 0 ? '█' : lower[Math.min(k, lower.length - 1)]
    rows.push({ y, g })
    const p = Math.round(clamp((y - (cy - r)) / (2 * r), 0, 1) * 100)
    su.at(cx - (n * cw) / 2, y + fs * 0.77, g.repeat(n), `fill:color-mix(in srgb,var(--su2) ${p}%,var(--su1))`)
  }
  add(`.su{font-size:${fs}px;opacity:var(--suo);filter:drop-shadow(0 0 24px #fff1b0aa)}`)
  out.push(su.html())

  // streak clouds: long thin bands, the city-pop sunset staple
  const cl = box('cl')
  const CL = [
    { x: 300, y: 96, s: '▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄', c: 'cl', d: 70 },
    { x: 380, y: 112, s: '▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀', c: 'cl2', d: 90 },
    { x: 940, y: 176, s: '▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄', c: 'cl', d: 80 },
    { x: 1010, y: 192, s: '▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀', c: 'cl2', d: 110 },
    { x: 560, y: 232, s: '▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄', c: 'cl', d: 60 },
  ]
  CL.forEach((k, i) =>
    cl.at(k.x, k.y, k.s, `fill:var(--${k.c});animation:drift ${k.d}s ease-in-out ${-i * 9}s infinite alternate`),
  )
  add('.cl{font-size:14px;opacity:var(--clo)}@keyframes drift{from{translate:-40px 0}to{translate:40px 0}}')
  out.push(cl.html())
  return out.join('')
}

// ------------------------------------------------------------------ far skyline
function buildFar(): string {
  const g = grid('f', 11)
  let x = 320
  let i = 0
  while (x < 1290) {
    const w = 18 + Math.floor(hash(i, 1, 7) * 46)
    const dist = clamp((Math.abs(x + w / 2 - 800) - 110) / 330, 0, 1)
    const hgt = 34 + dist * dist * 150 + hash(i, 2, 7) * (22 + dist * 50)
    const c0 = g.col(x)
    const c1 = g.col(x + w) - 1
    const r0 = g.row(HZ - hgt)
    const r1 = g.row(HZ + 2)
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        g.put('fb', c, r, r === r0 ? '▄' : '█')
        if (r > r0 + 1 && r < r1 - 1 && (c - c0) % 2 === 1 && c < c1 && r % 2 === 0 && hash(c, r, 9) < 0.4)
          g.put('fw', c, r, '▪')
      }
    if (hgt > 120 && hash(i, 3, 7) < 0.7) {
      const cc = Math.round((c0 + c1) / 2)
      g.put('fb', cc, r0 - 1, '│')
      g.put('fb', cc, r0 - 2, '│')
      g.put('fbc', cc, r0 - 3, '▪')
    }
    x += w + Math.floor(hash(i, 4, 7) * 8)
    i++
  }
  return (
    g.emit('fb') +
    g.emit('fw', (r, k) => (k % 3 === 1 ? `animation:tw ${f1(4 + (k % 4))}s ease-in-out ${-k}s infinite alternate` : '')) +
    g.emit('fbc', (r, k) => `animation:bk ${f1(2.2 + k * 0.5)}s steps(1,end) ${f1(-k * 0.6)}s infinite`)
  )
}

// ------------------------------------------------------------------ water
function buildReflections(): string {
  // sun glitter (light) and city light streaks (dark), under the far shore
  const rs = box('rs')
  const rc = box('rc')
  for (let k = 0; k < 6; k++) {
    const y = HZ + 12 + k * 13 + k * k * 1.6
    const half = 120 - k * 13
    const n = Math.round((2 * half) / 6.02)
    let s = ''
    for (let c = 0; c < n; c++) s += hash(c, k, 51) < 0.55 - k * 0.04 ? '━' : ' '
    rs.at(800 - half, y, s, `animation:shim ${f1(3 + k * 0.4)}s ease-in-out ${f1(-k * 0.7)}s infinite alternate`)
    let t = ''
    const m = 118
    for (let c = 0; c < m; c++) {
      const h = hash(c, k, 52)
      t += h < 0.11 - k * 0.012 ? '━' : h < 0.15 - k * 0.015 ? '─' : ' '
    }
    rc.at(445, y, t, `fill:var(--${['nw', 'nm', 'nc', 'nw', 'nm', 'nw', 'nc'][k]});animation:shim ${f1(2.6 + k * 0.5)}s ease-in-out ${f1(-k * 0.9)}s infinite alternate`)
  }
  add('.rs{font-size:10px;fill:var(--rs);opacity:var(--rso)}.rc{font-size:10px;opacity:var(--rco)}')
  add('@keyframes shim{from{translate:-5px 0;opacity:1}to{translate:5px 0;opacity:.55}}')
  return rs.html() + rc.html()
}

// ------------------------------------------------------------------ bridge + train
const DECK = 370
function buildBridge(): string {
  const b = box('bd')
  const fs = 12
  const cw = fs * 0.602
  const n = Math.ceil(W / cw)
  b.at(0, DECK + fs * 0.77, '█'.repeat(n), '')
  // arches and piers every 16 columns
  const P = 16
  let a = ''
  let p = ''
  for (let c = 0; c < n; c++) {
    const m = c % P
    a += m === 0 ? '█' : m === 1 ? '▙' : m === P - 1 ? '▟' : m === 2 ? '▖' : m === P - 2 ? '▗' : ' '
    p += m === 0 ? '█' : ' '
  }
  b.at(0, DECK + fs + fs * 0.77, a, '')
  b.at(0, DECK + 2 * fs + fs * 0.77, p, '')
  b.at(0, DECK + 3 * fs + fs * 0.77, p, '')
  // railing lamps
  let l = ''
  for (let c = 0; c < n; c++) l += c % 6 === 3 ? '▪' : ' '
  b.at(0, DECK - 2 + fs * 0.2, l, 'fill:var(--bl);filter:var(--gw)')
  add(`.bd{font-size:${fs}px;fill:var(--bd)}`)
  return b.html()
}

function buildTrain(): string {
  const t = box('tr')
  const fs = 14
  const cars = 5
  const L = 18
  let roof = ''
  let body = ''
  let win = ''
  let stripe = ''
  for (let k = 0; k < cars; k++) {
    roof += '▗' + '▄'.repeat(L - 2) + '▖' + ' '
    body += '█'.repeat(L) + ' '
    win += ' ' + Array.from({ length: L - 2 }, (_, j) => (j % 3 === 2 ? ' ' : '▀')).join('') + '  '
    stripe += '▄'.repeat(L) + ' '
  }
  roof = roof.slice(0, -2) + '▖'
  body = body.slice(0, -2) + '▌'
  const y = DECK - fs * 0.25
  t.at(0, y - fs, roof, 'fill:var(--tf)')
  t.at(0, y, body, 'fill:var(--tb)')
  t.at(0, y, win, 'fill:var(--tw);filter:var(--gw)')
  t.at(0, y, stripe, 'fill:var(--ts);filter:var(--gs)')
  const len = cars * (L + 1) * fs * 0.602
  add(`.tr{font-size:${fs}px;animation:train 26s linear -9s infinite}`)
  add(`@keyframes train{0%{translate:${f1(-len - 40)}px 0}72%,100%{translate:${W + 40}px 0}}`)
  return t.html()
}

// ------------------------------------------------------------------ radio tower
// a lattice mast standing on a back tower in the left cluster
function buildRadioTower(): string {
  const b = box('rt')
  const fs = 10
  const cw = fs * 0.602
  const cx = 342
  const top = 18
  const base = 140
  const rows = Math.round((base - top) / fs)
  for (let i = 0; i < rows; i++) {
    const hw = Math.round(1 + (i / (rows - 1)) * 4)
    let s = ''
    if (i < 3) s = '│'
    else {
      s = '╱'
      for (let k = 0; k < 2 * hw - 1; k++) s += i % 4 === 0 ? '─' : '╳'
      s += '╲'
    }
    const n = [...s].length
    const band = Math.floor(i / 3) % 2 ? 'rt2' : 'rt'
    b.at(cx - (n * cw) / 2, top + i * fs + fs * 0.77, s, `fill:var(--${band})`)
  }
  b.at(cx - cw / 2, top - 2, '▪', 'fill:var(--bc);filter:var(--gt);animation:bk 1.8s steps(1,end) infinite')
  b.at(cx - (7 * cw) / 2, top + 7 * fs + fs * 0.77, '▪     ▪', 'fill:var(--bc);filter:var(--gt);animation:bk 1.8s steps(1,end) -.9s infinite')
  add(`.rt{font-size:${fs}px}`)
  return b.html()
}

// ------------------------------------------------------------------ near towers
type Tower = { x0: number; x1: number; top: number; back?: boolean; side: 'L' | 'R'; win: 'grid' | 'ribbon' | 'pair'; crown?: 'step' | 'ant' | 'spire' | 'flat' }
const TOWERS: Tower[] = [
  // left cluster, back row
  { x0: 100, x1: 250, top: 96, back: true, side: 'R', win: 'pair', crown: 'step' },
  { x0: 300, x1: 386, top: 140, back: true, side: 'R', win: 'grid', crown: 'flat' },
  { x0: 396, x1: 474, top: 286, back: true, side: 'R', win: 'pair', crown: 'ant' },
  // left cluster, front row
  { x0: 0, x1: 150, top: 178, side: 'R', win: 'ribbon', crown: 'ant' },
  { x0: 176, x1: 318, top: 238, side: 'R', win: 'grid', crown: 'step' },
  { x0: 318, x1: 438, top: 330, side: 'R', win: 'ribbon', crown: 'flat' },
  { x0: 236, x1: 470, top: 566, side: 'R', win: 'pair' },
  // right cluster, back row
  { x0: 1128, x1: 1208, top: 270, back: true, side: 'L', win: 'pair', crown: 'ant' },
  { x0: 1300, x1: 1392, top: 64, back: true, side: 'L', win: 'ribbon', crown: 'spire' },
  { x0: 1470, x1: 1600, top: 118, back: true, side: 'L', win: 'grid', crown: 'step' },
  // right cluster, front row
  { x0: 1166, x1: 1286, top: 176, side: 'L', win: 'grid', crown: 'ant' },
  { x0: 1392, x1: 1506, top: 246, side: 'L', win: 'ribbon', crown: 'flat' },
  { x0: 1268, x1: 1398, top: 390, side: 'L', win: 'pair', crown: 'step' },
  { x0: 1500, x1: 1600, top: 306, side: 'L', win: 'grid' },
  { x0: 1130, x1: 1352, top: 576, side: 'L', win: 'ribbon' },
]

function buildNear(): string {
  const g = grid('n', 18)
  const clearWin = (c: number, r: number) => {
    g.put('nw', c, r, ' ')
    g.put('nk', c, r, ' ')
  }
  TOWERS.forEach((t, ti) => {
    const c0 = g.col(t.x0)
    const c1 = g.col(t.x1) - 1
    const r0 = g.row(t.top)
    const face = t.back ? '▓' : '█'
    const sideG = t.back ? '▒' : '▓'
    const sc = t.side === 'R' ? c1 : c0
    for (let r = r0; r < g.rows; r++)
      for (let c = c0; c <= c1; c++) {
        g.put('nb', c, r, r === r0 ? '▄' : c === sc ? sideG : face)
        clearWin(c, r)
        // a gloss streak down glass towers
        if (t.win === 'ribbon' && !t.back && c === c0 + 2 + (t.side === 'L' ? 1 : 0) && r > r0) g.put('nb', c, r, '▒')
      }
    // crowns
    const cm = Math.round((c0 + c1) / 2)
    if (t.crown === 'step')
      for (let k = 1; k <= 2; k++)
        for (let c = c0 + 2 * k; c <= c1 - 2 * k; c++) {
          g.put('nb', c, r0 - k + 1, '█')
          g.put('nb', c, r0 - k, '▄')
        }
    if (t.crown === 'ant') {
      g.put('nb', cm, r0 - 1, '│')
      g.put('nb', cm, r0 - 2, '│')
      g.put('bc', cm, r0 - 3, '▪')
    }
    if (t.crown === 'spire') {
      for (let k = 1; k <= 3; k++)
        for (let c = cm - (3 - k); c <= cm + (3 - k); c++) {
          g.put('nb', c, r0 - k + 1, '█')
          g.put('nb', c, r0 - k, '▄')
        }
      g.put('nb', cm, r0 - 4, '│')
      g.put('nb', cm, r0 - 5, '│')
      g.put('bc', cm, r0 - 6, '▪')
    }
    if (t.crown === 'flat') {
      g.put('nb', c0 + 1, r0 - 1, '▗')
      g.put('nb', c0 + 2, r0 - 1, '▄')
      g.put('nb', c1 - 2, r0 - 1, '▟')
    }
    // windows
    for (let r = r0 + 1; r < g.rows; r++)
      for (let c = c0 + 1; c <= c1 - 1; c++) {
        if (c === sc || r % 2 === 0) continue
        const m = c - c0
        const isWin = t.win === 'grid' ? m % 2 === 0 : t.win === 'pair' ? m % 3 !== 0 : true
        if (!isWin) continue
        const chunk = t.win === 'ribbon' ? Math.floor(m / 3) : t.win === 'pair' ? Math.floor(m / 3) : m
        const h = hash(chunk * 31 + ti, r, 61)
        const pl = t.back ? 0.22 : 0.42
        if (h < 0.045) g.put('nk', c, r, '▀')
        else if (h < pl) g.put('nw', c, r, '▀')
      }
  })
  // fade the bottom of the clusters a little toward the haze
  const fade = (n: string) => (r: number) => {
    const p = Math.round(clamp((r * 18 - 560) / 6, 0, 55))
    return p ? `fill:color-mix(in srgb,var(--nh) ${p}%,var(--${n}))` : ''
  }
  const blinkFill = ['nw', 'nc', 'nm']
  return (
    g.emit('nb', fade('nb')) +
    g.emit('nw', () => 'filter:var(--gw)') +
    g.emit(
      'nk',
      (r, i) =>
        `fill:var(--${blinkFill[i % 3]});animation:bk ${f1(3.2 + (i % 5) * 1.7)}s steps(1,end) ${f1(-i * 1.3)}s infinite`,
    ) +
    g.emit('bc', (r, i) => `filter:var(--gt);animation:bk ${f1(1.6 + (i % 3) * 0.4)}s steps(1,end) ${f1(-i * 0.5)}s infinite`)
  )
}

// ------------------------------------------------------------------ signs
type Sign = { x: number; y: number; fs: number; text: string; k: string; anim?: string }
const SIGNS: Sign[] = [
  { x: 452, y: 236, fs: 24, text: 'KARAOKE', k: 'k', anim: 'cyc' },
  { x: 1150, y: 196, fs: 26, text: 'HOTEL', k: 'c', anim: 'flk' },
  { x: 1488, y: 338, fs: 20, text: 'RECORDS', k: 'a' },
  { x: 1256, y: 418, fs: 15, text: 'BAR', k: 'm', anim: 'flk2' },
  { x: 290, y: 280, fs: 16, text: 'CAFE', k: 'b' },
  { x: 1296, y: 150, fs: 11, text: '╪╬╤╫', k: 'm' },
  { x: 92, y: 230, fs: 12, text: '┿╋╦', k: 'c' },
]
function buildSigns(): string {
  const out: string[] = []
  SIGNS.forEach((s, i) => {
    const b = box(`sg${i}`)
    const n = [...s.text].length
    const step = s.fs * 1.12
    const hgt = n * step + s.fs * 0.5
    const pf = s.fs * 1.7 // plate glyph size: one upright block per pf of height
    const pn = Math.ceil(hgt / pf)
    // plate: a vertical run of upright full blocks, centered on x
    b.at(s.x, s.y, '█'.repeat(pn), `font-size:${f1(pf)}px;fill:var(--p${s.k})`)
    // bracket arm to the wall
    b.at(s.x + (s.x < 800 ? -pf * 0.6 - s.fs * 0.9 : pf * 0.3), s.y + s.fs * 0.9, '━━', `font-size:${f1(s.fs * 0.8)}px;fill:var(--p${s.k})`)
    const anim =
      s.anim === 'cyc'
        ? ';animation:cyc 9s linear infinite'
        : s.anim === 'flk'
          ? ';animation:flk 7s steps(1,end) infinite'
          : s.anim === 'flk2'
            ? ';animation:flk 5.3s steps(1,end) -2s infinite'
            : ''
    b.at(s.x, s.y + s.fs * 0.3, s.text, `letter-spacing:${f1(step - s.fs)}px;fill:var(--l${s.k});filter:var(--g${s.k === 'b' ? 'a' : s.k === 'm' ? 'm' : s.k})${anim}`)
    add(`.sg${i}{font-size:${s.fs}px;font-weight:700}.sg${i}>:nth-child(odd){writing-mode:vertical-rl;text-orientation:upright}`)
    out.push(b.html())
  })
  add('@keyframes flk{0%,100%{opacity:1}61%{opacity:var(--fk)}62%{opacity:1}64%{opacity:var(--fk)}66%{opacity:1}83%{opacity:var(--fk)}84%{opacity:1}}')
  add('@media (prefers-color-scheme:dark){@keyframes cyc{0%,30%{fill:#ff4fb4}36%,63%{fill:#46f0e0}69%,94%{fill:#ffbd4a}100%{fill:#ff4fb4}}}')
  return out.join('')
}

// rooftop billboard on the right cluster that swaps between two messages
function buildBillboard(): string {
  const b = box('bb')
  const fs = 18
  const cw = fs * 0.602
  const x = 1392
  const y = 172
  const n = 11
  b.at(x, y + fs * 0.77, '▄'.repeat(n), 'fill:var(--bb)')
  b.at(x, y + fs + fs * 0.77, '█'.repeat(n), 'fill:var(--bb)')
  b.at(x, y + 2 * fs + fs * 0.77, '▀'.repeat(n), 'fill:var(--bb)')
  b.at(x + cw, y + 2 * fs + fs * 0.77 + fs * 0.9, ' ║  ║  ║ ', 'fill:var(--bb)')
  b.at(x + cw * 0.5, y + fs * 1.62, 'FM 81.5', 'font-size:20px;fill:var(--bt);filter:var(--gc);animation:swapA 10s steps(1,end) infinite')
  b.at(x + cw * 0.5, y + fs * 1.62, 'NIGHTLINE', 'font-size:17px;fill:var(--bt2);filter:var(--gk);animation:swapB 10s steps(1,end) infinite')
  add('.bb{font-size:18px;font-weight:700}')
  add('@keyframes swapA{0%{opacity:1}50%{opacity:0}}@keyframes swapB{0%{opacity:0}50%{opacity:1}}')
  return b.html()
}

// ------------------------------------------------------------------ expressways
// a straight elevated ramp: deck, barrier and two lanes of streaming light
function ramp(cls: string, x: number, y: number, len: number, ang: number, flip: boolean, pillars: number[]): string {
  const b = box(cls)
  const fs = 18
  const cw = fs * 0.602
  const n = Math.ceil(len / cw)
  const a = ang / DEG
  const nx = -Math.sin(a)
  const ny = Math.cos(a)
  const at = (off: number, s: string, decl: string, f = fs) =>
    b.at(x + nx * off, y + ny * off, s, `font-size:${f}px;${decl}`, ang)
  for (const p of pillars) {
    const px = x + Math.cos(a) * p
    const py = y + Math.sin(a) * p + fs * 1.2
    b.at(px, py, '█'.repeat(Math.ceil((H - py) / 15) + 6), 'font-size:15px;fill:var(--hd);writing-mode:vertical-rl;opacity:.9')
  }
  at(-fs * 0.5, '▄'.repeat(n), 'fill:var(--hb)')
  at(fs * 0.5, '█'.repeat(n), 'fill:var(--hd)')
  at(fs * 1.5, '▀'.repeat(n), 'fill:var(--hd)')
  // lanes: dash trains moving one pattern period per cycle
  const lane = (off: number, color: string, glow: string, dir: number, per: number, seed: number, dur: number) => {
    const fsl = 9
    const cwl = fsl * 0.602
    const pattern = Array.from({ length: per }, (_, i) => (hash(i, seed, 71) < 0.45 ? '━' : ' ')).join('')
    const reps = Math.ceil(len / (per * cwl)) + 2
    const s = pattern.repeat(reps)
    const shift = per * cwl
    const start = dir > 0 ? -shift : 0
    const sx = x + Math.cos(a) * start + nx * off
    const sy = y + Math.sin(a) * start + ny * off
    const dx = Math.cos(a) * shift * dir
    const dy = Math.sin(a) * shift * dir
    b.at(sx, sy, s, `font-size:${fsl}px;fill:var(--${color});filter:var(--${glow});opacity:var(--tro);--dx:${f1(dx)}px;--dy:${f1(dy)}px;animation:lane ${dur}s linear infinite`, ang)
  }
  // clip the visible end square to the deck so the streaming lanes never
  // overshoot it; the other end runs off the canvas
  const ux = Math.cos(a)
  const uy = Math.sin(a)
  const ex = flip ? x : x + ux * len
  const ey = flip ? y : y + uy * len
  const back = flip ? -1 : 1
  const pts = [
    [ex + nx * 300, ey + ny * 300],
    [ex - nx * 300, ey - ny * 300],
    [ex - nx * 300 - ux * 3000 * back, ey - ny * 300 - uy * 3000 * back],
    [ex + nx * 300 - ux * 3000 * back, ey + ny * 300 - uy * 3000 * back],
  ]
  add(`.${cls}{clip-path:polygon(${pts.map(([px, py]) => `${f1(px)}px ${f1(py)}px`).join(',')}) view-box}`)
  lane(fs * 0.62, flip ? 't2' : 't1', flip ? 'gw' : 'gt', flip ? -1 : 1, 40, 1, 2.2)
  lane(fs * 1.12, flip ? 't1' : 't2', flip ? 'gt' : 'gw', flip ? 1 : -1, 46, 2, 2.6)
  return b.html()
}

// ------------------------------------------------------------------ our rooftop
function buildRooftop(): string {
  const out: string[] = []
  // antenna: a mast with fishbone crossbars and a beacon
  const an = box('an')
  const mx = 1262
  an.at(mx, 540, '█'.repeat(92), 'writing-mode:vertical-rl;font-size:6px')
  ;[['━━━━━━━━━━━', 580], ['━━━━━━━━━', 616], ['━━━━━━━', 652], ['━━━━━', 688]].forEach(([s, y]) => {
    const n = (s as string).length
    an.at(mx - (n * 16 * 0.602) / 2, y as number, s as string, 'font-size:16px')
  })
  an.at(mx - 4, 536, '▪', 'font-size:14px;fill:var(--bc);filter:var(--gt);animation:bk 2.4s steps(1,end) infinite')
  add('.an{fill:var(--an);filter:var(--rim)}')
  out.push(an.html())

  // water tank on stilts
  const fs = 18
  const cw = fs * 0.602
  const x = 1380
  const y = 590
  const tk = box('tk')
  const ART: [string, string][] = [
    ['       ▄▄       ', 'tr'],
    ['     ▄████▄     ', 'tr'],
    ['   ▄████████▄   ', 'tr'],
    [' ▄████████████▄ ', 'tr'],
    [' ▀▀▀▀▀▀▀▀▀▀▀▀▀▀ ', 'tl'],
    ['  █▓██▓██▓██▓█  ', 'tk'],
    ['  ▀▀▀▀▀▀▀▀▀▀▀▀  ', 'tl'],
    ['  █▓██▓██▓██▓█  ', 'tk'],
    ['  █▓██▓██▓██▓█  ', 'tk2'],
    ['  ▀▀▀▀▀▀▀▀▀▀▀▀  ', 'tl'],
    ['  █▓██▓██▓██▓█  ', 'tk2'],
    ['  ▀▀▀▀▀▀▀▀▀▀▀▀  ', 'tl'],
    ['   █╲  ██  ╱█   ', 'tl'],
    ['   █ ╲ ██ ╱ █   ', 'tl'],
    ['   █  ╳██╳  █   ', 'tl'],
  ]
  ART.forEach(([s, c], i) => {
    const t = s.replace(/\s+$/, '')
    const lead = t.length - t.trimStart().length
    tk.at(x + lead * cw, y + i * fs + fs * 0.77, t.trimStart(), `fill:var(--${c})`)
  })
  add(`.tk{font-size:${fs}px;filter:var(--rim)}`)
  out.push(tk.html())

  // parapet along the bottom right edge
  const pp = box('pp')
  const pf = 20
  const pcw = pf * 0.602
  const px = 1150
  const pn = Math.ceil((W - px) / pcw) + 1
  pp.at(px, 856 + pf * 0.77, '▄'.repeat(pn), 'fill:var(--rf2)')
  pp.at(px, 856 + pf + pf * 0.77, '█'.repeat(pn), 'fill:var(--rf)')
  pp.at(px, 856 + 2 * pf + pf * 0.77, '█'.repeat(pn), 'fill:var(--rf)')
  add(`.pp{font-size:${pf}px;filter:var(--rim)}`)
  out.push(pp.html())
  return out.join('')
}

// ------------------------------------------------------------------ build
export function cityPopSvg(): string {
  css = []
  const sky = buildSky()
  const far = buildFar()
  const refl = buildReflections()
  const bridge = buildBridge()
  const train = buildTrain()
  const radio = buildRadioTower()
  const near = buildNear()
  const signs = buildSigns()
  const bill = buildBillboard()
  const rampL = ramp('rl', -30, 868, 560, -27, false, [200, 400])
  const rampR = ramp('rr', 1138, 598, 560, 21, true, [90])
  const roof = buildRooftop()

  add('@keyframes bk{0%,100%{opacity:1}46%{opacity:var(--bko)}78%{opacity:1}}')
  add('@keyframes lane{from{translate:0 0}to{translate:var(--dx) var(--dy)}}')
  add('#sky-grad>:nth-child(1){stop-color:var(--k0)}#sky-grad>:nth-child(2){stop-color:var(--k1)}#sky-grad>:nth-child(3){stop-color:var(--k2)}#sky-grad>:nth-child(4){stop-color:var(--k3)}')
  add('#sea-grad>:nth-child(1){stop-color:var(--s0)}#sea-grad>:nth-child(2){stop-color:var(--s1)}#sea-grad>:nth-child(3){stop-color:var(--s2)}')
  add(`.sky{width:${W}px;height:${H}px;fill:url(#sky-grad)}.sea{y:${HZ}px;width:${W}px;height:${H - HZ}px;fill:url(#sea-grad)}`)

  const defs =
    '<linearGradient id="sky-grad" x2="0" y2="1"><stop/><stop offset=".2"/><stop offset=".34"/><stop offset=".445"/></linearGradient>' +
    '<linearGradient id="sea-grad" x2="0" y2="1"><stop/><stop offset=".3"/><stop offset="1"/></linearGradient>'

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}'
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const body = [
    `<defs>${defs}</defs>`,
    '<rect class="sky"/>',
    sky,
    far,
    '<rect class="sea"/>',
    refl,
    bridge,
    train,
    radio,
    near,
    signs,
    bill,
    rampL,
    rampR,
    roof,
  ]
  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${head}${css.join('')}${reduce}</style>${body.join('')}</svg>`
  // the host reads "/*" or "*/" as comment markers and brackets in text as
  // nesting: neither may reach the markup
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/ ').replace(/\*\//g, ' /')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
