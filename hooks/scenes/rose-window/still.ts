// rose-window.ts - inside a stone cathedral nave, drawn in block, half-block
// and box-drawing glyphs on monospace grids, as one CSS-animated SVG.
// Dependency-free, deterministic: roseWindowSvg() returns the same string on
// every call.
//
// Composition (1600x900, vanishing point at 800,505):
//  - the nave is a per-cell "shader" on a 15px grid: each cell's ray is traced
//    into a fixed cross-section (floor, arcade walls, pointed vault) and becomes
//    pier, arcade opening into the aisle, triforium, clerestory lancet, vault
//    web, floor tile or pew. Far cells thin out and a haze sits over the apse,
//    so the chat column stays calm.
//  - hero: a frontal rose window in the upper left, on a finer 10px grid. Glass
//    cells are one glyph layer filled with a screen-space pattern of jewel
//    colored shapes; lead lines are the cells where the region changes.
//  - the near right clerestory lancets get the same fine-grid treatment.
//  - vault ribs and the frontal arch are rotated runs of line glyphs, so the
//    curves stay thin instead of stair-stepping.
//  - light: colored shafts (stacked gradient polygons, unfiltered) fall from the
//    windows to colored glyph pools on the floor; the shafts skew and the pools
//    crawl over a 96 s loop (hours passing); dust motes drift inside the shafts.
//  - event every 14 s: a cloud passes, beams and pools fade, glass darkens,
//    then all return brighter. A sanctuary lamp swings now and then.
//
// Speed: only transform and opacity move, and nothing that moves sits inside a
// mask or a clip. The browser then slides finished layers; any other motion
// makes it redraw the picture on every frame. So the center fade is painted
// into each shaft and the pools, the dust is cut to the shaft's shape and fades
// in and out as it drifts, the glass darkens under a dark copy of itself,
// glows are a still part plus a small pulsing one, and each candle rack's
// flames cross-fade between two still shapes.
//
// Light: midday sun on warm limestone. Dark: moonlight, cool faint shafts,
// candles are the warm light, gold glints at the far altar.
// @ts-nocheck

const W = 1600
const H = 900
const VX = 800
const VY = 505
const EYE = 300 // floor is EYE below the eye line at depth 1
const NW = 560 // half nave width
const YS = 470 // vault springing
const RISE = 300
const ZEND = 7.2 // apse wall depth
const Z0 = 0.7 // first pier
const BD = 0.62 // bay depth
const PWZ = 0.045 // pier half width in depth units
const YC = -40 // arcade capitals
const AR = 125 // arcade arch rise
const YT0 = 92 // triforium
const YT1 = 146
const YW0 = 160 // clerestory window sill
const YW1 = 400 // window springing
const WT = 62 // window tip
const PANEL = 48
const AISLE = 300
const PEW0 = 1.12
const PEWD = 0.15
const PEWN = 12
const PH = 95
const PEWX0 = 205
const PEWX1 = NW - 70
// frontal rose wall (near left) and its arch
const RX = 196
const RY = 236
const RR = 200
const PIER0 = 428
const PIER1 = 472
const AC_HS = 330
const AC_X = PIER0 - AC_HS
const AC_SP = 655
const AC_RISE = 185
const FINE_X = 1168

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
// ease-in-out, solved for x
function ease(x: number): number {
  let lo = 0
  let hi = 1
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2
    if (1.26 * m * (1 - m) ** 2 + 1.74 * m * m * (1 - m) + m ** 3 < x) lo = m
    else hi = m
  }
  return 3 * lo * lo - 2 * lo ** 3
}
// how much light a passing cloud lets through, over the 14 s loop
const CLOUD = [[0, 0.92], [26, 0.92], [36, 0.12], [50, 0.12], [62, 1], [76, 0.92], [100, 0.92]]
function cloud(p: number): number {
  const i = Math.max(1, CLOUD.findIndex(k => k[0] >= p))
  const [a, b] = [CLOUD[i - 1], CLOUD[i]]
  return a[1] + (b[1] - a[1]) * ease((p - a[0]) / (b[0] - a[0]))
}
const pa = (t: number) => Math.pow(Math.max(0, 1 - Math.abs(t)), 0.55) // pointed arch
const vaultY = (X: number) => YS + RISE * pa(X / NW)

// ------------------------------------------------------------------ CSS sink
let css: string[] = []
const add = (s: string) => css.push(s)

// rotated runs and other CSS-placed children
function box(sel: string) {
  const kids: string[] = []
  const at = (x: number, y: number, s: string, decl = '', rot?: number) => {
    kids.push(`<text>${esc(s)}</text>`)
    add(`${sel}>:nth-child(${kids.length}){translate:${Math.round(x)}px ${Math.round(y)}px${rot === undefined ? '' : `;rotate:${Math.round(rot)}deg`}${decl ? ';' + decl : ''}}`)
  }
  return { at, html: () => kids.join(''), n: () => kids.length }
}

// ------------------------------------------------------------------ glyph grids
type Grid = { pre: string; fs: number; cw: number; lh: number; bl: number; c0: number; r0: number; cols: number; rows: number; layers: Record<string, string[]> }
function mkGrid(pre: string, fs: number, x0: number, y0: number, x1: number, y1: number): Grid {
  const cw = fs * 0.602
  const lh = fs
  const c0 = Math.floor(x0 / cw)
  const r0 = Math.floor(y0 / lh)
  return { pre, fs, cw, lh, bl: fs * 0.77, c0, r0, cols: Math.ceil(x1 / cw) - c0 + 1, rows: Math.ceil(y1 / lh) - r0 + 1, layers: {} }
}
function put(g: Grid, name: string, c: number, r: number, ch: string) {
  const cc = c - g.c0
  const rr = r - g.r0
  if (cc < 0 || rr < 0 || cc >= g.cols || rr >= g.rows) return
  ;(g.layers[name] ||= Array(g.cols * g.rows).fill(' '))[rr * g.cols + cc] = ch
}
function emit(g: Grid, name: string, decl: string, id = ''): string {
  const a = g.layers[name]
  if (!a) return ''
  let out = ''
  for (let r = 0; r < g.rows; r++) {
    let s = -1
    let e = -1
    for (let c = 0; c < g.cols; c++) {
      if (a[r * g.cols + c] === ' ') continue
      if (s < 0) s = c
      e = c
    }
    if (s < 0) continue
    out += `<text x="${f1((g.c0 + s) * g.cw)}" y="${f1((g.r0 + r) * g.lh + g.bl)}">${esc(a.slice(r * g.cols + s, r * g.cols + e + 1).join(''))}</text>`
  }
  add(`.${g.pre}-${name}{${decl}}`)
  return `<g${id && ` id="${id}"`} class="${g.pre}-${name}">${out}</g>`
}

// ------------------------------------------------------------------ palette
const LIGHT: Record<string, string> = {
  bg: '#efe2c8', vt: '#cdb690', sh: '#9a8262', aw: '#f6dc98', sm: '#d3bd96', sl: '#a88f6a', sk: '#f8eedb',
  ap: '#ffe7ae', fl: '#cdb48a', pw: '#8a6243', pt: '#b88d5f', wb: '#2c2320',
  g1: '#1f5fe0', g2: '#d8243e', g3: '#10a874', g4: '#f4b52a', g5: '#8d42d2', g6: '#fff2bf',
  hz: '#f4d9a2', hzo: '.46', ag: '#ffd27a', ago: '.5',
  b1: '#5f95ff', b2: '#ff5a72', b3: '#3fe3a8', b4: '#ffd25e', b5: '#c27dff', b6: '#fff3c8', bmo: '.75',
  p1: '#3f7af2', p2: '#ea3d58', p3: '#22b986', p4: '#f6c03c', p5: '#a35ae6', p6: '#ffe39a', plo: '.85',
  du: '#fffdf2', duo: '.95', rk: '#3e2a1c', vc: '#c0263a', wx: '#fff6e2', fa: '#ff9d1e', fc: '#fff4c2', gw: '#ffc15a', gwo: '.22',
  gd: '#c9971c', ch: '#6b5640', hl: '#ffe8b0', hlo: '.55',
  sk0: '#f2d8a4', sk1: '#e8d0a4', sk2: '#b8905e', sm0: '#e6c996', sm1: '#d8bd92', sm2: '#a07c50',
  sd0: '#cfae7a', sd1: '#ae8c62', sd2: '#6c4c30', vt0: '#ebd3a4', vt1: '#d9c099', vt2: '#ac8b60',
  fl0: '#e7cf9e', fl1: '#cdb185', fl2: '#a5855a', bg0: '#f2ddb2', bg1: '#ecdcbc', bg2: '#c9ad84',
  rb0: '#fff6e0', rb1: '#d4b688', rb2: '#7c5a38',
}
const DARK: Record<string, string> = {
  bg: '#05070e', vt: '#141a2b', sh: '#04050a', aw: '#26314f', sm: '#171d2e', sl: '#0b0e18', sk: '#283049',
  ap: '#2c3658', fl: '#151a29', pw: '#0e0b0a', pt: '#4a3222', wb: '#030409',
  g1: '#2c4fb0', g2: '#8c2a52', g3: '#1c6f72', g4: '#a08c52', g5: '#56409e', g6: '#aebfe6',
  hz: '#0b0f20', hzo: '.62', ag: '#ffc864', ago: '.32',
  b1: '#7d9cff', b2: '#b98ad0', b3: '#86d8d0', b4: '#dcd3a8', b5: '#a596ec', b6: '#d6e2ff', bmo: '.55',
  p1: '#5d7be0', p2: '#9c6ab8', p3: '#5bb0a8', p4: '#bfb48a', p5: '#8576d0', p6: '#c4cfee', plo: '.42',
  du: '#d2defe', duo: '.7', rk: '#4a3a30', vc: '#a3243a', wx: '#e8d6b2', fa: '#ffab3a', fc: '#fff0c0', gw: '#ff9a3c', gwo: '.6',
  gd: '#ffd062', ch: '#3a4054', hl: '#9fb2ff', hlo: '.3',
  sk0: '#1a2034', sk1: '#262e46', sk2: '#323a56', sm0: '#10141f', sm1: '#171c2c', sm2: '#1d2336',
  sd0: '#0a0c15', sd1: '#0c0f19', sd2: '#0e111c', vt0: '#0c1019', vt1: '#131828', vt2: '#192034',
  fl0: '#0e121c', fl1: '#141927', fl2: '#1a2032', bg0: '#070910', bg1: '#06080f', bg2: '#06070d',
  rb0: '#3e4866', rb1: '#232a40', rb2: '#080a12',
}

// ------------------------------------------------------------------ ray into the nave
type Hit = { k: 'floor' | 'wall' | 'vault' | 'apse'; z: number; X?: number; Y?: number; s?: number; side?: number }
function hit(x: number, y: number): Hit {
  const dx = x - VX
  const dy = VY - y
  const adx = Math.abs(dx)
  const side = dx < 0 ? -1 : 1
  const apse = (): Hit => ({ k: 'apse', z: ZEND, X: ZEND * dx, Y: ZEND * dy })
  const tw = adx > 1e-6 ? NW / adx : Infinity
  if (dy < 0) {
    const tf = EYE / -dy
    if (tf < tw) return tf > ZEND ? apse() : { k: 'floor', z: tf, X: tf * dx }
  }
  if (tw < Infinity && tw * dy <= YS) return tw > ZEND ? apse() : { k: 'wall', z: tw, Y: tw * dy, side }
  let u = 0
  if (adx > 1e-6) {
    const kk = (NW * dy) / adx
    let lo = 0
    let hi = 1
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2
      if (m * kk - YS - RISE * Math.pow(1 - m, 0.55) > 0) hi = m
      else lo = m
    }
    u = (lo + hi) / 2
  }
  const z = adx > 1e-6 ? (u * NW) / adx : (YS + RISE) / dy
  if (z > ZEND) return apse()
  return { k: 'vault', z, s: side * u }
}
const proj = (X: number, Y: number, z: number) => [VX + X / z, VY - Y / z]

// ------------------------------------------------------------------ regions
type Region = { kind: 'glass' | 'lead' | 'stone'; id: string; col?: string }
const GL = (id: string, col: string): Region => ({ kind: 'glass', id, col })
const ST = (id: string): Region => ({ kind: 'stone', id })
const LD = (id: string): Region => ({ kind: 'lead', id })

const ROSE_P = ['g1', 'g2', 'g1', 'g5', 'g1', 'g2', 'g1', 'g2']
const ROSE_M = ['g4', 'g6', 'g3', 'g6']
function medallion(i: number) {
  const th = (i * 22.5) / DEG
  return [RX + 0.585 * RR * Math.sin(th), RY - 0.585 * RR * Math.cos(th)]
}
function roseAt(px: number, py: number): Region | null {
  const dx = px - RX
  const dy = py - RY
  const d = Math.hypot(dx, dy)
  const rho = d / RR
  if (rho > 1.1) return null
  let th = Math.atan2(dx, -dy) * DEG
  if (th < 0) th += 360
  if (rho > 1.045) return ST('so')
  if (rho > 1.0) return LD('rc')
  if (rho > 0.905) {
    const i = Math.floor(th / 11.25)
    return GL('o' + i, i % 2 ? 'g2' : 'g1')
  }
  if (rho > 0.875) return ST('s1')
  if (rho > 0.4) {
    const i = Math.round(th / 22.5) % 16
    const ph = th - Math.round(th / 22.5) * 22.5
    if (d * Math.sin((11.25 - Math.abs(ph)) / DEG) < 4.2) return ST('sp')
    if (rho > 0.7 + 0.14 * pa(ph / 11.25)) return GL('t' + i, 'g3')
    const [mx, my] = medallion(i)
    if (Math.hypot(px - mx, py - my) < 17) return GL('m' + i, ROSE_M[i % 4])
    return GL('p' + i, ROSE_P[i % 8])
  }
  if (rho > 0.365) return ST('s2')
  if (rho > 0.12) {
    const i = Math.round(th / 45) % 8
    const ph = th - Math.round(th / 45) * 45
    if (rho < 0.17 + 0.13 * pa(ph / 22.5)) return GL('q' + i, 'g4')
    return GL('l' + i, i % 2 ? 'g5' : 'g2')
  }
  if (rho > 0.095) return LD('c0')
  return GL('c', 'g6')
}

// clerestory lancets: two per bay, on either wall
function lancetCols(side: number, k: number, j: number) {
  const s = side * 100 + k * 7 + j
  const border = hash(s, 1, 90) < 0.5 ? 'g2' : 'g1'
  const fields = [0, 1, 2, 3, 4].map(m => ['g1', 'g1', 'g2', 'g5', 'g3', 'g1'][Math.floor(hash(s, m, 91) * 6)])
  const dias = [0, 1, 2, 3, 4].map(m => ['g4', 'g6', 'g2', 'g4'][Math.floor(hash(s, m, 92) * 4)])
  return { border: border === fields[0] ? 'g2' : border, fields, dias, tip: 'g4' }
}
function winAt(Y: number, z: number, side: number): Region | null {
  const q = (z - Z0) / BD
  const k = Math.floor(q)
  const u = q - k
  if (k < 0) return null
  let j: number
  let uc: number
  if (u >= 0.14 && u <= 0.44) [j, uc] = [0, 0.29]
  else if (u >= 0.56 && u <= 0.86) [j, uc] = [1, 0.71]
  else return null
  const a = (u - uc) / 0.15
  if (Y < YW0 || Y > YW1 + WT * pa(a)) return null
  if (Math.abs(a) > 0.86) return ST('S')
  const key = `${side}.${k}.${j}`
  const cs = lancetCols(side, k, j)
  if (Y > YW1 + 3) return GL(key + 't', cs.tip)
  const m = clamp(Math.floor((Y - YW0) / PANEL), 0, 4)
  if (Math.abs(a) > 0.58) return GL(key + 'b' + m, cs.border)
  const ym = (Y - YW0 - (m + 0.5) * PANEL) / (PANEL * 0.5)
  if (Math.abs(a) / 0.58 + Math.abs(ym) < 0.62) return GL(key + 'd' + m, cs.dias[m])
  return GL(key + 'f' + m, cs.fields[m])
}
function wallSample(x: number, y: number, side: number): Region | null {
  const dx = x - VX
  if (dx * side <= 0) return null
  const z = NW / Math.abs(dx)
  return winAt((VY - y) * z, z, side)
}

// center + four corner samples: glass only where the whole cell is one pane
function classify(sample: (x: number, y: number) => Region | null, x: number, y: number, cw: number, lh: number): Region | null {
  const c0 = sample(x, y)
  if (!c0) return null
  if (c0.kind !== 'glass') return c0
  for (const [ox, oy] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) {
    const s = sample(x + ox * cw, y + oy * lh)
    if (!s) return ST('e')
    if (s.id !== c0.id) return LD('x')
  }
  return c0
}
const glassGlyph = (c: number, r: number, s: number) => (vnoise(c * 0.5, r * 0.6, s) > 0.66 ? '▓' : '█')

// ------------------------------------------------------------------ the nave shader
const intrados = (x: number) => AC_SP - AC_RISE * pa((x - AC_X) / AC_HS)
const inPanel = (x: number, y: number) => x < PIER1 && (x >= PIER0 ? y < 874 : y < intrados(x))
const nearRose = (x: number, y: number) => Math.hypot(x - RX, y - RY) < RR * 1.1 - 2

function pewCell(g: Grid, c: number, r: number, x: number, y0: number, y1: number, zHit: number): boolean {
  const dx = x - VX
  for (let i = 0; i < PEWN; i++) {
    const zp = PEW0 + i * PEWD
    if (zp >= zHit) break
    const X = zp * dx
    const ax = Math.abs(X)
    if (ax < PEWX0 || ax > PEWX1) continue
    const Yt = zp * (VY - y0)
    const Yb = zp * (VY - y1)
    const top = -EYE + PH
    if (Yb >= top || Yt <= -EYE) continue
    const end = Math.min(ax - PEWX0, PEWX1 - ax) < 16
    if (Yt > top) {
      const e = clamp(Math.round(((top - Yb) / (Yt - Yb)) * 8), 0, 8)
      if (e > 0) put(g, 'pt', c, r, ' ▁▂▃▄▅▆▇█'[e])
      continue // the cell's upper part shows what is behind
    }
    put(g, end ? 'pt' : 'pw', c, r, end ? '▐' : i > 1 ? '▓' : '█')
    return true
  }
  return false
}

function bodyGlyph(c: number, r: number, far: number, s: number, bias = 0) {
  const nz = vnoise(c * 0.09, r * 0.16, s) * 0.75 + vnoise(c * 0.45, r * 0.5, s + 5) * 0.25
  const t = nz * 0.6 + far * 0.95 + bias
  return t < 0.44 ? '█' : t < 0.8 ? '▓' : t < 1.08 ? '▒' : t < 1.3 ? '░' : ' '
}

function wallCell(g: Grid, c: number, r: number, x: number, y0: number, y1: number, h: Hit) {
  const z = h.z
  const side = h.side
  const YT = (VY - y0) * z
  const YB = (VY - y1) * z
  const Y = (YT + YB) / 2
  const far = clamp((z - 1) / (ZEND - 1), 0, 1)
  const q = (z - Z0) / BD
  const k = Math.floor(q)
  const u = q - k
  const dzb = Math.min(u, 1 - u) * BD
  const pw = Math.max(PWZ, (z * z * g.cw * 0.55) / NW)
  // piers, wider at capital and base, slim vaulting shafts above the arcade
  const capital = Y > YC - 16 && Y < YC + 10
  const wid = capital ? 1.45 : Y < -EYE + 26 ? 1.3 : Y > YC + 10 ? 0.42 : 1
  if (q > -0.3 && dzb < pw * wid) {
    if (capital || Y < -EYE + 26) {
      put(g, capital ? 'sk' : 'sd', c, r, capital && YT > YC + 10 ? '▄' : '█')
      return
    }
    const p = ((u < 0.5 ? u : u - 1) * BD) / (pw * wid)
    if (pw > PWZ) put(g, 'sk', c, r, '█')
    else put(g, p < -0.3 ? 'sd' : p < -0.1 || (p > 0.42 && p < 0.58 && wid === 1) ? 'sm' : 'sk', c, r, '█')
    return
  }
  // arcade opening into the aisle
  const a = (u - 0.5) / (0.5 - PWZ / BD)
  const ya = YC + AR * pa(a)
  if (Math.abs(a) < 1 && YB < ya + 7 && YT > ya - 7 && Y > YC) {
    put(g, 'sk', c, r, (ya - YB) / (YT - YB) > 0.5 ? '▀' : '▄')
    return
  }
  if (Math.abs(a) < 1 && Y < ya && Y > ya - 12 && Y > YC) {
    put(g, 'sd', c, r, '█')
    return
  }
  if (Math.abs(a) < 1 && Y < ya) {
    const dx = x - VX
    const y = (y0 + y1) / 2
    const z2 = (NW + AISLE) / Math.abs(dx)
    const Y2 = z2 * (VY - y)
    const q2 = (z2 - Z0) / BD
    const u2 = q2 - Math.floor(q2)
    if (Y2 < -EYE) {
      put(g, 'sh', c, r, hash(c, r, 5) < 0.5 ? '▒' : '░')
    } else if (Y2 > -210 && Y2 < 10 + 60 * pa((u2 - 0.5) / 0.14) && u2 > 0.36 && u2 < 0.64 && z2 < ZEND) {
      put(g, 'aw', c, r, Math.abs(u2 - 0.5) < 0.012 * z2 ? '▒' : z2 < 2.5 ? '█' : '▓')
    } else put(g, 'sh', c, r, Y2 > 90 || hash(c, r, 6) < 0.7 ? '█' : '▓')
    return
  }
  // string courses
  for (const L of [YT0, YT1, YS - 6]) {
    if (L >= YB && L <= YT && (z > 2.9 || (side < 0 && x < PIER1))) {
      put(g, 'sk', c, r, (L - YB) / (YT - YB) > 0.5 ? '▀' : '▄')
      return
    }
    if (L >= YB - 4 && L <= YT + 4 && z <= 2.9) {
      put(g, 'sm', c, r, '█')
      return
    }
  }
  // triforium: four small openings per bay
  if (Y > YT0 && Y < YT1) {
    const v = (u * 4) % 1
    if (v < 0.14 || v > 0.94) put(g, 'sk', c, r, far > 0.5 ? '▏' : '▐')
    else if (Y < YT1 - 12 - 10 * (1 - pa((v - 0.54) / 0.4))) put(g, 'sh', c, r, far > 0.6 ? '▒' : '█')
    else put(g, 'sm', c, r, bodyGlyph(c, r, far, 3))
    return
  }
  // clerestory windows (the near right ones go to the fine grid)
  if (Y > YW0 - 2) {
    const reg = classify((px, py) => wallSample(px, py, side), x, (y0 + y1) / 2, g.cw, g.lh)
    if (reg && !(side > 0 && x >= FINE_X)) {
      if (reg.kind === 'stone') put(g, 'sk', c, r, '█')
      else {
        put(g, 'wb', c, r, '█')
        if (reg.kind === 'glass') put(g, 'gl', c, r, glassGlyph(c, r, 8))
      }
      return
    }
  }
  // wall body with faint coursing
  const bg = bodyGlyph(c, r, far, side < 0 ? 3 : 4)
  if (bg !== ' ') put(g, 'sm', c, r, bg)
}

function vaultCell(g: Grid, c: number, r: number, h: Hit) {
  const far = clamp((h.z - 1) / (ZEND - 1), 0, 1)
  const s = Math.abs(h.s)
  const gl = bodyGlyph(c, r, far, 21, 0.12 - (s > 0.8 ? 0.25 : 0))
  if (gl !== ' ') put(g, s > 0.86 ? 'sd' : 'vt', c, r, gl)
  const sc = h.s * 9
  if (far < 0.6 && Math.abs(sc - Math.round(sc)) < 0.07 + far * 0.05 && hash(c, r, 22) < 0.75) put(g, 'sl', c, r, h.s < -0.06 ? '╲' : h.s > 0.06 ? '╱' : '│')
}

function apseCell(g: Grid, c: number, r: number, h: Hit) {
  const X = h.X
  const Y = h.Y
  if (Y > YS) {
    if (hash(c, r, 30) < 0.5) put(g, 'vt', c, r, '░')
    return
  }
  for (const wx of [-150, 0, 150]) {
    if (Math.abs(X - wx) < 42 && Y > 40 && Y < 330 + 70 * pa((X - wx) / 42)) {
      put(g, 'ap', c, r, '█')
      return
    }
  }
  if (Math.abs(X) < 150 && Y < -195 && Y > -EYE) {
    put(g, 'sk', c, r, Y > -215 ? '▀' : '▓')
    return
  }
  if (Math.abs(X) < 95 && Y < -60 && Y > -195) {
    put(g, 'sm', c, r, '▓')
    return
  }
  if (Y < -EYE) return
  if (hash(c, r, 31) < 0.6) put(g, 'sm', c, r, '░')
}

function floorCell(g: Grid, c: number, r: number, h: Hit) {
  const far = clamp((h.z - 0.8) / 4, 0, 1)
  const X = h.X
  const i = Math.floor(X / 92 + 1000)
  const j = Math.floor((h.z * 600) / 92)
  const chk = (i + j) % 2
  const hh = hash(c, r, 41)
  if (hh < far * 0.9) return
  if (Math.abs(X) < 150) {
    // the central aisle: long ledger stones, quieter
    if (Math.floor(h.z * 4.2) !== Math.floor((h.z + 0.02 * h.z) * 4.2) || hh < 0.12) put(g, 'fl', c, r, '▁')
    else if (hh > 0.8) put(g, 'fl', c, r, '░')
    return
  }
  put(g, 'fl', c, r, chk ? '▒' : hh < 0.5 ? '░' : ' ')
}

function panelCell(g: Grid, c: number, r: number, x: number, y: number) {
  if (x >= PIER0) {
    // the near frontal pier: clustered shafts, capital, base
    if (y > AC_SP - 20 && y < AC_SP + 12) put(g, 'sk', c, r, '█')
    else if (y > 846) put(g, 'sk', c, r, y > 860 ? '▀' : '█')
    else put(g, x < PIER0 + 12 ? 'sd' : x < PIER0 + 18 ? 'sm' : 'sk', c, r, '█')
    return
  }
  const iy = intrados(x)
  if (y > iy - 26) {
    put(g, y > iy - 9 ? 'sd' : 'sm', c, r, '█') // voussoirs
    if (Math.floor(x / 34) % 2 === 0) put(g, 'sl', c, r, '▏')
    return
  }
  put(g, 'sm', c, r, vnoise(c * 0.3, r * 0.4, 50) > 0.7 ? '▓' : '█')
  const course = Math.floor(r / 2)
  if (r % 2 === 1) put(g, 'sl', c, r, '▁')
  else if ((c + (course % 2) * 4) % 8 === 0) put(g, 'sl', c, r, '▏')
}

function buildNave(): Grid {
  const g = mkGrid('a', 15, 0, 0, W, H)
  for (let r = 0; r < g.rows; r++) {
    const y0 = r * g.lh
    const y1 = y0 + g.lh
    const y = y0 + g.lh / 2
    for (let c = 0; c < g.cols; c++) {
      const x = (c + 0.5) * g.cw
      if (nearRose(x, y)) continue
      if (inPanel(x, y)) {
        panelCell(g, c, r, x, y)
        continue
      }
      const h = hit(x, y)
      if ((h.k === 'floor' || (h.k === 'wall' && h.Y < -EYE + PH + 20)) && pewCell(g, c, r, x, y0, y1, h.z)) continue
      if (h.k === 'floor') floorCell(g, c, r, h)
      else if (h.k === 'wall') wallCell(g, c, r, x, y0, y1, h)
      else if (h.k === 'vault') vaultCell(g, c, r, h)
      else apseCell(g, c, r, h)
    }
  }
  return g
}

// fine grids: the rose, and the near right lancets
function buildRose(): Grid {
  const g = mkGrid('r', 10, 0, 0, RX + RR * 1.12, RY + RR * 1.12)
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) {
      const x = (c + 0.5) * g.cw
      const y = (r + 0.5) * g.lh
      const reg = classify(roseAt, x, y, g.cw, g.lh)
      if (!reg) continue
      if (reg.kind === 'stone') put(g, 'sk', c, r, reg.id === 'so' && hash(c, r, 3) < 0.3 ? '▓' : '█')
      else {
        put(g, 'wb', c, r, '█')
        if (reg.kind === 'glass') put(g, 'gl', c, r, glassGlyph(c, r, 9))
      }
    }
  }
  return g
}
function buildLancets(): Grid {
  const g = mkGrid('f', 10, FINE_X, 0, W, 500)
  for (let r = g.r0; r < g.r0 + g.rows; r++) {
    for (let c = g.c0; c < g.c0 + g.cols; c++) {
      const x = (c + 0.5) * g.cw
      const y = (r + 0.5) * g.lh
      if (x < FINE_X) continue
      if (hit(x, y).k !== 'wall') continue
      const reg = classify((px, py) => wallSample(px, py, 1), x, y, g.cw, g.lh)
      if (!reg) continue
      if (reg.kind === 'stone') put(g, 'sk', c, r, '█')
      else {
        put(g, 'wb', c, r, '█')
        if (reg.kind === 'glass') put(g, 'gl', c, r, glassGlyph(c, r, 10))
      }
    }
  }
  return g
}

// ------------------------------------------------------------------ glass pattern
// screen-space jewel shapes; the glass glyph layers are filled with it
function buildGlassPattern(): string {
  const paths: Record<string, string[]> = {}
  const stage = (st: number, col: string, d: string) => (paths[`${st}${col}`] ||= []).push(d)
  const P = (pts: number[][]) => 'M' + pts.map(p => `${Math.round(p[0])} ${Math.round(p[1])}`).join('L') + 'Z'
  const pol = (rho: number, th: number) => [RX + rho * RR * Math.sin(th / DEG), RY - rho * RR * Math.cos(th / DEG)]
  const circ = (cx: number, cy: number, r: number) => `M${Math.round(cx - r)} ${Math.round(cy)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
  // rose
  for (let i = 0; i < 32; i++) {
    const a0 = i * 11.25
    const pts = [0, 0.5, 1].map(t => pol(1.03, a0 + t * 11.25)).concat([1, 0.5, 0].map(t => pol(0.88, a0 + t * 11.25)))
    stage(0, i % 2 ? 'g2' : 'g1', P(pts))
  }
  stage(1, 'g3', circ(RX, RY, 0.89 * RR))
  for (let i = 0; i < 16; i++) {
    const c = i * 22.5
    const pts = [pol(0.38, c - 11.25), pol(0.38, c + 11.25)]
    for (let k = 0; k <= 8; k++) {
      const a = 1 - k / 4
      pts.push(pol(0.7 + 0.14 * pa(a), c + a * 11.25))
    }
    stage(2, ROSE_P[i % 8], P(pts))
    const [mx, my] = medallion(i)
    stage(3, ROSE_M[i % 4], circ(mx, my, 19))
  }
  for (let i = 0; i < 8; i++) {
    const c = i * 45
    stage(4, i % 2 ? 'g5' : 'g2', P([[RX, RY], pol(0.41, c - 22.5), pol(0.43, c), pol(0.41, c + 22.5)]))
    const pts = [[RX, RY]]
    for (let k = 0; k <= 8; k++) {
      const a = k / 4 - 1
      pts.push(pol(0.17 + 0.13 * pa(a), c + a * 22.5))
    }
    stage(5, 'g4', P(pts))
  }
  stage(6, 'g6', circ(RX, RY, 0.11 * RR))
  // lancets, both walls
  for (const side of [-1, 1]) {
    for (let k = 0; Z0 + k * BD < ZEND; k++) {
      for (const j of [0, 1]) {
        const uc = j ? 0.71 : 0.29
        const sp = (a: number, Y: number) => {
          const z = Z0 + (k + uc + a * 0.15) * BD
          return proj(side * NW, Y, z)
        }
        const [sx] = sp(0, 300)
        if (sx < -40 || sx > W + 40 || (side < 0 && sp(1, 300)[0] < PIER1)) continue
        const cs = lancetCols(side, k, j)
        if (Z0 + k * BD > 2.6) {
          stage(1, cs.fields[0], P([sp(-1.05, YW0 - 4), sp(1.05, YW0 - 4), sp(1.05, YW1 + WT), sp(-1.05, YW1 + WT)]))
          continue
        }
        const outline = [sp(-1, YW0 - 6), sp(1, YW0 - 6)]
        for (let t = 0; t <= 8; t++) {
          const a = 1 - t / 4
          outline.push(sp(a, YW1 + WT * pa(a) + 6))
        }
        stage(0, cs.tip, P(outline))
        stage(1, cs.border, P([sp(-1.05, YW0 - 4), sp(1.05, YW0 - 4), sp(1.05, YW1 + 3), sp(-1.05, YW1 + 3)]))
        for (let m = 0; m < 5; m++) {
          const ya = YW0 + m * PANEL
          const yb = ya + PANEL
          stage(2, cs.fields[m], P([sp(-0.58, ya), sp(0.58, ya), sp(0.58, yb), sp(-0.58, yb)]))
          const ym = ya + PANEL / 2
          const dh = PANEL * 0.31 + 3
          stage(3, cs.dias[m], P([sp(0, ym - dh), sp(0.4, ym), sp(0, ym + dh), sp(-0.4, ym)]))
        }
      }
    }
  }
  let out = ''
  for (const key of Object.keys(paths).sort()) out += `<path class="${key.slice(1)}" d="${paths[key].join('')}"/>`
  add('#k-glass .g1{fill:var(--g1)}#k-glass .g2{fill:var(--g2)}#k-glass .g3{fill:var(--g3)}#k-glass .g4{fill:var(--g4)}#k-glass .g5{fill:var(--g5)}#k-glass .g6{fill:var(--g6)}')
  return `<pattern id="k-glass" width="${W}" height="${H}" patternUnits="userSpaceOnUse">${out}</pattern>`
}

// ------------------------------------------------------------------ rotated runs: ribs and arches
function runs(sel: string, polys: number[][][], fs: number, glyph: string): string {
  const b = box(`.${sel}`)
  const cw = fs * 0.602
  for (const pts of polys) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i]
      const [bx, by] = pts[i + 1]
      const out = (x: number, y: number) => x < -60 || x > W + 60 || y < -60 || y > H + 60
      if (out(ax, ay) && out(bx, by)) continue
      let [px, py, qx, qy] = [ax, ay, bx, by]
      if (qx < px) [px, py, qx, qy] = [bx, by, ax, ay] // keep the lit edge up
      const th = Math.atan2(qy - py, qx - px)
      const n = Math.max(1, Math.ceil(Math.hypot(qx - px, qy - py) / cw))
      b.at(px + fs * 0.26 * Math.sin(th), py + fs * 0.26 * Math.cos(th), glyph.repeat(n), '', th * DEG)
    }
  }
  add(`.${sel}{font-size:${fs}px}`)
  return `<g class="${sel}">${b.html()}</g>`
}
function buildRibs(): string {
  const near: number[][][] = []
  const mid: number[][][] = []
  const farR: number[][][] = []
  const bucket = (z: number) => (z < 1.6 ? near : z < 4.3 ? mid : farR)
  for (let k = 0; Z0 + k * BD <= 4.3; k++) {
    const z = Z0 + k * BD
    const n = z < 2 ? 14 : z < 3.2 ? 8 : 4
    const pts: number[][] = []
    for (let i = 0; i <= n; i++) {
      const X = -NW + (2 * NW * i) / n
      pts.push(proj(X, vaultY(X), z))
    }
    bucket(z).push(pts)
    if (z + BD > 4.3) continue
    for (const dir of [1, -1]) {
      const d: number[][] = []
      const m = z < 2.4 ? 10 : z < 3.2 ? 6 : 4
      for (let i = 0; i <= m; i++) {
        const X = -NW + (2 * NW * i) / m
        const zz = z + (BD * (dir > 0 ? i : m - i)) / m
        d.push(proj(X, vaultY(X), zz))
      }
      bucket(z + BD / 2).push(d)
    }
  }
  // ridge rib
  mid.push([proj(0, YS + RISE, 1.45), proj(0, YS + RISE, ZEND)])
  // near arcade arch moldings on both walls
  const arch: number[][][] = []
  const archN: number[][][] = []
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const pts: number[][] = []
      for (let i = 0; i <= 10; i++) {
        const a = -1 + i / 5
        const u = 0.5 + a * (0.5 - PWZ / BD)
        const z = Z0 + (k + u) * BD
        const [x, y] = proj(side * NW, YC + AR * pa(a) + 4, z)
        pts.push([x, y])
      }
      if (side < 0) {
        // only the part not hidden by the frontal wall
        const vis = pts.filter(([x, y]) => !inPanel(x, y))
        if (vis.length > 1) (k < 2 ? archN : arch).push(vis)
      } else (k < 2 ? archN : arch).push(pts)
    }
  }
  // near string courses as clean lines toward the vanishing point
  const cs: number[][][][] = [[], [], []]
  for (const side of [-1, 1]) {
    for (const L of [YT0, YT1, YS - 6]) {
      const zs = side < 0 ? 1.72 : 0.6
      const cuts = [zs, 1.0, 1.7, 2.95]
      for (let i = 0; i < 3; i++) {
        const a0 = Math.max(cuts[i], zs)
        if (a0 >= cuts[i + 1]) continue
        cs[i].push([proj(side * NW, L, a0), proj(side * NW, L, cuts[i + 1] + 0.02)])
      }
    }
  }
  // frontal arch under the rose wall
  const front: number[][] = []
  for (let i = 0; i <= 16; i++) {
    const x = AC_X - AC_HS + (2 * AC_HS * i) / 16
    front.push([x, intrados(x) + 2])
  }
  add('.rb1,.rb2,.rb3,.rba,.rbn,.rc1,.rc2,.rc3,.rbf{fill:url(#k-rib)}.rb3{opacity:.75}')
  return runs('rb3', farR, 5, '█') + runs('rb2', mid, 9, '█') + runs('rb1', near, 14, '█') + runs('rba', arch, 9, '█') + runs('rbn', archN, 14, '█') + runs('rc1', cs[0], 13, '█') + runs('rc2', cs[1], 9, '█') + runs('rc3', cs[2], 6, '█') + runs('rbf', [front], 13, '█')
}

// ------------------------------------------------------------------ light: shafts, motes, pools
// One sun direction for the whole scene (world units, depth scaled by F).
// Shafts are the projected rays from the rose and the left clerestory
// lancets; the pools are traced per cell: each floor, pew or wall cell looks
// back along the sun ray to the left wall and takes the color of the glass
// it finds there, so the floor carries the window's own image.
const F = 600
const SUN = [0.55, -1, 0.12]
const CRAWL = 70 // px the light travels over the 96 s loop
const wallWorld = (x: number, y: number) => {
  const z = NW / (VX - x)
  return [-NW, (VY - y) * z, z * F]
}
function sunSource(X: number, Y: number, Zw: number): Region | null {
  const t = (X + NW) / SUN[0]
  if (t <= 0) return null
  const Ys = Y - t * SUN[1]
  const zs = (Zw - t * SUN[2]) / F
  if (zs <= 0.3) return null
  const r = zs < 1.75 ? roseAt(VX - NW / zs, VY - Ys / zs) : null
  return r && r.kind === 'glass' ? r : null
}
function land(P: number[]): number[] {
  let t = (P[1] + EYE) / -SUN[1]
  const tw = (NW - P[0]) / SUN[0]
  if (tw < t) t = tw
  return proj(P[0] + t * SUN[0], P[1] + t * SUN[1], (P[2] + t * SUN[2]) / F)
}
function hull(pts: number[][]): number[][] {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cr = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lo: number[][] = []
  const up: number[][] = []
  for (const q of p) {
    while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop()
    lo.push(q)
  }
  for (const q of p.reverse()) {
    while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop()
    up.push(q)
  }
  return lo.slice(0, -1).concat(up.slice(0, -1))
}
const ptsAttr = (h: number[][]) => h.map(v => `${Math.round(v[0])},${Math.round(v[1])}`).join(' ')
function inPoly(x: number, y: number, poly: number[][]) {
  let ins = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins
  }
  return ins
}
// a shaft = hull of the window outline and where its rays land
function roseShaft(k: number) {
  const src: number[][] = []
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2
    src.push([RX + Math.sin(a) * RR * 0.96 * k, RY - Math.cos(a) * RR * 0.96 * k])
  }
  return hull(src.concat(src.map(([x, y]) => land(wallWorld(x, y)))))
}
const SUNR = [-0.18, -1, 0]
function sunSourceR(X: number, Y: number, Zw: number): Region | null {
  const t = (NW - X) / -SUNR[0]
  const zs = (Zw - t * SUNR[2]) / F
  if (t <= 0 || zs > Z0 + BD) return null
  const r = winAt(Y + t, zs, 1)
  return r && r.kind === 'glass' ? r : null
}
const landR = (P: number[]) => {
  const t = (P[1] + EYE) / -SUNR[1]
  return proj(P[0] + t * SUNR[0], -EYE, (P[2] + t * SUNR[2]) / F)
}
function lancetShaftR(j: number, k: number) {
  const uc = j ? 0.71 : 0.29
  const ym = (YW0 + YW1) / 2
  const src = [[-1, YW0], [1, YW0], [1, YW1], [0.5, YW1 + WT * 0.7], [0, YW1 + WT], [-0.5, YW1 + WT * 0.7], [-1, YW1]].map(([a, Y]) => [NW, ym + (Y - ym) * k, (Z0 + (uc + a * 0.15 * k) * BD) * F])
  return hull(src.map(P => proj(P[0], P[1], P[2] / F)).concat(src.map(landR)))
}
// pools keep the window's big shapes: rose wedges and rings, lancet panels
function poolCol(r: Region): string {
  const i = parseInt(r.id.slice(1)) || 0
  switch (r.id[0]) {
    case 'c': return 'g6'
    case 'q': return 'g4'
    case 'l': return i % 2 ? 'g5' : 'g2'
    case 'p': case 'm': case 't': return Math.floor((i + 1) / 2) % 2 ? 'g2' : 'g1'
    case 'o': return 'g1'
  }
  const m = /^(-?1)\.(\d+)\.(\d)(.)/.exec(r.id)
  if (!m) return r.col
  const lc = lancetCols(+m[1], +m[2], +m[3])
  return m[4] === 'b' ? lc.border : m[4] === 't' ? 'g4' : lc.fields[1] === lc.border ? 'g4' : lc.fields[1]
}
const COLN: Record<string, string> = { g1: '1', g2: '2', g3: '3', g4: '4', g5: '5', g6: '6' }

function buildLight(): { defs: string; body: string } {
  let defs = ''
  // rose shaft: the window's colors run along the band, a pale core inside
  const axis0 = [RX, RY]
  const axis1 = land(wallWorld(RX, RY))
  const dx = axis1[0] - axis0[0]
  const dy = axis1[1] - axis0[1]
  const L = Math.hypot(dx, dy)
  const nx = -dy / L
  const ny = dx / L
  const mx = (axis0[0] + axis1[0]) / 2
  const my = (axis0[1] + axis1[1]) / 2
  const hw = RR * 1.05
  const band = ['1', '2', '4', '6', '3', '5', '1']
  const stops: string[] = []
  band.forEach((c, i) => {
    for (const o of [i + 0.18, i + 0.82]) {
      stops.push(`<stop offset="${f1((o / band.length) * 100)}%"/>`)
      add(`#k-sr>:nth-child(${stops.length}){stop-color:var(--b${c})}`)
    }
  })
  defs += `<linearGradient id="k-sr" gradientUnits="userSpaceOnUse" x1="${Math.round(mx - nx * hw)}" y1="${Math.round(my - ny * hw)}" x2="${Math.round(mx + nx * hw)}" y2="${Math.round(my + ny * hw)}">${stops.join('')}</linearGradient>`
  // dust tiles
  const tile = (id: string, w: number, h: number, n: number, fs: number, seed: number) => {
    let t = ''
    for (let i = 0; i < n; i++) t += `<text x="${f1(hash(i, 1, seed) * w)}" y="${f1(hash(i, 2, seed) * h)}">${['·', '˙', '∙', '·'][i % 4]}</text>`
    add(`#${id}{font-size:${fs}px;fill:var(--du)}`)
    return `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${t}</pattern>`
  }
  defs += tile('k-dust-a', 70, 80, 5, 12, 61) + tile('k-dust-b', 130, 150, 5, 17, 62)
  // centre fade for the whole light layer
  defs += '<linearGradient id="k-cf"><stop/><stop offset=".3"/><stop offset=".5"/><stop offset=".7"/><stop offset="1"/></linearGradient><mask id="k-cmask"><rect class="cfr"/></mask>'
  add('#k-cf>:nth-child(odd){stop-color:#fff}#k-cf>:nth-child(2),#k-cf>:nth-child(4){stop-color:#aaa}#k-cf>:nth-child(3){stop-color:#777}.cfr{width:1600px;height:900px;fill:url(#k-cf)}')

  const skew = (cls: string, ox: number, oy: number, ly: number) =>
    add(`.${cls}{transform-origin:${Math.round(ox)}px ${Math.round(oy)}px;will-change:transform;animation:${cls} 96s ease-in-out infinite alternate}@keyframes ${cls}{to{transform:skewX(${f1(Math.atan(CRAWL / (ly - oy)) * DEG)}deg)}}`)
  const outer = roseShaft(1.06)
  const fade = (cls: string, x: string) => `<g class="cs"><g class="${cls}">${x}</g></g>`
  let body = fade('sh-r', `<g class="shf"><polygon class="so" points="${ptsAttr(outer)}"/><polygon class="so" points="${ptsAttr(roseShaft(0.78))}"/><polygon class="sc" points="${ptsAttr(roseShaft(0.4))}"/></g>`)
  // dust: two fields per tile size, each cut to the shaft, half a cycle apart
  // plain polygons: as <use> copies the browser keeps redrawing them
  const dust = ptsAttr(roseShaft(0.88).filter((_, i) => i % 3 === 0))
  for (const d of ['da', 'da d2', 'db', 'db d2']) body += fade('sh-r', `<g class="${d}"><polygon points="${dust}"/></g>`)
  skew('sh-r', RX, RY, axis1[1])
  for (const j of [0, 1]) {
    const cs = lancetCols(1, 0, j)
    const c0 = proj(NW, (YW0 + YW1) / 2, Z0 + (j ? 0.71 : 0.29) * BD)
    const c1 = landR([NW, (YW0 + YW1) / 2, (Z0 + (j ? 0.71 : 0.29) * BD) * F])
    const L2 = Math.hypot(c1[0] - c0[0], c1[1] - c0[1])
    const [ux, uy] = [-(c1[1] - c0[1]) / L2, (c1[0] - c0[0]) / L2]
    const [mx2, my2] = [(c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2]
    const w2 = j ? 52 : 80
    const cols = [cs.border, cs.fields[1], cs.fields[3], cs.border].map(c => COLN[c])
    defs += `<linearGradient id="k-sl-${j}" gradientUnits="userSpaceOnUse" x1="${Math.round(mx2 - ux * w2)}" y1="${Math.round(my2 - uy * w2)}" x2="${Math.round(mx2 + ux * w2)}" y2="${Math.round(my2 + uy * w2)}">${cols.map((_, i) => `<stop offset="${f1(i / 3)}"/>`).join('')}</linearGradient>`
    cols.forEach((c, i) => add(`#k-sl-${j}>:nth-child(${i + 1}){stop-color:var(--b${c})}`))
    add(`.sl${j}{fill:url(#k-sl-${j})}`)
    body += fade(`sh-${j}`, `<g class="shf"><polygon class="so sl${j}" points="${ptsAttr(lancetShaftR(j, 1.12))}"/><polygon class="so sl${j}" points="${ptsAttr(lancetShaftR(j, 0.8))}"/><polygon class="sc" points="${ptsAttr(lancetShaftR(j, 0.38))}"/></g>`)
    skew(`sh-${j}`, c0[0], c0[1], c1[1])
  }
  add('.so{fill:url(#k-sr);opacity:.36}.sc{fill:var(--b6);opacity:.42}.lo{opacity:.5}.lc{fill:var(--b6);opacity:.45}.b1{fill:var(--b1)}.b2{fill:var(--b2)}.b3{fill:var(--b3)}.b4{fill:var(--b4)}.b5{fill:var(--b5)}')
  add('.shf{opacity:var(--bmo);mask:url(#k-cmask)}')
  // the beams' slow 14 s breath times the cloud, as one opacity
  const kf: string[] = []
  for (let k = 0; k <= 28; k++) {
    const p = Math.round((k / 28) * 1000) / 10
    kf.push(`${p}%{opacity:${Math.round((0.75 + 0.25 * ease(p < 50 ? p / 50 : 2 - p / 50)) * cloud(p) * 100) / 100}}`)
  }
  add(`.cs{animation:cs 14s linear infinite}@keyframes cs{${kf.join('')}}`)
  add('.da,.db{will-change:transform,opacity}.da{fill:url(#k-dust-a);animation:dua 20s linear infinite}.db{fill:url(#k-dust-b);animation:dub 37.5s linear infinite}.da>*,.db>*{mask:url(#k-cmask);opacity:calc(var(--duo)*var(--bmo)*.85)}.d2{opacity:0}.da.d2{animation-delay:-10s}.db.d2{animation-delay:-18.75s}')
  add('@keyframes dua{0%{opacity:0;transform:translate(-17.5px,-40px) rotate(.001deg)}50%{opacity:1}100%{opacity:0;transform:translate(17.5px,40px) rotate(.001deg)}}@keyframes dub{0%{opacity:0;transform:translate(32.5px,-37.5px) rotate(.001deg)}50%{opacity:1}100%{opacity:0;transform:translate(-32.5px,37.5px) rotate(.001deg)}}')

  // pools: per-cell sun trace onto floor, pews, the far wall; shaft-lit stone faces
  const q = mkGrid('q', 12, 0, 380, W, H)
  const src = (X: number, Y: number, Zw: number) => sunSource(X, Y, Zw) || sunSourceR(X, Y, Zw)
  const lit = (x: number, y: number): Region | null => {
    if (nearRose(x, y)) return null
    if (inPanel(x, y)) return x >= PIER0 && inPoly(x, y, outer) ? GL('x', 'g6') : null
    const h = hit(x, y)
    const dx = x - VX
    const dy = VY - y
    if (h.k === 'floor' || h.k === 'wall') {
      for (let i = 0; i < PEWN; i++) {
        const zp = PEW0 + i * PEWD
        if (zp >= h.z) break
        const X = zp * dx
        const Y = zp * dy
        if (Math.abs(X) < PEWX0 || Math.abs(X) > PEWX1 || Y > -EYE + PH || Y < -EYE) continue
        return src(X, Y, zp * F)
      }
    }
    if (h.k === 'floor') return src(h.X, -EYE, h.z * F)
    if (h.k === 'wall' && h.side > 0) return sunSource(NW, h.Y, h.z * F)
    if (h.k === 'wall' && h.side < 0 && h.Y < YC && inPoly(x, y, outer)) {
      const u = (h.z - Z0) / BD
      if (Math.min(u % 1, 1 - (u % 1)) * BD < Math.max(PWZ, (h.z * h.z * 6) / NW)) return GL('x', 'g6')
    }
    return null
  }
  for (let r = q.r0; r < q.r0 + q.rows; r++) {
    for (let c = q.c0; c < q.c0 + q.cols; c++) {
      const x = (c + 0.5) * q.cw
      const y = (r + 0.5) * q.lh
      const l0 = lit(x, y)
      const c0 = l0 && GL('', poolCol(l0))
      let same = 0
      let other: Region | null = null
      for (const [ox, oy] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) {
        const l2 = lit(x + ox * q.cw, y + oy * q.lh)
        const s2 = l2 && GL('', poolCol(l2))
        if (s2 && c0 && s2.col === c0.col) same++
        else if (s2) other = s2
      }
      if (c0 && same >= 2) put(q, 'q' + COLN[c0.col], c, r, same === 4 ? '█' : '▓')
    }
  }
  let pools = ''
  for (let i = 1; i <= 6; i++) pools += emit(q, 'q' + i, `fill:var(--p${i})`)
  add(`.q{font-size:12px;will-change:transform;animation:crw 96s ease-in-out infinite alternate}.qo{opacity:var(--plo);mask:url(#k-cmask)}@keyframes crw{from{transform:translate(0,0) rotate(.001deg)}to{transform:translate(${CRAWL}px,0) rotate(.001deg)}}`)
  body += `<g class="cld"><g class="q"><g class="qo">${pools}</g></g></g>`
  add(`.cld{animation:cld 14s ease-in-out infinite}@keyframes cld{${CLOUD.map(([p, o]) => `${p}%{opacity:${o}}`).join('')}}`)
  return { defs, body }
}

// ------------------------------------------------------------------ candles
// a wrought-iron votive stand: centre post on a splayed tripod, three tiered
// rails, tapers of mixed heights and red glass cups, flames with halos
function rack(id: string, cx: number, base: number, seed: number): { still: string; live: string } {
  const g = mkGrid(id, 10, cx - 100, base - 140, cx + 100, base + 40)
  const cw = g.cw
  const lh = g.lh
  const cc = Math.round(cx / cw)
  const rb = Math.round(base / lh)
  // flames flicker in four rhythms
  const halos = ['', '', '', '']
  const flames = ['', '', '', '']
  for (let rr = rb - 12; rr <= rb + 1; rr++) put(g, 'ir', cc, rr, '┃')
  put(g, 'ir', cc, rb - 13, '♦')
  for (let i = 1; i <= 3; i++) {
    put(g, 'ir', cc - i, rb + 1 + i, '╱')
    put(g, 'ir', cc + i, rb + 1 + i, '╲')
  }
  put(g, 'ir', cc - 4, rb + 4, '▀')
  put(g, 'ir', cc + 4, rb + 4, '▀')
  let n = 0
  for (let t = 0; t < 3; t++) {
    const R0 = rb - 8 + t * 4
    const half = 6 + t * 3
    for (let c = cc - half; c <= cc + half; c++) put(g, 'ir', c, R0, c === cc ? '╋' : '━')
    put(g, 'ir', cc - half - 1, R0, '╰')
    put(g, 'ir', cc + half + 1, R0, '╯')
    put(g, 'ir', cc - half - 1, R0 - 1, '╭')
    put(g, 'ir', cc + half + 1, R0 - 1, '╮')
    for (let c = cc - half + 1; c <= cc + half - 1; c += 2) {
      if (Math.abs(c - cc) < 1) continue
      const hh = hash(c, t, seed)
      if (hh < 0.14) continue
      let top: number
      if (hh < 0.5) {
        put(g, 'vc', c, R0 - 1, '▄')
        top = R0 - 1
      } else {
        const h = hh < 0.75 ? 1 : 2
        for (let k = 1; k <= h; k++) put(g, 'wx', c, R0 - k, '▮')
        top = R0 - h
      }
      if (hash(c, t, seed + 1) < 0.85) {
        const fx = (c + 0.5) * cw
        const fy = (top - 0.5) * lh + 2
        const k = n++ % 4
        halos[k] += `<circle cx="${Math.round(fx)}" cy="${Math.round(fy - 3)}" r="9"/>`
        flames[k] += `<text x="${f1(fx - 2.6)}" y="${f1(fy)}">♦</text>`
      }
    }
  }
  const glow = (c: string) => `<ellipse class="${c}" cx="${cx}" cy="${base - 50}" rx="200" ry="140"/>`
  return {
    still: `${glow('cg')}<g class="rk">${emit(g, 'ir', 'fill:var(--rk)')}${emit(g, 'vc', 'fill:var(--vc)')}${emit(g, 'wx', 'fill:var(--wx)')}</g><g class="fh">${halos.map((h, k) => `<g id="${id}h${k}">${h}</g>`).join('')}</g>`,
    live: glow('cg cg2') + flames.map((t, k) => `<g class="fl f${k}"><use class="fh2" href="#${id}h${k}"/><g id="${id}f${k}">${t}</g></g><g class="fl fb f${k}"><use href="#${id}f${k}"/></g>`).join(''),
  }
}
function buildCandles(): { defs: string; still: string; live: string } {
  const defs = '<radialGradient id="k-cg"><stop/><stop offset=".4"/><stop offset="1"/></radialGradient><radialGradient id="k-fh"><stop/><stop offset="1"/></radialGradient>'
  add('#k-cg>:nth-child(1){stop-color:var(--gw);stop-opacity:.9}#k-cg>:nth-child(2){stop-color:var(--gw);stop-opacity:.35}#k-cg>:nth-child(3){stop-color:var(--gw);stop-opacity:0}#k-fh>:nth-child(1){stop-color:var(--fa);stop-opacity:.85}#k-fh>:nth-child(2){stop-color:var(--fa);stop-opacity:0}')
  // the glow: four fifths of it stays, the rest pulses on top
  add('.cg{fill:url(#k-cg);opacity:calc(var(--gwo)*.8)}.cg2,.lg2{fill-opacity:calc(var(--gwo)*.25);opacity:1;animation:cgl 3.1s ease-in-out infinite alternate}@keyframes cgl{to{opacity:0}}')
  add('.rk{font-size:10px}.fh{fill:url(#k-fh);opacity:.6}.fh2{fill:url(#k-fh);opacity:.5}')
  add('.fl{font-size:8px;fill:var(--fa);animation:fk 1.3s ease-in-out infinite}.fl text{transform-box:fill-box;transform-origin:50% 90%;scale:var(--fs,1 1)}.fb{--fs:.85 1.18;opacity:0;animation-name:fkb}.f1{animation-duration:1.1s;animation-delay:-.4s}.f2{animation-duration:1.6s;animation-delay:-.9s;fill:var(--fc)}.f3{animation-duration:.95s;animation-delay:-.2s}')
  add('@keyframes fk{0%,100%{opacity:1}30%{opacity:0}60%{opacity:.9}}@keyframes fkb{0%,60%,100%{opacity:0}30%{opacity:.8}}')
  const [a, b] = [rack('ca', 138, 790, 81), rack('cb', 1464, 788, 82)]
  return { defs, still: a.still + b.still, live: a.live + b.live }
}

// ------------------------------------------------------------------ hanging lamps
function lamp(x: number, len: number, cls: string, big: boolean): string {
  const b = box(`.${cls}c`)
  const fs = 11
  b.at(x + fs * 0.26, 0, '┅'.repeat(Math.ceil(len / (fs * 0.602))), '', 90)
  const fsl = big ? 21 : 17
  const cw = fsl * 0.602
  const y = len
  const rows = [
    ['ch', '▗▄▖', 0.5],
    ['ch', '▐█▌', 0.5],
    ['gw', '▝▀▘', 0.5],
    ['ch', '╿', 1.5],
  ]
  let s = ''
  rows.forEach(([role, t, off], i) => (s += `<text class="${role === 'gw' ? 'lmr' : 'lmb'}" x="${f1(x - 2 * cw + off * cw)}" y="${f1(y + (i + 1) * fsl * 0.92)}">${t}</text>`))
  s += `<text class="lmf" x="${f1(x - 0.5 * cw)}" y="${f1(y + fsl * 1.88)}">♦</text>`
  add(`.${cls}{font-size:${fsl}px;transform-origin:${x}px 0px;will-change:transform;animation:lsw 6.4s ease-in-out infinite alternate}.${cls}>g{transform-origin:${x}px 0px}`)
  const glow = (c: string) => `<circle class="${c}" cx="${x}" cy="${f1(y + fsl * 1.6)}" r="${big ? 46 : 36}"/>`
  return `<g class="${cls}"><g class="${big ? 'swg' : ''}">${glow('lgl')}<g class="${cls}c">${b.html()}</g>${s}${glow('lgl lg2')}</g></g>`
}
function buildLamps(): { defs: string; body: string } {
  const defs = '<radialGradient id="k-lg"><stop/><stop offset="1"/></radialGradient>'
  add('#k-lg>:nth-child(1){stop-color:#ff6a3a;stop-opacity:.55}#k-lg>:nth-child(2){stop-color:#ff6a3a;stop-opacity:0}')
  add('.lgl{fill:url(#k-lg)}.lgl:not(.lg2){opacity:calc(var(--gwo)*.8)}.lg2{fill-opacity:calc(1 - var(--gwo)*.5);animation-duration:2.3s}.lmb{fill:var(--ch)}.lmr{fill:#c8323a}.lmf{fill:#ff5a3a;font-size:9px}.lp1c,.lp2c{fill:var(--ch)}')
  add('@keyframes lsw{from{transform:rotate(-1.2deg)}to{transform:rotate(1.2deg)}}.swg{will-change:transform;animation:swg 23s ease-in-out infinite}@keyframes swg{0%,52%,100%{transform:rotate(0deg)}56%{transform:rotate(9deg)}61%{transform:rotate(-7deg)}66%{transform:rotate(5deg)}71%{transform:rotate(-3deg)}76%{transform:rotate(1.5deg)}81%{transform:rotate(0deg)}}')
  return { defs, body: lamp(560, 186, 'lp1', true) + lamp(1046, 150, 'lp2', false) }
}

// ------------------------------------------------------------------ sparkles and glints
function buildSparkles(): string {
  // four rhythms, each one layer over the rose and one at the altar
  const s = ['', '', '', '']
  const g = ['', '', '', '']
  let n = 0
  for (let i = 0; n < 14 && i < 400; i++) {
    const a = hash(i, 1, 95) * 360
    const rho = 0.15 + hash(i, 2, 95) * 0.83
    const x = RX + rho * RR * Math.sin(a / DEG)
    const y = RY - rho * RR * Math.cos(a / DEG)
    const reg = roseAt(x, y)
    if (!reg || reg.kind !== 'glass' || x < 4 || y < 4) continue
    s[n % 4] += `<text x="${f1(x)}" y="${f1(y)}">▪</text>`
    n++
  }
  // gold glints on the far altar
  const gl = [[-60, -200], [-22, -150], [0, -120], [24, -152], [58, -200], [0, -205], [-90, -205], [92, -205]]
  gl.forEach(([X, Y], i) => {
    const [x, y] = proj(X, Y, ZEND)
    g[i % 4] += `<text x="${f1(x - 2)}" y="${f1(y)}">${i % 3 ? '·' : '▪'}</text>`
  })
  add('.spk{font-size:9px;fill:#fffbe8}.gg{fill:var(--gd);font-size:11px}.spk>g{opacity:0;animation:tw 5s ease-in-out infinite}.t1{animation-delay:-1.3s!important}.t2{animation-delay:-2.6s!important;animation-duration:6.5s!important}.t3{animation-delay:-3.9s!important;animation-duration:4.2s!important}@keyframes tw{0%,100%{opacity:0}45%{opacity:.95}60%{opacity:.2}}')
  return `<g class="spk">${s.map((t, i) => `<g class="t${i}">${t}</g>`).join('')}${g.map((t, i) => `<g class="gg t${i}">${t}</g>`).join('')}</g>`
}

// ------------------------------------------------------------------ build
export function roseWindowSvg(): string {
  css = []
  const nave = buildNave()
  const rose = buildRose()
  const lan = buildLancets()
  const glass = buildGlassPattern()
  const light = buildLight()
  const candles = buildCandles()
  const lamps = buildLamps()

  const L = (g: Grid, names: [string, string][]) => `<g class="${g.pre}">` + names.map(([n, d]) => emit(g, n, d, n === 'gl' ? `k-${g.pre}` : '')).join('') + '</g>'
  add('.a{font-size:15px}.r,.f{font-size:10px}')
  const gfill = 'fill:var(--gf,url(#k-glass))'
  // the cloud: a dark copy of the glass comes up over it. The nave's copy has
  // the haze painted in, because it lies above the haze
  add('.ve{--gf:var(--wb);opacity:0;animation:glc 14s ease-in-out infinite}.ve>.a{--gf:url(#k-dk)}.dk{width:1600px;height:900px;fill:var(--wb)}@keyframes glc{0%,26%{opacity:0}36%,50%{opacity:.45}62%,100%{opacity:0}}')
  const veil = '<g class="ve">' + ['a', 'r', 'f'].map(n => `<use class="${n}" href="#k-${n}"/>`).join('') + '</g>'
  const v = (n: string) => `fill:var(--${n})`
  const dg = (n: string) => `fill:url(#k-v-${n})`
  const naveSvg = L(nave, [['vt', dg('vt')], ['sh', v('sh')], ['aw', v('aw')], ['sd', dg('sd')], ['sm', dg('sm')], ['sl', dg('sd')], ['sk', dg('sk')], ['ap', v('ap')], ['fl', dg('fl')], ['pw', v('pw')], ['pt', v('pt')], ['wb', v('wb')], ['gl', gfill]])
  const roseSvg = L(rose, [['wb', v('wb')], ['gl', gfill], ['sk', v('sk')]])
  const lanSvg = L(lan, [['wb', v('wb')], ['gl', gfill], ['sk', v('sk')]])

  const defs =
    '<radialGradient id="k-haze" cx=".5" cy=".46" r=".5"><stop/><stop offset=".55"/><stop offset="1"/></radialGradient>' +
    '<radialGradient id="k-apse"><stop/><stop offset="1"/></radialGradient>' +
    '<radialGradient id="k-halo"><stop/><stop offset=".7"/><stop offset="1"/></radialGradient>' +
    ['sk', 'sm', 'sd', 'vt', 'fl', 'bg'].map(n => `<radialGradient id="k-v-${n}" gradientUnits="userSpaceOnUse" cx="800" cy="470" r="860"><stop/><stop offset=".36"/><stop offset="1"/></radialGradient>`).join('') +
    '<linearGradient id="k-rib" x2="0" y2="1"><stop/><stop offset=".42"/><stop offset="1"/></linearGradient>' +
    `<pattern id="k-dk" width="${W}" height="${H}" patternUnits="userSpaceOnUse"><rect class="dk"/><rect class="hz"/></pattern>` +
    glass + light.defs + candles.defs + lamps.defs
  add('#k-haze>:nth-child(1){stop-color:var(--hz);stop-opacity:var(--hzo)}#k-haze>:nth-child(2){stop-color:var(--hz);stop-opacity:calc(var(--hzo)*.55)}#k-haze>:nth-child(3){stop-color:var(--hz);stop-opacity:0}')
  add('.hz{x:300px;y:60px;width:1000px;height:860px;fill:url(#k-haze)}')
  add('#k-apse>:nth-child(1){stop-color:var(--ag);stop-opacity:var(--ago)}#k-apse>:nth-child(2){stop-color:var(--ag);stop-opacity:0}.apg{fill:url(#k-apse)}')
  add('#k-halo>:nth-child(1){stop-color:var(--hl);stop-opacity:.9}#k-halo>:nth-child(2){stop-color:var(--hl);stop-opacity:.7}#k-halo>:nth-child(3){stop-color:var(--hl);stop-opacity:0}')
  add('.hal{fill:url(#k-halo);opacity:var(--hlo);animation:hal 14s ease-in-out infinite}@keyframes hal{0%,26%{opacity:var(--hlo)}36%,50%{opacity:.05}62%{opacity:calc(var(--hlo)*1.6)}80%,100%{opacity:var(--hlo)}}')
  add('.bg{x:-100px;y:-100px;width:1800px;height:1100px;fill:url(#k-v-bg)}')
  for (const n of ['sk', 'sm', 'sd', 'vt', 'fl', 'bg']) add(`#k-v-${n}>:nth-child(1){stop-color:var(--${n}0)}#k-v-${n}>:nth-child(2){stop-color:var(--${n}1)}#k-v-${n}>:nth-child(3){stop-color:var(--${n}2)}`)
  add('#k-rib>:nth-child(1){stop-color:var(--rb0)}#k-rib>:nth-child(2){stop-color:var(--rb1)}#k-rib>:nth-child(3){stop-color:var(--rb2)}')

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, x]) => `--${k}:${x}`).join(';')
  const head = `svg{${vars(LIGHT)}}@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const body = [
    `<defs>${defs}</defs>`,
    '<rect class="bg"/>',
    naveSvg,
    buildRibs(),
    `<ellipse class="apg" cx="${VX}" cy="${VY - 40}" rx="170" ry="150"/>`,
    '<rect class="hz"/>',
    `<circle class="hal" cx="${RX}" cy="${RY}" r="${RR * 1.5}"/>`,
    light.body,
    roseSvg,
    lanSvg,
    candles.still,
    veil,
    buildSparkles(),
    candles.live,
    lamps.body,
  ]
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${head}${css.join('')}${reduce}</style>${body.join('')}</svg>`
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/ ').replace(/\*\//g, ' /')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
