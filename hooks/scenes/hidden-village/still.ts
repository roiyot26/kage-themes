// hidden-village.ts - a village tucked into a mountain valley, drawn in text
// glyphs as one CSS-animated SVG. Dependency-free, deterministic:
// hiddenVillageSvg() returns the same string on every call.
//
// Built for the same host budget as forest.ts: glyph rows are attribute-less
// <text> elements placed and colored by `parent>:nth-child(i)` rules, no
// bracket characters reach the markup, and the stylesheet does the work.
//
// Composition (1600x900):
//  - the scene is painted on shared character grids, one grid per depth
//    (far range, near range + waterfall, valley, hillsides, village). A cell
//    holds one glyph of one color role; each role emits one <text> per row,
//    so a row spanning both hillsides is still one element.
//  - roofs, ridgelines and hills are small "shaders": a continuous edge in
//    pixels becomes eighth-block and half-block glyphs per cell, which gives
//    the curved, upturned eaves without any vector paths.
//  - busy, bright detail lives in the top band (peaks, sun or moon, wind
//    spiral, drifting leaves) and the side margins (watchtower and tiers on
//    the left, pagoda, waterfall, noodle stall on the right). The middle is a
//    hazy valley of faint far roofs so the chat column stays calm.
// Light: golden late afternoon, warm wood, blue-grey mountains.
// Dark: evening, indigo sky and stars, paper screens and lanterns glowing.
// Speed: only transform and opacity move, and nothing that moves carries a
// filter or sits inside one: a moving wrapper holds a still, glowing glyph, and
// steam is drawn at its largest. The browser then slides finished layers. The
// one part it must redraw each frame, the wind spiral, is pen strokes, not text.
// Grid metrics follow Menlo: advance .602em, full block from .77em above the
// baseline to .25em below.
// @ts-nocheck

const W = 1600
const H = 900
const FS = 18
const CW = FS * 0.602
const LH = FS
const BL = FS * 0.77
const COLS = Math.ceil(W / CW) + 1
const ROWS = Math.ceil(H / LH) + 1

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
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const lerpPts = (pts: number[][], x: number) => {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    if ((x >= x0 && x <= x1) || (x <= x0 && x >= x1)) {
      const t = (x - x0) / (x1 - x0)
      const s = t * t * (3 - 2 * t)
      return y0 + (y1 - y0) * s
    }
  }
  return NaN
}

// ------------------------------------------------------------------ CSS sink
let css: string[] = []
const add = (s: string) => css.push(s)

function box(sel: string) {
  const kids: string[] = []
  const raw = (s: string, decl = '') => {
    kids.push(s)
    if (decl) add(`${sel}>:nth-child(${kids.length}){${decl}}`)
  }
  const at = (x: number, y: number, s: string, decl = '', rot?: number) =>
    raw(
      `<text>${esc(s)}</text>`,
      `transform:translate(${f1(x)}px,${f1(y)}px)${rot === undefined ? '' : ` rotate(${f1(rot)}deg)`}${decl ? ';' + decl : ''}`,
    )
  return { sel, kids, raw, at, html: () => kids.join('') }
}

// ------------------------------------------------------------------ grids
// A grid is one depth plane: a cell holds one glyph of one color role, and a
// later put() replaces an earlier one (painter's order within the plane).
type Grid = { lay: string[]; ch: string[] }
const grids: Record<string, Grid> = {}
const G = (name: string): Grid => (grids[name] ||= { lay: Array(COLS * ROWS).fill(''), ch: Array(COLS * ROWS).fill(' ') })
function put(g: string, layer: string, c: number, r: number, ch: string) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS || !ch || ch === ' ') return
  const k = r * COLS + c
  const gr = G(g)
  gr.lay[k] = layer
  gr.ch[k] = ch
}
const colOf = (x: number) => Math.floor(x / CW)
const cx = (c: number) => (c + 0.5) * CW
const cy = (r: number) => r * LH + LH / 2

// layers share one container per paint pass (fewer elements): every row
// carries its own fill, var(--role) unless the decl gives one
type Box = ReturnType<typeof box>
// `extra` lists [grid, layer] pairs from other planes that share this role's
// color and never share a cell with it, so they ride in the same rows.
// `move` puts each row in a wrapper that carries the motion, so a glow stays on
// the still text inside
function emitLayer(b: Box, g: string, name: string, decl: (r: number, i: number) => string = () => '', extra: string[][] = [], move?: (r: number) => string): void {
  const srcs = [[g, name], ...extra].map(([gg, n]) => [G(gg), n] as const)
  const at = (k: number) => {
    for (const [gr, n] of srcs) if (gr.lay[k] === n) return gr.ch[k]
    return ''
  }
  let i = 0
  for (let r = 0; r < ROWS; r++) {
    let a = -1
    let e = -1
    for (let c = 0; c < COLS; c++) {
      if (!at(r * COLS + c)) continue
      if (a < 0) a = c
      e = c
    }
    if (a < 0) continue
    let s = ''
    for (let c = a; c <= e; c++) s += at(r * COLS + c) || ' '
    const d = decl(r, i++)
    const fill = /fill:/.test(d) ? d : `fill:var(--${name})${d ? ';' + d : ''}`
    if (!move) b.at(a * CW, r * LH + BL, s, fill)
    else {
      b.raw(`<g><text>${esc(s)}</text></g>`, move(r))
      add(`${b.sel}>:nth-child(${b.kids.length})>text{transform:translate(${f1(a * CW)}px,${f1(r * LH + BL)}px);${fill}}`)
    }
  }
}

// glyph for a cell covered from yT (top edge) to yB (bottom edge)
function cover(yT: number, yB: number, r: number): string {
  const y0 = r * LH
  const y1 = y0 + LH
  const top = Math.max(yT, y0)
  const bot = Math.min(yB, y1)
  if (bot - top < 2) return ''
  const a = (top - y0) / LH
  const b = (bot - y0) / LH
  if (a < 0.1 && b > 0.88) return '█'
  if (b > 0.88) return ' ▁▂▃▄▅▆▇█'[clamp(Math.round((1 - a) * 8), 0, 8)]
  if (a < 0.1) return b < 0.3 ? '▔' : b > 0.78 ? '█' : '▀'
  const m = (a + b) / 2
  return m < 0.42 ? '▀' : m > 0.58 ? '▄' : '━'
}

// fill a span [yT, yB] in column c with the coverage glyphs
function span(g: string, layer: string, c: number, yT: number, yB: number) {
  for (let r = Math.max(0, Math.floor(yT / LH)); r <= Math.min(ROWS - 1, Math.floor(yB / LH)); r++) put(g, layer, c, r, cover(yT, yB, r))
}

// ------------------------------------------------------------------ palette
const LIGHT: Record<string, string> = {
  s0: '#b4c5d3', s1: '#d6dcd8', s2: '#f2dfb9', s3: '#f4e4c6',
  sun: '#fff4d8', sg: '#ffd27a', sgo: '.55', sunf: 'drop-shadow(0 0 18px #ffd88a)',
  sk: 'transparent',
  cl: '#fff6e4', clo: '.75',
  mf: '#a8b5c4', mf2: '#c9cfd3', mm: '#7f91a6', mm2: '#aab4bd',
  wf: '#f7fbff', wm: '#eef3f6', wfg: 'none',
  hv: '#d8cdb8', hw: '#d8cdb8',
  hz: '#f1e5cd', hzo: '.88',
  hl: '#b3a974', tr: '#7b8552',
  rf: '#a4513a', rs: '#566878', wd: '#5b3c29', wl: '#e7d3ad',
  wy: '#fcebc0', wi: '#e2ad66', gw: 'none',
  lr: '#c8432f', la: '#d98a32', gl: 'none', fk: '1',
  cu: '#38507e', cu2: '#2d406a',
  stm: '#ffffff', stmo: '.75', stmf: 'none',
  lf1: '#c8742c', lf2: '#8e9a3a', lf3: '#b4482c', lfo: '.95',
  sp: '#ffffff', spo: '.7',
}
const DARK: Record<string, string> = {
  s0: '#060918', s1: '#0e1232', s2: '#1f1b48', s3: '#2b2250',
  sun: '#f3eedd', sg: '#a9b8ff', sgo: '.28', sunf: 'drop-shadow(0 0 14px #cdd6ffaa)',
  sk: '#e6ebff',
  cl: '#2c2c5a', clo: '.6',
  mf: '#1e2249', mf2: '#24224c', mm: '#141834', mm2: '#1d1d42',
  wf: '#b8c9f0', wm: '#5a68a3', wfg: 'drop-shadow(0 0 5px #8fa6ff66)',
  hv: '#26244c', hw: '#e7964a',
  hz: '#1c1a3e', hzo: '.72',
  hl: '#10132c', tr: '#090b1d',
  rf: '#5a2c3c', rs: '#283462', wd: '#07080f', wl: '#2e2746',
  wy: '#ffb24a', wi: '#9c4a26', gw: 'drop-shadow(0 0 5px #ff9a3088)',
  lr: '#ff5a3a', la: '#ffb03c', gl: 'inline', fk: '.35',
  cu: '#2d3c78', cu2: '#24306a',
  stm: '#ffe6c8', stmo: '.7', stmf: 'drop-shadow(0 3px 7.5px #ff9a40aa)',
  lf1: '#b8682a', lf2: '#6f7d34', lf3: '#a03e2a', lfo: '.85',
  sp: '#a7b6ff', spo: '.55',
}

// ------------------------------------------------------------------ sky
function buildSky(): string {
  const o: string[] = []
  add('#sky-grad>:nth-child(1){stop-color:var(--s0)}#sky-grad>:nth-child(2){stop-color:var(--s1)}#sky-grad>:nth-child(3){stop-color:var(--s2)}#sky-grad>:nth-child(4){stop-color:var(--s3)}')
  add('.bg{x:-100px;y:-100px;width:1800px;height:1100px;fill:url(#sky-grad)}')
  o.push('<rect class="bg"/>')
  // sun or moon glow
  add('#sun-glow>:nth-child(1){stop-color:var(--sg);stop-opacity:var(--sgo)}#sun-glow>:nth-child(2){stop-color:var(--sg);stop-opacity:0}')
  add('.sg{x:760px;y:-150px;width:560px;height:560px;fill:url(#sun-glow)}')
  o.push('<rect class="sg"/>')
  // stars: dark only, one row per text, staggered twinkle
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < COLS; c++) {
      const h = hash(c, r, 5)
      const dens = 0.09 * (1 - r / 10)
      if (h < dens) put('sky', 'sk', c, r, h < dens * 0.12 ? '✦' : h < dens * 0.4 ? '+' : '·')
    }
  }
  const sk = box('.sk')
  emitLayer(sk, 'sky', 'sk', (r) => `animation:tw ${f1(3 + (r % 4) * 0.9)}s ease-in-out -${f1(hash(r, 1, 6) * 4)}s infinite alternate`)
  o.push(`<g class="sk">${sk.html()}</g>`)
  add('.sk{font-size:14px}@keyframes tw{from{opacity:1}to{opacity:.35}}')
  // the sun or moon itself
  const b = box('.sun')
  b.at(1040 - 19, 162, '●', '')
  add('.sun{font-size:64px;fill:var(--sun);filter:var(--sunf)}')
  o.push(`<g class="sun">${b.html()}</g>`)
  // cloud streaks drifting in the top band
  const cb = box('.cl')
  const rows = [[250, 40], [700, 70], [1130, 32]]
  rows.forEach(([x, y], i) => {
    let s = ''
    for (let k = 0; k < 44; k++) {
      const v = vnoise(k * 0.13, i * 1.7, 50) * 0.8 + vnoise(k * 0.4, i, 51) * 0.2
      const env = Math.sin((k / 43) * Math.PI)
      s += v * env > 0.34 ? '░' : v * env > 0.26 ? '·' : ' '
    }
    cb.at(x, y, s.trimEnd(), `animation-delay:-${i * 11}s`)
  })
  add('.cl{font-size:14px;fill:var(--cl);fill-opacity:var(--clo)}.cl>text{animation:cld 70s ease-in-out infinite alternate}@keyframes cld{from{translate:-40px 0}to{translate:40px 0}}')
  o.push(`<g class="cl">${cb.html()}</g>`)
  return o.join('')
}

// ------------------------------------------------------------------ mountains
const FAR_PEAKS = [
  [40, 78, 0.62], [300, 128, 0.5], [520, 172, 0.46], [760, 196, 0.42], [960, 168, 0.5], [1250, 96, 0.58], [1560, 58, 0.6],
]
const farY = (x: number) => Math.min(...FAR_PEAKS.map(([px, py, s]) => py + Math.abs(x - px) * s)) + (vnoise(x * 0.02, 1, 31) - 0.5) * 22 + (vnoise(x * 0.09, 2, 32) - 0.5) * 7
const MID_L = [[-40, 150, 0.7], [180, 190, 0.62], [430, 300, 0.5]]
const MID_R = [[1110, 312, 0.5], [1250, 222, 0.78], [1380, 150, 0.66], [1640, 128, 0.6]]
const midY = (x: number) =>
  Math.min(...[...MID_L, ...MID_R].map(([px, py, s]) => py + Math.abs(x - px) * s)) + (vnoise(x * 0.03, 3, 33) - 0.5) * 18 + (vnoise(x * 0.12, 4, 34) - 0.5) * 6
const FALL_X = 1212 // waterfall center
const FALL_TOP = 256
const FALL_BOT = 438

// a range cell that sits fully under solid hillside is never seen: skip it,
// which keeps the range's rows (and elements) short
const hidden = (x: number, r: number) => {
  const yH = hillY(x)
  if (isNaN(yH)) return false
  const solid = x < 800 ? x < 340 : x > 1270
  return solid && r * LH > yH + 12
}
function buildMountains() {
  for (let c = 0; c < COLS; c++) {
    const x = cx(c)
    // far range: solid under the ridge, dissolving into the valley haze
    const yF = farY(x)
    for (let r = Math.floor(yF / LH); r < ROWS; r++) {
      const y = cy(r)
      const t = (y - 240) / 95 + (vnoise(c * 0.2, r * 0.3, 35) - 0.5) * 0.5
      if (t > 1.15 || hidden(x, r)) break
      const g = cover(yF, 2000, r)
      if (!g) continue
      if (g !== '█') put('far', 'mf', c, r, g)
      else put('far', 'mf', c, r, t < 0.35 ? '█' : t < 0.6 ? '▓' : t < 0.85 ? '▒' : '░')
    }
    // near range, sides only, with a cleft for the waterfall
    const yM = midY(x)
    const fadeX = x < 800 ? smooth(640, 470, x) : smooth(960, 1130, x)
    for (let r = Math.floor(yM / LH); r < ROWS; r++) {
      const y = cy(r)
      const t = (y - 320) / 105 + (1 - fadeX) * 1.2 + (vnoise(c * 0.25, r * 0.3, 36) - 0.5) * 0.5
      if (t > 1.15 || hidden(x, r)) break
      const g = cover(yM, 2000, r)
      if (!g) continue
      if (g !== '█') put('mid', 'mm', c, r, g)
      else put('mid', 'mm', c, r, t < 0.3 ? (hash(c, r, 37) < 0.08 ? '▓' : '█') : t < 0.55 ? '▓' : t < 0.8 ? '▒' : '░')
    }
  }
  // waterfall: four shimmering columns from the cliff lip into a mist pool
  const c0 = colOf(FALL_X) - 2
  for (let r = Math.floor(FALL_TOP / LH); r <= Math.floor(FALL_BOT / LH); r++) {
    for (let k = 0; k < 4; k++) {
      const h = hash(k, r, 40)
      put('mid', 'wf', c0 + k, r, k === 1 || k === 2 ? (h < 0.5 ? '║' : '┃') : h < 0.4 ? '│' : h < 0.7 ? '┊' : '╎')
    }
  }
  const rm = Math.floor(FALL_BOT / LH) + 1
  const mist = ['░▒▓▓▒▓▒░', '░ ░▒░▒░▒░ ░', ' ·  ░ · ░ ·  · ']
  mist.forEach((s, i) => {
    const a = c0 + 2 - Math.floor(s.length / 2)
    for (let k = 0; k < s.length; k++) put('mid', 'wm', a + k, rm + i, s[k])
  })
}

// ------------------------------------------------------------------ valley
// far roofs in the valley haze: faint, small, low contrast
const FAR_ROOFS = [
  [512, 476, 18], [556, 470, 12], [640, 478, 24], [700, 471, 12], [880, 474, 16],
  [948, 478, 26], [1020, 470, 14], [1080, 476, 20], [566, 530, 30], [612, 524, 14], [700, 531, 22], [985, 528, 30], [1052, 523, 14], [1106, 531, 20],
]
function buildValley() {
  FAR_ROOFS.forEach(([x0, y0, hw], i) => {
    for (let c = colOf(x0 - hw - 6); c <= colOf(x0 + hw + 6); c++) {
      const x = cx(c)
      const u = Math.abs(x - x0) / (hw + 4)
      if (u > 1) continue
      const yT = y0 - 9 + 9 * u * u - 3 * smooth(0.8, 1, u)
      span('val', 'hv', c, yT, Math.abs(x - x0) < hw - 6 ? y0 + 14 : yT + 5)
    }
  })
}

// ------------------------------------------------------------------ hills
const HILL_L = [[-20, 330], [140, 372], [280, 470], [380, 590], [440, 720], [470, 920]]
const HILL_R = [[1620, 352], [1480, 388], [1350, 470], [1240, 590], [1170, 720], [1140, 920]]
const hillY = (x: number) => (x < 800 ? (x <= 470 ? lerpPts(HILL_L, x) : NaN) : x >= 1140 ? lerpPts(HILL_R, x) : NaN)

function buildHills() {
  for (let c = 0; c < COLS; c++) {
    const x = cx(c)
    const yH = hillY(x) + (vnoise(x * 0.05, 7, 42) - 0.5) * 10
    if (isNaN(yH)) continue
    const fade = x < 800 ? smooth(360, 470, x) : smooth(1250, 1140, x)
    for (let r = Math.floor(yH / LH); r < ROWS; r++) {
      const g = cover(yH, 2000, r)
      if (!g) continue
      const t = fade * 1.1 + (vnoise(c * 0.3, r * 0.25, 43) - 0.5) * 0.45
      if (g !== '█') {
        if (t < 0.6) put('hill', 'hl', c, r, g)
        continue
      }
      if (t > 1.05) continue
      // grassy mottling: patches of shade in the solid ground
      const m = vnoise(c * 0.22, r * 0.4, 47)
      const terrace = r % 3 === 0 && r * LH > yH + 30 && vnoise(c * 0.2, r, 48) > 0.4
      put('hill', 'hl', c, r, t < 0.3 ? (terrace || m > 0.62 ? '▓' : '█') : t < 0.55 ? '▓' : t < 0.8 ? '▒' : '░')
    }
  }
  TREES.forEach(([x, k]) => tree(x, hillY(x) + 4, k))
}

// trees on the slopes: round broadleaf or a narrow pine, trunk in wood
const TREES = [
  [22, 0], [118, 1], [212, 0], [300, 1], [236, 1], [440, 1], [30, 1], [198, 0],
  [1600, 0], [1500, 1], [1392, 0], [1282, 1], [1204, 1], [1420, 1], [1590, 1],
]
function tree(x: number, yBase: number, kind: number) {
  const c = colOf(x)
  const r = Math.floor(yBase / LH)
  const shapes = kind ? ['▗▖', '◢██◣', '◢████◣'] : ['▄▄', '▟██▙', '▜██▛']
  shapes.forEach((s, i) => {
    const a = c - Math.floor(s.length / 2)
    for (let k = 0; k < s.length; k++) put('hill', 'tr', a + k, r - 3 + i, s[k])
  })
}

// ------------------------------------------------------------------ village
// roof shader: a flat ridge, a concave sweep, upturned tips
function roof(layer: string, x0: number, yR: number, hw: number, h: number, opt: { thick?: number; wallHW?: number; wallTop?: number; up?: number } = {}) {
  const thick = opt.thick ?? 9
  const up = opt.up ?? 7
  for (let c = colOf(x0 - hw - 2); c <= colOf(x0 + hw + 2); c++) {
    const x = cx(c)
    const d = Math.abs(x - x0)
    const u = d / hw
    if (u > 1.0) continue
    const t = clamp((u - 0.16) / 0.84, 0, 1)
    const yT = yR + h * (1 - (1 - t) * (1 - t)) - up * smooth(0.62, 1, t) ** 2
    let yB = yT + thick
    if (opt.wallHW && d < opt.wallHW + 2) yB = Math.max(yB, opt.wallTop)
    span('town', layer, c, yT, yB)
  }
}

type House = { x: number; base: number; hw: number; floors: number; roof: 'rf' | 'rs'; seed: number; lit?: number }
const HOUSES: House[] = [
  // left hillside, far to near
  { x: 46, base: 380, hw: 44, floors: 1, roof: 'rs', seed: 1 },
  { x: 160, base: 430, hw: 40, floors: 2, roof: 'rf', seed: 2 },
  { x: 258, base: 518, hw: 34, floors: 1, roof: 'rs', seed: 3 },
  { x: 404, base: 668, hw: 26, floors: 1, roof: 'rf', seed: 4 },
  { x: 100, base: 626, hw: 64, floors: 2, roof: 'rf', seed: 5 },
  { x: 296, base: 770, hw: 50, floors: 1, roof: 'rs', seed: 6 },
  { x: 150, base: 930, hw: 92, floors: 1, roof: 'rf', seed: 7 },
  { x: 392, base: 916, hw: 34, floors: 1, roof: 'rf', seed: 8 },
  // right hillside
  { x: 1560, base: 392, hw: 40, floors: 1, roof: 'rs', seed: 9 },
  { x: 1446, base: 476, hw: 44, floors: 3, roof: 'rf', seed: 10 },
  { x: 1326, base: 546, hw: 40, floors: 1, roof: 'rs', seed: 11 },
  { x: 1222, base: 646, hw: 30, floors: 1, roof: 'rf', seed: 12 },
  { x: 1530, base: 700, hw: 66, floors: 2, roof: 'rf', seed: 13 },
  { x: 1572, base: 930, hw: 60, floors: 1, roof: 'rs', seed: 14 },
]

const WALL = 36 // two rows per floor
const TIER = 48 // floor-to-floor rise in a tiered house

function wallRows(x0: number, hw: number, yTop: number, ground: boolean, seed: number) {
  const ca = colOf(x0 - hw)
  const cb = colOf(x0 + hw)
  const r0 = Math.round(yTop / LH)
  for (let c = ca; c <= cb; c++) {
    const k = c - ca
    const edge = c === ca || c === cb
    // screens row: dark posts every fourth cell, paper panes between, a
    // lattice laid over the lit panes on its own plane
    if (edge || k % 4 === 0) put('town', 'wd', c, r0, '█')
    else if (hash(Math.floor(k / 4), r0, seed) < 0.62) {
      put('town', 'wy', c, r0, '█')
      put('lat', 'lt', c, r0, '┼')
    } else put('town', 'wl', c, r0, '▒')
    // plaster row with a door on the ground floor
    const mid = colOf(x0)
    if (ground && (c === mid || c === mid - 1)) put('town', 'wd', c, r0 + 1, '█')
    else put('town', edge ? 'wd' : 'wl', c, r0 + 1, edge ? '█' : '█')
  }
}

function house(hs: House) {
  const { x, base, hw, floors } = hs
  // stilts down to the hillside where the slope falls away
  const yH = hillY(x)
  if (!isNaN(yH) && yH > base + 8) {
    for (let c = colOf(x - hw); c <= colOf(x + hw); c += 3) {
      for (let r = Math.round(base / LH); r <= Math.floor(hillY(cx(c)) / LH); r++) put('town', 'wd', c, r, '║')
    }
    for (let c = colOf(x - hw); c <= colOf(x + hw); c++) put('town', 'wd', c, Math.round(base / LH), '▀')
  }
  for (let f = 0; f < floors; f++) {
    const fw = hw - f * 9
    const yTop = Math.round((base - WALL - f * TIER) / LH) * LH
    wallRows(x, fw, yTop, f === 0, hs.seed * 7 + f)
    const top = f === floors - 1
    if (top) roof(hs.roof, x, yTop - 26, fw + 22, 24, { wallHW: fw, wallTop: yTop })
    else roof(hs.roof, x, yTop - 14, fw + 20, 12, { thick: 8, wallHW: fw - 9, wallTop: yTop - 12 + 2, up: 6 })
  }
}

// watchtower: braced legs, a lit lookout, a roof
const TW_X = 352
const TW_TOP = 126 // lookout wall top, on a row boundary
function tower() {
  const base = hillY(TW_X) + 6
  const cl = colOf(TW_X - 30)
  const cr = colOf(TW_X + 30)
  const rTop = Math.round((TW_TOP + WALL) / LH) + 1
  const rBot = Math.floor(base / LH)
  for (let r = rTop; r <= rBot; r++) {
    const k = r - rTop
    put('town', 'wd', cl, r, '║')
    put('town', 'wd', cr, r, '║')
    if (k % 5 === 0) {
      for (let c = cl + 1; c < cr; c++) put('town', 'wd', c, r, '═')
      put('town', 'wd', cl, r, '╠')
      put('town', 'wd', cr, r, '╣')
    } else {
      // cross bracing between ties
      const n = cr - cl - 1
      const p = ((k % 5) - 1) / 3
      const a = cl + 1 + Math.round(p * (n - 1))
      const b = cr - 1 - Math.round(p * (n - 1))
      if (a === b) put('town', 'wd', a, r, '╳')
      else {
        put('town', 'wd', a, r, '╲')
        put('town', 'wd', b, r, '╱')
      }
    }
  }
  // platform with railing
  const rp = rTop - 1
  for (let c = cl - 2; c <= cr + 2; c++) put('town', 'wd', c, rp, c === cl - 2 || c === cr + 2 ? '▄' : '█')
  // lookout
  wallRows(TW_X, 26, TW_TOP, false, 99)
  roof('rf', TW_X, TW_TOP - 30, 50, 26, { wallHW: 26, wallTop: TW_TOP })
}

// boardwalks: planks on posts along the hillsides
function walk(x0: number, x1: number, y: number) {
  const r = Math.round(y / LH)
  for (let c = colOf(x0); c <= colOf(x1); c++) {
    put('town', 'wd', c, r, '▀')
    put('town', 'wd', c, r - 1, (c - colOf(x0)) % 3 === 0 ? '╥' : '─')
    if ((c - colOf(x0)) % 5 === 2) {
      const yH = hillY(cx(c))
      for (let rr = r + 1; rr <= Math.floor(yH / LH); rr++) put('town', 'wd', c, rr, '│')
    }
  }
}

// noodle stall on the right: awning, posts, cloth curtain (separate,
// animated), lit interior, counter, stools, a vent for the steam
const ST_X = 1330
const ST_Y = 702 // awning ridge
function stall() {
  const hw = 92
  // interior glow behind the curtain
  for (let r = Math.round((ST_Y + 30) / LH); r <= Math.round((ST_Y + 92) / LH); r++) {
    for (let c = colOf(ST_X - hw + 14); c <= colOf(ST_X + hw - 14); c++) put('town', 'wi', c, r, '▓')
  }
  // posts
  for (let r = Math.round((ST_Y + 22) / LH); r <= Math.floor((ST_Y + 168) / LH); r++) {
    put('town', 'wd', colOf(ST_X - hw + 8), r, '█')
    put('town', 'wd', colOf(ST_X + hw - 8), r, '█')
  }
  // counter: top board and front planks
  const rc = Math.round((ST_Y + 104) / LH)
  for (let c = colOf(ST_X - hw); c <= colOf(ST_X + hw); c++) {
    put('town', 'wd', c, rc, '▄')
    put('town', 'wl', c, rc + 1, (c - colOf(ST_X - hw)) % 3 === 0 ? '▌' : '█')
    put('town', 'wl', c, rc + 2, (c - colOf(ST_X - hw)) % 3 === 0 ? '▌' : '█')
  }
  // bowls and a pot on the counter
  ;[-48, -20, 30].forEach((dx) => put('town', 'wl', colOf(ST_X + dx), rc - 1, '◡'))
  put('town', 'wd', colOf(ST_X + 56), rc - 1, '█')
  put('town', 'wd', colOf(ST_X + 56) - 1, rc - 1, '▐')
  put('town', 'wd', colOf(ST_X + 56) + 1, rc - 1, '▌')
  // stools
  const rs = rc + 3
  ;[-60, -12, 36, 76].forEach((dx) => {
    put('town', 'wd', colOf(ST_X + dx), rs, '╥')
  })
  // vent pipe through the awning
  for (let r = Math.floor((ST_Y - 26) / LH); r <= Math.floor((ST_Y + 4) / LH); r++) put('town', 'wd', colOf(ST_X + 56), r, '▐')
  roof('rs', ST_X, ST_Y, hw + 18, 18, { thick: 10, wallHW: hw - 10, wallTop: ST_Y + 22, up: 5 })
}

// ------------------------------------------------------------------ cloth curtain
function curtain(): string {
  const b = box('.cu')
  const hw = 92
  const x0 = colOf(ST_X - hw + 12) * CW
  const n = colOf(ST_X + hw - 12) - colOf(ST_X - hw + 12) + 1
  const rows = ['▀', '█', '█', '▀']
  rows.forEach((g, i) => {
    let s = ''
    for (let k = 0; k < n; k++) s += i === 0 ? '▀' : k % 4 === 3 ? ' ' : i === 3 ? '▘' : g
    b.at(x0, Math.round((ST_Y + 24) / LH) * LH + BL + i * LH * 0.98, s, i === 0 ? 'fill:var(--cu2)' : '')
  })
  add(`.cu{font-size:${FS}px;fill:var(--cu);transform-origin:${f1(ST_X)}px ${f1(ST_Y + 24)}px;animation:cur 5s ease-in-out infinite alternate}@keyframes cur{from{transform:skewX(-2deg)}to{transform:skewX(2deg)}}`)
  return `<g class="cu">${b.html()}</g>`
}

// ------------------------------------------------------------------ lanterns
type Lantern = { x: number; y: number; fs: number; red: boolean }
const LANTERNS: Lantern[] = [
  { x: TW_X - 50, y: TW_TOP + 2, fs: 16, red: true },
  { x: TW_X + 50, y: TW_TOP + 2, fs: 16, red: false },
  { x: 160 - 62, y: 430 - 36 - 48 + 6, fs: 13, red: false },
  { x: 1446 + 64, y: 476 - 36 + 4, fs: 15, red: true },
  { x: 1446 - 64, y: 476 - 36 + 4, fs: 15, red: false },
  { x: 1326 - 60, y: 546 - 36 + 4, fs: 14, red: true },
  { x: 100 + 84, y: 626 - 36 + 4, fs: 16, red: true },
  { x: ST_X - 104, y: ST_Y + 22, fs: 24, red: true },
  { x: ST_X + 104, y: ST_Y + 22, fs: 20, red: false },
  { x: 1530 - 86, y: 700 - 36 + 4, fs: 16, red: false },
]
// the night glow is painted, since a filter would run again on every frame of
// the sway: falloff in px from the lantern's edge, one gradient for the small
// lanterns and one for the stall's big pair
const GLOW = [[-2, 0.6, 0.6], [0, 0.42, 0.42], [2, 0.2, 0.25], [4, 0.115, 0.165], [6, 0.068, 0.1], [8, 0.045, 0.073], [12, 0.027, 0.043], [18, 0.015, 0.024], [24, 0.008, 0.01], [34, 0, 0]]
const GLOW_EDGE = [5.4, 8]
const glowDefs = () =>
  GLOW_EDGE.map((e, i) => `<radialGradient id="lan-glow${i}"><stop stop-opacity=".85"/>${GLOW.map((g) => `<stop offset="${Math.round(((e + g[0]) / (e + 34)) * 1000) / 1000}" stop-opacity="${g[i + 1]}"/>`).join('')}</radialGradient>`).join('')
function lanterns(): string {
  const b = box('.ln')
  LANTERNS.forEach((l, i) => {
    const big = l.fs >= 20 ? 1 : 0
    b.raw(
      `<g><circle cx="${f1(l.x)}" cy="${f1(l.y + l.fs * 0.71)}" r="${GLOW_EDGE[big] + 34}"/><text>◖◗</text></g>`,
      `font-size:${l.fs}px;fill:var(--${l.red ? 'lr' : 'la'});transform-origin:${f1(l.x)}px ${f1(l.y)}px;animation-delay:-${f1(hash(i, 3, 60) * 5)}s,-${f1(hash(i, 4, 60) * 9)}s`,
    )
    add(`.ln>:nth-child(${i + 1})>circle{fill:url(#lan-glow${big})}.ln>:nth-child(${i + 1})>text{transform:translate(${f1(l.x - l.fs * 0.5)}px,${f1(l.y + l.fs * 0.98)}px)}`)
  })
  add('.ln text{letter-spacing:-.2em}.ln circle{display:var(--gl)}#lan-glow0>*,#lan-glow1>*{stop-color:#ff6a30}.ln>g{animation:sway 4.6s ease-in-out infinite alternate,flk 9s steps(1,end) infinite}@keyframes sway{from{rotate:-5deg}to{rotate:5deg}}')
  add('@keyframes flk{0%,100%{opacity:1}37%{opacity:var(--fk)}38%{opacity:1}40%{opacity:var(--fk)}42%{opacity:1}71%{opacity:.8}74%{opacity:1}}')
  return `<g class="ln">${b.html()}</g>`
}

// ------------------------------------------------------------------ steam
function steam(): string {
  const b = box('.stm')
  const vx = cx(colOf(ST_X + 56))
  // drawn at its largest, so a wisp only ever shrinks; the em shift on the text
  // keeps the middle of the larger glyph where the plain size had it
  const BIG = 1.7
  const glyphs = ['∿', '≀', '∼', '∿', '~', '∼']
  glyphs.forEach((g, i) => {
    const big = i < 4
    const x = big ? vx - 4 : ST_X - 40 + i * 20
    const y = big ? ST_Y - 30 : ST_Y + 96
    b.raw(`<g><text>${g}</text></g>`, `--x:${f1(x)}px;--y:${f1(y)}px;--h:${big ? 150 : 50}px;font-size:${f1((big ? 30 : 18) * BIG)}px;animation-delay:-${f1((i / glyphs.length) * 5.5)}s;animation-duration:${big ? 5.5 : 3.4}s`)
  })
  add('.stm{fill:var(--stm)}.stm text{filter:var(--stmf);transform:translate(-.124em,.142em)}.stm>g{transform-box:fill-box;transform-origin:center;opacity:0;will-change:transform,opacity;animation:rise 5.5s ease-out infinite}')
  add('@keyframes rise{0%{translate:var(--x) var(--y);opacity:0;scale:.353}15%{opacity:var(--stmo)}50%{translate:calc(var(--x) + 10px) calc(var(--y) - var(--h)*.5);rotate:12deg}100%{translate:calc(var(--x) - 6px) calc(var(--y) - var(--h));opacity:0;scale:1;rotate:-10deg}}')
  return `<g class="stm">${b.html()}</g>`
}

// ------------------------------------------------------------------ leaves
function leaves(): string {
  const b = box('.lf')
  const L = [
    // y, duration, delay, size, color, path
    [70, 26, 0, 24, 1, 'a'], [130, 31, 6, 20, 2, 'a'], [40, 23, 12, 22, 3, 'a'], [190, 34, 17, 18, 1, 'a'],
    [100, 28, 21, 23, 2, 'a'], [160, 37, 3, 17, 3, 'a'], [230, 30, 25, 20, 1, 'a'],
    [420, 14, 2, 22, 1, 'r'], [560, 17, 9, 19, 3, 'r'], [300, 15, 5, 21, 2, 'l'], [520, 18, 11, 18, 1, 'l'],
  ]
  L.forEach(([y, d, dl, fs, col, p], i) => {
    b.at(0, 0, i % 3 === 1 ? '❧' : '❦', `--y:${y}px;font-size:${fs}px;fill:var(--lf${col});animation:lf${p} ${d}s linear -${dl}s infinite`)
  })
  add('.lf{fill-opacity:var(--lfo)}.lf>text{transform-box:fill-box;transform-origin:center}')
  // across the top band
  add('@keyframes lfa{0%{translate:-60px var(--y);rotate:0deg}25%{translate:380px calc(var(--y) + 34px);rotate:200deg}50%{translate:800px calc(var(--y) - 10px);rotate:380deg}75%{translate:1220px calc(var(--y) + 28px);rotate:560deg}100%{translate:1680px calc(var(--y) + 8px);rotate:760deg}}')
  // right margin, off the right edge
  add('@keyframes lfr{0%{translate:1170px var(--y);rotate:0deg;opacity:0}10%{opacity:1}50%{translate:1420px calc(var(--y) + 40px);rotate:220deg}100%{translate:1680px calc(var(--y) + 10px);rotate:480deg;opacity:1}}')
  // left margin, fading before the chat column
  add('@keyframes lfl{0%{translate:-40px var(--y);rotate:0deg;opacity:0}10%{opacity:1}55%{translate:220px calc(var(--y) + 36px);rotate:240deg}85%{opacity:1}100%{translate:420px calc(var(--y) + 14px);rotate:420deg;opacity:0}}')
  return `<g class="lf">${b.html()}</g>`
}

// ------------------------------------------------------------------ wind spiral
const SP_X = 600
const SP_Y = 112
const SP_FS = 16
// the tilde, the flat tilde and the dot of Menlo as pen strokes, in ems above
// the baseline: a start point, then quadratic curves
const PEN: Record<string, number[][]> = {
  '~': [[0.04, 0.26], [0.105, 0.41], [0.17, 0.41], [0.21, 0.41], [0.3, 0.315], [0.39, 0.217], [0.43, 0.217], [0.505, 0.217], [0.565, 0.36]],
  '∼': [[0.043, 0.285], [0.12, 0.343], [0.19, 0.343], [0.24, 0.343], [0.3, 0.315], [0.36, 0.284], [0.42, 0.284], [0.49, 0.284], [0.559, 0.341]],
  '·': [[0.283, 0.378], [0.301, 0.378], [0.318, 0.378], [0.318, 0.347], [0.318, 0.317], [0.301, 0.317], [0.283, 0.317], [0.283, 0.347], [0.283, 0.378]],
}
// writes a run of those glyphs along one arm of the spiral
function spiralArm(run: string, phase: number, th0: number, th1: number): string {
  const adv = SP_FS * (0.602 - 0.12)
  const at = (th: number) => {
    const r = 10 + th * 8.2
    return [Math.cos(th + phase) * r, Math.sin(th + phase) * r]
  }
  const pts: number[][] = []
  for (let th = th0; th <= th1 + 1e-6; th += 0.12) pts.push(at(th))
  let d = ''
  let seg = 0
  let done = 0 // length of the arm before this segment
  for (let i = 0; i < run.length; i++) {
    const mid = (i + 0.5) * adv
    let len = 0
    while (seg < pts.length - 1) {
      len = Math.hypot(pts[seg + 1][0] - pts[seg][0], pts[seg + 1][1] - pts[seg][1])
      if (done + len >= mid) break
      done += len
      seg++
    }
    if (seg >= pts.length - 1) break
    const pen = PEN[run[i]]
    if (!pen) continue
    const [x0, y0] = pts[seg]
    const ux = (pts[seg + 1][0] - x0) / len
    const uy = (pts[seg + 1][1] - y0) / len
    pen.forEach(([gx, gy], k) => {
      const a = mid - done + gx * SP_FS - adv / 2
      const n = gy * SP_FS
      d += `${k === 0 ? 'M' : k % 2 ? 'Q' : ' '}${f1(x0 + ux * a + uy * n)} ${f1(y0 + uy * a - ux * n)}`
    })
  }
  return `<path d="${d}"/>`
}
function windSpiral(): string {
  // wind lines: runs of tildes with short gaps, deterministic
  const runs = (n: number, seed: number) => {
    let s = ''
    for (let i = 0; s.length < n; i++) {
      const len = 2 + Math.floor(hash(i, 1, seed) * 5)
      s += (hash(i, 2, seed) < 0.3 ? '∼' : '~').repeat(len) + ' '.repeat(1 + Math.floor(hash(i, 3, seed) * 3)) + (hash(i, 4, seed) < 0.35 ? '· ' : '')
    }
    return s
  }
  const s1 = runs(110, 81)
  const s2 = runs(80, 82)
  const body = `<g class="sp"><g>${spiralArm(s1, 0, 0.6, 4 * Math.PI)}${spiralArm(s2, Math.PI, 0.6, 3.4 * Math.PI)}</g></g>`
  // a circular spiral turning inside a flattening group: the swirl stays an
  // ellipse lying in the sky while it turns. That uneven scale makes the browser
  // redraw it on every frame: cheap for pen strokes, very slow for turned text
  add(`.sp{fill:none;stroke:var(--sp);stroke-width:1.6px;opacity:var(--spo);transform:translate(${SP_X}px,${SP_Y}px) scale(1.35,.72)}.sp>g{will-change:transform;animation:spin 90s linear infinite}.sp>g>:nth-child(2){opacity:.6}@keyframes spin{to{rotate:360deg}}`)
  return body
}

// ------------------------------------------------------------------ build
export function hiddenVillageSvg(): string {
  css = []
  for (const k of Object.keys(grids)) delete grids[k]

  const sky = buildSky()
  buildMountains()
  buildValley()
  buildHills()
  // village, far to near (painter's order within the town plane)
  HOUSES.slice(0, 3).forEach(house)
  tower()
  HOUSES.slice(8, 11).forEach(house)
  walk(180, 330, 548)
  walk(1250, 1420, 598)
  HOUSES.slice(11, 13).forEach(house)
  HOUSES.slice(3, 6).forEach(house)
  stall()
  HOUSES.slice(6, 8).forEach(house)
  HOUSES.slice(13).forEach(house)

  // haze: town rows high on the slopes sit further away
  const far = (r: number) => Math.round(clamp((640 - r * LH) / 9, 0, 34))
  const mix = (n: string, k = 1) => (r: number) => `fill:color-mix(in srgb,var(--hz) ${Math.round(far(r) * k)}%,var(--${n}))`

  // back pass: ranges, waterfall, far valley roofs (under the haze)
  const ba = box('.ga')
  emitLayer(ba, 'far', 'mf')
  emitLayer(ba, 'mid', 'mm')
  emitLayer(ba, 'mid', 'wf', () => 'filter:var(--wfg)', [], (r) => `animation:fall 1.4s steps(2,end) -${f1((r % 7) * 0.2)}s infinite`)
  emitLayer(ba, 'mid', 'wm', (_r, i) => `animation:mist 6s ease-in-out -${i * 2}s infinite alternate`)
  emitLayer(ba, 'val', 'hv')
  add('@keyframes fall{0%,100%{opacity:1}50%{opacity:.62}}@keyframes mist{from{opacity:.55;translate:-4px 0}to{opacity:1;translate:4px 0}}')
  add('#haze-grad>:nth-child(1){stop-color:var(--hz);stop-opacity:var(--hzo)}#haze-grad>:nth-child(2){stop-color:var(--hz);stop-opacity:calc(var(--hzo)*.55)}#haze-grad>:nth-child(3){stop-color:var(--hz);stop-opacity:0}')
  add('.hz{x:0;y:0;width:1600px;height:900px;fill:url(#haze-grad)}')
  // front pass: hillsides and the village
  const bb = box('.gb')
  emitLayer(bb, 'hill', 'hl', mix('hl'))
  emitLayer(bb, 'hill', 'tr', mix('tr'))
  emitLayer(bb, 'town', 'wl', mix('wl'))
  emitLayer(bb, 'town', 'wi', () => 'filter:var(--gw)')
  emitLayer(bb, 'town', 'wy', (r) => `${mix('wy', 0.5)(r)};filter:var(--gw)`)
  emitLayer(bb, 'town', 'wd', mix('wd'), [['lat', 'lt']])
  emitLayer(bb, 'town', 'rs', mix('rs'))
  emitLayer(bb, 'town', 'rf', mix('rf'))
  const spiral = windSpiral()

  const defs =
    '<linearGradient id="sky-grad" x2="0" y2="1"><stop/><stop offset=".3"/><stop offset=".55"/><stop offset="1"/></linearGradient>' +
    '<radialGradient id="sun-glow"><stop/><stop offset="1"/></radialGradient>' +
    '<radialGradient id="haze-grad" cx=".5" cy=".66" r=".44"><stop/><stop offset=".55"/><stop offset="1"/></radialGradient>' +
    glowDefs()

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}' +
    `.ga,.gb{font-size:${FS}px}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const body = [
    `<defs>${defs}</defs>`,
    sky,
    spiral,
    `<g class="ga">${ba.html()}</g>`,
    '<rect class="hz"/>',
    `<g class="gb">${bb.html()}</g>`,
    curtain(),
    lanterns(),
    steam(),
    leaves(),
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
