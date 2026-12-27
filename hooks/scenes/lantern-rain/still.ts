// lantern-rain.ts - a rainy one-point-perspective alley drawn in block and
// half-block glyphs, as one CSS-animated SVG. Dependency-free, deterministic:
// lanternRainSvg() returns the same string on every call.
//
// Built for the same host budget as forest.ts: glyph rows are attribute-less
// <text> elements placed and colored by `parent>:nth-child(i)` rules, no
// bracket characters reach the markup, and the stylesheet does the work.
//
// Composition (1600x900, vanishing point at 800,430):
//  - both alley walls are a per-cell "shader": each grid cell is projected back
//    onto the wall plane (depth z, height h) and becomes body, ledge, window,
//    shopfront or fire escape. Near cells are dense, far cells thin out and a
//    haze sits over the alley's far end, so the chat column stays calm.
//  - the busy, bright detail is the top band (wires with paper lanterns) and
//    the margins (blade signs, shop lanterns, a cat on a sill, puddle
//    reflections)
//  - rain is two glyph <pattern> tiles; every tile is its own falling piece
//    that dims on its way over the middle.
// Speed: only transform and opacity move, always on a <g> around still text, so
// each glow is drawn once. Turning text is redrawn all the time, so inside a
// swaying lantern the glowing text has its own layer. No mask over the rain, still parts are together.
// Light: overcast grey-blue morning, unlit colored signs, drizzle.
// Dark: night, glowing red/amber/teal signs, lit windows, heavier rain.
// Grid metrics follow Menlo (the macOS face of the monospace stack): advance
// .602em, full block from .77em above the baseline to .25em below.
// @ts-nocheck

const W = 1600
const H = 900
const FS = 18
const CW = FS * 0.602
const LH = FS // the block is 1.02em tall: rows overlap a hair, so no seams
const BL = FS * 0.77
const COLS = Math.ceil(W / CW) + 1
const ROWS = Math.ceil(H / LH) + 1
const VX = 800
const VY = 430
const ZREF = 368 // |x - VX| of the wall at depth z = 1
const H_ST = 306 // wall height units: street level at z = 1 sits at y = 736
const H_ROOF = 470 // roof is H_ROOF above the vanishing line at z = 1
const ZEND = 1.84 // walls stop here (x 600 / 1000)
const FH = 110 // floor height in wall units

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
const DEG = 180 / Math.PI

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
  // a moving piece: the <g> carries the motion, the text in it (and its glow)
  // stays still, so it is drawn once and only slid, turned or faded after that
  const mv = (x: number, y: number, s: string, own: string, motion: string) => {
    kids.push(`<g><text>${esc(s)}</text></g>`)
    const k = `${sel}>:nth-child(${kids.length})`
    add(`${k}{${motion}}${k}>text{transform:translate(${f1(x)}px,${f1(y)}px)${own ? ';' + own : ''}}`)
  }
  return { sel, kids, raw, at, mv, html: () => kids.join('') }
}

// 2x2 bitmap cells to quadrant blocks (UL=1, UR=2, LL=4, LR=8)
const QUAD = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'
function quads(bm: string[]): string[] {
  const out: string[] = []
  const px = (x: number, y: number) => (bm[y] && bm[y][x] === '#' ? 1 : 0)
  for (let y = 0; y < bm.length; y += 2) {
    let s = ''
    for (let x = 0; x < bm[0].length; x += 2) s += QUAD[px(x, y) | (px(x + 1, y) << 1) | (px(x, y + 1) << 2) | (px(x + 1, y + 1) << 3)]
    out.push(s)
  }
  return out
}

// ------------------------------------------------------------------ char layers
// One layer = one color role on the shared grid; it emits one <text> per
// non-empty row, trimmed to its first and last glyph.
type Layer = { ch: string[] }
const layers: Record<string, Layer> = {}
const L = (name: string): Layer => (layers[name] ||= { ch: Array(COLS * ROWS).fill(' ') })
function put(name: string, c: number, r: number, ch: string) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return
  L(name).ch[r * COLS + c] = ch
}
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
  s0: '#a3b2c1', s1: '#c4ced7', s2: '#dce1e5', s3: '#e6e8e9',
  hz: '#e3e7ea', hzo: '.86', cl: '#eef1f3', clo: '.5',
  wa: '#aab4bd', wa2: '#8996a3', wc: '#7f8b97', wc2: '#66727f',
  wn: '#7f8c99', wy: '#efd6a6', wt: '#9fc9c5',
  fe: '#47505b',
  st: '#97a3ae', ct: '#2a3038', ce: '#2a3038',
  wi: '#46505b', lr: '#cf4c3b', la: '#d6963a', lrc: '#e2705a', lac: '#e8b35e', lk: '#4b525b', lt: '#d6963a',
  sp: '#4d5660', sf: '#323a43', sr: '#e0675c', sa: '#e0a64a', sc: '#55b3ad',
  rr: '#c4685c', ra: '#cc9c57', rc: '#5a9e9a', rro: '.62',
  rn: '#61778b', rao: '.42', rbo: '.12',
  gr: 'none', ga: 'none', gc: 'none', gw: 'none', fk: '1',
}
const DARK: Record<string, string> = {
  s0: '#080b17', s1: '#0d1124', s2: '#17153a', s3: '#24183a',
  hz: '#15122c', hzo: '.6', cl: '#2c2748', clo: '.55',
  wa: '#06080f', wa2: '#0e0a1a', wc: '#141a2b', wc2: '#2a1a33',
  wn: '#192034', wy: '#ffc46b', wt: '#52cfc4',
  fe: '#3a435b',
  st: '#272e48', ct: '#020306', ce: '#ffd36b',
  wi: '#323a52', lr: '#ff4b3a', la: '#ffb03c', lrc: '#ff8a5c', lac: '#ffd889', lk: '#1c2030', lt: '#ffb03c',
  sp: '#0b0e18', sf: '#3b4257', sr: '#ff5466', sa: '#ffc04a', sc: '#46f2dc',
  rr: '#ff5466', ra: '#ffb03c', rc: '#46f2dc', rro: '.9',
  rn: '#b4c6ee', rao: '.6', rbo: '.7',
  gr: 'drop-shadow(0 0 4px #ff3048) drop-shadow(0 0 16px #ff304899)',
  ga: 'drop-shadow(0 0 4px #ffa62a) drop-shadow(0 0 16px #ffa62a99)',
  gc: 'drop-shadow(0 0 4px #1ff0d4) drop-shadow(0 0 16px #1ff0d499)',
  gw: 'drop-shadow(0 0 6px #ffb14e77)',
  fk: '.15',
}

// ------------------------------------------------------------------ wall shader
const zAt = (x: number) => ZREF / Math.abs(x - VX)
const FE0 = 0.6 // right-wall depth range of the fire escape
const FE1 = 0.92

// floors k >= 1: window band [WIN0, WIN1] above the ledge at k*FH
const WIN0 = 10
const WIN1 = 70
const BAY = 64 // depth units per window bay (depth d = z * ZREF)
const CAT_BAY = 3 // the window behind the cat is always lit
const CAT_FLOOR = 3

function buildWalls() {
  for (let c = 0; c < COLS; c++) {
    const x = (c + 0.5) * CW
    const side = x < VX ? -1 : 1
    const z = zAt(x)
    if (z > ZEND) continue
    const d = z * ZREF
    const bayF = d / BAY
    const bay = Math.floor(bayF)
    const bu = bayF - bay // 0..1 across the bay (toward the far end)
    const far = clamp((z - 0.6) / (ZEND - 0.6), 0, 1)
    for (let r = 0; r < ROWS; r++) {
      const y0 = r * LH
      const y1 = y0 + LH
      const hT = H_ST - (y0 - VY) * z // height above street, cell top
      const hB = H_ST - (y1 - VY) * z // cell bottom
      const hM = (hT + hB) / 2
      const top = H_ST + H_ROOF
      if (hB >= top) continue // sky
      if (hT <= 0) continue // street
      const span = hT - hB
      if (hT > top) {
        // roofline: lower eighths for a smooth slanted edge
        const g = ' ▁▂▃▄▅▆▇█'[clamp(Math.round(((top - hB) / span) * 8), 0, 8)]
        if (g !== ' ') put('wc', c, r, g)
        continue
      }
      if (hB < 0) {
        // wall base: upper blocks
        const f = hT / span
        put('wc', c, r, f > 0.7 ? '█' : f > 0.35 ? '▀' : '▔')
        continue
      }
      if (hT > top - 18) {
        put('wc', c, r, '█') // cornice
        continue
      }
      const k = Math.floor(hM / FH)
      const v = hM - k * FH
      // weathered body under everything: low-frequency stains, thinning with
      // depth (partial glyphs on top must not let the sky show through)
      const nz = vnoise(c * 0.09, r * 0.16, side < 0 ? 3 : 4) * 0.75 + vnoise(c * 0.45, r * 0.5, 9) * 0.25
      const t = nz * 0.6 + far * 0.9
      const body = t < 0.42 ? '█' : t < 0.78 ? '▓' : t < 1.08 ? '▒' : t < 1.3 ? '░' : ' '
      if (body !== ' ') put('wa', c, r, body)
      // floor ledges
      let ledge = false
      for (const lk of [Math.floor(hB / FH), Math.floor(hT / FH)]) {
        const lh = lk * FH
        if (lk >= 1 && lh >= hB && lh <= hT) {
          put('wc', c, r, (lh - hB) / span > 0.5 ? '▀' : '▄')
          ledge = true
        }
      }
      if (ledge) continue
      // fire escape on the near right wall (iron in front of the wall)
      if (side > 0 && z > FE0 && z < FE1 && k >= 1 && k <= 5) {
        const fe = fireEscape(d, hT, hB, k)
        if (fe) {
          put('fe', c, r, fe)
          if (fe === '═' || fe === '─') continue
        }
      }
      if (k === 0) {
        // ground floor: lit shop window or a ribbed shutter
        const shop = hash(bay, side, 77) < 0.6 && z > 0.72 && z < 1.3
        if (v > 18 && v < 72 && bu > 0.1 && bu < 0.9) {
          if (shop && (bu < 0.6 || v > 60)) put('wy', c, r, '▪')
          else if (!shop) put('wc', c, r, z < 1.1 ? '═' : '-')
        }
        continue
      }
      // upper floors: windows
      if (v >= WIN0 && v <= WIN1 && bu > 0.24 && bu < 0.7) {
        const wid = hash(bay * 31 + side, k, 11)
        const lit = wid < 0.22 || (side > 0 && k === CAT_FLOOR && bay === CAT_BAY)
        const tv = !lit && wid > 0.93 && z > 1.0 && z < 1.45 && k >= 2
        const g = z < 1.0 ? '■' : z < 1.4 ? '▪' : '·'
        put(lit ? 'wy' : tv ? 'wt' : 'wn', c, r, g)
      }
    }
  }
}

// fire escape glyph for a cell on the right wall (d = depth units, floor k)
function fireEscape(d: number, hT: number, hB: number, k: number): string {
  const lo = FE0 * ZREF
  const hi = FE1 * ZREF
  const plat = k * FH + 2
  const rail = k * FH + 36
  if (plat >= hB && plat <= hT) return '═'
  if (rail >= hB && rail <= hT) return '─'
  if (hB > k * FH && hT < rail + 2 && ((d - lo) / 22) % 1 < 0.12) return '│'
  if (k <= 4) {
    // stairs: zig-zag from one platform to the next
    const t = (d - lo) / (hi - lo)
    const up = k % 2 ? t : 1 - t
    const hl = k * FH + 2 + up * FH
    if (hl >= hB && hl <= hT && t > 0.05 && t < 0.95) return k % 2 ? '╲' : '╱'
  }
  return ''
}

// ------------------------------------------------------------------ far end
// a cross-street building at depth 2.5 and a skyline behind it, kept faint
function buildFar() {
  const zF = 2.5
  const topF = VY - 300 / zF
  const botF = VY + H_ST / zF
  for (let c = 0; c < COLS; c++) {
    const x = (c + 0.5) * CW
    if (zAt(x) <= ZEND) continue
    for (let r = 0; r < ROWS; r++) {
      const y = r * LH + LH / 2
      const sky = VY - (520 + 260 * vnoise(Math.floor(c / 4) * 0.9, 0, 21)) / 3.6
      if (y > sky && y < topF) {
        if (hash(c, r, 22) < 0.42) put('wa', c, r, '░')
        continue
      }
      if (y >= topF && y < botF) {
        const u = (x - 600) / 400
        const fh = FH / zF
        const fl = Math.floor((botF - y) / fh)
        const lv = (botF - y) % fh
        const col = Math.floor(u * 14)
        const inCol = (u * 14) % 1 > 0.25 && (u * 14) % 1 < 0.8
        if (fl >= 1 && lv > 12 && lv < 28 && inCol && hash(col, fl, 25) < 0.7) {
          put(hash(col, fl, 23) < 0.2 ? 'wy' : 'wn', c, r, '▪')
          continue
        }
        if (hash(c, r, 24) < 0.34) put('wa', c, r, '░')
      }
    }
  }
}

// ------------------------------------------------------------------ street
type Puddle = { x: number; y: number; rx: number; ry: number }
const PUDDLES: Puddle[] = [
  { x: 410, y: 838, rx: 120, ry: 50 },
  { x: 1196, y: 832, rx: 130, ry: 54 },
  { x: 770, y: 662, rx: 64, ry: 8 },
  { x: 900, y: 744, rx: 84, ry: 12 },
]
const inPuddle = (x: number, y: number) => PUDDLES.findIndex(p => ((x - p.x) / p.rx) ** 2 + ((y - p.y) / p.ry) ** 2 < 1)

function buildStreet() {
  for (let r = 0; r < ROWS; r++) {
    const y0 = r * LH
    const y = y0 + LH / 2
    if (y <= VY + 4) continue
    const z = H_ST / (y - VY)
    if (z > ZEND + 0.6) continue
    for (let c = 0; c < COLS; c++) {
      const x0 = c * CW
      const x = x0 + CW / 2
      const X = (x - VX) * z
      if (Math.abs(X) >= ZREF) continue
      const pi = inPuddle(x, y)
      if (pi >= 0) {
        const h = hash(c, r, 40)
        const p = PUDDLES[pi]
        const e = ((x - p.x) / p.rx) ** 2 + ((y - p.y) / p.ry) ** 2
        if (e > 0.78) put('st', c, r, h < 0.6 ? '‿' : '_')
        else if (h < 0.3) put('st', c, r, h < 0.1 ? '≈' : '~')
        continue
      }
      // curbs: lines toward the vanishing point
      let curb = ''
      for (const cx of [-290, 290]) {
        const sx = VX + cx / z
        if (sx >= x0 && sx < x0 + CW) curb = cx < 0 ? '╱' : '╲'
      }
      if (curb) {
        put('st', c, r, curb)
        continue
      }
      // pavers and wet sheen, sparse in the middle
      const mid = clamp(1 - Math.abs(X) / 300, 0, 1)
      const dens = (Math.abs(X) > 290 ? 0.36 : 0.2) * (1 - mid * 0.75) * clamp(1.4 - z * 0.35, 0.4, 1)
      const h = hash(c, r, 41)
      if (h < dens) put('st', c, r, h < dens * 0.3 ? '▁' : h < dens * 0.6 ? '_' : h < dens * 0.85 ? '·' : '‗')
    }
  }
}

// ------------------------------------------------------------------ sky
function buildSky(): string {
  const o: string[] = []
  add('#sky-grad>:nth-child(1){stop-color:var(--s0)}#sky-grad>:nth-child(2){stop-color:var(--s1)}#sky-grad>:nth-child(3){stop-color:var(--s2)}#sky-grad>:nth-child(4){stop-color:var(--s3)}')
  add('.bg{x:-100px;y:-100px;width:1800px;height:1100px;fill:url(#sky-grad)}')
  o.push('<rect class="bg"/>')
  // low cloud streaks, drifting
  const b = box('.cl')
  for (let i = 0; i < 4; i++) {
    let s = ''
    for (let k = 0; k < 120; k++) {
      const v = vnoise(k * 0.08, i * 1.7, 50) * 0.8 + vnoise(k * 0.3, i, 51) * 0.2
      s += v > 0.58 ? '░' : ' '
    }
    b.mv(420 - (i % 2) * 50, 20 + i * 34, s.replace(/\s+$/, ''), '', `animation-delay:-${i * 9}s`)
  }
  add('.cl{font-size:13px;fill:var(--cl);fill-opacity:var(--clo)}.cl>g{animation:cld 60s ease-in-out infinite alternate}@keyframes cld{from{transform:translate(-30px,0) rotate(.001deg)}to{transform:translate(30px,0) rotate(.001deg)}}')
  o.push(`<g class="cl">${b.html()}</g>`)
  return o.join('')
}

// ------------------------------------------------------------------ wires + lanterns
type Wire = { ax: number; ay: number; bx: number; by: number; sag: number; n: number; fs: number }
const WIRES: Wire[] = [
  { ax: 468, ay: 16, bx: 1134, by: 28, sag: 60, n: 7, fs: 24 },
  { ax: 522, ay: 106, bx: 1080, by: 114, sag: 42, n: 6, fs: 19 },
  { ax: 570, ay: 186, bx: 1030, by: 190, sag: 26, n: 5, fs: 14 },
]
const wireY = (w: Wire, t: number) => w.ay + (w.by - w.ay) * t + w.sag * 4 * t * (1 - t)

function buildWires(): string {
  const b = box('.wr')
  WIRES.forEach((w, wi) => {
    const segs = 6
    const fs = 12 - wi * 2
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs
      const t1 = (i + 1) / segs
      const ax = w.ax + (w.bx - w.ax) * t0
      const bx = w.ax + (w.bx - w.ax) * t1
      const ay = wireY(w, t0)
      const by = wireY(w, t1)
      const th = Math.atan2(by - ay, bx - ax)
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / (fs * 0.602)))
      // '─' sits .26em above the baseline: shift so the glyph middle is on the line
      b.at(ax + fs * 0.26 * Math.sin(th), ay + fs * 0.26 * Math.cos(th), '─'.repeat(n), `font-size:${fs}px`, th * DEG)
    }
  })
  add('.wr{fill:var(--wi)}')
  return `<g class="wr">${b.html()}</g>`
}

function buildLanterns(): string {
  const b = box('.ln')
  WIRES.forEach((w, wi) => {
    for (let i = 0; i < w.n; i++) {
      const t = (i + 0.5) / w.n
      const x = w.ax + (w.bx - w.ax) * t
      const y = wireY(w, t)
      const red = (i + wi) % 2 === 0
      const fs = w.fs
      b.mv(
        x - fs * 0.5,
        y + fs * 0.98,
        '◖◗',
        `font-size:${fs}px;fill:var(--${red ? 'lr' : 'la'});filter:var(--${red ? 'gr' : 'ga'})`,
        `transform-origin:${f1(x)}px ${f1(y)}px;animation-delay:-${f1(hash(i, wi, 60) * 5)}s`,
      )
    }
  })
  add('.ln text{letter-spacing:-.2em;will-change:transform}.ln>g{will-change:transform;animation:sway 4.6s ease-in-out infinite alternate}@keyframes sway{from{transform:rotate(-5deg)}to{transform:rotate(5deg)}}')
  return `<g class="ln">${b.html()}</g>`
}

// big paper lanterns at the near shopfronts: cap, ribbed body, tassel
function bigLantern(x: number, y: number, fs: number, red: boolean, delay: number): string {
  const cls = `bl${Math.round(x)}`
  const b = box(`.${cls}`)
  const cw = fs * 0.602
  const col = red ? 'lr' : 'la'
  const rows: [string, string, number][] = [
    ['lk', '▂▂', 1],
    [col, '▗██▖', 0],
    [col + 'c', '████', 0],
    [col, '▝██▘', 0],
    ['lk', '▔▔', 1],
    ['lt', '╏', 1.5],
  ]
  rows.forEach(([role, s, off], i) => b.at(x - 2 * cw + off * cw, y + i * fs * 0.9, s, `fill:var(--${role})`))
  add(`.${cls}{font-size:${fs}px;transform-origin:${x}px ${f1(y - fs)}px;will-change:transform;animation:sway 5.2s ease-in-out ${-delay}s infinite alternate}.${cls}>:nth-child(n+2):nth-child(-n+4){filter:var(--${red ? 'gr' : 'ga'});will-change:transform}`)
  return `<g class="${cls}">${b.html()}</g>`
}

// ------------------------------------------------------------------ signs
// blade signs face the viewer; letters stack vertically on a dark plate
type Sign = { x: number; y: number; fs: number; text: string[]; col: 'r' | 'a' | 'c' }
const SIGNS: Sign[] = [
  { x: 352, y: 286, fs: 26, text: ['N', 'O', 'O', 'D', 'L', 'E'], col: 'r' },
  { x: 1262, y: 250, fs: 30, text: ['T', 'E', 'A'], col: 'c' },
  { x: 524, y: 196, fs: 15, text: ['╤', '╬', '╪'], col: 'a' },
  { x: 1074, y: 214, fs: 15, text: ['┿', '╋', '╫', '╦'], col: 'r' },
  { x: 586, y: 262, fs: 10, text: ['B', 'A', 'R'], col: 'c' },
  { x: 1018, y: 270, fs: 10, text: ['╬', '╤'], col: 'a' },
]

function buildSign(s: Sign, i: number): string {
  const b = box(`.sn${i}`)
  const step = s.fs * 1.16
  const hgt = s.text.length * step + s.fs * 0.45
  const pw = s.fs * 1.3
  // a rotated row spans from .25em left of its baseline start to .77em right
  const vbar = (cx: number, fs: number, g: string, decl: string) => {
    const n = Math.ceil(hgt / (fs * 0.602))
    b.at(cx - fs * 0.26, s.y, g.repeat(n), `font-size:${f1(fs)}px;${decl}`, 90)
  }
  vbar(s.x, pw / 1.02, '█', 'fill:var(--sp)') // plate
  vbar(s.x - pw / 2, s.fs * 0.8, '─', 'fill:var(--sf)') // frame
  vbar(s.x + pw / 2, s.fs * 0.8, '─', 'fill:var(--sf)')
  const side = s.x < VX ? -1 : 1
  const afs = s.fs * 0.7
  const arm = 2 * afs * 0.602
  b.at(side < 0 ? s.x - pw / 2 - arm : s.x + pw / 2, s.y + afs * 0.5, '━━', `font-size:${f1(afs)}px;fill:var(--sf)`)
  s.text.forEach((ch, k) => b.at(s.x - s.fs * 0.301, s.y + (k + 1) * step - s.fs * 0.05, ch, ''))
  add(`.sn${i}{font-size:${s.fs}px;font-weight:700}.sn${i}>:nth-child(n+5){fill:var(--s${s.col});filter:var(--g${s.col})}`)
  return `<g class="sn${i}">${b.html()}</g>`
}

// horizontal OPEN box over the near right shop; flickers at night
function buildOpen(): string {
  const b = box('.op')
  const x = 1318
  const y = 590
  const fs = 17
  const cw = fs * 0.602
  b.at(x, y, '┌────┐', 'fill:var(--sf)')
  b.at(x, y + fs * 1.05, '│    │', 'fill:var(--sf)')
  b.at(x, y + fs * 2.1, '└────┘', 'fill:var(--sf)')
  b.mv(x + cw, y + fs * 1.05, 'OPEN', 'fill:var(--sa);filter:var(--ga)', 'animation:flk 7s steps(1,end) infinite')
  add(`.op{font-size:${fs}px;font-weight:700}`)
  add('@keyframes flk{0%,100%{opacity:1}61%{opacity:var(--fk)}62%{opacity:1}64%{opacity:var(--fk)}66%{opacity:1}83%{opacity:var(--fk)}84%{opacity:1}}')
  return `<g class="op">${b.html()}</g>`
}

// ------------------------------------------------------------------ reflections
// broken, rippled rows of sign color in the near puddles; each row wobbles
function buildReflections(): string {
  const b = box('.rf')
  const fs = 15
  const cw = fs * 0.602
  const refl = (p: Puddle, sx: number, width: number, cols: string[], seed: number) => {
    const step = 9.5
    const rows = Math.floor((p.ry * 2 - 8) / step)
    for (let r = 0; r < rows; r++) {
      const y = p.y - p.ry + 12 + r * step
      const e = 1 - ((y - 4 - p.y) / p.ry) ** 2
      if (e <= 0.1) continue
      const half = Math.min(width * (0.8 + 0.9 * (r / rows)), p.rx * Math.sqrt(e) * 0.92)
      const shift = Math.sin(r * 1.9 + seed) * 7
      const n = Math.round((half * 2) / cw)
      let s = ''
      for (let k = 0; k < n; k++) {
        const h = hash(k, r, seed)
        const edge = Math.abs(k - n / 2) / (n / 2)
        s += h < 0.1 + edge * 0.4 ? ' ' : h < 0.55 ? '▬' : h < 0.75 ? '━' : h < 0.88 ? '═' : '-'
      }
      const role = cols[r % cols.length]
      const lead = s.length - s.trimStart().length
      b.mv(sx - half + shift + lead * cw, y, s.trim(), `fill:var(--${role})`, `animation-delay:-${f1(r * 0.37 + seed * 0.1)}s;animation-duration:${f1(2.2 + hash(r, seed, 3) * 1.6)}s`)
    }
  }
  refl(PUDDLES[0], 392, 40, ['rr', 'rr', 'ra', 'rr'], 1)
  refl(PUDDLES[1], 1214, 44, ['rc', 'rc', 'ra', 'rc'], 2)
  add(`.rf{font-size:${fs}px;fill-opacity:var(--rro)}.rf>g{animation:wob 2.6s ease-in-out infinite alternate}@keyframes wob{from{transform:translate(-6px,0) rotate(.001deg)}to{transform:translate(6px,0) rotate(.001deg)}}`)
  return `<g class="rf">${b.html()}</g>`
}

// ------------------------------------------------------------------ cat
// a cat sitting on the sill of a lit window on the near right wall, in
// profile facing the alley; its tail hangs over the ledge and flicks
const CAT_BM = [
  '.#...#........',
  '.##.##........',
  '.#####........',
  '######........',
  '.#####........',
  '..####........',
  '..######......',
  '..#######.....',
  '..########....',
  '..#########...',
  '..#########...',
  '..##########..',
  '..##########..',
  '.###.########.',
]
const TAIL_BM = ['.#', '.#', '.#', '#.', '#.', '.#']

function buildCat(): { cat: string; tail: string } {
  const fs = 14
  const cw = fs * 0.602
  const lh = fs * 0.97 // quadrant rows overlap a hair: no seams through the body
  // sill: the ledge under the always-lit window (right wall, floor CAT_FLOOR)
  const z = (CAT_BAY + 0.52) * BAY / ZREF
  const sx = VX + ZREF / z
  const sy = VY + (H_ST - CAT_FLOOR * FH) / z
  const rows = quads(CAT_BM)
  const x0 = sx - 3 * cw
  const y0 = sy - rows.length * lh
  const b = box('.cat')
  rows.forEach((s, i) => {
    const a = s.search(/\S/)
    b.at(x0 + a * cw, y0 + i * lh + fs * 0.77, s.trim(), '')
  })
  b.at(x0 + 0.6 * cw, y0 + lh * 1.05 + fs * 0.77, '·', 'fill:var(--ce);filter:var(--ga)')
  add(`.cat{font-size:${fs}px;fill:var(--ct);stroke:var(--ct);stroke-width:1px}.cat>:last-child{stroke:none}`)
  const t = box('.tail')
  const tr = quads(TAIL_BM)
  const tx = x0 + 6 * cw
  tr.forEach((s, i) => b && t.at(tx, sy + i * lh + fs * 0.77, s, ''))
  add(`.tail{font-size:${fs}px;fill:var(--ct);transform-origin:${f1(tx + cw * 0.5)}px ${f1(sy)}px;will-change:transform;animation:tl 6s ease-in-out infinite}@keyframes tl{0%,70%,100%{transform:rotate(0deg)}76%{transform:rotate(18deg)}82%{transform:rotate(-8deg)}88%{transform:rotate(12deg)}94%{transform:rotate(0deg)}}`)
  return { cat: `<g class="cat">${b.html()}</g>`, tail: `<g class="tail">${t.html()}</g>` }
}

// ------------------------------------------------------------------ rain
// each tile row is one <text> of glyphs and gaps, rotated to the fall angle
function rainTile(id: string, w: number, hgt: number, n: number, fs: number, glyphs: string[], seed: number): string {
  const b = box(`#${id}`)
  const cols = Math.floor((w * 0.84) / (fs * 0.602))
  for (let i = 0; i < n; i++) {
    let s = ''
    for (let k = 0; k < cols; k++) s += hash(k, i, seed) < 0.16 ? glyphs[Math.floor(hash(k, i, seed + 1) * glyphs.length)] : ' '
    const y = fs * 1.2 + ((i + 0.5 * hash(i, 2, seed)) / n) * (hgt - fs * 3)
    const a = s.length - s.trimStart().length
    if (s.trim()) b.at(w * 0.06 + a * fs * 0.602, y, s.trim(), '', 15)
  }
  add(`#${id}{font-size:${fs}px}`)
  return `<pattern id="${id}" width="${w}" height="${hgt}" patternUnits="userSpaceOnUse">${b.html()}</pattern>`
}

function buildRain(): { defs: string; body: string } {
  const defs = rainTile('rain-a', 150, 160, 4, 11, ['|', "'", ',', '|', '¦'], 31) + rainTile('rain-b', 240, 260, 3, 18, ['|', '|', '│'], 32)
  // how strong the rain is at a point: thin over the middle, full at the edges
  const fade = (x: number, y: number) => {
    const d = Math.hypot((x - 800) / 800, (y - 666) / 450)
    return d < 0.6 ? 0.2 + (d / 0.6) * 0.22 : d < 1 ? 0.42 + ((d - 0.6) / 0.4) * 0.58 : 1
  }
  // one <g> per pattern tile that crosses the picture on its way: it falls a
  // whole number of tiles, so the loop has no seam, and fades as it goes
  const field = (cls: string, w: number, h: number, dx: number, dy: number) => {
    const o: string[] = []
    for (let r = -Math.ceil(dy / h); r * h < H; r++)
      for (let c = 0; c * w < W - dx; c++) {
        const x = c * w
        const y = r * h
        // on screen at some moment of the fall?
        const t0 = Math.max(0, (x - W) / -dx, (-h - y) / dy)
        const t1 = Math.min(1, (x + w) / -dx, (H - y) / dy)
        if (t0 >= t1) continue
        const at = (t: number) => String(Math.round(fade(x + w / 2 + dx * t, y + h / 2 + dy * t) * 100) / 100)
        o.push(`<g><rect x="${x}" y="${y}"/></g>`)
        add(`.${cls}>:nth-child(${o.length}){--a:${at(0)};--b:${at(1 / 3)};--c:${at(2 / 3)};--d:${at(1)}}`)
      }
    add(`.${cls} rect{width:${w}px;height:${h}px}`)
    return `<g class="${cls}">${o.join('')}</g>`
  }
  const body = field('ra', 150, 160, -150, 480) + field('rb', 240, 260, -240, 780)
  const fall = (n: string, dx: number, dy: number) => {
    const at = (t: number) => `opacity:var(--${'abcd'[t]});transform:translate(${(dx * t) / 3}px,${(dy * t) / 3}px)`
    return `@keyframes ${n}{0%{${at(0)}}33.333%{${at(1)}}66.667%{${at(2)}}100%{${at(3)}}}`
  }
  add('.rn{fill:var(--rn)}.rn>g>g{opacity:var(--a)}')
  add(`.ra rect{fill:url(#rain-a);fill-opacity:var(--rao)}.ra>g{animation:rfa 1.5s linear infinite}${fall('rfa', -150, 480)}`)
  add(`.rb rect{fill:url(#rain-b);fill-opacity:var(--rbo)}.rb>g{animation:rfb .8s linear infinite}${fall('rfb', -240, 780)}`)
  return { defs, body: `<g class="rn">${body}</g>` }
}

// splashes: small rings popping on the near puddles
function buildSplash(): string {
  const b = box('.spl')
  const pts = [[330, 840], [440, 856], [390, 874], [1170, 834], [1290, 856], [1340, 830], [1210, 872], [290, 862]]
  pts.forEach(([x, y], i) => b.mv(x, y, '◦', '', `transform-origin:${x + 3}px ${y - 3}px;animation-delay:-${f1(hash(i, 9, 70) * 2.4)}s;animation-duration:${f1(1.6 + hash(i, 8, 70))}s`))
  add('.spl{font-size:12px;fill:var(--rn)}.spl text{will-change:transform}.spl>g{animation:spl 2s ease-out infinite;opacity:0}@keyframes spl{0%{opacity:0;transform:scale(.3,.2)}10%{opacity:.9}60%{opacity:0;transform:scale(2.2,.9)}100%{opacity:0;transform:scale(1,1)}}')
  return `<g class="spl">${b.html()}</g>`
}

// ------------------------------------------------------------------ build
export function lanternRainSvg(): string {
  css = []
  for (const k of Object.keys(layers)) delete layers[k]

  buildWalls()
  buildFar()
  buildStreet()
  const rain = buildRain()
  const sky = buildSky()
  const wet = (n: string) => (r: number) => `fill:color-mix(in srgb,var(--${n}2) ${Math.round(clamp((r * LH - 120) / 7.2, 0, 100))}%,var(--${n}))`
  const walls = emitLayer('wa', wet('wa')) + emitLayer('wc', wet('wc'))
  const wins =
    emitLayer('wn') +
    emitLayer('wy', () => 'filter:var(--gw)') +
    emitLayer('wt', (_r, i) => `animation:tv 3.${i % 7}s steps(2,end) infinite`)
  add('@keyframes tv{0%,100%{opacity:1}50%{opacity:.55}}')
  const iron = emitLayer('fe')
  const street = emitLayer('st')

  add('#haze-grad>:nth-child(1){stop-color:var(--hz);stop-opacity:var(--hzo)}#haze-grad>:nth-child(2){stop-color:var(--hz);stop-opacity:calc(var(--hzo)*.5)}#haze-grad>:nth-child(3){stop-color:var(--hz);stop-opacity:0}')
  add('.hz{x:0;y:0;width:1600px;height:900px;fill:url(#haze-grad)}')

  const farSigns = SIGNS.map((s, i) => (s.fs < 20 ? buildSign(s, i) : '')).join('')
  const nearSigns = SIGNS.map((s, i) => (s.fs >= 20 ? buildSign(s, i) : '')).join('')

  const defs =
    '<linearGradient id="sky-grad" x2="0" y2="1"><stop/><stop offset=".35"/><stop offset=".6"/><stop offset="1"/></linearGradient>' +
    '<radialGradient id="haze-grad" cx=".5" cy=".56" r=".34"><stop/><stop offset=".6"/><stop offset="1"/></radialGradient>' +
    rain.defs

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}' +
    `[class^=l-]{font-size:${FS}px}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const cat = buildCat()
  const body = [
    `<defs>${defs}</defs>`,
    sky,
    walls,
    wins,
    iron,
    street,
    farSigns,
    '<rect class="hz"/>',
    buildWires(),
    nearSigns,
    cat.cat,
    // everything above holds still (but for the clouds) and is drawn once;
    // from here on it is all small moving pieces
    buildOpen(),
    buildLanterns(),
    bigLantern(300, 568, 17, true, 1.2),
    bigLantern(412, 556, 15, false, 2.9),
    bigLantern(1196, 560, 15, true, 0.4),
    buildReflections(),
    cat.tail,
    rain.body,
    buildSplash(),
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
