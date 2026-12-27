// glowfall.ts - floating stone mountains over a rainforest, drawn in text
// glyphs, as one CSS-animated SVG. Dependency-free, deterministic:
// glowfallSvg() returns the same string on every call.
//
// Built for the host budget in forest.ts: glyph rows are attribute-less
// <text> elements placed and colored by `parent>:nth-child(i)` rules,
// glows are CSS drop-shadow, and no bracket characters reach the
// markup. The stylesheet does the work.
//
// Composition (1600x900):
//  - floating islands sit in the top band and the side margins: a grid
//    "shader" turns each cell inside an island into moss, lit stone, shaded
//    stone or underside (▓▒░), with vines hanging from the underside
//  - waterfalls are two glyph <pattern> tiles (a still texture and moving
//    streaks); each fall has its own small mask that fades it into mist
//  - the rainforest fills the bottom corners: fronds and fiddleheads are
//    rasterised onto the grid; their leaf tips are the bioluminescent layers,
//    which pulse in a slow wave rolling up the canopy
//  - the chat column (x 450-1150) below the top band holds only mist, a faint
//    far canopy and a few dim spores
// Speed: only transform and opacity move, always on a <g> around still text, so
// each glow is drawn once. The pulsing leaf tips glow row by row, not as one
// filtered layer, and no mask is larger than the fall it fades.
// Light: misty daylight, jade greens, pale sky, white water.
// Dark: night, stars, cyan / violet / magenta glows, faintly lit water.
// Grid metrics follow Menlo: advance .602em. Every glyph in a grid row is in
// Menlo, so a row never drifts off the grid; non-Menlo glyphs (⁂ ⁞) only live
// in single-glyph spore texts.
// @ts-nocheck

const W = 1600
const H = 900
const FS = 16
const CW = FS * 0.602
const LH = FS
const BL = FS * 0.77
const COLS = Math.ceil(W / CW) + 1
const ROWS = Math.ceil(H / LH) // the last row only shows its top 4px: the canopy alone fills it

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
  const at = (x: number, y: number, s: string, decl = '', rot?: number) =>
    raw(
      `<text>${esc(s)}</text>`,
      `transform:translate(${f1(x)}px,${f1(y)}px)${rot === undefined ? '' : ` rotate(${f1(rot)}deg)`}${decl ? ';' + decl : ''}`,
    )
  // a moving piece: the <g> carries the motion, the text in it (and its glow)
  // stays still, so it is drawn once and only slid or faded after that
  const mv = (x: number, y: number, s: string, motion: string) => {
    kids.push(`<g><text>${esc(s)}</text></g>`)
    const k = `${sel}>:nth-child(${kids.length})`
    add(`${k}{${motion}}${k}>text{transform:translate(${f1(x)}px,${f1(y)}px)}`)
  }
  return { sel, kids, raw, at, mv, html: () => kids.join('') }
}

// ------------------------------------------------------------------ char layers
// One layer = one color role on the shared grid; it emits one <text> per
// non-empty row, trimmed to its first and last glyph. Layers in EX own their
// cells: a later put into one of them clears the cell in the others, so two
// solid glyphs never stack. Background layers (far rock, far canopy, stars,
// mist) sit under everything and are not exclusive.
const EX = new Set(['ra', 'rc', 'mo', 'fa', 'fb', 'gc', 'gv', 'gm'])
type Layer = { ch: string[] }
const layers: Record<string, Layer> = {}
let owner: (string | null)[] = []
const L = (name: string): Layer => (layers[name] ||= { ch: Array(COLS * ROWS).fill(' ') })
function put(name: string, c: number, r: number, ch: string) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS || (r === ROWS - 1 && name !== 'fs')) return
  const i = r * COLS + c
  if (EX.has(name)) {
    const o = owner[i]
    if (o && o !== name) layers[o].ch[i] = ' '
    owner[i] = ch === ' ' ? null : name
  }
  L(name).ch[i] = ch
}
const get = (name: string, c: number, r: number) => (c < 0 || r < 0 || c >= COLS || r >= ROWS ? ' ' : L(name).ch[r * COLS + c])
const colOf = (x: number) => Math.floor(x / CW)
const rowOf = (y: number) => Math.floor(y / LH)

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

// a layer whose rows pulse: each row is its own piece with its own glow, cut in
// a left and a right half so the empty middle costs nothing
function emitPulse(name: string, decl: (r: number) => string): string {
  const g = L(name)
  const b = box(`.l-${name}`)
  const mid = COLS >> 1
  for (let r = 0; r < ROWS; r++)
    for (const [from, to] of [[0, mid], [mid, COLS]]) {
      const row = g.ch.slice(r * COLS + from, r * COLS + to).join('')
      const s = row.trim()
      if (s) b.mv((from + row.length - row.trimStart().length) * CW, r * LH + BL, s, decl(r))
    }
  add(`.l-${name}{fill:var(--${name})}.l-${name} text{filter:var(--f${name})}.l-${name}>g{animation:pulse 7s ease-in-out infinite}`)
  return `<g class="l-${name}">${b.html()}</g>`
}

// ------------------------------------------------------------------ palette
const LIGHT: Record<string, string> = {
  s0: '#9fcbd6', s1: '#c7e2e4', s2: '#e1eee8', s3: '#edf3ea',
  sg: '#ffffff', sgo: '.8',
  st: '#ffffff', sto: '0',
  rf: '#b2cbc7',
  ra: '#a3b6a8', rb: '#7f978a', rc: '#5f786d',
  mo: '#4a9168',
  wb: '#a3d0d6', wbo: '.4', wt: '#7fb3bb', wh: '#ffffff',
  mp: '#ffffff', mpo: '.9',
  fs0: '#4f8f6f', fs1: '#9cc5ae', fs2: '#dde9e1',
  fa: '#2a6e4f', fb: '#3f8862',
  gc: '#6fb894', gv: '#9289c7', gm: '#cf7fa6',
  sc: '#4f9d8f', sv: '#8a80c0', sm: '#c27399', spo: '.85',
  mi: '#ffffff', mio: '.5',
  hz: '#f0f5ef', hzo: '.6',
  mb: '#f5f9f4', mbo: '.75',
  plo: '.72',
  fgc: 'none', fgv: 'none', fgm: 'none', fwh: 'none', fsp: 'none', fmo: 'none',
}
const DARK: Record<string, string> = {
  s0: '#03040d', s1: '#070d24', s2: '#0b1634', s3: '#0e2236',
  sg: '#4a2e86', sgo: '.4',
  st: '#cdd6ff', sto: '1',
  rf: '#18213f',
  ra: '#3d5079', rb: '#283657', rc: '#172038',
  mo: '#1d615c',
  wb: '#1b4766', wbo: '.3', wt: '#4fa9cc', wh: '#c6f7ff',
  mp: '#7cc3df', mpo: '.55',
  fs0: '#04090f', fs1: '#081324', fs2: '#0c1831',
  fa: '#1a5658', fb: '#253f6c',
  gc: '#3ff5e4', gv: '#b480ff', gm: '#ff5cd6',
  sc: '#5cf6ea', sv: '#c49aff', sm: '#ff7ade', spo: '1',
  mi: '#8aa2d8', mio: '.13',
  hz: '#0a1430', hzo: '.42',
  mb: '#13294a', mbo: '.5',
  plo: '.35',
  fgc: 'drop-shadow(0 0 2px #2ff2e2) drop-shadow(0 0 8px #2ff2e299)',
  fgv: 'drop-shadow(0 0 2px #a46dff) drop-shadow(0 0 8px #a46dff99)',
  fgm: 'drop-shadow(0 0 2px #ff47d0) drop-shadow(0 0 8px #ff47d099)',
  fwh: 'drop-shadow(0 0 3px #6fe8ff)',
  fsp: 'drop-shadow(0 0 3px currentColor) drop-shadow(0 0 7px currentColor)',
  fmo: 'drop-shadow(0 0 5px #1fd6c455)',
}

// ------------------------------------------------------------------ islands
type Isle = { cx: number; top: number; hw: number; depth: number; seed: number; lobes: number[][]; peaks?: number[][]; far?: boolean }
const ISLES: Isle[] = [
  { cx: 292, top: 160, hw: 178, depth: 140, seed: 1, lobes: [[-0.18, 0.55, 1], [0.4, 0.36, 0.6]], peaks: [[-0.3, 0.22, 34], [0.25, 0.16, 18]] },
  { cx: 1362, top: 118, hw: 210, depth: 170, seed: 2, lobes: [[0.08, 0.5, 1], [-0.48, 0.3, 0.55], [0.64, 0.24, 0.4]], peaks: [[0.05, 0.2, 40], [-0.42, 0.14, 20], [0.5, 0.15, 24]] },
  { cx: 1446, top: 478, hw: 96, depth: 66, seed: 3, lobes: [[0.05, 0.6, 1]], peaks: [[0.2, 0.25, 14]] },
  { cx: 352, top: 490, hw: 60, depth: 42, seed: 4, lobes: [[0.1, 0.6, 1]], peaks: [[-0.1, 0.3, 10]] },
  { cx: 590, top: 64, hw: 52, depth: 40, seed: 5, lobes: [[0, 0.65, 1]], peaks: [[0.1, 0.3, 14]] },
  // far, faint, in the top band
  { cx: 806, top: 100, hw: 82, depth: 60, seed: 6, lobes: [[-0.1, 0.6, 1]], peaks: [[0.1, 0.3, 18]], far: true },
  { cx: 1018, top: 52, hw: 46, depth: 32, seed: 7, lobes: [[0.1, 0.6, 1]], peaks: [[-0.1, 0.3, 10]], far: true },
]
const yTop = (I: Isle, x: number) => {
  const u = (x - I.cx) / I.hw
  let p = 0
  for (const [pu, pw, ph] of I.peaks || []) p = Math.max(p, ph * Math.exp(-(((u - pu) / pw) ** 2)))
  return I.top + 30 * u ** 4 - p + (vnoise(x * 0.04, I.seed * 7, 20) - 0.5) * 8
}
function yBot(I: Isle, c: number, x: number) {
  const u = (x - I.cx) / I.hw
  const thick = 22 + 46 * Math.sqrt(Math.max(0, 1 - u * u))
  let d = 0
  for (const [off, w, m] of I.lobes) d = Math.max(d, m * I.depth * Math.max(0, 1 - Math.abs(u - off) / w) ** 1.5)
  const jag = (hash(c, I.seed, 21) - 0.5) * (d > 4 ? 10 : 4) + (hash(c, I.seed, 22) > 0.86 ? 10 * (0.3 + d / I.depth) : 0)
  return Math.max(yTop(I, x) + 12, I.top + thick * (I.far ? 0.6 : 1) + d + jag)
}

// falls: island index, u along the island, width in columns, end y
type Fall = { isle: number; u: number; w: number; end: number; c0?: number; y0?: number }
const FALLS: Fall[] = [
  { isle: 0, u: 0.8, w: 2, end: 712 },
  { isle: 0, u: -0.56, w: 2, end: 700 },
  { isle: 1, u: -0.86, w: 3, end: 716 },
  { isle: 1, u: 0.36, w: 2, end: 478 },
  { isle: 2, u: -0.68, w: 2, end: 724 },
  { isle: 5, u: -0.58, w: 1, end: 262 },
]

function buildIsles() {
  for (const f of FALLS) {
    const I = ISLES[f.isle]
    f.c0 = colOf(I.cx + f.u * I.hw)
    f.y0 = yTop(I, (f.c0 + 0.5) * CW) - 3
  }
  const inFall = (I: Isle, c: number) => FALLS.some((f) => ISLES[f.isle] === I && c >= f.c0 && c < f.c0 + f.w)
  for (const I of ISLES) {
    const c0 = colOf(I.cx - I.hw)
    const c1 = colOf(I.cx + I.hw)
    for (let c = c0; c <= c1; c++) {
      const x = (c + 0.5) * CW
      const u = (x - I.cx) / I.hw
      if (Math.abs(u) >= 1) continue
      const t = yTop(I, x)
      const b = yBot(I, c, x)
      const wet = inFall(I, c)
      for (let r = rowOf(t); r <= rowOf(b); r++) {
        const y0 = r * LH
        const y1 = y0 + LH
        const yc = y0 + LH / 2
        if (I.far) {
          // far islands: one hazy layer
          let g = '▓'
          if (y0 < t) g = ' ▁▂▃▄▅▆▇█'[clamp(Math.round(((y1 - t) / LH) * 8), 0, 8)]
          else if (y1 > b) g = (b - y0) / LH > 0.5 ? '▒' : '░'
          else if (Math.abs(u) > 0.86 || hash(c, r, 23) < 0.18) g = '▒'
          if (g !== ' ') put('rf', c, r, g)
          continue
        }
        if (y0 < t) {
          // moss cap, smooth edge from lower eighths
          const g = ' ▁▂▃▄▅▆▇█'[clamp(Math.round(((y1 - t) / LH) * 8), 0, 8)]
          if (g !== ' ') put('mo', c, r, g)
          continue
        }
        if (wet) {
          put('rc', c, r, '█') // wet channel the fall runs down
          continue
        }
        if (y0 < t + LH * 0.9 || (Math.abs(u) > 0.82 && y0 < t + LH * 2 && hash(c, r, 24) < 0.6)) {
          put('mo', c, r, hash(c, r, 25) < 0.7 ? '█' : '▓')
          continue
        }
        if (y1 > b) {
          const f = (b - y0) / LH
          put('rc', c, r, f > 0.66 ? '▓' : f > 0.33 ? '▒' : '░')
          continue
        }
        const depthFrac = (yc - t) / (b - t)
        const lit = 0.98 - depthFrac * 0.95 - u * 0.38 + (vnoise(c * 0.11, r * 0.55, I.seed + 30) - 0.5) * 0.55
        const ly = lit > 0.58 ? 'ra' : 'rc'
        const n2 = vnoise(c * 0.5, r * 1.3, I.seed + 40)
        const g = Math.abs(u) > 0.9 ? '▒' : n2 > 0.7 ? '█' : n2 < 0.2 ? '▒' : '▓'
        put(ly, c, r, g)
      }
      if (I.far) continue
      // trees on the cap
      const tr = (rowOf(t) + 1) * LH - t < LH * 0.45 ? rowOf(t) : rowOf(t) - 1
      const h = hash(c, I.seed, 26)
      if (Math.abs(u) < 0.84 && !wet && h > 0.62) put('mo', c, tr, h > 0.9 ? '♠' : '♣')
      if (Math.abs(u) < 0.6 && !wet && h > 0.95) {
        put('mo', c, tr - 1, '♣')
        put('mo', c, tr, '│')
      }
      // vines from the underside
      if (!wet && Math.abs(u) < 0.92 && hash(c, I.seed, 28) < 0.3) {
        const r0 = rowOf(b) + 1
        const len = 1 + Math.floor(hash(c, I.seed, 29) * (I.top > 400 ? 3.5 : 2 + 6 * (1 - Math.abs(u))))
        for (let k = 0; k < len; k++) put('mo', c, r0 + k, k === len - 1 ? (hash(c, k, 30) < 0.5 ? '·' : '∙') : '¦╎┆¦'[(k + c) % 4])
      }
    }
  }
}

// ------------------------------------------------------------------ falls
// each fall is a soft water column, a slow stream texture and quick streaks,
// behind its own small mask that fades it into mist
function buildFalls() {
  const masks: string[] = []
  const falls: string[] = []
  FALLS.forEach((f, i) => {
    const far = ISLES[f.isle].far
    const n = i + 1
    masks.push(`<mask id="fall-m${n}" class="fm"><rect/></mask>`)
    falls.push('<g><rect/><g><rect/></g><g><rect/></g></g>')
    const w = f.w * CW
    const h = f.end - f.y0
    const area = (y: number, hh: number) => `x:${f1(f.c0 * CW)}px;y:${f1(y)}px;width:${f1(w)}px;height:${f1(hh)}px`
    add(`#fall-m${n}>rect{${area(f.y0, h)}${far ? ';fill-opacity:.45' : ''}}`)
    add(`.fw>:nth-child(${n}){mask:url(#fall-m${n})}.fw>:nth-child(${n})>rect{${area(f.y0, h)}}`)
    add(`.fw>:nth-child(${n})>:nth-child(2)>rect{${area(f.y0 - 80, h + 80)}}.fw>:nth-child(${n})>:nth-child(3)>rect{${area(f.y0 - 120, h + 120)}}`)
  })
  add('.fm>rect{fill:url(#fall-fade)}')
  add('#fall-fade>:nth-child(1){stop-color:#fff}#fall-fade>:nth-child(2){stop-color:#fff;stop-opacity:.85}#fall-fade>:nth-child(3){stop-color:#fff;stop-opacity:0}')
  // still texture tile: 2 columns x 80px
  const tex = box('#fall-tex')
  tex.at(CW * 0.5 - 4.5, 0, '┄┄┄╌╌┄┄┄╌', '', 90)
  tex.at(CW * 1.5 - 4.5, -38, '┄┄╌╌┄┄┄╌┄┄', '', 90)
  add(`#fall-tex{font-size:${FS}px;fill:var(--wt)}`)
  // moving streak tile: 3 columns x 120px
  const pat = box('#fall-pat')
  pat.at(CW * 0.5 - 4.5, 4, '━━━', '', 90)
  pat.at(CW * 1.5 - 4.5, 52, '──', '', 90)
  pat.at(CW * 2.5 - 4.5, 18, '─', '', 90)
  pat.at(CW * 2.5 - 4.5, 80, '━━', '', 90)
  pat.at(CW * 0.5 - 4.5, 86, '─', '', 90)
  add(`#fall-pat{font-size:${FS}px;fill:var(--wh)}`)
  const defs =
    `<pattern id="fall-tex" width="${f1(CW * 2)}" height="80" patternUnits="userSpaceOnUse">${tex.html()}</pattern>` +
    `<pattern id="fall-pat" width="${f1(CW * 3)}" height="120" patternUnits="userSpaceOnUse">${pat.html()}</pattern>` +
    '<linearGradient id="fall-fade" x2="0" y2="1"><stop/><stop offset=".55"/><stop offset="1"/></linearGradient>' +
    masks.join('')
  add('.fw>g>:nth-child(1){fill:var(--wb);opacity:var(--wbo)}.fw>g>:nth-child(2){fill:url(#fall-tex);animation:flow2 4.8s linear infinite}')
  add('.fw>g>:nth-child(3){fill:url(#fall-pat);animation:flow 1.3s linear infinite}.fw>g>:nth-child(3)>rect{filter:var(--fwh)}')
  add('@keyframes flow{from{transform:translate(0,0)}to{transform:translate(0,120px)}}')
  add('@keyframes flow2{from{transform:translate(0,0)}to{transform:translate(0,80px)}}')
  // mist puffs where the falls dissolve
  FALLS.forEach((f, fi) => {
    if (ISLES[f.isle].far || f.end < 600) return // the cascade onto the lower island needs no plume
    const xc = (f.c0 + f.w / 2) * CW
    const yc = f.end - 26
    const rx = 46 + f.w * 10
    const ry = 26
    for (let r = rowOf(yc - ry); r <= rowOf(yc + ry); r++) {
      for (let c = colOf(xc - rx); c <= colOf(xc + rx); c++) {
        const dx = ((c + 0.5) * CW - xc) / rx
        const dy = ((r + 0.5) * LH - yc) / ry
        const e = dx * dx + dy * dy
        if (e > 1) continue
        const h = hash(c, r, 60 + fi)
        if (h > (1 - e) * 0.75) continue
        put('mp', c, r, e < 0.25 && h < 0.3 ? '░' : h < 0.2 ? '∙' : h < 0.42 ? '·' : '˙')
      }
    }
  })
  return { defs, body: `<g class="fw">${falls.join('')}</g>` }
}

// ------------------------------------------------------------------ forest
type Frond = { p: number[][]; L: number; ly: string; gl: string; droop?: number }
const LEFT_FRONDS: Frond[] = [
  { p: [[34, 930], [36, 640], [330, 616]], L: 62, ly: 'fa', gl: 'gc' },
  { p: [[96, 940], [40, 730], [-70, 616]], L: 56, ly: 'fb', gl: 'gm' },
  { p: [[158, 945], [210, 712], [440, 772]], L: 52, ly: 'fb', gl: 'gv' },
  { p: [[262, 945], [262, 730], [120, 650]], L: 44, ly: 'fa', gl: 'gm' },
  { p: [[330, 950], [372, 838], [446, 870]], L: 32, ly: 'fa', gl: 'gc' },
]
const RIGHT_FRONDS: Frond[] = [
  { p: [[1572, 930], [1580, 630], [1270, 612]], L: 64, ly: 'fa', gl: 'gv' },
  { p: [[1508, 940], [1570, 740], [1680, 626]], L: 54, ly: 'fb', gl: 'gc' },
  { p: [[1440, 945], [1392, 700], [1160, 768]], L: 54, ly: 'fb', gl: 'gm' },
  { p: [[1336, 945], [1330, 735], [1480, 660]], L: 42, ly: 'fa', gl: 'gc' },
  { p: [[1268, 950], [1226, 836], [1156, 872]], L: 32, ly: 'fa', gl: 'gv' },
]
type Curl = { x: number; y: number; R: number; dir: number; base: number[]; gl: string }
const CURLS: Curl[] = [
  { x: 392, y: 806, R: 30, dir: 1, base: [372, 930], gl: 'gv' },
  { x: 212, y: 654, R: 26, dir: -1, base: [205, 930], gl: 'gc' },
  { x: 1214, y: 812, R: 30, dir: -1, base: [1236, 930], gl: 'gm' },
  { x: 1410, y: 650, R: 26, dir: 1, base: [1404, 930], gl: 'gv' },
]

const dirGlyph = (dx: number, dy: number, heavy = false) => {
  let a = (Math.atan2(dy, dx) * 180) / Math.PI
  if (a < 0) a += 180
  if (a < 22.5 || a >= 157.5) return heavy ? '━' : '─'
  if (a < 67.5) return '╲'
  if (a < 112.5) return heavy ? '┃' : '│'
  return '╱'
}

function bez(p: number[][], t: number) {
  const m = 1 - t
  return [m * m * p[0][0] + 2 * m * t * p[1][0] + t * t * p[2][0], m * m * p[0][1] + 2 * m * t * p[1][1] + t * t * p[2][1]]
}
function bezD(p: number[][], t: number) {
  return [2 * (1 - t) * (p[1][0] - p[0][0]) + 2 * t * (p[2][0] - p[1][0]), 2 * (1 - t) * (p[1][1] - p[0][1]) + 2 * t * (p[2][1] - p[1][1])]
}

function buildFrond(F: Frond, fi: number) {
  const N = 500
  let len = 0
  let prev = bez(F.p, 0)
  const pts: number[][] = []
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const q = bez(F.p, t)
    len += Math.hypot(q[0] - prev[0], q[1] - prev[1])
    prev = q
    pts.push([q[0], q[1], len, t])
  }
  const total = len
  let next = total * 0.14
  for (const [x, y, s, t] of pts) {
    if (s < next) continue
    next += 12 + hash(fi, Math.round(s), 71) * 3
    const d = bezD(F.p, t)
    const dl = Math.hypot(d[0], d[1])
    const T = [d[0] / dl, d[1] / dl]
    const u = s / total
    const env = Math.sin(Math.PI * clamp((u - 0.1) / 0.92, 0, 1)) ** 0.8
    const ll = F.L * env * (0.85 + hash(fi, Math.round(s), 70) * 0.3)
    if (ll < 8) continue
    for (const side of [-1, 1]) {
      const a = ((64 - 26 * u) * Math.PI) / 180
      const N2 = [-T[1] * side, T[0] * side]
      const dir = [Math.cos(a) * T[0] + Math.sin(a) * N2[0], Math.cos(a) * T[1] + Math.sin(a) * N2[1]]
      const droop = side * T[0] > 0 ? 0.012 : 0.006
      for (let k = 4; k <= ll; k += 3) {
        const px = x + dir[0] * k
        const py = y + dir[1] * k + droop * k * k
        const g = dirGlyph(dir[0], dir[1] + 2 * droop * k)
        put(k > ll * 0.8 ? F.gl : F.ly, colOf(px), rowOf(py), g)
      }
    }
  }
  // the stem last, so it reads through its leaflets
  for (const [x, y, s, t] of pts) {
    if (s > total * 0.97) break
    const d = bezD(F.p, t)
    put(F.ly, colOf(x), rowOf(y), dirGlyph(d[0], d[1], true))
  }
  // a glowing tip bead
  const e = bez(F.p, 0.985)
  put(F.gl, colOf(e[0]), rowOf(e[1]), '•')
}

function buildCurl(C: Curl) {
  // Archimedean coil r = a + b*th, outer end joins a stem down to the floor
  const b = C.R / (3.3 * Math.PI)
  let last = [0, 0]
  for (let th = 0.4; th <= 3.3 * Math.PI; th += 0.05) {
    const r = b * th
    const a = C.dir * th
    const x = C.x + r * Math.cos(a)
    const y = C.y + r * Math.sin(a) * 0.95
    const dx = C.dir * (b * Math.cos(a) - r * Math.sin(a))
    const dy = (b * Math.sin(a) + r * Math.cos(a)) * C.dir
    put(C.gl, colOf(x), rowOf(y), dirGlyph(dx, dy))
    last = [x, y]
  }
  put(C.gl, colOf(C.x), rowOf(C.y), '●')
  // stem: from the coil's outer end, curving down to the base
  const p = [last, [last[0] + C.dir * 10, (last[1] + C.base[1]) / 2], C.base]
  for (let i = 0; i <= 120; i++) {
    const q = bez(p, i / 120)
    const d = bezD(p, i / 120)
    if (get(C.gl, colOf(q[0]), rowOf(q[1])) !== ' ') continue
    put('fa', colOf(q[0]), rowOf(q[1]), dirGlyph(d[0], d[1], true))
  }
}

// far canopy: crowns along the bottom, tall at the sides, low and faint across
// the chat column; filled with a horizontal gradient (deep at the sides)
function buildCanopy() {
  // round crowns: big and high at the sides, small and low across the middle
  const crowns: number[][] = []
  for (let x = -40, i = 0; x < W + 60; i++) {
    const side = Math.abs(x - 800) / 800
    const R = 18 + 78 * side ** 1.5 + hash(i, 0, 82) * 16
    crowns.push([x, 888 - 190 * side ** 2.3 - hash(i, 1, 82) * 18 * side, R])
    x += R * (1.05 + hash(i, 2, 82) * 0.4)
  }
  for (let c = 0; c < COLS; c++) {
    const x = (c + 0.5) * CW
    let top = 900
    for (const [cx, cy, R] of crowns) if (Math.abs(x - cx) < R) top = Math.min(top, cy - Math.sqrt(R * R - (x - cx) ** 2) * 0.62)
    for (let r = rowOf(top); r < ROWS; r++) {
      const y0 = r * LH
      const y1 = y0 + LH
      const g = y0 < top ? ' ▁▂▃▄▅▆▇█'[clamp(Math.round(((y1 - top) / LH) * 8), 0, 8)] : y0 < top + LH && hash(c, r, 83) < 0.5 ? '▓' : '█'
      if (g !== ' ') put('fs', c, r, g)
    }
  }
}

function buildForest() {
  buildCanopy()
  LEFT_FRONDS.forEach((F, i) => buildFrond(F, i))
  RIGHT_FRONDS.forEach((F, i) => buildFrond(F, i + 10))
  CURLS.forEach(buildCurl)
  // glowing blossoms in the undergrowth
  const blooms = [[60, 872, 'gm'], [128, 846, 'gv'], [300, 884, 'gc'], [226, 800, 'gm'], [1530, 878, 'gc'], [1468, 846, 'gm'], [1300, 886, 'gv'], [1372, 800, 'gc'], [20, 760, 'gv'], [1586, 770, 'gm']]
  blooms.forEach(([x, y, g], i) => put(g, colOf(x), rowOf(y), i % 3 ? '✿' : '❋'))
}

// ------------------------------------------------------------------ sky
function buildStars() {
  for (let r = 0; r < 30; r++) {
    if (r % 4 !== 1) continue
    for (let c = 0; c < COLS; c++) {
      const h = hash(c, r, 90)
      if (h > 0.05) continue
      const k = hash(c, r, 91)
      put('st', c, r, k < 0.08 ? '✦' : k < 0.16 ? '⋆' : k < 0.34 ? '∙' : '·')
    }
  }
}

// drifting mist: dithered rows, low contrast
function buildMist() {
  const b = box('.mi')
  // x, y, length in glyphs: loose wisps, densest in their middle
  const rows = [[-60, 516, 70], [560, 548, 74], [1150, 530, 64], [-20, 618, 60], [440, 646, 90], [1120, 628, 70], [200, 716, 70], [820, 738, 76]]
  rows.forEach(([x, y, n], i) => {
    let s = ''
    for (let k = 0; k < n; k++) {
      const env = Math.sin((Math.PI * (k + 0.5)) / n) ** 0.7
      const v = (vnoise(k * 0.16, i * 2.3, 95) * 0.7 + hash(k, i, 96) * 0.3) * env
      s += v > 0.4 ? '░' : ' '
    }
    b.mv(x, y, s.replace(/\s+$/, ''), `animation-delay:-${i * 7}s;animation-duration:${60 + (i % 5) * 11}s`)
  })
  add('.mi{font-size:18px;fill:var(--mi);fill-opacity:var(--mio)}.mi>g{animation:drift 70s ease-in-out infinite alternate}@keyframes drift{from{transform:translate(-60px,0) rotate(.001deg)}to{transform:translate(60px,0) rotate(.001deg)}}')
  return `<g class="mi">${b.html()}</g>`
}

// ------------------------------------------------------------------ spores
// three bell shapes with trailing threads; each spore is a <g> that rises,
// sways and fades on its own clock, around a still, glowing <g> of three glyphs
function buildSpores() {
  const kinds = [
    ['✲', '╎', '⁞'],
    ['⁂', '¦', '˙'],
    ['∗', '┆', '·'],
  ]
  add('.sp text:nth-child(1){font-size:20px;transform:translate(-2px,0)}.sp text:nth-child(2){transform:translate(.5px,13px);opacity:.75}.sp text:nth-child(3){transform:translate(.5px,24px);opacity:.5}')
  // x, y, kind, color, scale
  const S: [number, number, number, string, number][] = [
    [70, 590, 0, 'sc', 1.1], [196, 520, 1, 'sv', 1], [330, 610, 2, 'sm', 0.9], [420, 470, 0, 'sc', 0.8],
    [120, 760, 2, 'sv', 1], [40, 380, 1, 'sm', 0.8],
    [1530, 570, 0, 'sv', 1.1], [1404, 640, 1, 'sc', 1], [1250, 560, 2, 'sm', 0.9], [1196, 430, 0, 'sc', 0.8],
    [1480, 770, 2, 'sc', 1], [1566, 380, 1, 'sm', 0.8],
    [560, 250, 0, 'sc', 0.7], [1080, 290, 1, 'sv', 0.7],
  ]
  const b = box('.sp')
  S.forEach(([x, y, k, col, sc], i) => {
    const dur = 22 + hash(i, 1, 100) * 16
    const mid = x > 470 && x < 1130
    b.raw(
      `<g><g>${kinds[k].map((g) => `<text>${g}</text>`).join('')}</g></g>`,
      `animation-duration:${f1(dur)}s;animation-delay:-${f1(hash(i, 2, 100) * dur)}s${mid ? ';--k:.4' : ''}`,
    )
    add(`.sp>:nth-child(${i + 1})>g{transform:translate(${x}px,${y}px) scale(${sc});color:var(--${col})}`)
  })
  add('.sp{font-size:13px}.sp>g{opacity:calc(var(--spo)*var(--k,1));animation:rise 28s ease-in-out infinite}.sp>g>g{fill:currentColor;filter:var(--fsp)}')
  const go = (x: number, y: number) => `transform:translate(${x}px,${y}px) rotate(.001deg)`
  add(`@keyframes rise{0%{${go(0, 30)};opacity:0}12%{opacity:calc(var(--spo)*var(--k,1))}30%{${go(9, -20)}}55%{${go(-7, -80)}}80%{${go(8, -140)};opacity:calc(var(--spo)*var(--k,1))}100%{${go(0, -190)};opacity:0}}`)
  return `<g class="sp">${b.html()}</g>`
}

// ------------------------------------------------------------------ build
export function glowfallSvg(): string {
  css = []
  for (const k of Object.keys(layers)) delete layers[k]
  owner = Array(COLS * ROWS).fill(null)

  buildStars()
  buildIsles()
  const falls = buildFalls()
  buildForest()
  const spores = buildSpores()

  add('#sky-grad>:nth-child(1){stop-color:var(--s0)}#sky-grad>:nth-child(2){stop-color:var(--s1)}#sky-grad>:nth-child(3){stop-color:var(--s2)}#sky-grad>:nth-child(4){stop-color:var(--s3)}')
  add('#sky-glow>:nth-child(1){stop-color:var(--sg);stop-opacity:var(--sgo)}#sky-glow>:nth-child(2){stop-color:var(--sg);stop-opacity:0}')
  add('#mist-band>:nth-child(1){stop-color:var(--mb);stop-opacity:0}#mist-band>:nth-child(2){stop-color:var(--mb);stop-opacity:var(--mbo)}#mist-band>:nth-child(3){stop-color:var(--mb);stop-opacity:calc(var(--mbo)*.5)}')
  add('#col-haze>:nth-child(1){stop-color:var(--hz);stop-opacity:var(--hzo)}#col-haze>:nth-child(2){stop-color:var(--hz);stop-opacity:0}')
  add('#canopy-grad>:nth-child(1){stop-color:var(--fs0)}#canopy-grad>:nth-child(2){stop-color:var(--fs1)}#canopy-grad>:nth-child(3){stop-color:var(--fs2)}')
  add('.full{x:-100px;y:-100px;width:1800px;height:1100px}')
  add('.bg{fill:url(#sky-grad)}.glow{fill:url(#sky-glow)}.band{fill:url(#mist-band)}.haze{fill:url(#col-haze)}')

  const defs =
    '<linearGradient id="sky-grad" x2="0" y2="1"><stop/><stop offset=".4"/><stop offset=".72"/><stop offset="1"/></linearGradient>' +
    '<radialGradient id="sky-glow" cx=".64" cy=".02" r=".5"><stop/><stop offset="1"/></radialGradient>' +
    '<linearGradient id="mist-band" x2="0" y2="1"><stop offset=".48"/><stop offset=".76"/><stop offset="1"/></linearGradient>' +
    '<radialGradient id="col-haze" cx=".5" cy=".64" r=".38"><stop offset=".2"/><stop offset="1"/></radialGradient>' +
    '<linearGradient id="canopy-grad" x2="800" gradientUnits="userSpaceOnUse" spreadMethod="reflect"><stop/><stop offset=".3"/><stop offset="1"/></linearGradient>' +
    falls.defs

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}' +
    `[class^=l-]{font-size:${FS}px}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  // layer emission (and their per-layer CSS)
  const pulse = (n: number, d: number) => (r: number) => `animation-duration:${d}s;animation-delay:-${f1(((ROWS - r) * 0.42 + n) % d)}s`
  const stars = emitLayer('st', (r, i) => `animation-duration:${3 + (i % 4)}s;animation-delay:-${f1(i * 0.7)}s`)
  add('.l-st{fill-opacity:var(--sto)}.l-st>text{animation:tw 4s steps(2,end) infinite}@keyframes tw{0%,100%{opacity:1}50%{opacity:.45}}')
  const far = emitLayer('rf')
  const canopy = emitLayer('fs')
  add('.l-fs{fill:url(#canopy-grad)}')
  const shade = (r: number) => {
    const y = (r + 0.5) * LH
    const I = ISLES.find((I) => !I.far && y >= I.top - 50 && y <= I.top + I.depth + 90)
    const f = I ? clamp((y - I.top) / (I.depth + 60), 0, 1) : 1
    return `fill:color-mix(in srgb,var(--rc) ${Math.round(20 + 80 * f)}%,var(--rb))`
  }
  const rock = emitLayer('rc', shade) + emitLayer('ra')
  const moss = emitLayer('mo')
  add('.l-mo{filter:var(--fmo)}')
  const puffs = emitLayer('mp')
  add('.l-mp{opacity:var(--mpo)}')
  const fronds = emitLayer('fb') + emitLayer('fa')
  const glow = emitPulse('gc', pulse(0, 7)) + emitPulse('gv', pulse(2.3, 8)) + emitPulse('gm', pulse(4.1, 9))
  add('@keyframes pulse{0%,100%{opacity:var(--plo)}45%{opacity:1}}')

  const body = [
    `<defs>${defs}</defs>`,
    '<rect class="full bg"/>',
    '<rect class="full glow"/>',
    stars,
    far,
    '<rect class="full band"/>',
    canopy,
    rock,
    moss,
    falls.body,
    puffs,
    '<rect class="full haze"/>',
    fronds,
    glow,
    spores,
    buildMist(),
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
