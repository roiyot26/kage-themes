// @ts-nocheck
// orbit.ts - "Orbit": low orbit above an invented blue world, as one
// CSS-animated glyph SVG. Dependency-free, deterministic: orbitSvg() always
// returns the same string.
//
// The scene: a dense starfield and a small moon in the top band, a satellite
// crossing it, a modular station with four turning solar wings and a
// tethered spacewalker in the right margin, and the curved limb of a rocky
// ocean planet across the bottom. The planet surface is drawn as glyph rows
// on concentric arcs (textPath), so the continents follow the curvature, and
// the whole surface group turns slowly around the planet center. Each row is
// built to repeat exactly once per turn step, so the drift loops seamlessly.
// Light mode is the day side (pale glare over bright oceans, sunrise flare on
// the limb); dark mode is the night side (city lights, aurora, station lights).
//
// Host budget (same as forest.ts): every glyph row is one attribute-less
// <text> whose position, color and motion come from a `parent>:nth-child(i)`
// rule; repeats are <use>; glows are CSS drop-shadow. No ( ) [ ] { } and no
// comment markers may reach the markup after </style>.

const W = 1600
const H = 900
const ADV = 0.602 // monospace advance, em
const ASC = 0.77 // Menlo block glyph top above the baseline, em
const DSC = 0.25 // Menlo block glyph bottom below the baseline, em

// planet: a big circle whose top shows across the bottom of the frame
const PCX = 1250
const PCY = 2350
const PR = 1700
const THETA = 45 // degrees of surface per drift loop
const DRIFT = 520 // seconds per drift loop

// ------------------------------------------------------------------ utils
function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}
const fx = (v: number, d = 1) => {
  const p = 10 ** d
  const s = String(Math.round(v * p) / p)
  return s === '-0' ? '0' : s
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const pick = (arr: string, h: number) => [...arr][Math.floor(h * [...arr].length) % [...arr].length]
const sm = (t: number) => t * t * (3 - 2 * t)
const rad = (d: number) => (d * Math.PI) / 180

// value noise, periodic in x with period gx cells
function vnoise(x: number, y: number, gx: number, seed: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const tx = sm(x - x0)
  const ty = sm(y - y0)
  const v = (i: number, j: number) => hash((((i % gx) + gx) % gx), j, seed)
  const a = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * tx
  const b = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * tx
  return a + (b - a) * ty
}
// fbm over u in 0..1 (periodic) and a depth coordinate y
function fbm(u: number, y: number, seed: number, g = 7): number {
  return (
    vnoise(u * g, y, g, seed) * 0.58 +
    vnoise(u * g * 2, y * 2, g * 2, seed + 11) * 0.28 +
    vnoise(u * g * 4, y * 4, g * 4, seed + 23) * 0.14
  )
}

// ------------------------------------------------------------------ palette
// Roles: s0..s5 sky stops, o0..o3 sea stops (light) / night sea (dark),
// st/sd/sb stars, mb/mc moon body and maria, ld land, li city lights, cl cloud,
// a* atmosphere stops, au/av aurora, tr truss, md module, wn window, rd
// radiator, pt port, pf panel frame, pc panel cells, nr/ng nav lights,
// sw suit, sv visor, te tether, sk satellite body, sp satellite panels,
// gl glow color for drop-shadows.
const LIGHT: Record<string, string> = {
  s0: '#070b1f', s1: '#13214a', s2: '#7fa9d9', s3: '#cfe3f6', s4: '#e6f1fb', s5: '#eef6fd',
  o0: '#2a82d8', o1: '#3f95e2', o2: '#93c4ef', o3: '#d4e7f6',
  st: '#f4f7ff', sd: '#f4f7ff', sb: '#ffffff',
  mb: '#ecebe4', mc: '#b9b6aa',
  ld: '#5f9a5c', li: 'transparent', cl: '#ffffff',
  a0: 'rgba(255,255,255,0)', a1: 'rgba(225,242,255,.65)', a2: '#ffffff', a3: 'rgba(120,190,245,.85)', a4: 'rgba(150,205,250,.3)',
  au: 'transparent', av: 'transparent',
  tr: '#566179', md: '#7f8ca5', wn: '#34425e', rd: '#9eafc5', pt: '#c8943a',
  pf: '#b98a32', pc: '#27408e', nr: '#e0483e', ng: '#2fb36a',
  sw: '#ffffff', sv: '#d89a2c', te: '#7d879b', sk: '#c8943a', sp: '#2f4c9c',
  lb: '#4a5670', gl: 'rgba(40,60,110,.35)', sun: '#ffffff', fl: '#fff6d8',
}
const DARK: Record<string, string> = {
  s0: '#010208', s1: '#02040b', s2: '#03060f', s3: '#040815', s4: '#06102a', s5: '#081536',
  o0: '#0b1830', o1: '#081327', o2: '#060f20', o3: '#050c1a',
  st: '#c9d3ee', sd: '#8994b8', sb: '#ffffff',
  mb: '#e9e5d3', mc: '#a9a693',
  ld: '#131e37', li: '#ffb65c', cl: '#2e3c58',
  a0: 'rgba(40,90,200,0)', a1: 'rgba(40,110,230,.35)', a2: '#6fb4ff', a3: 'rgba(60,140,255,.55)', a4: 'rgba(40,100,220,.18)',
  au: '#3df5a4', av: '#a77bff',
  tr: '#47526d', md: '#76829b', wn: '#ffcf7a', rd: '#8e9db6', pt: '#ffb65c',
  pf: '#6e5b34', pc: '#1b2a5e', nr: '#ff4f4f', ng: '#4dff95',
  sw: '#dfe5ef', sv: '#ffcf7a', te: '#5d6882', sk: '#9a7a3e', sp: '#24386f',
  lb: '#8794ad', gl: 'rgba(255,190,110,.55)', sun: 'transparent', fl: 'transparent',
}

// ------------------------------------------------------------------ CSS sink
const css: string[] = []
const add = (s: string) => css.push(s)

type Cell = { ch: string; ro: string }
type Grid = Map<number, Map<number, Cell>>
const newGrid = (): Grid => new Map()
function put(g: Grid, c: number, r: number, ch: string, ro: string) {
  if (ch === ' ' || c < 0) return
  if (!g.has(r)) g.set(r, new Map())
  g.get(r)!.set(c, { ch, ro })
}
// put a string at column c
function puts(g: Grid, c: number, r: number, s: string, ro: string | ((ch: string) => string)) {
  ;[...s].forEach((ch, i) => put(g, c + i, r, ch, typeof ro === 'string' ? ro : ro(ch)))
}

// Emit a grid as layered rows: one <text> per (row, color role).
type Geo = { x0: number; y0: number; fs: number }
function layered(sel: string, g: Grid, geo: Geo, extra: (ro: string, r: number, n: number) => string = () => ''): string {
  const cw = geo.fs * ADV
  const lh = geo.fs * (ASC + DSC) - 0.3 // a hair of overlap, no seams
  const kids: string[] = []
  const rows = [...g.keys()].sort((a, b) => a - b)
  for (const r of rows) {
    const row = g.get(r)!
    const roles = new Map<string, number[]>()
    for (const [c, cell] of row) {
      if (!roles.has(cell.ro)) roles.set(cell.ro, [])
      roles.get(cell.ro)!.push(c)
    }
    for (const [ro, cols] of roles) {
      cols.sort((a, b) => a - b)
      const a = cols[0]
      const b = cols[cols.length - 1]
      let s = ''
      for (let c = a; c <= b; c++) {
        const cell = row.get(c)
        s += cell && cell.ro === ro ? cell.ch : ' '
      }
      kids.push(`<text>${esc(s)}</text>`)
      const x = geo.x0 + a * cw
      const y = geo.y0 + r * lh + geo.fs * ASC
      const ex = extra(ro, r, kids.length)
      add(`${sel}>:nth-child(${kids.length}){transform:translate(${fx(x)}px,${fx(y)}px);fill:var(--${ro})${ex ? ';' + ex : ''}}`)
    }
  }
  add(`${sel}{font-size:${geo.fs}px}`)
  return kids.join('')
}

// ------------------------------------------------------------------ sky
function buildStars(): string {
  const fs = 11
  const cw = fs * ADV
  const cols = Math.ceil(W / cw)
  const lit: string[] = []
  const dim: string[] = []
  let iy = 0
  for (let y = 12; y < 780; y += 27, iy++) {
    const dark = iy % 2 === 1
    let s = ''
    let first = -1
    for (let c = 0; c < cols; c++) {
      const x = c * cw + cw / 2
      const yy = y - 4
      let p = dark ? 0.085 : 0.048
      // calmer in the chat column below the top band
      if (x > 440 && x < 1160 && yy > 190) p *= 0.45
      // not behind the planet, the moon or the station
      const inPlanet = Math.hypot(x - PCX, yy - PCY) < PR + 30
      const inMoon = Math.hypot(x - MOON.x, yy - MOON.y) < MOON.r + 10
      const inStation = x > 1160 && x < 1600 && yy > 185 && yy < 600
      const h = hash(c, iy, 5)
      if (!inPlanet && !inMoon && !inStation && h < p) {
        const g = dark ? pick('·····.∙', hash(c, iy, 6)) : pick('··∙∙•+', hash(c, iy, 7))
        if (first < 0) first = c
        s += g
      } else if (first >= 0) s += ' '
    }
    s = s.replace(/ +$/, '')
    if (first < 0) continue
    const tw = `animation:tw ${fx(3 + hash(iy, 1, 8) * 5)}s ease-in-out ${fx(-hash(iy, 2, 8) * 8)}s infinite alternate`
    const rule = (i: number, sel: string) =>
      add(`${sel}>:nth-child(${i}){transform:translate(${fx(first * cw)}px,${y}px);${tw}}`)
    if (dark) {
      dim.push(`<text>${esc(s)}</text>`)
      rule(dim.length, '.sd')
    } else {
      lit.push(`<text>${esc(s)}</text>`)
      rule(lit.length, '.sa')
      // light mode: only the dark top band keeps its stars
      if (y > 190) add(`.sa>:nth-child(${lit.length}){--lo:0}`)
    }
  }
  // bright stars, hand placed in the margins and the top band
  const bright: [number, number, string, number][] = [
    [300, 168, '+', 15], [420, 250, '·', 18], [520, 44, '+', 13], [640, 132, '+', 11], 
    [905, 92, '+', 16], [1120, 40, '+', 14], [1235, 118, '+', 18], [1380, 72, '+', 13],
    [1500, 150, '+', 16], [345, 420, '+', 14],
  ]
  const bs = bright.map(([x, y, g, fs], i) => {
    add(
      `.sb>:nth-child(${i + 1}){transform:translate(${x}px,${y}px);font-size:${fs}px;animation:tb ${fx(2.2 + hash(i, 3, 9) * 3)}s ease-in-out ${fx(-hash(i, 4, 9) * 5)}s infinite alternate}`,
    )
    if (y > 190 && x > 260) add(`.sb>:nth-child(${i + 1}){--lo:0}`)
    return `<text>${g}</text>`
  })
  add(`.sa,.sd,.sb{font-size:${fs}px}.sa{fill:var(--st)}.sd{fill:var(--sd)}.sb{fill:var(--sb);filter:drop-shadow(0 0 3px var(--sb))}`)
  return `<g class="sd">${dim.join('')}</g><g class="sa">${lit.join('')}</g><g class="sb">${bs.join('')}</g>`
}

const MOON = { x: 372, y: 84, r: 44 }
function buildMoon(): string {
  const fs = 11
  const cw = fs * ADV
  const lh = fs * (ASC + DSC)
  const x0 = MOON.x - MOON.r - cw
  const y0 = MOON.y - MOON.r - lh / 2
  const g = newGrid()
  const cols = Math.ceil((2 * MOON.r + 2 * cw) / cw)
  const rows = Math.ceil((2 * MOON.r + lh) / lh)
  const QUAD: Record<string, string> = {
    '1000': '▘', '0100': '▝', '0010': '▖', '0001': '▗', '1100': '▀', '0011': '▄', '1010': '▌', '0101': '▐',
    '1110': '▛', '1101': '▜', '1011': '▙', '0111': '▟', '1111': '█', '1001': '█', '0110': '█',
  }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const cx = x0 + c * cw
      const cy = y0 + r * lh
      const q = [
        [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75],
      ].map(([a, b]) => (Math.hypot(cx + a * cw - MOON.x, cy + b * lh - MOON.y) < MOON.r ? '1' : '0')).join('')
      if (q === '0000') continue
      const ch = QUAD[q]
      // maria: low-frequency noise inside the disc
      const n = vnoise((cx - x0) / 16, (cy - y0) / 14, 99, 31) * 0.8 + hash(c, r, 33) * 0.2
      const edge = Math.hypot(cx + cw / 2 - MOON.x, cy + lh / 2 - MOON.y) / MOON.r
      const east = cx + cw / 2 - MOON.x
      if (q === '1111' && edge > 0.62 && east > MOON.r * 0.35) put(g, c, r, edge > 0.8 ? '▓' : '▒', 'mc')
      else if (q === '1111' && n > 0.64 && edge < 0.75) put(g, c, r, '▒', 'mc')
      else put(g, c, r, ch, 'mb')
    }
  const body = layered('.mn', g, { x0, y0, fs })
  add(`.mn{filter:drop-shadow(0 0 10px var(--mg))}`)
  return `<g class="mn">${body}</g>`
}

// ------------------------------------------------------------------ planet
// Rows of glyphs on arcs concentric with the limb. Row k: font size grows
// toward the viewer, rows touch, so the bands tile like a foreshortened map.
type Row = { k: number; fs: number; rho: number; a0: number; a1: number; n: number; adv: number; ls: number }
function planetRows(): Row[] {
  const rows: Row[] = []
  let b = 0
  let prevFs = 0
  for (let k = 0; k < 15; k++) {
    const fs = 7 + 1.5 * k
    b += k === 0 ? fs * ASC + 1.5 : prevFs * DSC + fs * ASC
    prevFs = fs
    const rho = PR - b
    // visible angular range: any glyph top inside the frame
    const top = rho + fs * ASC
    let lo = 999
    let hi = -999
    for (let a = -70; a <= 70; a += 0.25) {
      const x = PCX + top * Math.sin(rad(a))
      const y = PCY - top * Math.cos(rad(a))
      if (x > -40 && x < W + 40 && y < H + 4) {
        lo = Math.min(lo, a)
        hi = Math.max(hi, a)
      }
    }
    if (lo > hi) break
    lo -= 1
    hi += 1
    const nat = fs * ADV
    const n = Math.round((rho * rad(THETA)) / nat)
    const adv = (rho * rad(THETA)) / n
    rows.push({ k, fs, rho, a0: lo, a1: hi + THETA, n, adv, ls: adv - nat })
  }
  return rows
}

function arcPath(rho: number, a0: number, a1: number): string {
  const x0 = PCX + rho * Math.sin(rad(a0))
  const y0 = PCY - rho * Math.cos(rad(a0))
  const x1 = PCX + rho * Math.sin(rad(a1))
  const y1 = PCY - rho * Math.cos(rad(a1))
  return `M${fx(x0)} ${fx(y0)}A${fx(rho)} ${fx(rho)} 0 0 1 ${fx(x1)} ${fx(y1)}`
}

// surface fields over u = angle / THETA (periodic) and depth d in px
const depthY = (d: number) => 2.2 * Math.log(1 + d / 34)
function landAt(u: number, d: number): number {
  return fbm(u, depthY(d) * 1.25 + 3.1, 41, 13)
}
function cloudAt(u: number, d: number, rho: number): { v: number; eye: boolean } {
  let v = fbm(u * 1.0, depthY(d) * 1.4 + 7.7, 77, 9)
  let eye = false
  // two cyclones: spiral arms around an eye
  for (const [u0, d0, r0] of [
    [0.22, 120, 120],
    [0.71, 46, 80],
  ]) {
    let du = u - u0
    du -= Math.round(du)
    const px = du * rad(THETA) * rho
    const py = (d - d0) * 1.7
    const r = Math.hypot(px, py)
    if (r < r0) {
      const ang = Math.atan2(py, px)
      const arm = Math.sin(2 * ang + r / 16)
      const fall = 1 - r / r0
      v = Math.max(v, 0.52 + arm * 0.32 * fall + fall * 0.2)
      if (r < 7) eye = true
    }
  }
  return { v, eye }
}

function buildPlanet(): { defs: string; body: string } {
  const rows = planetRows()
  const paths: string[] = []
  const land: string[] = []
  const lights: string[] = []
  const cloud: string[] = []
  const atLand: [number, number][] = []
  for (const R of rows) {
    const id = `o-a${R.k}`
    paths.push(`<path id="${id}" d="${arcPath(R.rho, R.a0, R.a1)}"/>`)
    const d = PR - R.rho
    const count = Math.floor((rad(R.a1 - R.a0) * R.rho) / R.adv)
    let sl = ''
    let sc = ''
    let sn = ''
    for (let i = 0; i < count; i++) {
      const ip = i % R.n // periodic index
      const ang = R.a0 + ((i + 0.5) * R.adv) / R.rho / rad(1)
      const u = ang / THETA
      const L = landAt(u, d)
      const t = 0.555
      let cl = ' '
      let cn = ' '
      let cc = ' '
      if (L > t) {
        const e = L - t
        cl = e > 0.035 ? '█' : e > 0.015 ? '▓' : '▒'
        // city lights: denser near the coast, in clusters
        const city = vnoise(u * 40, depthY(d) * 6, 40, 55)
        const hh = hash(ip, R.k, 61)
        if (e < 0.11 && city > 0.52 && hh < 0.55) cn = pick('··∙∙•', hash(ip, R.k, 62))
        else if (city > 0.7 && hh < 0.3) cn = '∙'
      } else if (L > t - 0.035 && hash(ip, R.k, 63) < 0.35) {
        cl = '·' // shallows
      }
      const C = cloudAt(u, d, R.rho)
      if (C.eye) cc = '@'
      else if (C.v > 0.65) cc = C.v > 0.72 ? '█' : '▓'
      else if (C.v > 0.605) cc = '▒'
      else if (C.v > 0.575) cc = '░'
      else if (C.v > 0.55 && hash(ip, R.k, 64) < 0.45) cc = pick('~≈', hash(ip, R.k, 65))
      sl += cl
      sc += cc
      sn += cn
    }
    const emit = (s: string, arr: string[], sel: string, ro: string, ex = '') => {
      if (!s.trim()) return
      arr.push(`<text><textPath href="#${id}">${esc(s.replace(/ +$/, ''))}</textPath></text>`)
      add(`${sel}>:nth-child(${arr.length}){font-size:${fx(R.fs, 2)}px;letter-spacing:${fx(R.ls, 3)}px${ex}}`)
    }
    emit(sl, land, '.pl', 'ld')
    emit(sn, lights, '.pn', 'li', `;animation:sh ${fx(2.4 + (R.k % 4) * 0.9)}s ease-in-out ${fx(-R.k * 0.7)}s infinite alternate`)
    emit(sc, cloud, '.pc', 'cl')
  }
  // aurora: curtains standing on the limb (dark only)
  const AU = [
    { id: 'o-u1', rho: PR + 2, fs: 40, set: '▂▃▄▅▆▇', ro: 'au' },
    { id: 'o-u3', rho: PR + 14, fs: 30, set: '╷╵│┃', ro: 'au' },
    { id: 'o-u2', rho: PR + 34, fs: 30, set: '░▒▓', ro: 'av' },
  ]
  const aur: string[] = []
  AU.forEach((A, j) => {
    const a0 = -36
    const a1 = 16
    paths.push(`<path id="${A.id}" d="${arcPath(A.rho, a0, a1)}"/>`)
    const adv = A.fs * ADV
    const count = Math.floor((rad(a1 - a0) * A.rho) / adv)
    let s = ''
    for (let i = 0; i < count; i++) {
      const u = i / count
      const n = vnoise(u * 9, 0.5, 9, 90) * 0.7 + vnoise(u * 40, j * 2.1, 40, 95 + j) * 0.3
      const set = [...A.set]
      const th = [0.4, 0.37, 0.52][j]
      if (n < th) s += ' '
      else s += set[Math.min(set.length - 1, Math.floor(((n - th) / 0.32) * set.length))]
    }
    aur.push(`<text><textPath href="#${A.id}">${esc(s)}</textPath></text>`)
    add(
      `.au>:nth-child(${j + 1}){font-size:${A.fs}px;fill:var(--${A.ro});animation:aw ${13 + j * 5}s ease-in-out ${-j * 4}s infinite alternate,af ${7 + j * 3}s ease-in-out infinite alternate}`,
    )
  })

  const defs = paths.join('')
  const body =
    `<circle class="disc"/>` +
    `<g class="pm">` +
    `<g class="sf"><g class="pl">${land.join('')}</g><g class="pn">${lights.join('')}</g></g>` +
    `<g class="cf"><g class="pc">${cloud.join('')}</g></g>` +
    `<circle class="atm"/>` +
    `<g class="au">${aur.join('')}</g>` +
    `</g>`
  return { defs, body }
}

// ------------------------------------------------------------------ station
const ST = { x0: 1168, y0: 192, fs: 12 }
const SCW = ST.fs * ADV
const SLH = ST.fs * (ASC + DSC)

// one solar wing, drawn at its own origin; reused four times
function buildWing(): string {
  const g = newGrid()
  const art = [
    '╔════╤════╗',
    '║▓▓▓▓│▓▓▓▓║',
    '║▓▓▓▓│▓▓▓▓║',
    '╟────┼────╢',
    '║▓▓▓▓│▓▓▓▓║',
    '║▓▓▓▓│▓▓▓▓║',
    '╟────┼────╢',
    '║▓▓▓▓│▓▓▓▓║',
    '║▓▓▓▓│▓▓▓▓║',
    '╚════╧════╝',
    '     ║     ',
  ]
  art.forEach((line, r) => puts(g, 0, r, line, (ch) => (ch === '▓' ? 'pc' : 'pf')))
  return `<g id="o-wing">${layered('#o-wing', g, { x0: 0, y0: 0, fs: ST.fs }, (ro) => (ro === 'pc' ? 'animation:gl 26s ease-in-out infinite' : ''))}</g>`
}

function buildStation(): string {
  const g = newGrid()
  const N = 57
  // truss
  puts(g, 0, 11, '╒' + '═╤'.repeat(27) + '╕', 'tr')
  puts(g, 1, 12, '╳'.repeat(55), 'tr')
  puts(g, 0, 13, '╘' + '═╧'.repeat(27) + '╛', 'tr')
  // upper lab module, cols 24..32
  const C = 24
  const up = [
    [3, '  ▗▄▄▄▖  '],
    [4, ' ▐▓███▓▌ '],
    [5, ' ▐▓■█■▓▌ '],
    [6, ' ▐▓███▓▌ '],
    [7, ' ▐▓███▓▌ '],
    [8, ' ▐▓■█■▓▌ '],
    [9, ' ▐▓███▓▌ '],
    [10, '  ▝███▘  '],
  ]
  const lo = [
    [14, '  ▗███▖  '],
    [15, ' ▄█▓█▓█▄ '],
    [16, '▐███▓███▌'],
    [17, ' ▀█▓█▓█▀ '],
    [18, '  ▐▓█▓▌  '],
    [19, '  ▐■█■▌  '],
    [20, '  ▐▓█▓▌  '],
    [21, '  ▐▓█▓▌  '],
    [22, '  ▐■█■▌  '],
    [23, '  ▐▓█▓▌  '],
    [24, '   ▜█▛   '],
    [25, '   ▟█▙   '],
    [26, '  ▟███▙  '],
    [27, '  ▀▀▀▀▀  '],
  ]
  for (const [r, s] of [...up, ...lo]) puts(g, C, r as number, s as string, (ch) => (ch === '■' ? 'wn' : 'md'))
  // radiators beside the lab
  for (const r of [6, 7, 8]) {
    puts(g, 14, r, '▤▤▤▤▤▤▤▤', 'rd')
    puts(g, 35, r, '▤▤▤▤▤▤▤▤', 'rd')
  }
  puts(g, 22, 7, '══', 'tr')
  puts(g, 33, 7, '══', 'tr')
  // docking ports either side of the node
  puts(g, 17, 16, '■═════', 'pt')
  puts(g, 34, 16, '═════■', 'pt')
  // nav lights at the truss tips
  put(g, 0, 12, '●', 'nr')
  put(g, N - 1, 12, '●', 'ng')
  const body = layered('.sbd', g, ST, (ro, r) => {
    if (ro === 'nr') return 'animation:bl 2.4s steps(1) infinite'
    if (ro === 'ng') return 'animation:bl 2.4s steps(1) -1.2s infinite'
    if (ro === 'wn') return `animation:wn ${fx(5 + r * 0.37)}s ease-in-out infinite alternate`
    return ''
  })
  // wings: top pair above the truss, bottom pair mirrored below it
  const ww = 11 * SCW
  const wh = 11 * SLH
  const wings = [
    [2, 0, 1],
    [44, 0, 1],
    [2, 25, -1],
    [44, 25, -1],
  ].map(([c, r, sy], i) => {
    add(
      `.wg>:nth-child(${i + 1}){transform:translate(${fx(ST.x0 + c * SCW)}px,${fx(ST.y0 + r * SLH)}px) scale(1,${sy})}`,
    )
    return `<g><use href="#o-wing"/></g>`
  })
  add(`.wg use{transform-origin:${fx(ww / 2)}px ${fx(wh / 2)}px;animation:pn 26s ease-in-out infinite}`)
  // a small stencilled label on the lower module
  const lbl = `<text class="lb">OBS-4</text>`
  add(`.lb{font-size:9px;fill:var(--lb);transform:translate(${fx(ST.x0 + 34 * SCW)}px,${fx(ST.y0 + 20.6 * SLH)}px);letter-spacing:1px}`)
  return `<g class="stn"><g class="wg">${wings.join('')}</g><g class="sbd">${body}</g>${lbl}</g>`
}

// ------------------------------------------------------------------ spacewalker
function buildWalker(): string {
  const hx = ST.x0 + 33 * SCW
  const hy = ST.y0 + 21.5 * SLH
  const wx = 1446
  const wy = 586
  const fs = 12
  const cw = fs * ADV
  const lh = fs * (ASC + DSC)
  const g = newGrid()
  puts(g, 0, 0, ' ● ', 'sw')
  puts(g, 0, 1, '╱█╲', 'sw')
  puts(g, 0, 2, '╱ ╲', 'sw')
  put(g, 1, 0, '●', 'sv')
  const fig = layered('.wk', g, { x0: -1.5 * cw, y0: -lh, fs })
  add(`.wkp{transform:translate(${wx}px,${wy}px)}.wk{animation:bob 9s ease-in-out infinite alternate;filter:drop-shadow(0 0 1px var(--wo)) drop-shadow(0 0 1px var(--wo))}`)
  const p0 = `M${fx(hx)} ${fx(hy)}Q${fx(hx + 70)} ${fx(hy + 30)} ${fx(wx - 4)} ${fx(wy - 6)}`
  const p1 = `M${fx(hx)} ${fx(hy)}Q${fx(hx + 40)} ${fx(hy + 70)} ${fx(wx - 2)} ${fx(wy - 2)}`
  add(`.tth{fill:none;stroke:var(--te);stroke-width:1.2px;stroke-dasharray:3 2;d:path("${p0}");animation:tt 9s ease-in-out infinite alternate}`)
  add(`@keyframes tt{from{d:path("${p0}")}to{d:path("${p1}")}}`)
  return `<path class="tth"/><g class="wkp"><g class="wk">${fig}</g></g>`
}

// ------------------------------------------------------------------ satellite
function buildSatellite(): string {
  const fs = 13
  const g = newGrid()
  puts(g, 0, 1, '▓▓▓═╡█╞═▓▓▓', (ch) => (ch === '▓' ? 'sp' : 'sk'))
  put(g, 5, 0, '╽', 'sk')
  put(g, 5, 0, '•', 'nr')
  const body = layered('.sat', g, { x0: 0, y0: 0, fs }, (ro) => (ro === 'nr' ? 'animation:bl 1.6s steps(1) infinite' : ''))
  add(`.sat{animation:sat 95s linear -18s infinite}`)
  add(`@keyframes sat{0%{transform:translate(-160px,40px) rotate(-3deg)}46%{transform:translate(1700px,96px) rotate(4deg)}46.01%,100%{transform:translate(1800px,96px)}}`)
  return `<g class="sat">${body}</g>`
}

// ------------------------------------------------------------------ sunrise
function buildSun(): string {
  const sx = 1540
  const sy = PCY - Math.sqrt(PR * PR - (sx - PCX) ** 2) - 2
  add(`.sunc{fill:url(#o-sun)}`)
  const fl = [
    { s: '─'.repeat(90), fs: 12, o: 0.55 },
    { s: '━'.repeat(26), fs: 14, o: 0.9 },
    { s: '✦', fs: 46, o: 1 },
  ]
  const t = fl.map((f, i) => {
    const w = [...f.s].length * f.fs * ADV
    add(
      `.sun>:nth-child(${i + 2}){font-size:${f.fs}px;opacity:${f.o};transform:translate(${fx(sx - w / 2)}px,${fx(sy + f.fs * 0.33)}px)}`,
    )
    return `<text>${f.s}</text>`
  })
  add(`.sun text{fill:var(--sun);filter:drop-shadow(0 0 6px var(--fl))}.sun{animation:sun 11s ease-in-out infinite alternate}`)
  add(`.sunc{cx:${sx}px;cy:${fx(sy)}px;r:300px}`)
  return `<g class="sun"><circle class="sunc"/>${t.join('')}</g>`
}

// ------------------------------------------------------------------ build
export function orbitSvg(): string {
  css.length = 0
  const stars = buildStars()
  const moon = buildMoon()
  const planet = buildPlanet()
  const wing = buildWing()
  const station = buildStation()
  const walker = buildWalker()
  const sat = buildSatellite()
  const sun = buildSun()

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const stops = (id: string, list: [string, string][]) =>
    list.map(([c, a], i) => `#${id}>:nth-child(${i + 1}){stop-color:${c};stop-opacity:${a}}`).join('')
  const head =
    `svg{${vars(LIGHT)};--lo:1;--mg:rgba(10,20,50,0);--wo:rgba(20,35,70,.95)}` +
    `text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}` +
    `.sd,.pn,.au{display:none}.sa>*,.sb>*{opacity:var(--lo)}` +
    `.bg,#o-col rect{width:${W}px;height:${H}px}.disc,.atm{cx:${PCX}px;cy:${PCY}px;r:${PR}px}.atm{r:${PR + 46}px}` +
    `.bg{fill:url(#o-sky)}.disc{fill:url(#o-sea)}.atm{fill:url(#o-atm)}` +
    `.pm{mask:url(#o-col)}#o-col rect{fill:url(#o-colg)}` +
    `.pl{fill:var(--ld)}.pn{fill:var(--li)}.pc{fill:var(--cl)}` +
    `.sf,.cf,.au>*{transform-origin:${PCX}px ${PCY}px}` +
    `.sf{animation:dr ${DRIFT}s linear infinite}.cf{animation:dr ${Math.round(DRIFT * 0.78)}s linear -60s infinite}` +
    stops('o-sky', [['var(--s0)', '1'], ['var(--s1)', '1'], ['var(--s2)', '1'], ['var(--s3)', '1'], ['var(--s4)', '1'], ['var(--s5)', '1']]) +
    stops('o-sea', [['var(--o0)', '1'], ['var(--o1)', '1'], ['var(--o2)', '1'], ['var(--o3)', '1']]) +
    stops('o-atm', [['var(--a0)', '1'], ['var(--a0)', '1'], ['var(--a1)', '1'], ['var(--a2)', '1'], ['var(--a3)', '1'], ['var(--a4)', '1'], ['var(--a0)', '1']]) +
    stops('o-sun', [['var(--fl)', '1'], ['var(--fl)', '.85'], ['#ffd58a', '.3'], ['#ffb46a', '0']]) +
    stops('o-colg', [['#fff', '1'], ['#fff', '.34'], ['#fff', '.34'], ['#fff', '1']]) +
    `@keyframes dr{from{transform:rotate(0)}to{transform:rotate(-${THETA}deg)}}` +
    `@keyframes tw{from{opacity:calc(var(--lo)*.35)}to{opacity:var(--lo)}}` +
    `@keyframes tb{0%{opacity:calc(var(--lo)*.3)}100%{opacity:var(--lo)}}` +
    `@keyframes sh{from{opacity:.55}to{opacity:1}}` +
    `@keyframes aw{from{transform:rotate(-.5deg)}to{transform:rotate(.6deg)}}` +
    `@keyframes af{from{opacity:.35}to{opacity:.7}}` +
    `@keyframes pn{0%,12%{transform:scaleX(1)}45%,58%{transform:scaleX(.16)}90%,100%{transform:scaleX(1)}}` +
    `@keyframes gl{0%,12%,90%,100%{fill:var(--pc)}45%,58%{fill:var(--pf)}}` +
    `@keyframes bl{0%{opacity:1}50%{opacity:.15}}` +
    `@keyframes wn{from{opacity:.7}to{opacity:1}}` +
    `@keyframes bob{from{transform:translate(0,0) rotate(-6deg)}to{transform:translate(6px,-5px) rotate(7deg)}}` +
    `@keyframes sun{from{opacity:.85}to{opacity:1}}`
  // dark mode last, so it beats the per-row rules above it
  const dark =
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)};--mg:rgba(255,248,225,.35);--wo:rgba(0,0,0,0)}` +
    `.sa>:nth-child(n),.sb>:nth-child(n){--lo:1}.sd,.pn,.au{display:inline}.sun{display:none}` +
    `.sbd,.wg,.sat{filter:drop-shadow(0 0 2px var(--gl))}.pn{filter:drop-shadow(0 0 2px var(--li))}.au>:nth-child(1){filter:blur(2.5px) drop-shadow(0 0 10px var(--au))}.au>:nth-child(2){filter:blur(1.3px)}.au>:nth-child(3){filter:blur(5px)}}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const offs = (list: number[]) => list.map((o) => `<stop offset="${o}"/>`).join('')
  const RG = PR + 46
  const atmOff = [0, (PR - 70) / RG, (PR - 6) / RG, PR / RG, (PR + 3) / RG, (PR + 16) / RG, 1].map((v) => fx(v, 4))
  const defs =
    `<defs>` +
    `<linearGradient id="o-sky" x2="0" y2="1">${offs([0, 0.11, 0.24, 0.4, 0.62, 0.78])}</linearGradient>` +
    `<radialGradient id="o-sea" gradientUnits="userSpaceOnUse" cx="1640" cy="660" r="1250">${offs([0, 0.28, 0.45, 1])}</radialGradient>` +
    `<radialGradient id="o-atm">${atmOff.map((o) => `<stop offset="${o}"/>`).join('')}</radialGradient>` +
    `<radialGradient id="o-sun">${offs([0, 0.09, 0.32, 1])}</radialGradient>` +
    `<linearGradient id="o-colg">${offs([0.26, 0.33, 0.69, 0.75])}</linearGradient>` +
    `<mask id="o-col"><rect/></mask>` +
    planet.defs +
    wing +
    `</defs>`
  const body = [`<rect class="bg"/>`, stars, moon, sat, planet.body, sun, station, walker]
  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice">` +
    `<style>${head}${css.join('')}${dark}${reduce}</style>${defs}${body.join('')}</svg>`
  // sanitize the art: no comment markers, no bracket characters after </style>
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/+').replace(/\*\//g, '+/')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
