// the-wall.ts - "The Wall": a colossal wall of ice seen from below at an
// angle, drawn in block glyphs, as one CSS-animated SVG. Dependency-free,
// deterministic: theWallSvg() returns the same string on every call.
//
// Built for the same host budget as forest.ts: glyph rows are attribute-less
// <text> elements placed and colored by `parent>:nth-child(i)` rules, glows
// are CSS drop-shadow(), and no bracket characters reach the markup.
//
// Composition (1600x900):
//  - the wall face is a per-cell shader on a receding plane: top edge
//    T(x) = 150 + .085x, base B(x) = 860 - .06x (vanishing point far right).
//    Courses converge on the vanishing point, joints shrink with depth. The
//    middle (the chat column) is smooth pale ice; texture, cracks and the
//    zigzag stairs live in the margins.
//  - top band: snow-capped parapet with icicles, watchers' torches, a timber
//    watch-post with a brazier, a big moon with a dragon gliding across it,
//    stars and an aurora (dark only).
//  - base: snow drifts in the middle, dark snowy pines in the margins only.
//  - snow is two glyph <pattern> tiles on moving rects, faded over the middle.
// Light: overcast winter day. Dark: moonlit night, orange fire.
// Grid metrics follow Menlo: advance .602em, full block .77em above the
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
const T = (x: number) => 150 + 0.085 * x // wall top edge
const B = (x: number) => 860 - 0.06 * x // wall base
const VPX = 710 / 0.145 // where T and B meet
const U = (x: number) => (x * VPX) / (VPX - x) // along-wall distance
const NC = 15 // courses top to base
const CAPH = 13 // snow cap thickness at x = 0
const EIGHTHS = ' ▁▂▃▄▅▆▇█'
const BLEN = 74 // block length in U units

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

// ------------------------------------------------------------------ CSS sink
let css: string[] = []
const add = (s: string) => css.push(s)

function box(sel: string) {
  const kids: string[] = []
  const raw = (s: string, decl = '') => {
    kids.push(s)
    if (decl) add(`${sel}>:nth-child(${kids.length}){${decl}}`)
  }
  const at = (x: number, y: number, s: string, decl = '') =>
    raw(`<text>${esc(s)}</text>`, `transform:translate(${f1(x)}px,${f1(y)}px)${decl ? ';' + decl : ''}`)
  return { sel, kids, raw, at, html: () => kids.join('') }
}

// 2x2 bitmap cells to quadrant blocks (UL=1, UR=2, LL=4, LR=8)
const QUAD = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'

// Rasterize an inside(x, y) test onto a quadrant grid at font size fs.
// Returns rows of glyphs; full cells may be swapped by `fill(c, r)`.
function raster(x0: number, y0: number, cols: number, rows: number, fs: number, inside: (x: number, y: number) => boolean, fill = (_c: number, _r: number) => '█') {
  const cw = fs * 0.602
  const lh = fs * 0.97
  const out: string[] = []
  for (let r = 0; r < rows; r++) {
    let s = ''
    for (let c = 0; c < cols; c++) {
      let m = 0
      for (let q = 0; q < 4; q++) {
        const px = x0 + c * cw + ((q & 1) + 0.5) * cw * 0.5
        const py = y0 + r * lh + ((q >> 1) + 0.5) * lh * 0.5
        if (inside(px, py)) m |= 1 << q
      }
      s += m === 15 ? fill(c, r) : QUAD[m]
    }
    out.push(s)
  }
  return out
}
// emit raster rows into a box, trimming leading/trailing blanks
function emitRows(b: ReturnType<typeof box>, rows: string[], x0: number, y0: number, fs: number, decl: (i: number) => string = () => '') {
  const cw = fs * 0.602
  const lh = fs * 0.97
  rows.forEach((s, i) => {
    if (!s.trim()) return
    const a = s.length - s.trimStart().length
    b.at(x0 + a * cw, y0 + i * lh + fs * 0.77, s.trim(), decl(i))
  })
}

// ------------------------------------------------------------------ char layers
type Layer = { ch: string[] }
const layers: Record<string, Layer> = {}
const L = (name: string): Layer => (layers[name] ||= { ch: Array(COLS * ROWS).fill(' ') })
function put(name: string, c: number, r: number, ch: string) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return
  L(name).ch[r * COLS + c] = ch
}
const get = (name: string, c: number, r: number) => (c < 0 || r < 0 || c >= COLS || r >= ROWS ? ' ' : L(name).ch[r * COLS + c])
function emitLayer(name: string, decl: (r: number, i: number) => string = () => ''): string {
  const g = L(name)
  const b = box(`.l-${name}`)
  let i = 0
  for (let r = 0; r < ROWS; r++) {
    let a = -1
    let e = -1
    for (let c = 0; c < COLS; c++) {
      if (g.ch[r * COLS + c] === ' ') continue
      if (a < 0) a = c
      e = c
    }
    if (a < 0) continue
    const s = g.ch.slice(r * COLS + a, r * COLS + e + 1).join('')
    b.at(a * CW, r * LH + BL, s, decl(r, i++))
  }
  add(`.l-${name}{fill:var(--${name})}`)
  return `<g class="l-${name}">${b.html()}</g>`
}

// ------------------------------------------------------------------ palette
const LIGHT: Record<string, string> = {
  s0: '#a3aeb9', s1: '#c3cad2', s2: '#d8dde2', s3: '#e3e6e9',
  cl: '#f1f3f5', clo: '.55', sr: '#ffffff', sro: '0', au: '#7fd8b6', auo: '0',
  mo: '#f6f7f8', moo: '.8', mg: 'drop-shadow(0 0 18px #ffffffcc)',
  dr: '#3c444c', dro: '.85',
  wb: '#b0c5d6', ia: '#d9e6ef', ia2: '#c9dae7', mw: '#ffffff', mwo: '0',
  ck: '#8fb2cc', cf: '#b2c8d8', cg: 'none',
  cap: '#f8fafb', capg: 'none', ic: '#c2d4e2',
  stp: '#8ea6b9',
  tb: '#4d4239', tbs: '#f3f6f8', fi: '#e0873a', fi2: '#f0b45a', fg: 'drop-shadow(0 0 3px #f09a4a88)',
  tc: '#d98a3c', tp: '#6b5f55',
  sg: '#eef3f6', sg2: '#e2eaf0', pn: '#2e3c3d', pn2: '#3b4a4a', ps: '#f4f7f8',
  sn: '#ffffff', sao: '.9', sbo: '.85',
}
const DARK: Record<string, string> = {
  s0: '#02040a', s1: '#060b18', s2: '#0c1628', s3: '#13223a',
  cl: '#1d2a44', clo: '.6', sr: '#d6e4ff', sro: '1', au: '#4fe0ae', auo: '.5',
  mo: '#eef2f8', moo: '1', mg: 'drop-shadow(0 0 14px #b9d6ff99) drop-shadow(0 0 60px #7fb0ff55)',
  dr: '#010205', dro: '1',
  wb: '#0a1424', ia: '#1e3858', ia2: '#10203a', mw: '#7fb4ff', mwo: '.16',
  ck: '#8cc2f0', cf: '#33587e', cg: 'drop-shadow(0 0 2px #5aa8ff77)',
  cap: '#d4e6f8', capg: 'drop-shadow(0 0 6px #8fc4ff88)', ic: '#86b2da',
  stp: '#4f75a0',
  tb: '#120e0c', tbs: '#9eb6d0', fi: '#ff9a2e', fi2: '#ffd27a', fg: 'drop-shadow(0 0 4px #ff8a1e) drop-shadow(0 0 16px #ff7a1499)',
  tc: '#ffab45', tp: '#1d1712',
  sg: '#2c4467', sg2: '#1c3150', pn: '#03070b', pn2: '#071017', ps: '#7d9cbd',
  sn: '#e6f0ff', sao: '.75', sbo: '.6',
}

// ------------------------------------------------------------------ wall shader
const calmAt = (x: number) => clamp(1.25 - Math.abs(x - 800) / 300, 0, 1) // 1 in the chat column
const DRIFT = (x: number) => B(x) - 16 - 34 * vnoise(x / 90, 0, 5) - 22 * vnoise(x / 23, 1, 6)

function buildWall() {
  for (let c = 0; c < COLS; c++) {
    const x = (c + 0.5) * CW
    const tY = T(x)
    const u = U(x)
    const calm = calmAt(x)
    for (let r = 0; r < ROWS; r++) {
      const y0 = r * LH
      const y1 = y0 + LH
      if (y1 <= tY) continue
      const capB = tY + CAPH * (1 - x / VPX)
      if (y0 < capB) {
        // snow cap of constant thickness: lower eighths of snow, then lower
        // eighths of ice drawn over it
        const g = EIGHTHS[clamp(Math.round(((y1 - tY) / LH) * 8), 0, 8)]
        if (g !== ' ') put('cap', c, r, g)
        const gi = EIGHTHS[clamp(Math.round(((y1 - capB) / LH) * 8), 0, 8)]
        if (gi !== ' ') put('ia', c, r, gi)
        continue
      }
      const bY = B(x)
      if (y0 >= bY) continue
      const ym = (y0 + y1) / 2
      const v = (ym - tY) / (bY - tY)
      const k = Math.floor(v * NC)
      // course line crossing this cell?
      let course = false
      for (const kk of [k, k + 1]) {
        if (kk < 1 || kk >= NC) continue
        const yl = tY + (kk / NC) * (bY - tY)
        if (yl >= y0 && yl < y1) course = true
      }
      // vertical joint (staggered per course); joint width shrinks with depth
      const ju = u / BLEN + (k % 2) * 0.5 + (k % 3) * 0.17
      const uw = (U(x + CW / 2) - U(x - CW / 2)) / BLEN
      const jf = ju - Math.floor(ju)
      const joint = jf < uw
      // weathering
      const nz = vnoise(u / 60, v * 9, 3) * 0.7 + vnoise(u / 14, v * 30, 4) * 0.3
      const frost = clamp((v - 0.78) * 3, 0, 1) // spray near the base
      let g = '█'
      // melt runs: vertical streaks hanging from the parapet
      const run = vnoise(u / 11, 0, 13)
      const runLen = 0.15 + 0.55 * vnoise(u / 37, 2, 14)
      const streak = run > 0.66 && v < runLen && hash(c, r, 15) > calm * 0.85
      const tex = nz + frost * 0.35 - calm * 0.42 + (streak ? 0.3 : 0)
      if (tex > 0.78) g = '▒'
      else if (tex > 0.64) g = '▓'
      if (course && hash(c, r, 7) > calm * 0.55) g = '▇'
      else if (joint && hash(c, r, 8) > calm * 0.9) g = '▉'
      put('ia', c, r, g)
    }
  }
}

// icicles hang under the parapet lip
function buildIcicles() {
  for (let c = 0; c < COLS; c++) {
    const x = (c + 0.5) * CW
    const r = Math.floor((T(x) + LH) / LH) + 1
    const h = hash(c, 0, 12)
    if (h < 0.34) put('ic', c, r, h < 0.08 ? '▼' : h < 0.2 ? '╿' : '▾')
    if (h < 0.05) put('ic', c, r + 1, '╵')
  }
}

// cracks: random walks of ╱ ╲ ┆ down the face
function walk(layer: string, c: number, r: number, n: number, seed: number, branch = true) {
  let dir = hash(c, r, seed) < 0.5 ? -1 : 1
  for (let i = 0; i < n; i++) {
    const h = hash(i, seed, 30)
    if (h < 0.12) dir = -dir
    const g = h > 0.74 ? '┆' : dir < 0 ? '╱' : '╲'
    if (g !== '┆') {
      // ╲ going down moves right, ╱ going down moves left
      if (g === '╱') c -= 1
      put(layer, c, r, g)
      if (g === '╲') c += 1
    } else put(layer, c, r, g)
    r += 1
    if (branch && hash(i, seed, 31) < 0.14 && i > 1) walk(layer, c + (dir < 0 ? 2 : -2), r, 3 + Math.floor(hash(i, seed, 32) * 4), seed * 7 + i, false)
  }
}
function buildCracks() {
  const col = (x: number) => Math.round(x / CW)
  const row = (y: number) => Math.round(y / LH)
  // margins: long, branching
  walk('ck', col(300), row(250), 11, 1)
  walk('ck', col(430), row(500), 8, 2)
  walk('ck', col(1210), row(300), 10, 4)
  walk('ck', col(1520), row(320), 8, 5)
  walk('ck', col(1250), row(560), 6, 6)
  // the chat column: a couple of faint hairlines only
  walk('cf', col(610), row(400), 4, 8, false)
  walk('cf', col(1010), row(600), 3, 9, false)
}

// stairs cut into the face, zigzagging up the margins
function buildStairs() {
  const flight = (c0: number, r0: number, n: number, right: boolean) => {
    // from (c0, r0) climbing n rows, 2 columns per row
    for (let i = 0; i < n; i++) {
      const c = right ? c0 + i * 2 : c0 - i * 2
      const r = r0 - i
      if (right) {
        put('stp', c, r, '▄')
        put('stp', c + 1, r, '▟')
      } else {
        put('stp', c, r, '▄')
        put('stp', c - 1, r, '▙')
      }
    }
    return right ? [c0 + n * 2, r0 - n] : [c0 - n * 2, r0 - n]
  }
  const landing = (c: number, r: number, w: number, dir: number, lamp: boolean) => {
    for (let i = 0; i < w; i++) put('stp', c + i * dir, r, '▄')
    if (lamp) put('lt', c + Math.floor(w / 2) * dir, r - 1, '•')
  }
  // right margin: from the drifts up to the watch-post
  let p = [Math.round(1290 / CW), 41]
  const rightPlan = [[true, 6], [false, 6], [true, 6], [false, 4]]
  rightPlan.forEach(([dir, n], i) => {
    const q = flight(p[0], p[1], n as number, dir as boolean)
    landing(q[0], q[1], 3, dir ? 1 : -1, i % 2 === 0)
    p = [q[0] + (dir ? 2 : -2), q[1] - 1]
  })
  // left margin
  p = [Math.round(286 / CW), 42]
  const leftPlan = [[true, 7], [false, 7], [true, 7], [false, 6]]
  leftPlan.forEach(([dir, n], i) => {
    const q = flight(p[0], p[1], n as number, dir as boolean)
    landing(q[0], q[1], 3, dir ? 1 : -1, i % 2 === 1)
    p = [q[0] + (dir ? 2 : -2), q[1] - 1]
  })
}

// snow drifts against the base and the ground in front
function buildSnow() {
  for (let c = 0; c < COLS; c++) {
    const x = (c + 0.5) * CW
    const dY = DRIFT(x)
    for (let r = 0; r < ROWS; r++) {
      const y0 = r * LH
      const y1 = y0 + LH
      if (y1 <= dY) continue
      if (y0 < dY) {
        const g = ' ▁▂▃▄▅▆▇█'[clamp(Math.round(((y1 - dY) / LH) * 8), 0, 8)]
        if (g !== ' ') put('sg', c, r, g)
        continue
      }
      put('sg', c, r, hash(c, r, 50) < 0.08 ? '▓' : '█')
    }
  }
}

// pines in the margins: slim tiered spires of ▲, snow on the tier tips
type Pine = { x: number; base: number; h: number }
function buildPines() {
  const pines: Pine[] = []
  // back row along the drifts, front row along the bottom edge
  const back = [24, 96, 168, 232, 300, 372, 1196, 1262, 1336, 1404, 1470, 1536, 1594]
  back.forEach((x, i) => pines.push({ x, base: DRIFT(x) + 30, h: 6 + Math.floor(hash(i, 1, 60) * 5) }))
  const front = [56, 140, 214, 286, 352, 418, 1172, 1236, 1306, 1384, 1456, 1528, 1590]
  front.forEach((x, i) => pines.push({ x, base: 912, h: 9 + Math.floor(hash(i, 2, 61) * 7) - (x > 400 && x < 1200 ? 3 : 0) }))
  for (const p of pines) {
    const cc = Math.round(p.x / CW)
    const rb = Math.floor(p.base / LH)
    for (let i = 0; i < p.h; i++) {
      const r = rb - p.h + i
      // tiers: each 3 rows wide, stepping back in at the next tier's tip
      const tier = Math.floor(i / 3)
      const hw = i === 0 ? 0 : Math.min(4, Math.floor((i % 3) * 0.7 + tier * 0.6 + 0.4))
      for (let d = -hw; d <= hw; d++) {
        const c = cc + d
        const x = (c + 0.5) * CW
        if (x > 452 && x < 1148) continue
        const tip = i % 3 === 0 && i > 0 && Math.abs(d) === hw && hash(c, r, 62) < 0.8
        const edge = Math.abs(d) === hw && i % 3 === 2 && hash(c, r, 63) < 0.35
        put(tip || edge ? 'ps' : 'pn', c, r, '▲')
        if (tip || edge) put('pn', c, r, ' ')
        else put('ps', c, r, ' ')
      }
    }
  }
}

// ------------------------------------------------------------------ sky
function buildSky(): string {
  add('#sky-grad>:nth-child(1){stop-color:var(--s0)}#sky-grad>:nth-child(2){stop-color:var(--s1)}#sky-grad>:nth-child(3){stop-color:var(--s2)}#sky-grad>:nth-child(4){stop-color:var(--s3)}')
  add('.bg{x:-100px;y:-100px;width:1800px;height:1100px;fill:url(#sky-grad)}')
  const o: string[] = ['<rect class="bg"/>']
  // stars: one row per sky row, avoiding the moon
  const sb = box('.st')
  for (let r = 0; r < 16; r++) {
    let s = ''
    for (let c = 0; c < COLS; c++) {
      const x = (c + 0.5) * CW
      const y = r * LH + 9
      const h = hash(c, r, 80)
      const nearMoon = Math.hypot(x - MX, y - MY) < MR + 40
      s += y < T(x) - 24 && !nearMoon && h < 0.045 ? (h < 0.006 ? '✦' : h < 0.016 ? '+' : h < 0.03 ? '·' : '˙') : ' '
    }
    const a = s.length - s.trimStart().length
    if (s.trim()) sb.at(a * CW, r * LH + BL, s.trim(), `animation-delay:-${f1(hash(r, 3, 81) * 6)}s;animation-duration:${f1(3 + hash(r, 4, 81) * 4)}s`)
  }
  add('.st{font-size:14px;fill:var(--sr);opacity:var(--sro)}.st>text{animation:tw 4s ease-in-out infinite alternate}@keyframes tw{from{opacity:1}to{opacity:.45}}')
  o.push(`<g class="st">${sb.html()}</g>`)
  // low cloud streaks, drifting
  const b = box('.cl')
  for (let i = 0; i < 5; i++) {
    let s = ''
    for (let k = 0; k < 150; k++) {
      const v = vnoise(k * 0.07, i * 1.7, 50) * 0.8 + vnoise(k * 0.3, i, 51) * 0.2
      s += v > 0.6 ? (v > 0.72 ? '▒' : '░') : ' '
    }
    const a = s.length - s.trimStart().length
    b.at(-40 + (i % 2) * 70 + a * 13 * 0.602, 30 + i * 26, s.trim(), `animation-delay:-${i * 11}s`)
  }
  add('.cl{font-size:13px;fill:var(--cl);opacity:var(--clo)}.cl>text{animation:cld 70s ease-in-out infinite alternate}@keyframes cld{from{translate:-40px 0}to{translate:40px 0}}')
  o.push(`<g class="cl">${b.html()}</g>`)
  return o.join('')
}

// aurora: a curtain of rays hanging from a sinuous ribbon, high on the
// left; each row ripples on its own delay
function buildAurora(): string {
  const b = box('.au')
  const fs = 14
  const cw = fs * 0.602
  const lh = fs * 1.02
  const top = (x: number) => 26 + 20 * Math.sin(x / 160 + 0.6) + 9 * Math.sin(x / 53)
  for (let r = 0; r < 9; r++) {
    let s = ''
    const y = 8 + r * lh
    for (let k = 0; k < 120; k++) {
      const x = (k + 0.5) * cw
      const fade = clamp(1.3 - Math.abs(x - 470) / 400, 0, 1)
      const len = (34 + 70 * vnoise(k * 0.18, 0, 91)) * fade
      const d = (y - top(x)) / Math.max(len, 1) // 0 at the ribbon, 1 at the ray's end
      const ray = hash(k, 0, 92) < 0.78
      if (d < -0.12 || d > 1 || !ray || fade <= 0) s += ' '
      else if (d < 0.08) s += '▒'
      else if (d < 0.3) s += hash(k, r, 93) < 0.5 ? '┃' : '│'
      else if (d < 0.65) s += '│'
      else s += hash(k, r, 94) < 0.6 ? '╎' : '┊'
    }
    const a = s.length - s.trimStart().length
    if (s.trim()) b.at(a * cw, y + fs * 0.77, s.trim(), `animation-delay:-${f1(r * 1.1)}s`)
  }
  add(`.au{font-size:${fs}px;fill:var(--au);opacity:var(--auo);filter:drop-shadow(0 0 6px var(--au))}.au>text{animation:aur 9s ease-in-out infinite alternate}@keyframes aur{0%{translate:-10px 0;opacity:.6}50%{opacity:1}100%{translate:10px 0;opacity:.7}}`)
  return `<g class="au">${b.html()}</g>`
}

// ------------------------------------------------------------------ moon + dragon
const MX = 1180
const MY = 118
const MR = 80
function buildMoon(): string {
  const fs = 12
  const cw = fs * 0.602
  const lh = fs * 0.97
  const cols = Math.ceil((MR * 2 + 8) / cw)
  const rows = Math.ceil((MR * 2 + 8) / lh)
  const x0 = MX - (cols * cw) / 2
  const y0 = MY - (rows * lh) / 2
  const inside = (x: number, y: number) => Math.hypot(x - MX, y - MY) < MR
  const maria = (c: number, r: number) => {
    const x = x0 + (c + 0.5) * cw
    const y = y0 + (r + 0.5) * lh
    const n = vnoise((x - MX) / 34, (y - MY) / 30, 70) * 0.75 + vnoise((x - MX) / 12, (y - MY) / 10, 71) * 0.25
    const rim = Math.hypot(x - MX, y - MY) / MR
    return n > 0.66 && rim < 0.9 ? '▓' : n > 0.6 && rim < 0.9 ? '▒' : '█'
  }
  const b = box('.mo')
  emitRows(b, raster(x0, y0, cols, rows, fs, inside, maria), x0, y0, fs)
  add(`.mo{font-size:${fs}px;fill:var(--mo);opacity:var(--moo);filter:var(--mg)}`)
  return `<g class="mo">${b.html()}</g>`
}

// a generic winged silhouette, flying right; shapes in px around the body
type P = [number, number]
function inPoly(x: number, y: number, pts: P[]) {
  let ins = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]
    const [xj, yj] = pts[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins
  }
  return ins
}
function nearCurve(x: number, y: number, a: P, m: P, e: P, w0: number, w1: number) {
  for (let i = 0; i <= 24; i++) {
    const t = i / 24
    const px = (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * m[0] + t * t * e[0]
    const py = (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * m[1] + t * t * e[1]
    const w = w0 + (w1 - w0) * t
    if (Math.hypot(x - px, y - py) < w / 2) return true
  }
  return false
}
const NEAR_WING: P[] = [[18, -4], [6, -40], [-2, -66], [-30, -74], [-78, -84], [-56, -62], [-72, -54], [-46, -44], [-58, -30], [-34, -22], [-36, -8], [-18, -2]]
const FAR_WING: P[] = [[24, -6], [32, -36], [40, -60], [22, -52], [24, -40], [12, -36], [14, -22], [4, -12]]
const HEAD: P[] = [[64, -30], [74, -34], [96, -26], [98, -22], [80, -18], [66, -18]]
function dragonAt(x: number, y: number) {
  if (((x / 30) ** 2 + ((y - 1) / 9) ** 2) < 1) return true // body
  if (inPoly(x, y, NEAR_WING) || inPoly(x, y, FAR_WING) || inPoly(x, y, HEAD)) return true
  if (nearCurve(x, y, [22, -2], [52, -6], [68, -24], 12, 7)) return true // neck
  if (nearCurve(x, y, [-24, 2], [-76, 16], [-136, -4], 14, 5)) return true // tail
  if (inPoly(x, y, [[-132, -12], [-156, -6], [-134, 4], [-130, -4]])) return true // tail tip
  if (nearCurve(x, y, [70, -30], [62, -38], [56, -44], 3, 1.5)) return true // horn
  if (nearCurve(x, y, [-6, 6], [-4, 14], [6, 16], 5, 3)) return true // tucked leg
  if (nearCurve(x, y, [14, 6], [16, 12], [24, 14], 5, 3)) return true
  return false
}
function buildDragon(): string {
  const fs = 10
  const cw = fs * 0.602
  const lh = fs * 0.97
  const dx = MX - 4 // rest pose: across the moon
  const dy = MY + 18
  const x0 = dx - 168
  const y0 = dy - 90
  const cols = Math.ceil(272 / cw)
  const rows = Math.ceil(112 / lh)
  const b = box('.dg')
  emitRows(b, raster(x0, y0, cols, rows, fs, (x, y) => dragonAt(x - dx, y - dy)), x0, y0, fs)
  add(`.dg{font-size:${fs}px;fill:var(--dr);stroke:var(--dr);stroke-width:.7px;opacity:var(--dro);animation:fly 64s linear -19.2s infinite}`)
  // crosses the moon at 30% of the cycle, then waits off-screen
  add('@keyframes fly{0%{translate:-1520px 34px}42%{translate:600px -14px}100%{translate:600px -14px}}')
  add(`.dg>text{animation:bob 3.2s ease-in-out infinite alternate}@keyframes bob{from{translate:0 -3px}to{translate:0 3px}}`)
  return `<g class="dg">${b.html()}</g>`
}

// ------------------------------------------------------------------ fire
// watchers' torches along the parapet
const TORCHES = [150, 372, 590, 812, 1030, 1538]
function buildTorches(): string {
  const b = box('.tc')
  TORCHES.forEach((x, i) => {
    const s = clamp(1 - x / 4000, 0.6, 1)
    const fs = 17 * s
    const y = T(x) + 2
    b.at(x - fs * 0.3, y - 2, '╽', `font-size:${f1(fs)}px;fill:var(--tp)`)
    b.at(x - fs * 0.3, y - fs * 0.9, '▲', `font-size:${f1(fs * 0.8)}px;fill:var(--tc);filter:var(--fg);transform-origin:${f1(x)}px ${f1(y - fs * 0.9)}px;animation:flk ${f1(0.9 + hash(i, 0, 40) * 0.8)}s ease-in-out -${f1(hash(i, 1, 40))}s infinite alternate`)
  })
  add('@keyframes glim{from{opacity:1}to{opacity:.55}}@keyframes flk{0%{opacity:1;scale:1 1}40%{opacity:.7;scale:.85 1.15}70%{opacity:.95;scale:1.1 .9}100%{opacity:.8;scale:.95 1.08}}')
  return `<g class="tc">${b.html()}</g>`
}

// timber watch-post on the parapet, brazier burning inside
const PX = 1388
function buildPost(): string {
  const fs = 16
  const cw = fs * 0.602
  const base = T(PX) + 6
  const rowsSpec: [string, string][] = [
    ['tbs', ' ▁▄▄▄▄▄▄▄▁ '],
    ['tb', '◢█████████◣'],
    ['tb', '  ▐     ▌  '],
    ['fi2', '    ▴▲▴    '],
    ['fi', '   ▲▲█▲▲   '],
    ['tb', '  ▐◥███◤▌  '],
    ['tb', '▀▀▀▀▀▀▀▀▀▀▀'],
    ['tb', '  ▐╲   ╱▌  '],
    ['tb', '  ▐ ╲ ╱ ▌  '],
    ['tb', '  ▐  ╳  ▌  '],
  ]
  const b = box('.wp')
  const x0 = PX - 5.5 * cw
  const y0 = base - rowsSpec.length * fs * 0.98
  rowsSpec.forEach(([role, s], i) => {
    const a = s.length - s.trimStart().length
    const anim = role.startsWith('fi') ? `;filter:var(--fg);transform-origin:${f1(PX)}px ${f1(y0 + (i + 1) * fs * 0.98)}px;animation:flk ${i === 3 ? '0.7' : '1.1'}s ease-in-out ${i === 3 ? '-0.3' : '0'}s infinite alternate` : ''
    b.at(x0 + a * cw, y0 + i * fs * 0.98 + fs * 0.77, s.trim(), `fill:var(--${role})${anim}`)
  })
  // glow spill on the parapet under the post
  add(`.wp{font-size:${fs}px}`)
  return `<g class="wp">${b.html()}</g>`
}

// ------------------------------------------------------------------ snowfall
function snowTile(id: string, w: number, hgt: number, n: number, fs: number, glyphs: string[], seed: number, dens: number): string {
  const b = box(`#${id}`)
  const cols = Math.floor((w * 0.9) / (fs * 0.602))
  for (let i = 0; i < n; i++) {
    let s = ''
    for (let k = 0; k < cols; k++) s += hash(k, i, seed) < dens ? glyphs[Math.floor(hash(k, i, seed + 1) * glyphs.length)] : ' '
    const y = fs + ((i + 0.6 * hash(i, 2, seed)) / n) * (hgt - fs * 1.5)
    const a = s.length - s.trimStart().length
    if (s.trim()) b.at(w * 0.04 + a * fs * 0.602, y, s.trim())
  }
  add(`#${id}{font-size:${fs}px}`)
  return `<pattern id="${id}" width="${w}" height="${hgt}" patternUnits="userSpaceOnUse">${b.html()}</pattern>`
}
function buildSnowfall(): { defs: string; body: string } {
  const defs =
    snowTile('snow-a', 260, 240, 9, 11, ['·', '·', '∙', '•'], 31, 0.05) +
    snowTile('snow-b', 460, 420, 8, 16, ['•', '•', '·'], 32, 0.022) +
    '<radialGradient id="snow-fade" cx=".5" cy=".58" r=".5"><stop/><stop offset=".55"/><stop offset="1"/></radialGradient>' +
    '<mask id="snow-mask"><rect class="sm"/></mask>'
  add('#snow-fade>:nth-child(1){stop-color:#fff;stop-opacity:.22}#snow-fade>:nth-child(2){stop-color:#fff;stop-opacity:.45}#snow-fade>:nth-child(3){stop-color:#fff;stop-opacity:1}')
  add('.sm{x:0;y:0;width:1600px;height:900px;fill:url(#snow-fade)}')
  add('#snow-a,#snow-b{fill:var(--sn)}.sn{mask:url(#snow-mask)}.sn rect{x:-400px;y:-900px;width:2400px;height:2100px}')
  add('.sa{opacity:var(--sao);animation:sway 7s ease-in-out infinite alternate}.sa rect{fill:url(#snow-a);animation:sfa 14s linear infinite}@keyframes sfa{to{translate:-260px 720px}}')
  add('.sb{opacity:var(--sbo);animation:sway 5s ease-in-out -2s infinite alternate}.sb rect{fill:url(#snow-b);animation:sfb 9s linear infinite}@keyframes sfb{to{translate:-460px 840px}}')
  add('@keyframes sway{from{translate:-14px 0}to{translate:14px 0}}')
  return { defs, body: '<g class="sn"><g class="sa"><rect/></g><g class="sb"><rect/></g></g>' }
}

// ------------------------------------------------------------------ build
export function theWallSvg(): string {
  css = []
  for (const k of Object.keys(layers)) delete layers[k]

  buildWall()
  buildIcicles()
  buildCracks()
  buildStairs()
  buildSnow()
  buildPines()
  const snow = buildSnowfall()

  const sky = buildSky()
  const shade = (a: string, b2: string, from: number, span: number) => (r: number) =>
    `fill:color-mix(in srgb,var(--${b2}) ${Math.round(clamp(((r * LH - from) / span) * 100, 0, 100))}%,var(--${a}))`
  const wall =
    '<path class="wb" d="M-20 148L1620 288V900H-20Z"/>' +
    emitLayer('cap') +
    emitLayer('ia', shade('ia', 'ia2', 200, 600)) +
    '<rect class="mw"/>' +
    emitLayer('cf') +
    emitLayer('ck') +
    emitLayer('ic') +
    emitLayer('stp') +
    emitLayer('lt', (_r, i) => `animation:glim ${f1(1 + (i % 3) * 0.3)}s ease-in-out -${f1(i * 0.4)}s infinite alternate`)
  add('.wb{fill:var(--wb)}.l-ck{filter:var(--cg)}.l-cap{filter:var(--capg)}.l-lt{fill:var(--tc)!important;filter:var(--fg)}')
  add('#moon-wash>:nth-child(1){stop-color:var(--mw);stop-opacity:var(--mwo)}#moon-wash>:nth-child(2){stop-color:var(--mw);stop-opacity:0}')
  add('.mw{x:0;y:0;width:1600px;height:900px;fill:url(#moon-wash)}')
  const ground = emitLayer('sg', shade('sg', 'sg2', 760, 140)) + emitLayer('pn', shade('pn2', 'pn', 500, 300)) + emitLayer('ps')

  const defs =
    '<linearGradient id="sky-grad" x2="0" y2="1"><stop/><stop offset=".12"/><stop offset=".24"/><stop offset=".34"/></linearGradient>' +
    '<radialGradient id="moon-wash" cx=".72" cy=".2" r=".6"><stop/><stop offset="1"/></radialGradient>' +
    snow.defs

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}' +
    `[class^=l-]{font-size:${FS}px}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const body = [
    `<defs>${defs}</defs>`,
    sky,
    buildAurora(),
    buildMoon(),
    buildDragon(),
    wall,
    buildTorches(),
    buildPost(),
    ground,
    snow.body,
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
