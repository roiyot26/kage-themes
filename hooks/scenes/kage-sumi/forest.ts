// forest.ts - a colorful, choreographed ASCII forest with a ninja, as one
// CSS-animated SVG. Dependency-free, no Node APIs: buildForest() returns it.
// The forest uses a fixed seed (it was tuned by eye); the ninja's route is
// re-rolled on every call.
//
// Host budget (2026-11-25): the desktop app leaves out any backdrop SVG whose
// markup holds more than 2048 "names by bracket nesting", and it reads
// ( ) [ ] { } in text as extra nesting. The stylesheet is not counted, so the
// markup is kept tiny and the CSS does the work:
//  - every glyph row is one attribute-less <text>; its position, color and
//    animation come from a `parent>:nth-child(i)` rule
//  - one color per row (the row's dominant role); trunks, limbs, shafts and
//    the katana arc are single rotated rows
//  - repeated shapes are <use>; glows are CSS drop-shadow()
//  - no bracket characters anywhere after </style>
// Keep the output at or under ~250 elements and ~500 attributes.
// @ts-nocheck

const W = 1600
const H = 900

// ------------------------------------------------------------------ utils
function mulberry(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
let sr = mulberry(20261125) // scenery
let rr = mulberry(1) // route, re-seeded per build
const rb = (r: () => number, a: number, b: number) => a + (b - a) * r()

function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}
function vnoise(x: number, y: number, s = 0, px = 0): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const w = (n: number) => (px ? ((n % px) + px) % px : n)
  const a = hash(w(xi), yi, s)
  const b = hash(w(xi + 1), yi, s)
  const c = hash(w(xi), yi + 1, s)
  const d = hash(w(xi + 1), yi + 1, s)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
const f1 = (v: number) => {
  const s = String(Math.round(v * 10) / 10)
  return s === '-0' ? '0' : s
}
const f2 = (v: number) => {
  const s = String(Math.round(v * 100) / 100)
  return s === '-0' ? '0' : s
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const pickH = (arr: string[], h: number) => arr[Math.floor(h * arr.length) % arr.length]
const DEG = 180 / Math.PI

// ------------------------------------------------------------------ char grid
type G = { w: number; h: number; ch: string[]; ro: string[] }
const grid = (w: number, h: number): G => ({ w, h, ch: Array(w * h).fill(' '), ro: Array(w * h).fill('') })
function put(g: G, c: number, r: number, ch: string, ro: string) {
  c = Math.round(c)
  r = Math.round(r)
  if (c < 0 || r < 0 || c >= g.w || r >= g.h) return
  g.ch[r * g.w + c] = ch
  g.ro[r * g.w + c] = ro
}
const filled = (g: G, c: number, r: number) => c >= 0 && r >= 0 && c < g.w && r < g.h && g.ch[r * g.w + c] !== ' '

// ------------------------------------------------------------------ CSS sink
const css: string[] = []
const add = (s: string) => css.push(s)
let uid = 0
const nid = (p: string) => p + (uid++).toString(36)
const DEFS: string[] = []

// A parent whose children carry no attributes: child i gets its transform,
// fill and animation from a `${sel}>:nth-child(i)` rule.
function box(sel: string) {
  const kids: string[] = []
  const raw = (s: string, decl = '') => {
    kids.push(s)
    if (decl) add(`${sel}>:nth-child(${kids.length}){${decl}}`)
  }
  // one glyph row with its baseline start at (x,y), optionally rotated there
  const at = (x: number, y: number, s: string, decl = '', rot?: number) =>
    raw(
      `<text>${esc(s)}</text>`,
      `transform:translate(${f1(x)}px,${f1(y)}px)${rot === undefined ? '' : ` rotate(${f1(rot)}deg)`}${decl ? ';' + decl : ''}`,
    )
  return { sel, kids, raw, at, html: () => kids.join('') }
}
const clsOf = (b: { sel: string }) => b.sel.slice(1)

// a grid as rows: start x of the first glyph, baseline y, and the row's
// dominant color role
type Row = { x: number; y: number; s: string; role: string; r: number }
function gridRows(g: G, ox: number, oy: number, fs: number, lh: number, trim = true): Row[] {
  const cw = fs * 0.6
  const out: Row[] = []
  for (let r = 0; r < g.h; r++) {
    let a = -1
    let b = -1
    const cnt: Record<string, number> = {}
    for (let c = 0; c < g.w; c++) {
      const i = r * g.w + c
      if (g.ch[i] === ' ') continue
      if (a < 0) a = c
      b = c
      cnt[g.ro[i]] = (cnt[g.ro[i]] || 0) + 1
    }
    if (a < 0) continue
    if (!trim) a = 0
    const role = Object.keys(cnt).sort((p, q) => cnt[q] - cnt[p])[0]
    out.push({ x: ox + a * cw, y: oy + r * lh + lh * 0.8, s: g.ch.slice(r * g.w + a, r * g.w + b + 1).join(''), role, r })
  }
  return out
}
const emit = (b: any, rows: Row[], decl: (row: Row, i: number) => string = row => `fill:var(--${row.role})`) =>
  rows.forEach((row, i) => b.at(row.x, row.y, row.s, decl(row, i)))

// a single rotated row from a to b whose glyph middles sit on the line
function lineRow(b: any, ax: number, ay: number, bx: number, by: number, glyph: (i: number) => string, fs: number, decl: string) {
  const th = Math.atan2(by - ay, bx - ax)
  const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / (fs * 0.6)))
  let s = ''
  for (let i = 0; i < n; i++) s += glyph(i)
  const k = fs * 0.3
  b.at(ax - k * Math.sin(th), ay + k * Math.cos(th), s, decl, th * DEG)
}

// ------------------------------------------------------------------ palette
// Every glyph role is a CSS custom property; one media query swaps the set.
const LIGHT: Record<string, string> = {
  s0: '#d9dfdc', s1: '#ece6da', s2: '#f4d8bd', s3: '#e6dccb',
  mg: '#ffb085', mo1: '#d9532f', mo2: '#e37650', mo3: '#ea9470', mh: '#e2906a',
  st: '#8f8578', mt1: '#aab2b9', mt2: '#f6f1e8', f1: '#a2adae', f2: '#bcc5c1',
  g1: '#6f8c7e', g2: '#93ad9c', g3: '#587466', mi: '#ffffff', sh: '#e8a060',
  c0: '#2a4b42', c1: '#3b6455', c2: '#5a876f', c3: '#8ab497',
  p0: '#344d30', p1: '#4e6a42', p2: '#6f8d5a', p3: '#a0bb80',
  a0: '#7a271a', a1: '#a63722', a2: '#cf5536', a3: '#e88a4c',
  k0: '#9a4466', k1: '#c4628a', k2: '#de86a6', k3: '#efb0c6',
  b0: '#8c7766', b1: '#a99583', gr0: '#7d8a69', gr1: '#9ea881',
  ln: '#d0522f', lg: '#f0a640', ff: '#c98a2e', pt: '#df8fab', lf: '#c8502e',
  n: '#1c1a17', ns: '#42465a', nw: '#8a6a45', nm: '#b0835e', ne: '#1c1a17', nh: '#d0522f', nt: '#d0522f', ng: '#a8771f', nb: '#4f7598',
  fx: '#168a80', sm: '#7d778a', sl: '#2f78b8', sp: '#d08a10', cr: '#ff2a2a', cc: '#00aac0', fg: '#2f2723', bd: '#3a3430',
  ko: '#ece6da', sto: '0', bdo: '.75', ffo: '.5', mgo: '.5', mio: '.55',
}
const DARK: Record<string, string> = {
  s0: '#050914', s1: '#0c1226', s2: '#161a28', s3: '#141312',
  mg: '#aebfff', mo1: '#f7efd8', mo2: '#d6cfb8', mo3: '#9f9a88', mh: '#c4c9d8',
  st: '#c8d1ea', mt1: '#26304a', mt2: '#8d9abb', f1: '#203047', f2: '#2f4566',
  g1: '#1f3b3a', g2: '#33594f', g3: '#172a29', mi: '#93a6c8', sh: '#c9d8ff',
  c0: '#2a5048', c1: '#3c7262', c2: '#5a9c7e', c3: '#9adbb2',
  p0: '#2f5338', p1: '#477a4c', p2: '#6aa062', p3: '#b4dc96',
  a0: '#7a2a1f', a1: '#a8392a', a2: '#d0522f', a3: '#ff9a5a',
  k0: '#7a4560', k1: '#b06a8c', k2: '#d98aac', k3: '#ffd0e1',
  b0: '#4a3b31', b1: '#7d6553', gr0: '#26352a', gr1: '#3d543f',
  ln: '#e0562e', lg: '#ffd27a', ff: '#e7f78a', pt: '#f0a6c2', lf: '#e8673a',
  n: '#efeae0', ns: '#8a93a9', nw: '#cbb38a', nm: '#e5c29b', ne: '#fff4b0', nh: '#ff6a3d', nt: '#ff6a3d', ng: '#e2b450', nb: '#d6edff',
  fx: '#5fe8d6', sm: '#9a96ac', sl: '#cfe8ff', sp: '#ffd36a', cr: '#ff3b3b', cc: '#33e0ff', fg: '#3c3029', bd: '#25211e',
  ko: '#0b1022', sto: '1', bdo: '0', ffo: '1', mgo: '.22', mio: '.4',
}

// ------------------------------------------------------------------ sky
const MOON = { x: 812, y: 168, r: 58 }
function lightDir(x: number, y: number): [number, number] {
  const dx = MOON.x - x
  const dy = MOON.y - y
  const l = Math.hypot(dx, dy)
  return [dx / l, dy / l]
}

// a row of single glyphs at chosen columns, trimmed to its first glyph
function sparseRow(b: any, y: number, cw: number, cells: Map<number, string>, decl: string) {
  const cs = [...cells.keys()].sort((p, q) => p - q)
  if (!cs.length) return
  let s = ''
  for (let c = cs[0]; c <= cs[cs.length - 1]; c++) s += cells.get(c) ?? ' '
  b.at(cs[0] * cw, y, s, decl)
}

function buildSky(): string {
  DEFS.push(
    `<linearGradient id="sk" x2="0" y2="1"><stop/><stop offset=".38"/><stop offset=".66"/><stop offset="1"/></linearGradient>` +
      `<radialGradient id="mg"><stop/><stop offset="1"/></radialGradient>`,
  )
  add('#sk>:nth-child(1){stop-color:var(--s0)}#sk>:nth-child(2){stop-color:var(--s1)}#sk>:nth-child(3){stop-color:var(--s2)}#sk>:nth-child(4){stop-color:var(--s3)}')
  add('#mg>:nth-child(1){stop-color:var(--mg);stop-opacity:var(--mgo)}#mg>:nth-child(2){stop-color:var(--mg);stop-opacity:0}')
  add('.bg{x:-200px;y:-200px;width:2000px;height:1300px;fill:url(#sk)}')
  add(`.mhg{cx:${MOON.x}px;cy:${MOON.y}px;r:330px;fill:url(#mg);animation:br 11s ease-in-out infinite}@keyframes br{0%,100%{opacity:.8}50%{opacity:1}}`)
  const o: string[] = [`<rect class="bg"/>`, `<circle class="mhg"/>`]

  // stars: a few sparse rows, each repeated at offsets by chained
  // drop-shadows, so a handful of elements fill the sky (night only, --sto)
  const st = box('.stars')
  const fs = 11
  const cw = fs * 0.6
  const cols = Math.ceil(W / cw)
  const canopies = [
    [100, 180, 560, 470],
    [540, 170, 770, 520],
    [880, 210, 1220, 470],
    [1190, 180, 1500, 450],
  ]
  const clear = (x: number, y: number) =>
    x < 0 || x > W || (Math.hypot(x - MOON.x, y - MOON.y) > 150 && !canopies.some(([a, b, c, d]) => x > a && x < c && y > b && y < d))
  const field = (y: number, n: number, offs: number[][], glyphs: () => string) => {
    const m = new Map<number, string>()
    for (let i = 0; i < 400 && m.size < n; i++) {
      const c = Math.floor(sr() * cols)
      if (m.has(c) || m.has(c - 1) || m.has(c + 1)) continue
      const x = c * cw + 3
      if (!offs.every(([dx, dy]) => clear(x + dx, y - 4 + dy))) continue
      m.set(c, glyphs())
    }
    return m
  }
  const D4 = [[0, 0], [97, 37], [-211, 79], [-114, 116]]
  const dup4 = 'filter:drop-shadow(97px 37px 0 var(--st)) drop-shadow(-211px 79px 0 var(--st))'
  const dot = () => (sr() < 0.7 ? '.' : sr() < 0.6 ? '·' : '+')
  for (const y of [20, 158, 296]) sparseRow(st, y, cw, field(y, y > 200 ? 7 : 9, D4, dot), dup4)
  // twinklers (two copies) and slow sparkles (+ fading into *)
  sparseRow(st, 96, cw, field(96, 8, [[0, 0], [173, 98]], dot), 'filter:drop-shadow(173px 98px 0 var(--st));animation:tw 4.6s ease-in-out infinite')
  const spk = field(62, 5, [[0, 0], [131, 58]], () => '+')
  const dupS = 'font-size:13px;filter:drop-shadow(131px 58px 0 var(--st));animation:sa 7.4s ease-in-out infinite'
  sparseRow(st, 62, cw, spk, dupS)
  sparseRow(st, 62, cw, new Map([...spk].map(([c]) => [c, '*'])), dupS + ';animation-name:sb')
  add('@keyframes tw{0%,100%{opacity:1}50%{opacity:.2}}@keyframes sa{0%,100%{opacity:.9}50%{opacity:0}}@keyframes sb{0%,100%{opacity:0}50%{opacity:1}}')
  // shooting star - a TTE-style beam crossing the upper sky
  st.raw(`<text>. ·--=*</text>`, 'font-size:13px;fill:var(--mo1);opacity:0;animation:ss 29s linear infinite')
  add('@keyframes ss{0%{opacity:0;transform:translate(260px,40px) rotate(14deg)}61%{opacity:0;transform:translate(260px,40px) rotate(14deg)}62%{opacity:1}65%{opacity:0;transform:translate(760px,165px) rotate(14deg)}100%{opacity:0;transform:translate(760px,165px) rotate(14deg)}}')
  add('.stars{opacity:var(--sto);font-size:11px;fill:var(--st)}')
  o.push(`<g class="stars">${st.html()}</g>`)

  // moon (night) / sun (dawn): density-ramp disk with a soft glow
  const mfs = 14
  const mcw = mfs * 0.6
  const R = MOON.r
  const mcols = Math.ceil((R * 2.4) / mcw)
  const mrows = Math.ceil((R * 2.4) / mfs)
  const ox = MOON.x - (mcols / 2) * mcw
  const oy = MOON.y - (mrows / 2) * mfs
  const disk = grid(mcols, mrows)
  const ramp = ' .:-=+*#%@'
  for (let r = 0; r < mrows; r++)
    for (let c = 0; c < mcols; c++) {
      const dx = (ox + (c + 0.5) * mcw - MOON.x) / R
      const dy = (oy + (r + 0.5) * mfs - MOON.y) / R
      const d = Math.hypot(dx, dy)
      if (d > 1) continue
      const nz = Math.sqrt(Math.max(0, 1 - d * d))
      const maria = vnoise(c * 0.3, r * 0.5, 5) * 0.7 + vnoise(c * 0.8, r * 1.2, 6) * 0.3
      const b = clamp(0.42 + 0.5 * nz - (maria > 0.55 ? (maria - 0.55) * 1.6 : 0) + (-dx * 0.08 - dy * 0.06), 0.1, 1)
      put(disk, c, r, ramp[clamp(Math.round(b * (ramp.length - 1)), 2, ramp.length - 1)], b > 0.72 ? 'mo1' : b > 0.5 ? 'mo2' : 'mo3')
    }
  const mb = box('.moon')
  emit(mb, gridRows(disk, ox, oy, mfs, mfs))
  add('.moon{font-size:14px;filter:drop-shadow(0 0 3px var(--mh));animation:mhl 9s ease-in-out infinite}@keyframes mhl{0%,100%{opacity:.9}50%{opacity:1}}')
  o.push(`<g class="moon">${mb.html()}</g>`)
  return o.join('')
}

// clouds drifting over the sky band (periodic so the loop is seamless): each
// row is its own animated <text>
function mistBand(cls: string, y0: number, rows: number, fs: number, lh: number, periodCols: number, seed: number, dur: number, density: number, dir = -1): string {
  const cw = fs * 0.6
  const cols = Math.ceil(W / cw) + periodCols + 2
  const g = grid(cols, rows)
  const glyphs = ['.', '.', '·', ':', '~', '≈']
  for (let r = 0; r < rows; r++) {
    const env = Math.pow(Math.sin(((r + 0.5) / rows) * Math.PI), 0.6)
    for (let c = 0; c < cols; c++) {
      const n = vnoise(c * 0.07, r * 0.5, seed, Math.round(periodCols * 0.07)) * 0.7 + vnoise(c * 0.21, r * 0.9 + 3, seed + 1, Math.round(periodCols * 0.21)) * 0.3
      const v = clamp((n * env - (1 - density) * 0.6) * 2.6, 0, 1)
      if (v <= 0.04) continue
      const h = hash(c % periodCols, r, seed + 2)
      if (h > v * 0.9 + 0.08) continue
      const lv = clamp(v - hash(c % periodCols, r, seed + 5) * 0.45, 0, 0.999)
      put(g, c, r, glyphs[Math.floor(lv * glyphs.length)], 'mi')
    }
  }
  const shift = periodCols * cw
  const x0 = dir < 0 ? 0 : -shift
  add(`@keyframes ${cls}{from{translate:${f1(x0)}px 0}to{translate:${f1(x0 + dir * shift)}px 0}}`)
  return gridRows(g, 0, y0, fs, lh)
    .map((row, i) => {
      const c = `${cls}${i}`
      add(`.${c}{font-size:${fs}px;fill:var(--mi);opacity:var(--mio);transform:translate(${f1(row.x)}px,${f1(row.y)}px);animation:${cls} ${dur}s linear infinite}`)
      return `<text class="${c}">${esc(row.s)}</text>`
    })
    .join('')
}

// ------------------------------------------------------------------ far layers
function buildMountains(): string {
  const fs = 10
  const cw = fs * 0.6
  const lh = 15
  const cols = Math.ceil(W / cw)
  const top = 356
  const rows = 9
  const g = grid(cols, rows)
  const ridge = (x: number) => {
    const fuji = 368 + Math.pow(Math.abs(x - 1190) / 330, 1.35) * 210
    const hills = 470 - 55 * vnoise(x / 140, 1, 31) - 25 * vnoise(x / 50, 2, 32)
    return Math.min(fuji, hills)
  }
  for (let c = 0; c < cols; c++) {
    const x = c * cw
    const ry = ridge(x)
    const ryl = ridge(x - cw)
    const ryr = ridge(x + cw)
    for (let r = 0; r < rows; r++) {
      const y = top + r * lh + lh / 2
      if (y < ry - lh / 2) continue
      const depth = (y - ry) / 120
      if (y - ry < lh) {
        const sl = ryr - ryl
        put(g, c, r, Math.abs(sl) < 3 ? (hash(c, r, 3) < 0.5 ? '_' : '^') : sl > 0 ? '/' : '\\', 'mt1')
        continue
      }
      const snow = x > 1060 && x < 1320 && y < ry + 34 && y < 455
      const h = hash(c, r, 4)
      if (snow) {
        if (h < 0.7) put(g, c, r, h < 0.3 ? '^' : h < 0.5 ? "'" : ':', 'mt2')
      } else if (h < 0.12 - depth * 0.2) put(g, c, r, '.', 'mt1')
    }
  }
  // snow cap: a user-space gradient across x, so rows start at x=0 untrimmed
  DEFS.push(`<linearGradient id="mt" gradientUnits="userSpaceOnUse" x2="1600"><stop offset=".64"/><stop offset=".67"/><stop offset=".81"/><stop offset=".84"/></linearGradient>`)
  add('#mt>:nth-child(1),#mt>:nth-child(4){stop-color:var(--mt1)}#mt>:nth-child(2),#mt>:nth-child(3){stop-color:var(--mt2)}')
  add('.mtn{font-size:10px;opacity:.6;fill:url(#mt)}')
  const b = box('.mtn')
  emit(b, gridRows(g, 0, top, fs, lh, false), () => '')
  return `<g class="mtn">${b.html()}</g>`
}

function coneTree(g: G, cx: number, topR: number, baseR: number, hw: number, lit: number, roles: [string, string], seed: number, sparse = 0) {
  for (let r = topR; r <= baseR; r++) {
    const fr = (r - topR) / Math.max(1, baseR - topR)
    const tier = (fr * 4) % 1
    const w = hw * fr * (0.55 + 0.45 * tier) + 0.5
    const a = Math.round(cx - w)
    const b = Math.round(cx + w)
    for (let c = a; c <= b; c++) {
      let ch = '^'
      if (c === a) ch = '/'
      else if (c === b) ch = '\\'
      else {
        const h = hash(c, r, seed)
        if (h < sparse) continue
        ch = h < 0.62 ? '^' : h < 0.8 ? ':' : '.'
      }
      const side = (c - cx) * lit
      if (roles[0] === roles[1] && side < 0 && ch === '^') ch = ':'
      put(g, c, r, ch, side > 0 ? roles[1] : roles[0])
    }
  }
}

// gust: a wave of wind travelling right -> left across the forest
const GUST = 13
const gustDelay = (x: number) => ((W - x) / W) * 2.6 - GUST
const gust = (amp: number, x: number) => `--a:${amp};animation:gu ${GUST}s ease-in-out ${f2(gustDelay(x))}s infinite`

// the far treeline: one band of full-width rows
function buildFar(): string {
  const fs = 8
  const cw = fs * 0.6
  const lh = 12
  const top = 432
  const rows = 9
  const g = grid(Math.ceil(W / cw) + 2, rows)
  for (let i = 0; i < 18; i++) {
    const x = 20 + ((i + 0.5) / 18) * 1560 + rb(sr, -22, 22)
    const ty = rb(sr, 436, 478)
    const h = rb(sr, 62, 100)
    const hw = rb(sr, 3.2, 4.8)
    const tr = Math.round((ty - top) / lh)
    const br = Math.round((ty + h - top) / lh)
    coneTree(g, x / cw, tr, br, hw, x < MOON.x ? 1 : -1, ['f2', 'f2'], 100 + i, 0.45)
    for (let r = br + 1; r < rows; r++) put(g, x / cw, r, '|', 'f2')
  }
  const b = box('.far')
  emit(b, gridRows(g, 0, top, fs, lh), () => '')
  add(`.far{font-size:8px;opacity:.75;fill:var(--f2);transform-origin:800px 640px;${gust(0.5, 800)}}`)
  return `<g class="far">${b.html()}</g>`
}

// mid cedars: one tiered cone in <defs>, placed three times with <use>
function buildMid(): string {
  const fs = 12
  const cw = fs * 0.6
  const lh = 20
  const rows = 9
  const cols = 34
  const g = grid(cols, rows)
  const cx = cols / 2
  coneTree(g, cx, 0, rows - 1, 13, 1, ['g1', 'g2'], 300, 0.5)
  const ox = -cx * cw
  const oy = -rows * lh
  const b = box('#mt3')
  emit(b, gridRows(g, ox, oy, fs, lh), row => `fill:var(--${row.r < 4 ? 'g2' : 'g1'})`)
  // trunk: one row rotated to run down from the cone base
  let tr = ''
  for (let i = 0; i < 14; i++) tr += i % 4 === 3 ? '=' : '-'
  b.at(4, -6, tr, 'fill:var(--g3)', 90)
  DEFS.push(`<g id="mt3">${b.html()}</g>`)
  add('#mt3{font-size:12px}')
  const trees = [
    { x: 515, base: 540, s: 1 },
    { x: 870, base: 600, s: 0.85 },
    { x: 1215, base: 520, s: 1 },
  ]
  return trees
    .map(t => {
      const c = nid('u')
      add(`.${c}{translate:${t.x}px ${t.base}px;scale:${t.s};opacity:.85;${gust(0.9, t.x)}}`)
      return `<use href="#mt3" class="${c}"/>`
    })
    .join('')
}

// ------------------------------------------------------------------ near trees
type Species = { tiers: string[][]; roles: string[]; top: string[]; bot: string[] }
const SP_PINE: Species = {
  tiers: [[':', ',', ';'], [';', '%', '"'], ['*', '"', '%', '^'], ['#', '&', '@', '%']],
  roles: ['p0', 'p1', 'p2', 'p3'],
  top: ['^', '"', '^', '~', '.'],
  bot: ["'", ',', '-', "'"],
}
const SP_CEDAR: Species = {
  tiers: [[':', ';', '^'], [';', '^', '*'], ['^', '*', 'A'], ['#', '^', '%', 'A']],
  roles: ['c0', 'c1', 'c2', 'c3'],
  top: ['^'],
  bot: ["'", '"', ',', '^'],
}
const SP_MAPLE: Species = {
  tiers: [['.', "'", ','], ['*', ':', ';'], ['*', '&', '%', 'x'], ['@', '&', '*', '#']],
  roles: ['a0', 'a1', 'a2', 'a3'],
  top: ['*', '.', '*', "'"],
  bot: ["'", ',', '.'],
}
const SP_CHERRY: Species = {
  tiers: [['.', ',', "'"], ['o', ':', '*'], ['o', '@', '*', '&'], ['@', 'o', '*', 'O']],
  roles: ['k0', 'k1', 'k2', 'k3'],
  top: ['o', '*', '.', '°'],
  bot: ["'", ',', '.'],
}

// near-tree glyph size and row pitch
const NF = 13
const NL = 17
type TB = { ox: number; oy: number; fs: number; cw: number; lh: number; cols: number; rows: number }
const mkTB = (ox: number, oy: number, wpx: number, hpx: number): TB => ({
  ox, oy, fs: NF, cw: NF * 0.6, lh: NL, cols: Math.ceil(wpx / (NF * 0.6)), rows: Math.ceil(hpx / NL),
})
const cC = (t: TB, x: number) => (x - t.ox) / t.cw
const rR = (t: TB, y: number) => (y - t.oy) / t.lh
const xC = (t: TB, c: number) => t.ox + c * t.cw
const yR = (t: TB, r: number) => t.oy + r * t.lh

function blob(
  g: G, t: TB, x: number, y: number, rxp: number, ryp: number, sp: Species, seed: number,
  o: { flat?: number; jag?: number; lift?: number; holes?: number } = {},
) {
  const cx = cC(t, x)
  const cy = rR(t, y)
  const rx = rxp / t.cw
  const ry = ryp / t.lh
  const [lx] = lightDir(x, y)
  const flat = o.flat ?? 1
  const jag = o.jag ?? 0.32
  const inside = (c: number, r: number) => {
    const dx = (c - cx) / rx
    let dy = (r - cy) / ry
    if (dy > 0) dy /= flat
    const thr = 1 + (vnoise(c * 0.5, r * 0.9, seed) - 0.5) * jag * 2
    return dx * dx + dy * dy <= thr * thr
  }
  for (let r = Math.floor(cy - ry * 1.5); r <= Math.ceil(cy + ry * 1.5); r++)
    for (let c = Math.floor(cx - rx * 1.4); c <= Math.ceil(cx + rx * 1.4); c++) {
      if (!inside(c, r)) continue
      const dx = (c - cx) / rx
      const dy = (r - cy) / ry
      const top = !inside(c, r - 1)
      const bot = !inside(c, r + 1)
      if (o.holes && !top && dy > -0.3 && vnoise(c * 0.35, r * 0.6, seed + 40) < o.holes) continue
      // moonlit side + top brighter (shader-style density ramp)
      const s = 0.5 + 0.45 * (dx * lx * 1.6 - dy * 0.55) + (vnoise(c * 0.8, r * 1.2, seed + 9) - 0.5) * 0.5 + (o.lift ?? 0)
      let ti = clamp(Math.floor(s * 4), 0, 3)
      let set = sp.tiers[ti]
      if (top) {
        set = sp.top
        ti = Math.max(ti, 2)
      } else if (bot) {
        set = sp.bot
        ti = Math.min(ti, 1)
      }
      put(g, c, r, pickH(set, hash(c, r, seed + 3)), sp.roles[ti])
    }
}

// branch drawn into a grid (canopy forks)
function branch(g: G, t: TB, a: [number, number], b: [number, number], role: string) {
  const c0 = cC(t, a[0])
  const r0 = rR(t, a[1])
  const c1 = cC(t, b[0])
  const r1 = rR(t, b[1])
  const ang = (Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180) / Math.PI
  const aa = ((ang % 180) + 180) % 180
  const ch = aa < 20 || aa > 160 ? '-' : aa < 70 ? '/' : aa < 110 ? '|' : '\\'
  const n = Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0)) * 1.2
  for (let i = 0; i <= n; i++) put(g, c0 + ((c1 - c0) * i) / n, r0 + ((r1 - r0) * i) / n, ch, role)
}

// a trunk as rotated bark strands along its axis: rotated a quarter turn,
// = reads as a double bark line, # and % as rough bark, : as a knot
function trunk(b: any, xb: number, yb: number, xt: number, yt: number, w: number, seed: number, strands = 2) {
  const L = Math.hypot(xt - xb, yt - yb)
  const ux = (xt - xb) / L
  const uy = (yt - yb) / L
  const nx = -uy
  const ny = ux
  const [lx] = lightDir((xb + xt) / 2, (yb + yt) / 2)
  for (let k = 0; k < strands; k++) {
    const side = strands === 1 ? 0 : (k / (strands - 1)) * 2 - 1
    const off = side * w * 0.3
    const len = L * (1 - Math.abs(side) * 0.04)
    const glyph = (i: number) => {
      const h = hash(i, k + 7, seed)
      return h < 0.34 ? '#' : h < 0.58 ? '=' : h < 0.72 ? '%' : h < 0.82 ? ':' : h < 0.9 ? '~' : '-'
    }
    const role = side * nx * lx > 0.05 ? 'b1' : 'b0'
    lineRow(b, xb + nx * off, yb + ny * off, xb + nx * off + ux * len, yb + ny * off + uy * len, glyph, NF, `fill:var(--${role})`)
  }
}
// a limb from the trunk to a pad: one rotated row of = (thick) or - (thin)
const limb = (b: any, a: [number, number], c: [number, number], thick: boolean, role = 'b0') =>
  lineRow(b, a[0], a[1], c[0], c[1], i => (thick ? (i % 5 === 3 ? '-' : '=') : '-'), NF, `fill:var(--${role})`)

type Perch = { id: number; x0: number; x1: number; y: number; dip: string; tree: number; tip?: boolean }
type Tree = { svg: string; targets: [number, number][]; trunkX: number }

// perch line = the top glyph row of a pad, over the columns that are near the top
function perchOf(g: G, t: TB, xa: number, xb: number): { x0: number; x1: number; y: number } {
  const ca = Math.max(0, Math.floor(cC(t, xa)))
  const cb = Math.min(g.w - 1, Math.ceil(cC(t, xb)))
  const tops: number[] = []
  for (let c = ca; c <= cb; c++) {
    let r = 0
    while (r < g.h && !filled(g, c, r)) r++
    tops.push(r)
  }
  // stand on the first row that is reasonably dense, not on a stray top glyph
  const m = [...tops].sort((p, q) => p - q)[Math.floor(tops.length * 0.3)]
  const i0 = tops.findIndex(v => v <= m)
  const i1 = tops.length - 1 - [...tops].reverse().findIndex(v => v <= m)
  return { x0: xC(t, ca + i0) + 8, x1: xC(t, ca + i1) - 2, y: yR(t, m) + t.lh * 0.8 }
}

const PERCHES: Perch[] = []
// swaying parts: CSS is written after the route, when the loop length is known
type Sway = { cls: string; x: number; y: number; amp: number; dip?: string }
const SWAYS: Sway[] = []
function swayG(rows: Row[], x: number, y: number, amp: number, dip?: string): string {
  const cls = nid('w')
  SWAYS.push({ cls, x, y, amp, dip })
  const b = box('.' + cls)
  emit(b, rows)
  return `<g class="${cls}">${b.html()}</g>`
}
function newPerch(p: { x0: number; x1: number; y: number }, tree: number, tip = false): string {
  const dip = `d${PERCHES.length}`
  PERCHES.push({ id: PERCHES.length, x0: p.x0, x1: p.x1, y: p.y, dip, tree, tip })
  return dip
}

function padPart(t: TB, tree: number, x: number, y: number, rx: number, ry: number, sp: Species, seed: number): string {
  const g = grid(t.cols, t.rows)
  blob(g, t, x, y, rx, ry, sp, seed, { flat: 0.7, jag: 0.2, lift: 0.08 })
  const dip = newPerch(perchOf(g, t, x - rx * 0.8, x + rx * 0.8), tree)
  return swayG(gridRows(g, t.ox, t.oy, t.fs, t.lh), x, y + ry, 0.12, dip)
}

function buildPine(nb: any): Tree {
  const t = mkTB(100, 170, 470, 740)
  trunk(nb, 300, 905, 295, 262, 30, 11)
  limb(nb, [298, 462], [204, 404], true)
  limb(nb, [304, 380], [404, 352], true, 'b1')
  nb.raw(padPart(t, 0, 292, 266, 98, 40, SP_PINE, 23))
  nb.raw(padPart(t, 0, 194, 404, 74, 36, SP_PINE, 24))
  nb.raw(padPart(t, 0, 420, 350, 82, 38, SP_PINE, 25))
  return { svg: '', targets: [[300, 500], [306, 452], [298, 540]], trunkX: 300 }
}

function buildCedar(nb: any): Tree {
  const t = mkTB(540, 176, 230, 734)
  const cx = 645
  trunk(nb, 648, 905, 645, 356, 24, 12)
  // crown: overlapping cone tiers, lower tiers first so upper fringes sit on top
  const crown = grid(t.cols, t.rows)
  const yTip = 196
  const yBase = 360
  const nT = 6
  const half = 80
  for (let i = nT - 1; i >= 0; i--) {
    const y0 = yTip + (yBase - yTip) * (i / nT) * 0.8
    const y1 = yTip + (yBase - yTip) * ((i + 1) / nT)
    const hb = half * Math.pow((y1 - yTip) / (yBase - yTip), 0.85)
    const ht = i === 0 ? 0 : hb * 0.3
    const r0 = Math.round(rR(t, y0))
    const r1 = Math.round(rR(t, y1))
    for (let r = r0; r <= r1; r++) {
      const fr = (r - r0) / Math.max(1, r1 - r0)
      const hw = (ht + (hb - ht) * Math.pow(fr, 0.8)) / t.cw + (vnoise(r * 0.9, i, 50) - 0.5) * 1.4
      const a = Math.round(cC(t, cx) - hw)
      const b = Math.round(cC(t, cx) + hw)
      for (let c = a; c <= b; c++) {
        const dxn = hw > 0 ? (c - cC(t, cx)) / hw : 0
        const s = 0.5 + 0.42 * dxn + (1 - fr) * 0.15 - 0.12 + (vnoise(c * 0.7, r * 1.1, 51) - 0.5) * 0.45
        let ti = clamp(Math.floor(s * 4), 0, 3)
        let ch: string
        if (a === b) ch = '^'
        else if (c === a) ch = '/'
        else if (c === b) ch = '\\'
        else if (r === r1) {
          ch = pickH(SP_CEDAR.bot, hash(c, r, 52))
          ti = Math.min(ti, 1)
        } else ch = pickH(SP_CEDAR.tiers[ti], hash(c, r, 53))
        if (c === a) ti = Math.min(ti, 1)
        if (c === b) ti = Math.max(ti, 2)
        put(crown, c, r, ch, SP_CEDAR.roles[ti])
      }
    }
  }
  // the very tip
  const tipR = Math.round(rR(t, yTip)) - 1
  put(crown, cC(t, cx), tipR, '|', 'c2')
  const dip = newPerch({ x0: cx, x1: cx, y: yR(t, tipR) + t.lh * 0.8 - 1 }, 1, true)
  nb.raw(swayG(gridRows(crown, t.ox, t.oy, t.fs, t.lh), cx, yBase, 0.12, dip))
  nb.raw(padPart(t, 1, 578, 500, 46, 22, SP_CEDAR, 61))
  nb.raw(padPart(t, 1, 728, 484, 40, 20, SP_CEDAR, 62))
  return { svg: '', targets: [[645, 400], [646, 470], [645, 560]], trunkX: cx }
}

function canopyTree(
  nb: any, idx: number, t: TB, sp: Species, base: [number, number][], blobs: number[][], forks: [number, number][],
  topPerch: [number, number], lowPad: number[], seedBase: number,
) {
  const top = base[base.length - 1]
  trunk(nb, base[0][0], base[0][1], top[0], top[1], 26, seedBase)
  limb(nb, [lowPad[4], lowPad[5]], [lowPad[0], lowPad[1] + 6], true)
  const cg = grid(t.cols, t.rows)
  for (const f of forks) branch(cg, t, top, f, 'b1')
  for (const [i, [x, y, rx, ry]] of blobs.entries()) blob(cg, t, x, y, rx, ry, sp, seedBase + i, { jag: 0.4, holes: 0.2 })
  // sprinkle highlights
  for (let i = 0; i < cg.ch.length; i++) if (cg.ch[i] !== ' ' && hash(i, 3, seedBase) < 0.05) cg.ro[i] = sp.roles[3]
  const dip = newPerch(perchOf(cg, t, topPerch[0], topPerch[1]), idx)
  nb.raw(swayG(gridRows(cg, t.ox, t.oy, t.fs, t.lh), top[0], top[1], 0.15, dip))
  nb.raw(padPart(t, idx, lowPad[0], lowPad[1], lowPad[2], lowPad[3], sp, seedBase + 30))
}

function buildMaple(nb: any): Tree {
  const t = mkTB(870, 214, 350, 696)
  canopyTree(
    nb, 2, t, SP_MAPLE,
    [[1062, 905], [1056, 700], [1066, 520], [1058, 420]],
    [
      [1060, 330, 112, 60], [988, 362, 62, 40], [1136, 360, 64, 42], [1028, 288, 62, 34], [1100, 292, 60, 32],
      [1062, 398, 80, 30], [1062, 270, 50, 22],
    ],
    [[990, 350], [1130, 350], [1060, 290]],
    [1010, 1110],
    [916, 430, 32, 11, 1046, 448],
    81,
  )
  return { svg: '', targets: [[1060, 460], [1062, 540]], trunkX: 1060 }
}

function buildCherry(nb: any): Tree {
  const t = mkTB(1190, 186, 310, 724)
  canopyTree(
    nb, 3, t, SP_CHERRY,
    [[1336, 905], [1352, 720], [1336, 560], [1326, 410]],
    [
      [1336, 286, 96, 50], [1262, 312, 56, 34], [1412, 316, 58, 36], [1340, 344, 86, 30], [1298, 246, 46, 24],
      [1374, 250, 48, 26],
    ],
    [[1265, 320], [1410, 320], [1330, 270]],
    [1280, 1400],
    [1446, 392, 30, 11, 1334, 446],
    91,
  )
  return { svg: '', targets: [[1330, 440], [1338, 520]], trunkX: 1336 }
}

// hanging paper lantern on the cherry, swinging, with a pulsing glow
function buildLantern(): string {
  const hx = 1250
  const hy = 356
  const art: [string, string][] = [['b0', '  |'], ['ln', ' _H_'], ['ln', '|===|'], ['lg', '|:o:|'], ['ln', "'==='"]]
  const b = box('.lan')
  const ox = hx - 2 * 7.2
  art.forEach(([role, s], r) => {
    const a = s.search(/\S/)
    b.at(ox + a * 7.2, hy + r * 12 + 9.6, s.trim(), `fill:var(--${role})` + (role === 'lg' ? ';animation:lgl 3.2s ease-in-out infinite' : ''))
  })
  add(`.lan{font-size:12px;transform-origin:${hx}px ${hy}px;animation:lan 5.5s ease-in-out infinite alternate}@keyframes lan{from{rotate:-4deg}to{rotate:4deg}}`)
  add('@keyframes lgl{0%,100%{filter:drop-shadow(0 0 4px var(--lg))}50%{filter:drop-shadow(0 0 11px var(--lg)) drop-shadow(0 0 3px var(--lg))}}')
  return `<g class="lan">${b.html()}</g>`
}

// fireflies (night) / dust motes (dawn), haloed by a drop-shadow
function buildFireflies(): string {
  const b = box('.ffs')
  for (let i = 0; i < 8; i++) {
    const x = rb(sr, 150, 1460)
    const y = rb(sr, 300, 720)
    const v = (s: number) => `${Math.round(rb(sr, -s, s))}px`
    const d = rb(sr, 14, 26)
    const p = rb(sr, 2.6, 4.6)
    b.raw(
      '<text>•</text>',
      `translate:${Math.round(x - 2.5)}px ${Math.round(y + 3)}px;--a:${v(60)};--b:${v(40)};--c:${v(70)};--d:${v(45)};--e:${v(50)};--f:${v(35)};animation-duration:${f1(d)}s,${f1(p)}s;animation-delay:-${f1(rb(sr, 0, d))}s,-${f1(rb(sr, 0, p))}s`,
    )
  }
  add('.ffs{opacity:var(--ffo);font-size:12px;fill:var(--ff)}.ffs>text{filter:drop-shadow(0 0 3px var(--ff)) drop-shadow(0 0 7px var(--ff));animation-name:fa,fp;animation-timing-function:ease-in-out;animation-iteration-count:infinite}')
  add('@keyframes fa{0%,100%{transform:translate(0,0)}25%{transform:translate(var(--a),var(--b))}50%{transform:translate(var(--c),var(--d))}75%{transform:translate(var(--e),var(--f))}}')
  add('@keyframes fp{0%,100%{opacity:.15}45%{opacity:1}62%{opacity:.9}}')
  return `<g class="ffs">${b.html()}</g>`
}

// petals and leaves riding the gust (launched when the gust reaches their tree)
function buildPetals(): string {
  const b = box('.pet')
  const mk = (n: number, x0: number, x1: number, y0: number, y1: number, glyphs: string[], role: string, treeX: number) => {
    for (let i = 0; i < n; i++) {
      const x = rb(sr, x0, x1)
      const y = rb(sr, y0, y1)
      const dx = -rb(sr, 380, 1000)
      const dy = rb(sr, 260, 520)
      const gustArrive = ((W - treeX) / W) * 2.6 + 0.12 * GUST
      const synced = i % 3 !== 2
      const dur = synced ? GUST : GUST * 2
      const launch = synced ? gustArrive + rb(sr, 0, 2.5) : rb(sr, 0, dur)
      const delay = (launch % dur) - dur
      b.raw(
        `<text>${esc(glyphs[i % glyphs.length])}</text>`,
        `translate:${Math.round(x)}px ${Math.round(y)}px;fill:var(--${role});--x:${Math.round(dx)}px;--y:${Math.round(dy)}px;--r:${Math.round(rb(sr, -540, 540))}deg;animation-duration:${dur}s;animation-delay:${f2(delay)}s`,
      )
    }
  }
  mk(5, 1240, 1450, 230, 360, ['*', '°', "'", '`', 'o'], 'pt', 1340)
  mk(3, 960, 1160, 270, 400, ['*', '&', "'", '%'], 'lf', 1060)
  add('.pet{font-size:12px}.pet>text{opacity:0;animation:pe 13s linear infinite}')
  add('@keyframes pe{0%{opacity:0;transform:translate(0,0) rotate(0)}6%{opacity:.95}18%{transform:translate(calc(var(--x)*.18),calc(var(--y)*.1 - 6px)) rotate(calc(var(--r)*.16))}30%{transform:translate(calc(var(--x)*.34),calc(var(--y)*.22 + 5px)) rotate(calc(var(--r)*.3))}46%{transform:translate(calc(var(--x)*.52),calc(var(--y)*.4 - 5px)) rotate(calc(var(--r)*.5))}62%{opacity:.8;transform:translate(calc(var(--x)*.7),calc(var(--y)*.6)) rotate(calc(var(--r)*.7))}82%{opacity:0;transform:translate(var(--x),var(--y)) rotate(var(--r))}100%{opacity:0;transform:translate(var(--x),var(--y)) rotate(var(--r))}}')
  return `<g class="pet">${b.html()}</g>`
}

// light shafts from the moon: each shaft is two rotated rows of ray-aligned
// glyphs (rotated, - lies along the ray), thinning with distance
function buildShafts(): string {
  const b = box('.shaft')
  const fs = 11
  const cw = fs * 0.6
  ;[-26, -4, 20].forEach((deg, i) => {
    const th = (deg * Math.PI) / 180
    const ux = Math.sin(th)
    const uy = Math.cos(th)
    const ang = Math.atan2(uy, ux) * DEG
    for (const side of [-1, 1]) {
      const a0 = 118 + (side + 1) * 6
      const n = Math.round((600 - a0) / cw)
      let s = ''
      for (let k = 0; k < n; k++) {
        const along = a0 + k * cw
        const dens = clamp(1.25 - along / 640, 0, 1)
        const h = hash(k, side + 3, 200 + i)
        s += h < dens * 0.16 ? '-' : h < dens * 0.42 ? '.' : h < dens * 0.6 ? "'" : h < dens * 0.68 ? ':' : ' '
      }
      const px = MOON.x + ux * a0 - uy * side * 7
      const py = MOON.y + uy * a0 + ux * side * 7
      b.at(px, py, s.replace(/\s+$/, ''), `animation-delay:${f1(i * 1.3 - 14)}s`, ang + side * 1.6)
    }
  })
  add('.shaft{font-size:11px;fill:var(--sh)}.shaft>text{opacity:.4;animation:shf 14s ease-in-out infinite}@keyframes shf{0%,100%{opacity:.35}20%{opacity:.95}38%{opacity:.4}}')
  return `<g class="shaft">${b.html()}</g>`
}

// fern tufts along the forest floor: one band of rows
function buildGround(): string {
  const g = grid(Math.ceil(W / 7.2), 4)
  const art = ['  \\|/  ', ' \\\\|//', '`\\\\|//`', '  \\|/']
  for (const x of [40, 150, 300, 430, 1150, 1300, 1420, 1540])
    art.forEach((l, r) => [...l].forEach((ch, c) => ch !== ' ' && put(g, Math.round(x / 7.2) + c, r, ch, r % 2 ? 'gr1' : 'gr0')))
  const b = box('.gnd')
  emit(b, gridRows(g, 0, 830, 12, 12))
  add(`.gnd{font-size:12px;transform-origin:800px 880px;${gust(1.2, 800)}}`)
  return `<g class="gnd">${b.html()}</g>`
}

// near foreground: an overhanging maple twig in the top-left corner
function buildForeground(): string {
  const art = [
    "  ___.--=====--.__        ",
    "*&*      &*  %   '--.     ",
    " *%&*  *&%*&   *&  '-.  ",
  ]
  const b = box('.fgd')
  art.forEach((l, r) => {
    const a = l.search(/\S/)
    b.at(70 + a * 9.6, -6 + r * 16 + 12.8, l.trim(), `fill:var(--${r === 0 ? 'fg' : r === 2 ? 'a0' : 'a1'})`)
  })
  add(`.fgd{font-size:16px;transform-origin:70px 10px;${gust(3, 70)}}`)
  return `<g class="fgd">${b.html()}</g>`
}

// birds at dawn (hidden at night): one row each, flapping by a vertical flip
function buildBirds(): string {
  const b = box('.birds')
  for (let i = 0; i < 3; i++) {
    const y = rb(sr, 60, 150)
    const d = rb(sr, 42, 64)
    b.raw('<text>\\v/</text>', `--y:${f1(y)}px;animation-duration:${f1(d)}s,.8s;animation-delay:-${f1(rb(sr, 0, d))}s,-${f1(i * 0.3)}s`)
  }
  add('.birds{opacity:var(--bdo);font-size:12px;fill:var(--bd)}.birds>text{transform-box:fill-box;transform-origin:center;animation:bird 50s linear infinite,wa .8s steps(1,end) infinite}')
  add('@keyframes bird{from{translate:1680px var(--y)}to{translate:-120px calc(var(--y) + 40px)}}@keyframes wa{0%{scale:1 1}50%{scale:1 -1}}')
  return `<g class="birds">${b.html()}</g>`
}

// ------------------------------------------------------------------ ninja poses
// Each family is one frame (feet at the bottom row's centre); every row has a
// color role (n body, H headband, W belt, B blade) and the poses it shows in.
const NFS = 14
const NCW = NFS * 0.6
const NLH = 14
type FRow = { role: string; r: number; s: string; poses: string[] }
type Fam = { h: number; foot: number; rows: FRow[]; spin?: boolean }
const UP = ['idle', 'throwW', 'throw', 'draw', 'slash']
const FAMS: Fam[] = [
  {
    h: 5, foot: 8,
    rows: [
      { role: 'H', r: 0, s: '~~==.==.', poses: UP },
      { role: 'n', r: 1, s: '    |-o|', poses: UP },
      { role: 'n', r: 2, s: String.raw`   /|##|\ `, poses: ['idle'] },
      { role: 'n', r: 2, s: String.raw`  _/|##|/`, poses: ['throwW', 'draw'] },
      { role: 'n', r: 2, s: String.raw`   /|##|---`, poses: ['throw'] },
      { role: 'n', r: 2, s: String.raw`   /|##|=+`, poses: ['slash'] },
      { role: 'B', r: 2, s: '          =======-', poses: ['slash'] },
      { role: 'W', r: 3, s: '    |==|', poses: UP },
      { role: 'n', r: 4, s: String.raw`   _/  \_`, poses: UP },
    ],
  },
  {
    h: 4, foot: 3,
    rows: [
      { role: 'H', r: 0, s: '~~==.==.', poses: ['crouch', 'land'] },
      { role: 'n', r: 1, s: String.raw`  _/|-o|\_`, poses: ['crouch', 'land'] },
      { role: 'n', r: 2, s: String.raw` / /\==/\ \ `, poses: ['crouch', 'land'] },
      { role: 'n', r: 3, s: String.raw`'_/      \_'`, poses: ['crouch', 'land'] },
    ],
  },
  {
    h: 5, foot: 4,
    rows: [
      { role: 'H', r: 0, s: '~~~~==.==.', poses: ['leap'] },
      { role: 'n', r: 1, s: String.raw`  \_  |-o|`, poses: ['leap'] },
      { role: 'n', r: 2, s: String.raw`    \_/##/`, poses: ['leap'] },
      { role: 'n', r: 3, s: '     /==/', poses: ['leap'] },
      { role: 'n', r: 4, s: String.raw`  __/  \__`, poses: ['leap'] },
    ],
  },
  {
    h: 5, foot: 4,
    rows: [
      { role: 'H', r: 0, s: '~~ ~~==.==.', poses: ['fall'] },
      { role: 'n', r: 1, s: String.raw` \_    |-o|   _/`, poses: ['fall'] },
      { role: 'n', r: 2, s: String.raw`    \__|##|__/`, poses: ['fall'] },
      { role: 'n', r: 3, s: String.raw`       /==\ `, poses: ['fall'] },
      { role: 'n', r: 4, s: String.raw`      /    \ `, poses: ['fall'] },
    ],
  },
  {
    h: 4, foot: 3, spin: true,
    rows: [
      { role: 'H', r: 0, s: '~~.==.', poses: ['tuck'] },
      { role: 'n', r: 1, s: String.raw` /|-o|\ `, poses: ['tuck'] },
      { role: 'n', r: 2, s: String.raw`|  \/  |`, poses: ['tuck'] },
      { role: 'n', r: 3, s: String.raw` \.__./`, poses: ['tuck'] },
    ],
  },
  {
    h: 5, foot: 4,
    rows: [
      { role: 'H', r: 0, s: '~~~~~~==.==.', poses: ['run'] },
      { role: 'n', r: 1, s: '        |-o|', poses: ['run'] },
      { role: 'n', r: 2, s: String.raw`     __/##/\_`, poses: ['run'] },
      { role: 'n', r: 3, s: '      /==/', poses: ['run'] },
      { role: 'A', r: 4, s: String.raw`   _/   \_`, poses: ['run'] },
      { role: 'Z', r: 4, s: String.raw`     /\ `, poses: ['run'] },
    ],
  },
]
const ROLE_VAR: Record<string, string> = { n: 'n', H: 'nh', W: 'nw', B: 'nb', A: 'n', Z: 'n' }
const famAnchor = (f: Fam) => {
  const s = f.rows.find(r => r.r === f.h - 1 && r.role !== 'Z')!.s.replace(/\s+$/, '')
  return (s.search(/\S/) + s.length - 1) / 2
}
const TUCK = FAMS.find(f => f.spin)!
const tuckCy = -(TUCK.h * NLH) / 2

// ------------------------------------------------------------------ choreography
type KF = { t: number; v: string; e?: string }
const CH: Record<string, KF[]> = {}
const key = (c: string, t: number, v: string | number, e?: string) => {
  ;(CH[c] ||= []).push({ t, v: typeof v === 'number' ? f1(v) : v, e })
}
const EO = 'cubic-bezier(.33,.67,.67,1)' // quadratic ease-out (rising)
const EI = 'cubic-bezier(.33,0,.67,.33)' // quadratic ease-in (falling)

let T = 0 // set at the end
const EV: string[] = []
function buildRoute() {
  const P = PERCHES
  const cedarLow = P.find(p => p.tree === 1 && !p.tip && p.x0 < 640)!
  const start = P.find(p => p.tip)!
  let t = 0
  let cur = start
  let x = start.x0
  let y = start.y
  let face = 1
  let pose = 'idle'
  const setPose = (tt: number, p: string) => {
    if (p !== pose) key('pose', tt, p)
    pose = p
  }
  const setFace = (tt: number, f: number) => {
    if (f !== face) key('fc', tt, f)
    face = f
  }
  const gate = (g: string, t0: number, t1: number) => {
    key(g, t0, 1)
    key(g, t1, 0)
  }
  const X = (tt: number, v: number, e?: string) => key('x', tt, v, e)
  const Y = (tt: number, v: number, e?: string) => key('y', tt, Math.round(v), e)
  const counts: Record<string, number> = { throw: 0, slash: 0, vanish: 0, wall: 0, flip: 0, run: 0 }
  X(0, x)
  Y(0, y)
  key('cx', 0, 0)

  const dipLoad = (p: Perch, t0: number, t1: number) => {
    key(p.dip, t0, 0)
    key(p.dip, t1, 3)
    key(p.dip, t1 + 0.14, -2)
    key(p.dip, t1 + 0.45, 0)
  }
  const dipLand = (p: Perch, tl: number, yl: number) => {
    key(p.dip, tl, 0)
    key(p.dip, tl + 0.12, 4)
    key(p.dip, tl + 0.6, 0)
    Y(tl, yl)
    Y(tl + 0.12, yl + 4)
    Y(tl + 0.6, yl)
  }
  const flightOf = (dx: number, dy: number) => clamp(0.55 + Math.hypot(dx, dy) / 900, 0.65, 1.45)
  const landXOn = (q: Perch, fromX: number) => {
    if (q.tip) return q.x0
    const near = fromX < q.x0 ? q.x0 : fromX > q.x1 ? q.x1 : q.x0 + (q.x1 - q.x0) * rr()
    return clamp(near + (fromX < q.x0 ? 1 : -1) * rb(rr, 4, 26), q.x0, q.x1)
  }

  // an arc from (x,y) to (bx,by) starting at `to`; landing at tl (integer)
  const arc = (to: number, tl: number, ax: number, ay: number, bx: number, by: number, style: 'plain' | 'flip' | 'back') => {
    const fl = tl - to
    const dist = Math.hypot(bx - ax, by - ay)
    const apex = clamp(Math.min(ay, by) - 46 - dist * 0.2, 150, Math.min(ay, by) - 30)
    const ka = Math.sqrt(ay - apex)
    const kb = Math.sqrt(by - apex)
    const fa = ka / (ka + kb)
    X(to, ax)
    X(tl, bx)
    Y(to, ay)
    Y(to + fa * fl, apex, 'ease-in')
    setPose(to, 'leap')
    key('cx', to, 1)
    key('cx', to + 0.14, 0)
    if (style !== 'plain') {
      const a = to + 0.16 * fl
      const b = to + 0.8 * fl
      setPose(a, 'tuck')
      const turns = dist > 420 ? 2 : 1
      key('tk', a, 0, `steps(${12 * turns},end)`)
      key('tk', b, (style === 'back' ? -360 : 360) * turns)
      key('tk', b + 0.04, 0)
      setPose(b, 'fall')
    } else setPose(to + 0.55 * fl, 'fall')
  }

  const hop = (q: Perch, style: 'plain' | 'flip') => {
    const bx = landXOn(q, x)
    // run to the take-off edge first when the pad is wide
    if (!cur.tip) {
      const edge = bx > x ? cur.x1 : cur.x0
      if (Math.abs(edge - x) > 30 && rr() < 0.75) run(edge)
    }
    const dir = Math.sign(bx - x) || face
    const fl = flightOf(bx - x, q.y - y)
    const crouch = 0.3
    let t0 = t + 0.15
    const tl = Math.ceil(t0 + crouch + fl)
    t0 = tl - fl - crouch
    setFace(t + 0.05, dir)
    // crouch (anticipation): pad loads
    setPose(t0, 'crouch')
    X(t0, x)
    Y(t0, y)
    Y(t0 + crouch, y + 3)
    dipLoad(cur, t0, t0 + crouch)
    arc(t0 + crouch, tl, x, y + 3, bx, q.y, style)
    // land: squash, dust burst, branch dip
    EV.push(`${f1(t0)} hop-${style} ${cur.id}->${q.id} land ${tl}`)
    setPose(tl, 'land')
    gate('xdu', tl, tl + 1)
    dipLand(q, tl, q.y)
    setPose(tl + 0.4, 'idle')
    if (style === 'flip') counts.flip++
    cur = q
    x = bx
    y = q.y
    t = tl + 0.85
  }

  const run = (tx: number) => {
    const d = Math.abs(tx - x)
    if (d < 6) return
    const dur = Math.max(0.3, d / 240)
    setFace(t, Math.sign(tx - x))
    EV.push(`${f1(t)} run ${f1(x)}->${f1(tx)}`)
    setPose(t, 'run')
    X(t, x)
    X(t + dur, tx)
    t += dur
    setPose(t, 'idle')
    x = tx
    t += 0.25
    counts.run++
  }

  const idle = (d: number) => {
    t += d
  }

  const throwAt = () => {
    const targets = TREES.flatMap((tr, i) => (i === cur.tree ? [] : tr.targets))
      .filter(([tx, ty]) => Math.abs(tx - x) > 160 && Math.abs(tx - x) < 820 && ty > y - 140 && ty < y + 120)
    if (!targets.length) return false
    const [tx, ty] = targets[Math.floor(rr() * targets.length)]
    const dir = Math.sign(tx - x)
    setFace(t, dir)
    const hx = x + dir * 26
    const hy = y - 38
    const fl = Math.max(0.35, Math.hypot(tx - hx, ty - hy) / 620)
    let tw = t + 0.2
    const ti = Math.ceil(tw + 0.38 + fl)
    tw = ti - fl - 0.38
    const tr = tw + 0.38
    setPose(tw, 'throwW')
    setPose(tw + 0.3, 'throw')
    key('sk', tr, `${f1(hx)}px ${f1(hy)}px`)
    key('sk', ti, `${f1(tx - dir * 4)}px ${f1(ty)}px`)
    key('sk', ti + 5, `${f1(tx - dir * 4)}px ${f1(ty)}px`)
    gate('xkv', tr, ti)
    gate('xks', ti, ti + 5)
    gate('xkp', ti, ti + 1)
    key('skf', tr, dir)
    EV.push(`${f1(tw)} throw hit ${ti}`)
    setPose(tr + 0.55, 'idle')
    t = ti + 0.7
    counts.throw++
    return true
  }

  const slash = () => {
    let td = t + 0.15
    const ts = Math.ceil(td + 0.38)
    td = ts - 0.38
    setPose(td, 'draw')
    setPose(ts, 'slash')
    gate('xarc', ts, ts + 1)
    key('cx', ts, 1)
    key('cx', ts + 0.12, 0)
    EV.push(`${f1(td)} slash ${ts}`)
    setPose(ts + 0.75, 'draw')
    setPose(ts + 1.1, 'idle')
    t = ts + 1.5
    counts.slash++
  }

  // smoke-bomb teleport: crouch, fade into a puff, reappear in a puff
  const vanish = (q: Perch) => {
    const bx = landXOn(q, x)
    let tc = t + 0.15
    const t0 = Math.ceil(tc + 0.3)
    tc = t0 - 0.3
    setPose(tc, 'crouch')
    gate('xsm', t0, t0 + 2)
    key('wo', t0, 1)
    key('wo', t0 + 0.3, 0)
    setPose(t0 + 0.3, 'none')
    const t1 = t0 + 1
    X(t0 + 0.94, x)
    X(t0 + 0.97, bx)
    Y(t0 + 0.94, y)
    Y(t0 + 0.97, q.y)
    const dir = Math.sign(MOON.x - bx) || 1
    key('fc', t0 + 0.95, dir)
    face = dir
    EV.push(`${f1(tc)} vanish ${cur.id}->${q.id} ${t0}..${t1}`)
    setPose(t1, 'idle')
    key('wo', t1, 0)
    key('wo', t1 + 0.45, 1)
    key('cx', t1, 1)
    key('cx', t1 + 0.45, 0)
    cur = q
    x = bx
    y = q.y
    t = t1 + 1.2
    counts.vanish++
  }

  const wallrun = (q: Perch) => {
    // run to the trunk, up the bark, kick off into a flip onto q
    const tx = TREES[1].trunkX - 13
    run(tx)
    const yTop = 372
    const climb = (y - yTop) / 250
    const bx = landXOn(q, tx)
    const fl = flightOf(bx - tx, q.y - yTop) + 0.15
    let tw = t
    const tl = Math.ceil(tw + 0.1 + climb + fl)
    tw = tl - fl - climb - 0.1
    setFace(tw, 1)
    setPose(tw, 'run')
    X(tw, tx)
    key('wr', tw, 0)
    key('wr', tw + 0.1, -90)
    Y(tw + 0.1, y, 'linear')
    Y(tw + 0.1 + climb, yTop)
    const tk = tw + 0.1 + climb
    key('wr', tk, -90)
    key('wr', tk + 0.06, 0)
    setFace(tk, Math.sign(bx - tx) || -1)
    EV.push(`${f1(tw)} wallrun ->${q.id} kick ${f1(tk)} land ${tl}`)
    arc(tk, tl, tx, yTop, bx, q.y, 'flip')
    setPose(tl, 'land')
    gate('xdu', tl, tl + 1)
    dipLand(q, tl, q.y)
    setPose(tl + 0.4, 'idle')
    cur = q
    x = bx
    y = q.y
    t = tl + 0.85
    counts.wall++
  }

  // ---- plan
  idle(2.2)
  let last = ''
  let guard = 0
  while (t < 100 && guard++ < 200) {
    // special moves in place
    const r = rr()
    const want = (k: string) => (counts[k] < 2 ? 1.8 : 0.6)
    if (last !== 'special' && r < 0.42) {
      const opts = ['throw', 'slash'].filter(k => k !== last)
      const k = opts.sort((a, b) => want(b) - want(a) + (rr() - 0.5))[0]
      if (k === 'throw' ? throwAt() : (slash(), true)) {
        last = 'special'
        idle(rb(rr, 0.8, 2.2))
        continue
      }
    }
    // travel
    if (cur === cedarLow && rr() < 0.85) {
      const left = P.filter(p => p.x1 < 560 && !p.tip)
      wallrun(left[Math.floor(rr() * left.length)])
      last = 'wall'
      idle(rb(rr, 1, 2.6))
      continue
    }
    let cands = P.filter(p => p !== cur)
    if (counts.wall < 1 && t > 30) cands = cands.some(p => p === cedarLow) ? [cedarLow] : cands
    const w = cands.map(p => 1 / (1 + Math.hypot(p.x0 - x, p.y - y) / 380))
    let pickR = rr() * w.reduce((a, b) => a + b, 0)
    let q = cands[0]
    for (let i = 0; i < cands.length; i++)
      if ((pickR -= w[i]) <= 0) {
        q = cands[i]
        break
      }
    const dist = Math.hypot(q.x0 - x, q.y - y)
    if (dist > 380 && rr() < 0.5 && last !== 'vanish') {
      vanish(q)
      last = 'vanish'
    } else {
      hop(q, rr() < (dist > 220 ? 0.6 : 0.3) ? 'flip' : 'plain')
      last = 'hop'
    }
    idle(rb(rr, 0.9, 2.6))
  }
  // return home: hop (or vanish) back to the start perch, face right
  if (cur !== start) {
    if (Math.hypot(start.x0 - x, start.y - y) > 420) vanish(start)
    else hop(start, 'flip')
  }
  idle(1)
  setFace(t, 1)
  idle(1.8)
  T = Math.ceil(t)
  X(T, start.x0)
  Y(T, start.y)
  return counts
}

// --------------------------------------------------- keyframe compilation
const pct = (t: number) => f2((t / T) * 100) + '%'
function contKF(name: string, prop: (v: string) => string, base: string): string {
  const ks = (CH[name] || []).slice().sort((a, b) => a.t - b.t)
  const out: string[] = []
  let lastP = ''
  const first = ks[0]
  if (!first || first.t > 0) out.push(`0%{${prop(base)}}`)
  for (const k of ks) {
    const p = pct(k.t)
    if (p === lastP) out.pop()
    lastP = p
    out.push(`${p}{${prop(k.v)}${k.e ? `;animation-timing-function:${k.e}` : ''}}`)
  }
  if (!ks.length || ks[ks.length - 1].t < T) out.push(`100%{${prop(base)}}`)
  return `@keyframes ${name}{${out.join('')}}`
}
// step channel: values hold until the next key; grouped by value for size
function stepKF(name: string, prop: (v: string) => string, ks: KF[]): string {
  const m = new Map<string, string[]>()
  const seen = new Map<string, string>()
  for (const k of ks.slice().sort((a, b) => a.t - b.t)) seen.set(pct(k.t), k.v)
  for (const [p, v] of seen) {
    if (!m.has(v)) m.set(v, [])
    m.get(v)!.push(p)
  }
  return `@keyframes ${name}{${[...m].map(([v, ps]) => `${ps.join(',')}{${prop(v)}}`).join('')}}`
}

const TREES: Tree[] = []

// ------------------------------------------------------------------ assembly
function build(): string {
  const sky = buildSky()
  const birds = buildBirds()
  const mtn = buildMountains()
  const far = buildFar()
  const mid = buildMid()
  const nb = box('.nr')
  TREES.push(buildPine(nb), buildCedar(nb), buildMaple(nb), buildCherry(nb))
  add('.nr{font-size:13px}')
  buildRoute()
  const dur = `${T}s`
  add('@keyframes gu{0%,100%{transform:skewX(0)}6%{transform:skewX(calc(var(--a)*-.5deg))}12%{transform:skewX(calc(var(--a)*1.9deg))}19%{transform:skewX(calc(var(--a)*-.8deg))}26%{transform:skewX(calc(var(--a)*.45deg))}34%{transform:skewX(calc(var(--a)*-.15deg))}55%{transform:skewX(calc(var(--a)*.3deg))}78%{transform:skewX(calc(var(--a)*-.3deg))}}')
  for (const s of SWAYS) add(`.${s.cls}{transform-origin:${f1(s.x)}px ${f1(s.y)}px;${gust(s.amp, s.x)}${s.dip ? `,${s.dip} ${dur} ease-in-out infinite` : ''}}`)
  for (const p of PERCHES) add(contKF(p.dip, v => `translate:0 ${v}px`, '0'))

  // ---- ninja: pose rows straight under the wall-run group, gated per pose set
  const wr = box('.wr')
  const allChanges = (CH.pose || []).slice().sort((a, b) => a.t - b.t)
  const gates: Record<string, string> = {}
  const gateFor = (poses: string[]) => {
    const k = poses.join('.')
    if (gates[k]) return gates[k]
    const name = nid('v')
    const ks: KF[] = []
    let state = poses.includes('idle') ? '1' : '0'
    for (const c of allChanges) {
      const v = poses.includes(c.v) ? '1' : '0'
      if (v !== state) {
        ks.push({ t: c.t, v })
        state = v
      }
    }
    add(stepKF(name, v => `opacity:${v}`, ks))
    return (gates[k] = name)
  }
  for (const f of FAMS) {
    const ax = famAnchor(f)
    const ox = -(ax + 0.5) * NCW
    const oy = -f.h * NLH
    for (const row of f.rows) {
      const a = row.s.search(/\S/)
      const x = ox + a * NCW
      const y = oy + row.r * NLH + NLH * 0.8
      const anim = [`${gateFor(row.poses)} ${dur} steps(1,end) infinite`]
      let extra = ''
      if (f.spin) {
        anim.push(`tk ${dur} linear infinite`)
        extra = `;transform-origin:0 ${f1(tuckCy)}px`
      } else if (row.role === 'H') {
        // the headband tail flutters: the row squeezes toward the head
        anim.push('tf .5s steps(1,end) infinite')
        extra = `;transform-origin:${f1(ox + row.s.indexOf('.') * NCW)}px 0`
      }
      if (row.role === 'A') anim.push('rA .34s steps(1,end) infinite')
      if (row.role === 'Z') anim.push('rB .34s steps(1,end) infinite')
      wr.at(x, y, row.s.trim(), `fill:var(--${ROLE_VAR[row.role]});opacity:${row.poses.includes('idle') ? 1 : 0};animation:${anim.join(',')}${extra}`)
    }
  }
  add('@keyframes tf{0%{scale:1}50%{scale:.86 1}}')
  add('@keyframes rA{0%{visibility:visible}50%{visibility:hidden}}@keyframes rB{0%{visibility:hidden}50%{visibility:visible}}')

  // ---- clips: 1s effects gated on the timeline (events land on whole seconds)
  // effects sit beside the pose rows, outside the fading wall-run group
  const fxb = box('.nfx')
  const clip = (s: string, gateName: string, loop: string, decl: string) =>
    fxb.at(0, 0, s, `${decl};opacity:0;animation:${gateName} ${dur} steps(1,end) infinite,${loop}`)
  // dust + leaf burst on landing: rows that widen and rise as they fade
  const dust = "'  ,  .  `  .  ,  '"
  clip(dust, 'xdu', 'du 1s ease-out infinite', `transform:translate(${f1(-(dust.length * 12 * 0.6) / 2)}px,-2px);font-size:12px;fill:var(--sm);transform-origin:0 -4px`)
  clip('*     *      *', 'xdu', 'du2 1s ease-out infinite', `transform:translate(-42px,-10px);font-size:12px;fill:var(--lf);transform-origin:0 -12px`)
  add('@keyframes du{0%{scale:.3 .6;translate:0 0;fill-opacity:0}8%{fill-opacity:1}100%{scale:1.9 1.2;translate:0 -12px;fill-opacity:0}}')
  add('@keyframes du2{0%{scale:.2;translate:0 0;fill-opacity:0}10%{fill-opacity:1}45%{translate:0 -22px}100%{scale:1.7 1;translate:0 14px;fill-opacity:0}}')
  // smoke puff (vanish and reappear): three rows swelling from one centre
  ;['@ O o', '% @ O &', 'o ° @'].forEach((s, i) =>
    clip(s, 'xsm', `smk 1s ease-out infinite`, `transform:translate(${f1(-(s.length * 19 * 0.6) / 2)}px,${-50 + i * 17}px);font-size:19px;fill:var(--sm);transform-origin:0 -38px`),
  )
  add('@keyframes smk{0%{scale:.4;fill-opacity:0}10%{fill-opacity:.95}70%{fill-opacity:.55}100%{scale:2.2;fill-opacity:0}}')
  // katana arc: three rotated chords around the shoulder, swept in, decaying
  const acx = 12
  const acy = -34
  const AR = 46
  const segs: [number, number, string][] = [
    [-115, -50, '.-~~-'],
    [-50, 15, '~===~'],
    [15, 80, '~--. '],
  ]
  segs.forEach(([a0, a1, s], i) => {
    const p = (a: number) => [acx + Math.sin((a * Math.PI) / 180) * AR, acy - Math.cos((a * Math.PI) / 180) * AR]
    const [x0, y0] = p(a0)
    const [x1, y1] = p(a1)
    const th = Math.atan2(y1 - y0, x1 - x0)
    const fs = Math.hypot(x1 - x0, y1 - y0) / (s.length * 0.6)
    const k = fs * 0.3
    fxb.at(x0 - k * Math.sin(th), y0 + k * Math.cos(th), s.trimEnd(), `font-size:${f1(fs)}px;fill:var(--sl);opacity:0;animation:xarc ${dur} steps(1,end) infinite,af${i} 1s linear infinite`, th * DEG)
  })
  add('@keyframes af0{0%{fill-opacity:1}30%{fill-opacity:.6}55%,100%{fill-opacity:0}}@keyframes af1{0%,5%{fill-opacity:0}6%{fill-opacity:1}40%{fill-opacity:.5}65%,100%{fill-opacity:0}}@keyframes af2{0%,11%{fill-opacity:0}12%{fill-opacity:1}50%{fill-opacity:.5}75%,100%{fill-opacity:0}}')

  for (const g of ['xdu', 'xsm', 'xarc', 'xkv', 'xks', 'xkp']) add(stepKF(g, v => `opacity:${v}`, CH[g] || []))

  const start = PERCHES.find(p => p.tip)!
  add(`.nj{translate:${f1(start.x0)}px 0;transform:translateY(${f1(start.y)}px);scale:1 1;animation:x ${dur} linear infinite,y ${dur} ease-out infinite,fc ${dur} steps(1,end) infinite}`)
  add(`.wr{font-size:${NFS}px;animation:wr ${dur} linear infinite,cx ${dur} steps(1,end) infinite,wo ${dur} linear infinite}`)
  add(contKF('x', v => `translate:${v}px 0`, f1(start.x0)))
  add(contKF('y', v => `transform:translateY(${v}px)`, f1(start.y)))
  add(stepKF('fc', v => `scale:${v} 1`, CH.fc || []))
  add(contKF('wr', v => `rotate:${v}deg`, '0'))
  add(contKF('tk', v => `rotate:${v}deg`, '0'))
  add(contKF('wo', v => `opacity:${v}`, '1'))
  // chroma split (motion smear) at take-off, slash and reappearing
  add(stepKF('cx', v => (v === '1' ? 'filter:drop-shadow(-2.5px 0 0 var(--cr)) drop-shadow(2.5px 0 0 var(--cc))' : 'filter:none'), CH.cx || []))
  const ninja = `<g class="nj"><g class="wr">${wr.html()}</g><g class="nfx">${fxb.html()}</g></g>`

  // shuriken: flies spinning, sticks in a trunk, glints, falls away
  const skb = box('.sk')
  skb.raw('<text>+</text>', 'opacity:0;animation:xkv ' + dur + ' steps(1,end) infinite,spin .32s steps(8,end) infinite')
  skb.raw('<text>x</text>', 'opacity:0;animation:xks ' + dur + ' steps(1,end) infinite')
  skb.raw("<text>*  '  ,</text>", 'font-size:12px;fill:var(--sp);opacity:0;animation:xkp ' + dur + ' steps(1,end) infinite,spk 1s ease-out infinite')
  add(`.sk{font-size:17px;fill:var(--nb);text-anchor:middle;dominant-baseline:central;animation:sk ${dur} linear infinite,skf ${dur} steps(1,end) infinite}`)
  add(contKF('sk', v => `translate:${v}`, '0px 0px'))
  add(stepKF('skf', v => `scale:${v} 1`, CH.skf || []))
  add('@keyframes spin{to{rotate:360deg}}')
  add('@keyframes spk{0%{scale:.4;translate:0 0;fill-opacity:1}100%{scale:2.4;translate:-6px 18px;fill-opacity:0}}')
  const sk = `<g class="sk">${skb.html()}</g>`

  // ---- palette CSS
  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    `text{font-family:monospace;white-space:pre}`
  const ko = '.nj text{paint-order:stroke;stroke:var(--ko);stroke-width:3.5px;stroke-linejoin:round}'
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const body = [
    `<defs>${DEFS.join('')}</defs>`,
    sky,
    birds,
    mtn,
    mistBand('ma', 436, 2, 12, 13, 110, 701, 140, 0.68),
    far,
    mistBand('mb', 530, 2, 12, 13, 90, 702, 90, 0.68, 1),
    mid,
    buildShafts(),
    `<g class="nr">${nb.html()}</g>`,
    buildLantern(),
    buildPetals(),
    buildFireflies(),
    ninja,
    sk,
    mistBand('mc', 640, 2, 13, 14, 80, 703, 60, 0.72),
    buildGround(),
    buildForeground(),
  ]
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${head}${css.join('')}${ko}${reduce}</style>${body.join('')}</svg>`
  )
}

const LIMIT = 131072

// A fresh random route per module load (build() is single-use: it keeps
// module state, so call this once).
export function buildForest(): string {
  rr = mulberry(Math.floor(Math.random() * 1e9))
  let svg = build()
  // The host reads any "/*" or "*/" in the markup as a CSS comment marker and
  // refuses the scene, even inside text; glyph art can make one. Brackets in
  // text count as nesting, so none may reach the markup either.
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/+').replace(/\*\//g, '+/')
  art = art.replace(/[()[\]{}]/g, '|')
  svg = svg.slice(0, cut) + art
  return svg.length <= LIMIT ? svg : ''
}
