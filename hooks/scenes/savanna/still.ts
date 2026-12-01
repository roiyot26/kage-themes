// @ts-nocheck
// savanna.ts - "Savanna": open grassland under a flat-topped acacia, as one
// CSS-animated glyph SVG. Dependency-free, deterministic: savannaSvg() always
// returns the same string.
//
// Composition (1600x900, horizon at y 306):
//  - sky band on top: the sun high on the right in light mode, a huge orange
//    moon rising behind the near acacia in dark mode (one glyph disc, moved
//    and recolored by CSS variables), stars at dusk, circling birds
//  - on the horizon: a hazy line of bushes and far trees, a rock kopje behind
//    the left acacia, and a herd of giraffes and antelope walking across
//  - two acacias frame the margins: a midground one on the left, a big near
//    one on the right whose canopy crosses the moon
//  - the plain below is sparse stipple and the tall grass along the bottom
//    sways in a wave; both fade toward the chat column through a mask
// Light: blazing afternoon, gold grass, pale hot sky, heat shimmer.
// Dark: dusk into night, violet sky, black silhouettes, the moon's glow breathing.
//
// Host budget (same as forest.ts): every glyph row is one attribute-less
// <text> positioned and colored by a `parent>:nth-child(i)` rule; trunks and
// limbs are single rotated rows; no bracket characters or comment markers
// reach the markup after </style>.

const W = 1600
const H = 900
const HY = 306 // horizon
const GW = 0.602 // Menlo advance, em
const BA = 0.77 // block top above the baseline, em

// ------------------------------------------------------------------ utils
function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}
function vnoise(x: number, y: number, s = 0): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi, s)
  const b = hash(xi + 1, yi, s)
  const c = hash(xi, yi + 1, s)
  const d = hash(xi + 1, yi + 1, s)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
const f1 = (v: number) => {
  const s = String(Math.round(v * 10) / 10)
  return s === '-0' ? '0' : s
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const pick = (arr: string, h: number) => {
  const a = [...arr]
  return a[Math.floor(h * a.length) % a.length]
}

// ------------------------------------------------------------------ palette
// sk1..sk4 sky top to horizon, gd1/gd2 ground far/near, or/oc orb + maria,
// og orb glow, st stars, bd birds, hz horizon haze line, kr/ks kopje lit/shade,
// hd herd, cn/cs canopy top/underside, tk wood, gp plain stipple,
// gs/gh tall grass stems/heads, sh heat shimmer.
const LIGHT: Record<string, string> = {
  sk1: '#c9d9dc', sk2: '#e3e6da', sk3: '#f6efd8', sk4: '#fdf6e2',
  gd1: '#f1e4bd', gd2: '#ead39a',
  or: '#fffdf3', oc: '#fffdf3', og: '#fff4c4', oga: '.95', ogs: 'rgba(255,236,170,.9)',
  st: '#fff', sto: '0', bd: '#6b5a48',
  hz: '#cbb68a', kr: '#c7ad8a', ks: '#a88e70', hd: '#8d6f4c',
  cn: '#7b7a3c', cs: '#5b5a2c', tk: '#5e4934',
  gp: '#c29f55', gs: '#b48a3a', gh: '#d2aa52',
  sh: '#fffaf0', sho: '1',
  ot: 'translate(1506px,66px) scale(.36)',
}
const DARK: Record<string, string> = {
  sk1: '#120a26', sk2: '#2b1645', sk3: '#5e2a55', sk4: '#b4584c',
  gd1: '#1c1022', gd2: '#0f0a15',
  or: '#f3923e', oc: '#d8732f', og: '#ff9a4a', oga: '.55', ogs: 'rgba(255,140,60,.55)',
  st: '#f4ecff', sto: '1', bd: '#0b0612',
  hz: '#22122a', kr: '#2c1731', ks: '#170c1d', hd: '#08040c',
  cn: '#0a0610', cs: '#07040b', tk: '#08050c',
  gp: '#33213d', gs: '#2a1a33', gh: '#5a3443',
  sh: 'transparent', sho: '0',
  ot: 'translate(1222px,250px) scale(1.08)',
}

// ------------------------------------------------------------------ CSS sink
let css: string[] = []
const add = (s: string) => css.push(s)

type Cell = { ch: string; ro: string }
class Grid {
  cols: number
  rows: number
  g: (Cell | null)[][]
  constructor(cols: number, rows: number) {
    this.cols = cols
    this.rows = rows
    this.g = Array.from({ length: rows }, () => Array(cols).fill(null))
  }
  put(c: number, r: number, ch: string, ro: string) {
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows || ch === ' ') return
    this.g[r][c] = { ch, ro }
  }
  get(c: number, r: number) {
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return null
    return this.g[r][c]
  }
}

// Emit a grid as layered rows, one <text> per (row, color role), inside
// <g class=cls>. The grid's origin is x0,y0 (top of row 0); cells are
// fs*GW wide and lh tall. c0..c1 limits the columns (for chunked groups).
function emit(
  cls: string,
  g: Grid,
  o: { x0: number; y0: number; fs: number; lh: number; c0?: number; c1?: number },
  extra: (ro: string, r: number) => string = () => '',
): string {
  const cw = o.fs * GW
  const c0 = o.c0 ?? 0
  const c1 = o.c1 ?? g.cols - 1
  const kids: string[] = []
  for (let r = 0; r < g.rows; r++) {
    const roles = new Map<string, number[]>()
    for (let c = c0; c <= c1; c++) {
      const cell = g.g[r][c]
      if (!cell) continue
      if (!roles.has(cell.ro)) roles.set(cell.ro, [])
      roles.get(cell.ro)!.push(c)
    }
    for (const [ro, cols] of roles) {
      const a = cols[0]
      const b = cols[cols.length - 1]
      let s = ''
      for (let c = a; c <= b; c++) s += g.g[r][c] && g.g[r][c]!.ro === ro ? g.g[r][c]!.ch : ' '
      kids.push(`<text>${esc(s)}</text>`)
      const x = o.x0 + a * cw
      const y = o.y0 + r * o.lh + BA * o.fs
      const ex = extra(ro, r)
      add(`.${cls}>:nth-child(${kids.length}){transform:translate(${f1(x)}px,${f1(y)}px);fill:var(--${ro})${ex ? ';' + ex : ''}}`)
    }
  }
  add(`.${cls}{font-size:${o.fs}px}`)
  return `<g class="${cls}">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ sky
function buildStars(): string {
  const kids: string[] = []
  const fs = 11
  const cw = fs * GW
  const cols = Math.ceil(W / cw)
  for (let r = 0; r < 7; r++) {
    let s = ''
    for (let c = 0; c < cols; c++) {
      const h = hash(c, r, 11)
      // fewer stars low in the sky, where the dusk glow is
      s += h < 0.03 - r * 0.0032 ? pick('..·+·.*', hash(c, r, 12)) : ' '
    }
    const a = s.length - s.trimStart().length
    kids.push(`<text>${esc(s.trim())}</text>`)
    const y = 18 + r * 34 + hash(r, 1, 13) * 12
    add(`.st>:nth-child(${r + 1}){transform:translate(${f1(a * cw + hash(r, 2, 13) * 8)}px,${f1(y)}px);animation:tw ${f1(2.6 + r * 0.7)}s ease-in-out ${f1(-r * 1.3)}s infinite alternate}`)
  }
  add(`.st{font-size:${fs}px;fill:var(--st);opacity:var(--sto)}`)
  add('@keyframes tw{from{opacity:.35}to{opacity:1}}')
  return `<g class="st">${kids.join('')}</g>`
}

// The orb: a glyph disc centered on 0,0, with a radial glow behind it.
// Light moves it up and right and shrinks it into the sun; dark keeps it
// big and low, half sunk behind the horizon, behind the near acacia.
function buildOrb(): string {
  const fs = 14
  const cw = fs * GW
  const lh = fs * 0.96
  const R = 124
  const nr = Math.ceil((2 * R) / lh)
  const nc = Math.ceil((2 * R) / cw)
  const g = new Grid(nc, nr)
  const mar = new Grid(nc, nr)
  const x0 = -(nc * cw) / 2
  const y0 = -(nr * lh) / 2
  for (let r = 0; r < nr; r++) {
    for (let c = 0; c < nc; c++) {
      const x = x0 + (c + 0.5) * cw
      const yu = y0 + r * lh + lh * 0.25
      const yl = y0 + r * lh + lh * 0.75
      const u = x * x + yu * yu <= R * R
      const l = x * x + yl * yl <= R * R
      if (u && l) g.put(c, r, '█', 'or')
      else if (u) g.put(c, r, '▀', 'or')
      else if (l) g.put(c, r, '▄', 'or')
      // maria: soft blotches of shade on full cells
      if (u && l) {
        const n = vnoise(x / 46 + 3, (yu + 12) / 40, 5)
        const rim = Math.hypot(x, yu) / R
        if (n > 0.62 && rim < 0.9) mar.put(c, r, n > 0.72 ? '▒' : '░', 'oc')
      }
    }
  }
  const disc = emit('ob', g, { x0, y0, fs, lh })
  const maria = emit('om', mar, { x0, y0, fs, lh })
  add('.ob{filter:drop-shadow(0 0 10px var(--ogs))}')
  add(`.og{x:${-R * 2.6}px;y:${-R * 2.6}px;width:${R * 5.2}px;height:${R * 5.2}px;fill:url(#orb-glow);transform-origin:0 0;animation:br 8s ease-in-out infinite alternate}`)
  add('@keyframes br{from{opacity:.7;scale:.92}to{opacity:1;scale:1.05}}')
  add('#orb-glow>:nth-child(1){stop-color:var(--og);stop-opacity:var(--oga)}#orb-glow>:nth-child(2){stop-color:var(--og);stop-opacity:calc(var(--oga)*.36)}#orb-glow>:nth-child(3){stop-color:var(--og);stop-opacity:0}')
  add('.orb{transform:var(--ot)}')
  return `<g class="orb"><rect class="og"/>${disc}${maria}</g>`
}

// Birds: a few soaring in slow ellipses, and a loose flock gliding across.
function buildBirds(): string {
  const circ = [
    { x: 640, y: 92, rx: 46, ry: 16, t: 19, d: -3, fs: 15 },
    { x: 700, y: 128, rx: 34, ry: 12, t: 15, d: -11, fs: 11 },
    { x: 1000, y: 58, rx: 58, ry: 18, t: 23, d: -7, fs: 14 },
  ]
  const kids: string[] = []
  circ.forEach((b, i) => {
    kids.push('<g><text>~v~</text></g>')
    const n = i + 1
    add(`.bd>:nth-child(${n}){transform:translate(${b.x}px,${b.y}px);font-size:${b.fs}px;animation:bx${n} ${b.t / 2}s ease-in-out ${b.d}s infinite alternate}`)
    add(`.bd>:nth-child(${n})>text{animation:by${n} ${b.t / 2}s ease-in-out ${f1(b.d - b.t / 4)}s infinite alternate}`)
    add(`@keyframes bx${n}{from{translate:${-b.rx}px 0}to{translate:${b.rx}px 0}}@keyframes by${n}{from{translate:0 ${-b.ry}px}to{translate:0 ${b.ry}px}}`)
  })
  // the flock: two rows of tiny birds drifting right to left
  kids.push('<g><text>v    v   v</text><text>v   v</text></g>')
  const n = circ.length + 1
  add(`.bd>:nth-child(${n}){font-size:9px;animation:fk 80s linear -52s infinite}`)
  add(`.bd>:nth-child(${n})>:nth-child(1){transform:translate(0,150px)}.bd>:nth-child(${n})>:nth-child(2){transform:translate(22px,164px)}`)
  add('@keyframes fk{from{translate:1700px 0}to{translate:-200px -40px}}')
  add('.bd{fill:var(--bd)}')
  return `<g class="bd">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ horizon
// A hazy line of bushes and a few tiny far acacias standing on the horizon.
function buildHorizon(): string {
  const fs = 9
  const cw = fs * GW
  const lh = fs * 0.96
  const cols = Math.ceil(W / cw) + 1
  const g = new Grid(cols, 3)
  for (let c = 0; c < cols; c++) {
    const n = vnoise(c / 7, 0, 21)
    if (n > 0.55) g.put(c, 2, n > 0.72 ? '▄' : n > 0.63 ? '▃' : '▂', 'hz')
    else if (hash(c, 0, 22) < 0.25) g.put(c, 2, '▁', 'hz')
  }
  // tiny far acacias: a flat crown on a stick
  for (const x of [770, 1012, 1105, 560]) {
    const c = Math.round(x / cw)
    for (let k = -3; k <= 3; k++) g.put(c + k, 0, Math.abs(k) === 3 ? '▂' : '▄', 'hz')
    g.put(c, 1, '│', 'hz')
    g.put(c, 2, '▄', 'hz')
  }
  return emit('hz', g, { x0: 0, y0: HY - 3 * lh + 2, fs, lh })
}

// The kopje: a heap of rounded boulders, lit on the right. Tops use the
// eighth blocks so the outline stays round at this small size.
const EIGHTHS = ' ▁▂▃▄▅▆▇█'
function buildKopje(): string {
  const fs = 10
  const lh = fs * 0.96
  const cols = 44
  const rows = 8
  const g = new Grid(cols, rows)
  // boulders: center col, radius in cols, height in rows (above the base)
  const B = [
    { c: 6, rc: 6, h: 2.4 },
    { c: 14, rc: 7, h: 4.0 },
    { c: 20, rc: 7, h: 5.6 },
    { c: 27, rc: 6, h: 4.6 },
    { c: 32, rc: 6, h: 3.0 },
    { c: 39, rc: 5, h: 1.6 },
  ]
  // lit: the rim of every crown and a skin under the right-facing slopes
  const domeAt = (b: (typeof B)[0], c: number) => {
    const d = (c + 0.5 - b.c) / b.rc
    return Math.abs(d) >= 1 ? 0 : b.h * Math.pow(1 - d * d, 0.6)
  }
  const topAt = (c: number) => Math.max(...B.map((b) => domeAt(b, c)))
  for (let c = 0; c < cols; c++) {
    const top = topAt(c)
    if (top <= 0.1) continue
    const slope = topAt(c + 1) - topAt(c - 1)
    for (let k = 0; k < rows; k++) {
      const fill = top - k
      if (fill <= 0) break
      const r = rows - 1 - k
      const ch = fill >= 1 ? '█' : EIGHTHS[Math.max(1, Math.round(fill * 8))]
      const skin = slope < 0.1 ? 2.4 : slope < 0.5 ? 1.2 : 0
      const lit = k > 0 && (fill < 1.05 || fill < skin + 0.5)
      g.put(c, r, ch, lit ? 'kr' : 'ks')
    }
  }
  return emit('kp', g, { x0: 392, y0: HY - rows * lh + 1, fs, lh })
}

// The herd: giraffes and antelope, all in one small grid so each glyph row
// is one <text>. Legs come in two frames that alternate while the herd walks.
const GIRAFFE = [
  '          ▄  ',
  '         ▐██▄',
  '         █▌  ',
  '        ▐█   ',
  '        █▌   ',
  '       ▐█    ',
  '      ▄██    ',
  '  ▄▄▄████▌   ',
  ' ▐███████    ',
  '   ││   ││   ',
]
const GIR_LEGS = ['   ││   ││   ']
const GIR_LEGS2 = ['  ╱  ╲ ╱  ╲  ']
const CALF = [
  '      ▄ ',
  '     ▐█▄',
  '     █▌ ',
  '   ▄██  ',
  ' ▐████▌ ',
]
const CALF_LEGS = ['  ││ ││ ']
const CALF_LEGS2 = [' ╱ ╲╱ ╲ ']
const ANTELOPE = [
  '       ╲ ',
  '       █▄',
  '      ▐▌ ',
  ' ▄▄▄▄▄█  ',
  ' ▀▀▀▀▀▀  ',
  '  ││  ││ ',
]
const ANT_LEGS = ['  ││  ││ ']
const ANT_LEGS2 = [' ╱  ╲╱  ╲']

function buildHerd(): string {
  const fs = 9
  const cw = fs * GW
  const lh = fs * 0.96
  const rows = 11
  const cols = 112
  const body = new Grid(cols, rows)
  const la = new Grid(cols, rows)
  const lb = new Grid(cols, rows)
  // members: kind, col, leg phase; every hoof lands on row 10
  const M = [
    { k: 'a', c: 0, p: 0 },
    { k: 'a', c: 9, p: 1 },
    { k: 'g', c: 17, p: 1 },
    { k: 'c', c: 31, p: 0 },
    { k: 'g', c: 41, p: 0 },
    { k: 'a', c: 60, p: 1 },
    { k: 'a', c: 69, p: 0 },
    { k: 'g', c: 80, p: 1 },
    { k: 'a', c: 99, p: 1 },
  ]
  const stamp = (gr: Grid, art: string[], c0: number, r0: number) =>
    art.forEach((line, r) => [...line].forEach((ch, c) => gr.put(c0 + c, r0 + r, ch, 'hd')))
  const kinds: Record<string, { art: string[]; a: string[]; b: string[]; r0: number; lr: number }> = {
    g: { art: GIRAFFE, a: GIR_LEGS, b: GIR_LEGS2, r0: 0, lr: 10 },
    c: { art: CALF, a: CALF_LEGS, b: CALF_LEGS2, r0: 5, lr: 10 },
    a: { art: ANTELOPE, a: ANT_LEGS, b: ANT_LEGS2, r0: 4, lr: 10 },
  }
  for (const m of M) {
    const k = kinds[m.k]
    stamp(body, k.art, m.c, k.r0)
    stamp(m.p ? lb : la, k.a, m.c, k.lr)
    stamp(m.p ? la : lb, k.b, m.c, k.lr)
  }
  const o = { x0: 0, y0: HY - rows * lh + 2, fs, lh }
  const s = emit('hb', body, o) + emit('ha', la, o) + emit('hl', lb, o)
  // walk: the herd crosses left to right and loops, offscreen at both ends
  const T = 260
  const from = -cols * cw - 40
  const to = W + 40
  const still = 700 // herd's left edge in the still frame
  const d = -((still - from) / (to - from)) * T
  add(`.hd{animation:hw ${T}s linear ${f1(d)}s infinite}@keyframes hw{from{translate:${f1(from)}px 0}to{translate:${f1(to)}px 0}}`)
  add('.ha{animation:lg 1.8s steps(1,end) infinite}.hl{animation:lg 1.8s steps(1,end) -.9s infinite}')
  add('@keyframes lg{0%{opacity:1}50%{opacity:0}}')
  return `<g class="hd">${s}</g>`
}

// Heat shimmer: faint wavering strokes over the horizon, light mode only.
function buildShimmer(): string {
  const kids: string[] = []
  for (let r = 0; r < 4; r++) {
    let s = ''
    for (let c = 0; c < 300; c++) {
      const n = vnoise(c / 5, r * 3, 31)
      s += n > 0.58 ? (n > 0.7 ? '~' : '-') : ' '
    }
    kids.push(`<text>${esc(s)}</text>`)
    add(`.sm>:nth-child(${r + 1}){transform:translate(${-20 + r * 7}px,${HY - 14 + r * 7}px);animation:sm${r % 2} ${f1(3.2 + r * 0.9)}s ease-in-out ${f1(-r * 1.7)}s infinite alternate}`)
  }
  add('.sm{font-size:9px;fill:var(--sh);opacity:var(--sho)}')
  add('@keyframes sm0{from{translate:-6px 0;opacity:.15}to{translate:6px -1px;opacity:.8}}@keyframes sm1{from{translate:5px 1px;opacity:.7}to{translate:-5px 0;opacity:.1}}')
  return `<g class="sm">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ acacias
// A crown is a few flat pads: column offsets c, half-width hw, top row r,
// thickness h (rows, may be fractional). Union per column, then glyphs:
// eighth blocks on the bumpy top, a lacy shaded underside with gaps.
type Pad = { c: number; hw: number; r: number; h: number }
function crown(cols: number, rows: number, pads: Pad[], seed: number): Grid {
  const g = new Grid(cols, rows)
  for (let c = 0; c < cols; c++) {
    let top = Infinity
    let bot = -Infinity
    pads.forEach((p, i) => {
      const d = Math.abs(c + 0.5 - p.c) / (p.hw + (vnoise(c / 3, i * 5, seed) - 0.5) * 3)
      if (d >= 1) return
      const t = p.r + (1 - Math.sqrt(1 - Math.pow(d, 4))) * p.h * 0.7 + (vnoise(c / 2.2, i * 3 + 1, seed + 2) - 0.5) * 0.9
      const b = p.r + p.h - (1 - Math.sqrt(1 - d * d)) * p.h * 0.45 + (vnoise(c / 1.7, i * 3 + 2, seed + 3) - 0.5) * 1.5
      if (b - t < 0.3) return
      top = Math.min(top, t)
      bot = Math.max(bot, b)
    })
    if (top === Infinity) continue
    for (let r = Math.max(0, Math.floor(top)); r < rows && r < bot; r++) {
      const h = hash(c, r, seed + 1)
      const fillTop = r + 1 - top // how much of this cell the crown covers from below
      if (r === Math.floor(top) && fillTop < 1) {
        if (fillTop < 0.12) continue
        g.put(c, r, EIGHTHS[Math.max(1, Math.min(8, Math.round(fillTop * 8)))], 'cn')
        continue
      }
      if (r + 1 >= bot) {
        // underside: lacy, with gaps where the sky shows through
        if (h < 0.22) continue
        g.put(c, r, bot - r < 0.6 || h < 0.5 ? '▀' : '█', 'cs')
        continue
      }
      g.put(c, r, h < 0.07 ? '▓' : '█', 'cn')
    }
  }
  return g
}

// a straight limb as one rotated row of full blocks, from p to q
function limb(p: number[], q: number[], fs: number): { text: string; rule: string } {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1])
  const a = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI
  const n = Math.max(1, Math.round(L / (fs * GW)))
  return {
    text: `<text>${'█'.repeat(n)}</text>`,
    rule: `transform:translate(${f1(p[0])}px,${f1(p[1])}px) rotate(${f1(a)}deg) translate(0,${f1(fs * 0.26)}px);font-size:${fs}px`,
  }
}

function acacia(cls: string, o: {
  x0: number
  y0: number
  fs: number
  cols: number
  rows: number
  pads: Pad[]
  seed: number
  limbs: { p: number[]; q: number[]; fs: number }[]
}): string {
  const lh = o.fs * 0.96
  const g = crown(o.cols, o.rows, o.pads, o.seed)
  const top = emit(cls + 'c', g, { x0: o.x0, y0: o.y0, fs: o.fs, lh })
  const kids: string[] = []
  o.limbs.forEach((l, i) => {
    const m = limb(l.p, l.q, l.fs)
    kids.push(m.text)
    add(`.${cls}w>:nth-child(${i + 1}){${m.rule}}`)
  })
  add(`.${cls}w{fill:var(--tk)}`)
  return `<g class="${cls}w">${kids.join('')}</g>${top}`
}

function buildTrees(): string {
  // the left one, midground, partly under the sidebar
  const left = acacia('al', {
    x0: 128,
    y0: 172,
    fs: 12,
    cols: 46,
    rows: 5,
    seed: 41,
    pads: [
      { c: 22, hw: 19, r: 1.3, h: 2.2 },
      { c: 14, hw: 9, r: 0.4, h: 1.8 },
      { c: 34, hw: 10, r: 1.9, h: 2.1 },
      { c: 6, hw: 5, r: 2.4, h: 1.4 },
    ],
    limbs: [
      { p: [322, 440], q: [316, 380], fs: 12 },
      { p: [316, 384], q: [308, 318], fs: 10 },
      { p: [308, 322], q: [258, 222], fs: 7 },
      { p: [308, 322], q: [300, 214], fs: 6 },
      { p: [309, 322], q: [380, 222], fs: 7 },
      { p: [350, 262], q: [446, 226], fs: 4 },
      { p: [276, 262], q: [214, 220], fs: 4 },
    ],
  })
  // the right one, near and big; in dark mode its limbs cross the moon
  const right = acacia('ar', {
    x0: 1168,
    y0: 108,
    fs: 15,
    cols: 46,
    rows: 6,
    seed: 77,
    pads: [
      { c: 23, hw: 21, r: 1.4, h: 2.7 },
      { c: 15, hw: 11, r: 0.4, h: 2.2 },
      { c: 33, hw: 11, r: 0.9, h: 2.8 },
      { c: 4, hw: 5, r: 3.0, h: 1.5 },
      { c: 42, hw: 5, r: 3.1, h: 1.4 },
    ],
    limbs: [
      { p: [1438, 780], q: [1432, 560], fs: 18 },
      { p: [1432, 566], q: [1424, 400], fs: 15 },
      { p: [1424, 406], q: [1418, 342], fs: 12 },
      { p: [1418, 348], q: [1296, 186], fs: 9 },
      { p: [1418, 348], q: [1390, 180], fs: 8 },
      { p: [1420, 348], q: [1476, 180], fs: 8 },
      { p: [1424, 392], q: [1534, 188], fs: 8 },
      { p: [1340, 246], q: [1252, 188], fs: 5 },
      { p: [1500, 236], q: [1560, 192], fs: 4 },
      { p: [1452, 248], q: [1430, 184], fs: 4 },
    ],
  })
  return left + right
}

// ------------------------------------------------------------------ grass
// The plain: rows of sparse stipple, finer and denser toward the horizon.
function buildPlain(): string {
  const kids: string[] = []
  const N = 14
  const FAR = ['.', ',', "'", '.']
  const MID = [',', "'", ',,', "''", '.,', "'.'"]
  const NEAR = ["\\|/", ",|,", "'|", "|'", "\\'", ",'", '\\|', '|/', "''", ',,']
  for (let k = 0; k < N; k++) {
    const t = (k + 1) / N
    const y = HY + 8 + 470 * Math.pow(t, 1.6)
    const fs = Math.round(7 + 8 * t)
    const cw = fs * GW
    const cols = Math.ceil(W / cw) + 2
    const dens = 0.2 - 0.12 * t
    const set = t < 0.3 ? FAR : t < 0.65 ? MID : NEAR
    const row: string[] = Array(cols).fill(' ')
    for (let c = 0; c < cols; c++) {
      const n = vnoise(c / 5, k * 1.7, 51)
      if (hash(c, k, 52) >= dens * (0.3 + 1.4 * n)) continue
      const tuft = set[Math.floor(hash(c, k, 53) * set.length)]
      ;[...tuft].forEach((ch, i) => {
        if (c + i < cols) row[c + i] = ch
      })
      c += tuft.length
    }
    const s = row.join('')
    const a = s.length - s.trimStart().length
    kids.push(`<text>${esc(s.trim())}</text>`)
    add(`.pl>:nth-child(${k + 1}){transform:translate(${f1(a * cw - hash(k, 1, 54) * cw)}px,${f1(y)}px);font-size:${fs}px}`)
  }
  add('.pl{fill:var(--gp)}')
  return `<g class="pl">${kids.join('')}</g>`
}

// Tall grass along the bottom, in column chunks that sway in a travelling
// wave. Taller and denser in the margins, short over the chat column.
function buildTallGrass(): string {
  const fs = 16
  const cw = fs * GW
  const lh = 16
  const rows = 8
  const cols = Math.ceil(W / cw) + 1
  const g = new Grid(cols, rows)
  for (let c = 0; c < cols; c++) {
    const x = c * cw
    const side = x < 430 ? 1 - x / 430 : x > 1170 ? (x - 1170) / 430 : 0
    const clump = vnoise(c / 3, 0, 61)
    const hmax = 1.6 + side * 5.2 + clump * 2.2
    const hgt = Math.max(1, Math.round(hmax * (0.55 + 0.45 * hash(c, 0, 62))))
    const lean = vnoise(c / 6, 3, 63)
    const stem = lean < 0.38 ? '╱' : lean > 0.62 ? '╲' : '│'
    for (let k = 0; k < hgt && k < rows; k++) {
      const r = rows - 1 - k
      if (k === hgt - 1) g.put(c, r, pick(side > 0.2 ? "'\",;" : "',.", hash(c, k, 64)), 'gh')
      else g.put(c, r, k === 0 && hash(c, 1, 65) < 0.5 ? '┃' : hash(c, k, 66) < 0.2 ? pick('/|\\', hash(c, k, 67)) : stem, 'gs')
    }
  }
  const CH = 8
  const per = Math.ceil(cols / CH)
  const chunks: string[] = []
  for (let i = 0; i < CH; i++) {
    const c0 = i * per
    const c1 = Math.min(cols - 1, c0 + per - 1)
    chunks.push(emit(`tg${i}`, g, { x0: 0, y0: H - rows * lh, fs, lh, c0, c1 }))
    const cx = ((c0 + c1 + 1) / 2) * cw
    add(`.tg${i}{transform-origin:${f1(cx)}px ${H}px;animation:sw 5.5s ease-in-out ${f1(-i * 0.55)}s infinite}`)
  }
  add('@keyframes sw{0%,100%{transform:skewX(-5deg)}50%{transform:skewX(4deg)}}')
  return chunks.join('')
}

// ------------------------------------------------------------------ build
export function savannaSvg(): string {
  css = []
  const stars = buildStars()
  const orb = buildOrb()
  const birds = buildBirds()
  const horizon = buildHorizon()
  const kopje = buildKopje()
  const herd = buildHerd()
  const shimmer = buildShimmer()
  const trees = buildTrees()
  const plain = buildPlain()
  const tall = buildTallGrass()

  add('#sky-grad>:nth-child(1){stop-color:var(--sk1)}#sky-grad>:nth-child(2){stop-color:var(--sk2)}#sky-grad>:nth-child(3){stop-color:var(--sk3)}#sky-grad>:nth-child(4){stop-color:var(--sk4)}')
  add('#ground-grad>:nth-child(1){stop-color:var(--gd1)}#ground-grad>:nth-child(2){stop-color:var(--gd2)}')
  add(`.sky{width:${W}px;height:${HY + 20}px;fill:url(#sky-grad)}.gnd{y:${HY}px;width:${W}px;height:${H - HY}px;fill:url(#ground-grad)}`)
  // the chat column fade: full strength in the margins, faint in the middle
  add('#mid-grad>:nth-child(1),#mid-grad>:nth-child(6){stop-color:#fff;stop-opacity:1}#mid-grad>:nth-child(2),#mid-grad>:nth-child(5){stop-color:#fff;stop-opacity:.95}#mid-grad>:nth-child(3),#mid-grad>:nth-child(4){stop-color:#fff;stop-opacity:.3}')
  add(`.mf{width:${W}px;height:${H}px;fill:url(#mid-grad)}.fade{mask:url(#mid-fade)}`)

  const defs =
    '<linearGradient id="sky-grad" x2="0" y2="1"><stop/><stop offset=".45"/><stop offset=".85"/><stop offset="1"/></linearGradient>' +
    '<linearGradient id="ground-grad" x2="0" y2="1"><stop/><stop offset="1"/></linearGradient>' +
    '<radialGradient id="orb-glow"><stop/><stop offset=".4"/><stop offset="1"/></radialGradient>' +
    '<linearGradient id="mid-grad"><stop/><stop offset=".22"/><stop offset=".33"/><stop offset=".67"/><stop offset=".78"/><stop offset="1"/></linearGradient>' +
    '<mask id="mid-fade"><rect class="mf"/></mask>'

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}'
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const body = [
    `<defs>${defs}</defs>`,
    '<rect class="sky"/>',
    stars,
    orb,
    birds,
    '<rect class="gnd"/>',
    horizon,
    kopje,
    herd,
    shimmer,
    `<g class="fade">${plain}</g>`,
    trees,
    `<g class="fade">${tall}</g>`,
  ]
  const svg =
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
