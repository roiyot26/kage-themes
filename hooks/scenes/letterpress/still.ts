// @ts-nocheck
// letterpress.ts - "Letterpress": an old print shop drawn in monospace glyphs,
// as one CSS-animated SVG. Dependency-free, deterministic: letterpressSvg()
// returns the same string on every call.
//
// Composition (1600x900, one-point room, vanishing point 800,420):
//  - far: the back wall (x 522-1078) is calm paper-toned plaster carrying the
//    ghost of an old poster; a skylight in the ceiling lets a beam of light
//    fall across the room onto the floorboards, dust turning in it.
//  - mid: side walls in perspective with a receding row of type cabinets,
//    shelves of ink tins and pinned proofs; oak floorboards converge.
//  - near left: a tall type cabinet - a rack of cases, an open California job
//    case on the slanted top, drawers pulled out to show their compartments.
//  - near right (hero): a platen press in side view - iron frame, ink disc,
//    rollers, flywheel - with the bench and a composing stick in front.
//  - top band: a drying line with printed broadsides hanging from pegs.
// Motion: a line of type sets itself in the stick, sheets sway, the ink disc
// turns, dust drifts. Every 12 s the press inks, closes and opens, the
// flywheel turns and a fresh sheet flies to the line, its headline resolving.
// Light: daylight through the skylight. Dark: one brass lamp over the press.
//
// Speed: only transform and opacity move, and every moving group is kept as a
// finished layer with will-change. Without it the browser lays out and draws
// the text of a turning or swaying group again on every frame. The dust motes
// are circles the size of Menlo's bullet and dot, cheaper to move than text.
//
// Host budget: glyph rows are attribute-less <text> placed by nth-child
// rules; no ( ) [ ] { } or comment markers reach the markup after </style>.
// Grid metrics follow Menlo: advance .602em, full block .77em above the
// baseline to .25em below.

const W = 1600
const H = 900
const FS = 14
const CW = FS * 0.602
const LH = FS
const BL = FS * 0.77
const COLS = Math.ceil(W / CW) + 1
const ROWS = Math.ceil(H / LH) + 1
const VX = 800
const VY = 420
const F = 400
const RX = 1.6 // side walls at X = +-RX
const YF = -1.15 // floor
const YC = 1.45 // ceiling
const ZB = 2.3 // back wall
const CY = 120 // cycle of the big event, s/10 units: 12 s

// ------------------------------------------------------------------ utils
function hash(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}
function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y)
  const xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
const f1 = v => {
  const s = String(Math.round(v * 10) / 10)
  return s === '-0' ? '0' : s
}
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const DEG = 180 / Math.PI

// ------------------------------------------------------------------ CSS sink
let css = []
const add = s => css.push(s)

// a group of attribute-less children, each placed by its nth-child rule
function box(sel) {
  const kids = []
  const raw = (s, decl = '') => {
    kids.push(s)
    if (decl) add(`${sel}>:nth-child(${kids.length}){${decl}}`)
  }
  const at = (x, y, s, decl = '', rot) =>
    raw(`<text>${esc(s)}</text>`, `translate:${f1(x)}px ${f1(y)}px${rot === undefined ? '' : `;rotate:${f1(rot)}deg`}${decl ? ';' + decl : ''}`)
  return { sel, kids, raw, at, html: () => kids.join(''), n: () => kids.length }
}

// ------------------------------------------------------------------ grid layers
const layers = {}
const L = n => (layers[n] ||= Array(COLS * ROWS).fill(' '))
let cover = new Uint8Array(COLS * ROWS)
const inGrid = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS
// near objects mark the cells they cover; far layers skip covered cells
function put(n, c, r, ch, near = false) {
  if (!inGrid(c, r)) return
  const i = r * COLS + c
  if (!near && cover[i]) return
  L(n)[i] = ch
  if (near) cover[i] = 1
}
const putN = (n, c, r, ch) => put(n, c, r, ch, true)
const get = (n, c, r) => (inGrid(c, r) ? L(n)[r * COLS + c] : ' ')
const colOf = x => Math.floor(x / CW)
const rowOf = y => Math.floor(y / LH)

function emitLayer(name, gap = 64) {
  const g = L(name)
  const b = box(`.l-${name}`)
  for (let r = 0; r < ROWS; r++) {
    let a = -1, e = -1
    const flush = () => {
      if (a >= 0) b.raw(`<text>${esc(g.slice(r * COLS + a, r * COLS + e + 1).join(''))}</text>`, `translate:${Math.round(a * CW)}px ${Math.round(r * LH + BL)}px`)
      a = -1
    }
    for (let c = 0; c < COLS; c++) {
      if (g[r * COLS + c] === ' ') continue
      if (a >= 0 && c - e > gap) flush()
      if (a < 0) a = c
      e = c
    }
    flush()
  }
  add(`.l-${name}{fill:var(--${name})}`)
  return b.n() ? `<g class="l-${name}">${b.html()}</g>` : ''
}

// 2x2 subcell raster into quadrant blocks (UL=1, UR=2, LL=4, LR=8)
const QUAD = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'
function raster(n, x0, y0, x1, y1, inside, near = true, full = '█') {
  for (let r = Math.max(0, rowOf(y0)); r <= Math.min(ROWS - 1, rowOf(y1)); r++)
    for (let c = Math.max(0, colOf(x0)); c <= Math.min(COLS - 1, colOf(x1)); c++) {
      let m = 0
      const X = c * CW, Y = r * LH
      if (inside(X + CW * 0.25, Y + LH * 0.25)) m |= 1
      if (inside(X + CW * 0.75, Y + LH * 0.25)) m |= 2
      if (inside(X + CW * 0.25, Y + LH * 0.75)) m |= 4
      if (inside(X + CW * 0.75, Y + LH * 0.75)) m |= 8
      if (m) put(n, c, r, m === 15 ? full : QUAD[m], near)
    }
}
const segD = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1)
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}
const seg = (ax, ay, bx, by, w) => (x, y) => segD(x, y, ax, ay, bx, by) < w / 2
const rrect = (x0, y0, x1, y1, rr = 0) => (x, y) => {
  const dx = Math.max(x0 + rr - x, 0, x - x1 + rr), dy = Math.max(y0 + rr - y, 0, y - y1 + rr)
  return x >= x0 && x <= x1 && y >= y0 && y <= y1 && Math.hypot(dx, dy) <= rr
}
const union = (...fs) => (x, y) => fs.some(f => f(x, y))

// a thin line through the grid, glyph chosen by its slope in cell units
function gline(n, ax, ay, bx, by, near = false, glyphs = '─│╲╱') {
  const dx = (bx - ax) / CW, dy = (by - ay) / LH
  const s = Math.abs(dy) / Math.max(1e-6, Math.abs(dx))
  const g = s < 0.42 ? glyphs[0] : s > 2.4 ? glyphs[1] : dx * dy > 0 ? glyphs[2] : glyphs[3]
  const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 2)
  let last = -1
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const c = colOf(ax + (bx - ax) * t), r = rowOf(ay + (by - ay) * t)
    const k = r * COLS + c
    if (k !== last) put(n, c, r, g, near)
    last = k
  }
}

// ------------------------------------------------------------------ palette
// Light: daylight from the skylight, cream paper, black ink, vermilion, oak.
// Dark: colors are as lit by the brass lamp; a darkness overlay centered on
// the lamp takes everything else down into deep shadow.
const LIGHT = {
  bg: '#e9dec6', cei: '#d9cbae', cet: '#c6b48f', sk: '#fdfbf3', skg: '#e8eef0', rf: '#6c5036',
  bkw: '#ece2cb', bwt: '#d8caac', gh: '#a8916b', gho: '.34', sw0: '#e2d4b6', sw1: '#c9b590', swt: '#b9a47d',
  fl0: '#caa476', fl1: '#a57a4d', flt: '#80592f', fo: '#b08757', fod: '#6f4d2e', fp: '#efe5cf', fi: '#3b3430',
  ok: '#b07e49', okh: '#d9aa6e', od: '#5a3b20', cbk: '#3a2614', cf: '#cfa875', ty: '#2f2d2e', ts: '#857e74',
  br: '#a7741d', pp: '#f8f1e1', lab: '#f3ead6', ir: '#2c322f', irh: '#68716a', ink: '#15110e', vm: '#d1432a', vm2: '#a3301c',
  ln: '#4d3b2a', bk: '#9c6c3c', bkh: '#d6a96f', dust: '#c98d2c', bm: '#fff1c8', bmo: '.9', pt: '#f2e9d5', pb: '#faf4e6',
  sd: '0', lmp: '0', mo: '0', st: '#8e9092', sh: 'url(#k-shd)',
}
const DARK = {
  bg: '#120e0b', cei: '#1a1410', cet: '#2a2018', sk: '#1b2b44', skg: '#3e5d8c', rf: '#0b0807',
  bkw: '#30261d', bwt: '#423428', gh: '#6a5640', gho: '.5', sw0: '#2a2018', sw1: '#1a130e', swt: '#3c2f23',
  fl0: '#3a2a1c', fl1: '#2a1d12', flt: '#130d08', fo: '#5c4129', fod: '#20150c', fp: '#8a7a5e', fi: '#141010',
  ok: '#7a5030', okh: '#b57c44', od: '#22160c', cbk: '#0c0805', cf: '#6a4626', ty: '#c9c0ad', ts: '#7a7064',
  br: '#e6b04c', pp: '#efdfbc', lab: '#d9c8a4', ir: '#2a2e2a', irh: '#8a8a72', ink: '#070605', vm: '#ff5f3c', vm2: '#c93f22',
  ln: '#8f7b5c', bk: '#6a4426', bkh: '#c48a4e', dust: '#cfe0ff', bm: '#9fbde9', bmo: '.2', pt: '#4a3a28', pb: '#f4e2bc',
  sd: '1', lmp: '1', mo: '1', st: '#5d5b55', sh: 'url(#k-shn)',
}

// ------------------------------------------------------------------ room
const sx = (X, z) => VX + (F * X) / z
const sy = (Y, z) => VY - (F * Y) / z
const BW0 = sx(-RX, ZB), BW1 = sx(RX, ZB), BWT = sy(YC, ZB), BWB = sy(YF, ZB)

// which plane a screen point sees: nearest of wall / ceiling-or-floor / back
function plane(x, y) {
  let best = 'b', z = ZB
  const zw = x === VX ? 1e9 : (F * RX) / Math.abs(x - VX)
  if (zw < z) { best = x < VX ? 'L' : 'R'; z = zw }
  if (y < VY) {
    const zc = (F * YC) / (VY - y)
    if (zc < z) { best = 'c'; z = zc }
  } else if (y > VY) {
    const zf = (F * -YF) / (y - VY)
    if (zf < z) { best = 'f'; z = zf }
  }
  return { p: best, z, X: ((x - VX) * z) / F, Y: ((VY - y) * z) / F }
}
// perpendicular px distance from (x,y) to the screen line through VP that is
// the image of a line on a plane (direction from VP to point q)
function vpDist(x, y, qx, qy) {
  const dx = qx - VX, dy = qy - VY
  return Math.abs((x - VX) * dy - (y - VY) * dx) / Math.hypot(dx, dy)
}
// glyph for a line through VP passing near (qx,qy)
function vpGlyph(qx, qy) {
  const dx = (qx - VX) / CW, dy = (qy - VY) / LH
  const s = Math.abs(dy) / Math.max(1e-6, Math.abs(dx))
  return s < 0.42 ? '─' : s > 2.4 ? '│' : dx * dy > 0 ? '╲' : '╱'
}

const SKX = 0.86, SKZ0 = 1.5, SKZ1 = 2.12, SKZM = 1.82
function buildRoom() {
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const x = (c + 0.5) * CW, y = r * LH + LH / 2
      const P = plane(x, y)
      const { X, Y, z } = P
      if (P.p === 'c') {
        // skylight: glazed panes between oak mullions
        const inSk = Math.abs(X) < SKX && z > SKZ0 && z < SKZ1
        let mull = false
        for (const xm of [-SKX, -SKX / 3, SKX / 3, SKX])
          if (z > SKZ0 - 0.04 && z < SKZ1 + 0.04 && vpDist(x, y, sx(xm, 1.8), sy(YC, 1.8)) < 3.6) {
            put('rf', c, r, vpGlyph(sx(xm, 1.8), sy(YC, 1.8)))
            mull = true
          }
        if (mull) continue
        for (const zm of [SKZ0, SKZM, SKZ1])
          if (Math.abs(X) < SKX + 0.03 && Math.abs(y - sy(YC, zm)) < LH * 0.5) {
            put('rf', c, r, zm === SKZM ? '─' : '━')
            mull = true
          }
        if (mull) continue
        if (inSk) {
          // glass, with diagonal glints
          const g = (c + r * 2) % 11 === 0 && vnoise(c * 0.2, r * 0.3, 5) > 0.45
          put(g ? 'skg' : 'sk', c, r, g ? '╱' : '█')
          continue
        }
        if (hash(c, r, 3) < 0.07) put('cet', c, r, '░')
      } else if (P.p === 'b') {
        const n = vnoise(c * 0.12, r * 0.2, 7)
        if (hash(c, r, 6) < 0.04 + n * 0.05) put('bwt', c, r, hash(c, r, 8) < 0.5 ? '·' : '░')
      } else if (P.p === 'L' || P.p === 'R') {
        if (P.z > 1.12 && !(P.Y < -0.3) && hash(c, r, 36) < 0.05) put('swt', c, r, hash(c, r, 37) < 0.5 ? '░' : '·')
      } else {
        const h = hash(c, r, 41)
        if (h < 0.004) put('fts', c, r, '▪')
        else if (h < 0.04 * clamp(Math.abs(X) - 0.25, 0, 1)) put('flt', c, r, '·')
      }
    }
}

// ------------------------------------------------------------------ room structure
// smooth perspective structure as a few paths: floorboards, ceiling planks,
// rafters, the cabinet rows on both side walls, shelves, pinned proofs and
// the room's edges. Glyphs carry the texture; these carry the geometry.
const PT = (X, Y, z) => `${f1(sx(X, z))} ${f1(sy(Y, z))}`
const ML = (a, b) => `M${a}L${b}`
const QD = (a, b, c, d) => `M${a}L${b}L${c}L${d}Z`
const ZN = (F * -YF) / (H - VY) // floor depth at the bottom edge
const ZT = (F * YC) / VY // ceiling depth at the top edge
const CBX = 1.2, CBY = -0.3 // side cabinets: front face X, top height
function roomPaths() {
  const o = []
  // floorboards and staggered butt joints
  let d = ''
  for (let k = -8; k <= 8; k++) d += ML(PT(k * 0.2, YF, ZB), PT(k * 0.2, YF, ZN * 0.7))
  for (let k = -8; k < 8; k++)
    for (let j = 0; j < 4; j++) {
      const zj = 1.0 + j * 0.42 + hash(k, j, 40) * 0.3
      if (zj < ZB && Math.abs(k * 0.2 + 0.1) > 0.25) d += ML(PT(k * 0.2, YF, zj), PT(k * 0.2 + 0.2, YF, zj))
    }
  o.push(`<path class="p-fl" d="${d}"/>`)
  // ceiling planks around the skylight, rafters
  d = ''
  for (let k = -6; k <= 6; k++) {
    const X = k * 0.26
    if (Math.abs(X) < SKX + 0.02) d += ML(PT(X, YC, ZT), PT(X, YC, SKZ0)) + ML(PT(X, YC, SKZ1), PT(X, YC, ZB))
    else d += ML(PT(X, YC, ZT), PT(X, YC, ZB))
  }
  o.push(`<path class="p-ce" d="${d}"/>`)
  o.push(`<path class="p-rf" d="${QD(PT(-RX, YC, 1.4), PT(RX, YC, 1.4), PT(RX, YC, 1.47), PT(-RX, YC, 1.47))}${QD(PT(-RX, YC, 2.17), PT(RX, YC, 2.17), PT(RX, YC, 2.24), PT(-RX, YC, 2.24))}${QD(PT(-RX, YC, 1.0), PT(-RX, 1.3, 1.0), PT(-RX, 1.3, ZB), PT(-RX, YC, ZB))}${QD(PT(RX, YC, 1.0), PT(RX, 1.3, 1.0), PT(RX, 1.3, ZB), PT(RX, YC, ZB))}"/>`)
  // cabinet rows along both side walls: top, front face, drawer seams
  let top = '', face = '', seam = ''
  for (const s of [-1, 1]) {
    const z0 = 0.7
    top += QD(PT(s * RX, CBY, z0), PT(s * RX, CBY, ZB), PT(s * CBX, CBY, ZB), PT(s * CBX, CBY, z0))
    face += QD(PT(s * CBX, CBY, z0), PT(s * CBX, CBY, ZB), PT(s * CBX, YF, ZB), PT(s * CBX, YF, z0))
    for (let k = 1; k <= 5; k++) seam += ML(PT(s * CBX, CBY - k * 0.14, z0), PT(s * CBX, CBY - k * 0.14, ZB))
    for (const zu of [0.95, 1.4, 1.85, 2.29]) seam += ML(PT(s * CBX, CBY, zu), PT(s * CBX, YF, zu))
    seam += ML(PT(s * CBX, CBY, z0), PT(s * CBX, CBY, ZB))
  }
  o.push(`<path class="p-ct" d="${top}"/><path class="p-cf" d="${face}"/><path class="p-cs" d="${seam}"/>`)
  // wall shelves and pinned proofs
  let sh = '', pr = ''
  for (const s of [-1, 1]) {
    for (const ys of [0.25, 0.82]) sh += QD(PT(s * RX, ys, 1.1), PT(s * RX, ys, ZB), PT(s * (RX - 0.12), ys, ZB), PT(s * (RX - 0.12), ys, 1.1))
    for (let k = 0; k < 4; k++) {
      const za = 1.25 + k * 0.27, zb = za + 0.15
      if (hash(k, s, 33) < 0.8) pr += QD(PT(s * RX, 0.66, za), PT(s * RX, 0.66, zb), PT(s * RX, 0.42, zb), PT(s * RX, 0.42, za))
    }
  }
  o.push(`<path class="p-sh" d="${sh}"/><path class="p-pr" d="${pr}"/>`)
  // the room's edges as thin solid bands
  d = ML(PT(-RX, YC, ZT * 0.9), PT(-RX, YC, ZB)) + ML(PT(RX, YC, ZT * 0.9), PT(RX, YC, ZB)) +
    ML(PT(-RX, YF, ZN * 0.7), PT(-RX, YF, ZB)) + ML(PT(RX, YF, ZN * 0.7), PT(RX, YF, ZB)) +
    `M${PT(-RX, YC, ZB)}L${PT(RX, YC, ZB)}L${PT(RX, YF, ZB)}L${PT(-RX, YF, ZB)}Z`
  o.push(`<path class="p-ed" d="${d}"/>`)
  add('.p-fl{fill:none;stroke:var(--flt);stroke-width:1.2}.p-ce{fill:none;stroke:var(--cet);stroke-width:1.5}.p-rf{fill:var(--rf)}')
  add('.p-ct{fill:var(--fokh)}.p-cf{fill:var(--fo)}.p-cs{fill:none;stroke:var(--fod);stroke-width:1.6}.p-sh{fill:var(--fo)}.p-pr{fill:var(--fp);opacity:.8}.p-ed{fill:none;stroke:var(--rf);stroke-width:2.4;stroke-linejoin:round}')
  // objects on the wall shelves, scaled with depth
  const b = box('.so')
  for (const s of [-1, 1])
    for (const ys of [0.25, 0.82])
      for (let k = 0; k < 6; k++) {
        const z = 1.2 + k * 0.19
        if (z > ZB - 0.05) continue
        const h = hash(k, Math.round(ys * 10) + s * 5, 31)
        if (h > 0.75) continue
        const fs = 40 / z
        const g = h < 0.3 ? '▆▆' : h < 0.45 ? '▆' : '▬▬'
        const role = h < 0.3 ? 'fi' : h < 0.45 ? 'fvm' : 'fp'
        b.at(sx(s * (RX - 0.06), z) - (s < 0 ? 0 : g.length * fs * 0.602), sy(ys, z) + fs * 0.24, g, `font-size:${f1(fs)}px;fill:var(--${role})`)
      }
  o.push(`<g class="so">${b.html()}</g>`)
  return o.join('')
}

// ------------------------------------------------------------------ back of the shop
// window with daylight, a rack of wood type, a proof press, ream shelving;
// all low contrast behind the haze
function buildBack() {
  // window: four by two panes, oak frame and sill
  const wx0 = colOf(614), wx1 = colOf(700), wy0 = rowOf(214), wy1 = rowOf(456)
  const mc = Math.round((wx0 + wx1) / 2)
  for (let r = wy0; r <= wy1; r++)
    for (let c = wx0; c <= wx1; c++) {
      const edge = c === wx0 || c === wx1 || r === wy0 || r === wy1
      const mull = c === mc || (r - wy0) % 4 === 0
      if (edge) putN('fo', c, r, '█')
      else if (mull) putN('fod', c, r, c === mc ? (r - wy0) % 4 === 0 ? '┼' : '│' : '─')
      else putN('win', c, r, (c + r) % 7 === 0 ? '▓' : '█')
    }
  for (let c = wx0 - 1; c <= wx1 + 1; c++) putN('fokh', c, wy1 + 1, '▀')
  // proof press: a long iron bed on legs, the cylinder and its carriage
  raster('fi', 600, 520, 840, 620, union(
    rrect(614, 556, 832, 568, 2), seg(626, 566, 620, 620, 6), seg(820, 566, 826, 620, 6), seg(626, 600, 820, 600, 3),
    (x, y) => { const d = Math.hypot(x - 700, y - 540); return d < 17 && d > 11 }, rrect(688, 528, 712, 552, 0),
  ), true)
  for (let c = colOf(740); c <= colOf(820); c++) putN('fp', c, rowOf(546), '▄')
  putN('fi', colOf(728), rowOf(520), '◉')
  // ream shelving: open shelves of paper and ink tins
  const rx0 = colOf(862), rx1 = colOf(996)
  for (const [ry, kind] of [[rowOf(470), 0], [rowOf(520), 1], [rowOf(570), 0], [rowOf(612), 1]]) {
    for (let c = rx0; c <= rx1; c++) putN('fo', c, ry, '▀')
    for (let c = rx0 + 1; c < rx1; c++) {
      const h = hash(c >> 1, ry, 140)
      if (kind === 0 || h < 0.55) { putN('fp', c, ry - 1, '█'); putN('fod', c, ry - 2, h < 0.5 ? '▁' : ' '); putN('fp', c, ry - 2, h < 0.7 ? '▆' : ' ') }
      else if (h < 0.8) putN('fi', c, ry - 1, '▆')
      else putN('fvm', c, ry - 1, '▆')
    }
  }
  for (let r = rowOf(440); r <= rowOf(620); r++) { putN('fo', rx0 - 1, r, '▐'); putN('fo', rx1 + 1, r, '▌') }
}

// a rack of big wood type letters on two shelves
function buildWoodType() {
  const b = box('.wt')
  const shelves = [
    [296, 'R&QBK7', 48, 734],
    [404, 'AGM?ZW', 40, 742],
  ]
  for (const [base, letters, fs, x0] of shelves) {
    let x = x0
    letters.split('').forEach((ch, i) => {
      const f = fs * (0.82 + hash(i, base, 150) * 0.32)
      const bw = f * 0.68, bh = f * 0.82
      b.raw('<rect/>', `x:${f1(x)}px;y:${f1(base - bh)}px;width:${f1(bw)}px;height:${f1(bh)}px;fill:var(--wtb)`)
      b.at(x + (bw - f * 0.602) / 2, base - bh * 0.12, ch, `font-size:${f1(f)}px`)
      x += bw + 5
    })
    b.raw('<rect/>', `x:${x0 - 8}px;y:${base}px;width:${f1(x - x0 + 10)}px;height:7px;fill:var(--fo)`)
  }
  add('.wt{font-weight:700;fill:var(--wtl)}')
  return `<g class="wt">${b.html()}</g>`
}

// ------------------------------------------------------------------ type cabinet
const CB0 = 3, CB1 = 44 // cabinet columns
const caseWalls = [] // [y, c0, c1] horizontal compartment walls between rows
// lay labels into a row of boxes [c0..c1]: separators od, labels ty, sorts ts
function caseRow(r, c0, c1, labels, seed, heavy = '') {
  const n = labels.length
  const room = c1 - c0 + 1 - (n - 1)
  const wt = labels.map(l => ('eaniotrsh'.includes(l) ? 2.2 : 1))
  const w = labels.map(l => Math.max(1, l.length))
  let extra = room - w.reduce((a, b) => a + b, 0)
  const tw = wt.reduce((a, b) => a + b, 0)
  const add = wt.map(v => Math.floor((extra * v) / tw))
  extra -= add.reduce((a, b) => a + b, 0)
  for (let i = 0; extra > 0; i = (i + 1) % n, extra--) add[i]++
  let c = c0
  labels.forEach((l, i) => {
    const bw = w[i] + add[i]
    const off = Math.floor((bw - l.length) / 2)
    for (let k = 0; k < bw; k++) {
      putN('cf', c + k, r, '█')
      const lk = k - off
      if (lk >= 0 && lk < l.length && l[lk] !== ' ') putN('ty', c + k, r, l[lk])
      else {
        const h = hash(c + k, r, seed)
        if (h < 0.55) putN('ts', c + k, r, h < 0.2 ? '▪' : h < 0.4 ? '∙' : '▫')
      }
    }
    c += bw
    if (i < n - 1) putN('od', c++, r, '│')
  })
}
function closedDrawer(r, wide = false) {
  for (let c = CB0; c <= CB1; c++) {
    putN('ok', c, r, '█')
    putN('cbk', c, r + 1, '█')
    putN('ok', c, r + 1, c === CB0 || c === CB1 ? '█' : '▀')
  }
  const m = Math.round((CB0 + CB1) / 2)
  putN('br', m - 1, r, '▕')
  putN('lab', m, r, '■')
  putN('br', m + 1, r, '▏')
  for (const pc of [CB0 + 8, CB1 - 8]) putN('br', pc, r, '◡')
  putN('okh', CB1, r, '▐')
}
function openDrawer(r, n, seed) {
  for (let k = 0; k < n; k++) {
    const rr = r + k
    putN('ok', CB0 - 1, rr, '▐')
    putN('ok', CB1 + 1, rr, '▌')
    putN('od', CB0, rr, '│')
    putN('od', CB1, rr, '│')
    const labels = []
    let left = CB1 - CB0 - 1
    let i = 0
    while (left > 2) {
      const l = 'etaoinshrdlcumwfgypbvk'[Math.floor(hash(i, rr, seed) * 22)]
      labels.push(l)
      left -= 2 + Math.floor(hash(i, rr, seed + 1) * 3)
      i++
    }
    caseRow(rr, CB0 + 1, CB1 - 1, labels, seed + rr)
    caseWalls.push([rr * LH, CB0 + 1, CB1 - 1])
  }
  caseWalls.push([(r + n) * LH, CB0 + 1, CB1 - 1])
  // the pulled-out face, a column wider each side
  for (let c = CB0 - 1; c <= CB1 + 1; c++) {
    putN('ok', c, r + n, '█')
    putN('cbk', c, r + n + 1, '█')
    putN('ok', c, r + n + 1, '▀')
  }
  const m = Math.round((CB0 + CB1) / 2)
  putN('br', m - 1, r + n, '▕')
  putN('lab', m, r + n, '■')
  putN('br', m + 1, r + n, '▏')
  for (const pc of [CB0 + 8, CB1 - 8]) putN('br', pc, r + n, '◡')
  putN('okh', CB1 + 1, r + n, '▐')
}

function buildCabinet() {
  // cornice
  for (let c = CB0 - 1; c <= CB1 + 1; c++) { putN('okh', c, 11, '▄'); putN('ok', c, 12, '█') }
  // hutch: two stacks of case fronts
  for (let r = 13; r <= 27; r++) {
    for (let c = CB0; c <= CB1; c++) putN('cbk', c, r, '█')
    for (const c of [CB0, CB1, 23, 24]) putN('ok', c, r, '█')
    putN('okh', CB1, r, '▐')
  }
  for (let r = 13; r < 27; r += 2)
    for (const [a, b] of [[CB0 + 1, 22], [25, CB1 - 1]]) {
      for (let c = a; c <= b; c++) { putN('ok', c, r, '█'); putN('ok', c, r + 1, '▀') }
      const m = Math.round((a + b) / 2)
      putN('br', m - 2, r, '▕')
      putN('lab', m - 1, r, '■')
      putN('br', m, r, '▏')
      putN('br', m + 3, r, '◡')
    }
  for (let c = CB0; c <= CB1; c++) putN('ok', c, 27, '▀')
  // slanted top with an open California job case
  for (let c = CB0 - 1; c <= CB1 + 1; c++) { putN('okh', c, 28, '▄'); putN('ok', c, 36, '█'); putN('okh', c, 37, '▀'); putN('cbk', c, 37, '█') }
  const LC = [
    ['ffi', 'fl', 'em', 'en', '1', '2', '3', '4', '5', '6'],
    ['j', 'b', 'c', 'd', 'e', 'i', 's', 'f', 'g'],
    ['?', 'l', 'm', 'n', 'h', 'o', 'y', 'p', 'w', ','],
    ['z', 'v', 'u', 't', ' ', 'a', 'r', ';', ':'],
    ['x', 'q', '.', '-', 'k', '7', '8', '!'],
    ['&', '$', '9', '0', "'", 'fi', 'ff'],
    ['ffl', '%', '@', '#', '¶', '§'],
  ]
  const UC = ['ABC', 'DEF', 'GHI', 'KLM', 'NOP', 'RST', 'VWY']
  for (let i = 0; i < 7; i++) {
    const r = 29 + i
    putN('ok', CB0, r, '█'); putN('ok', CB0 + 1, r, '▐'); putN('ok', CB1, r, '█'); putN('ok', CB1 - 1, r, '▌')
    putN('okh', CB1, r, '▐')
    caseRow(r, CB0 + 2, 30, LC[i], 50)
    putN('od', 31, r, '┃')
    caseRow(r, 32, CB1 - 2, UC[i].split('').map(ch => ' ' + ch + ' ').map(s => s.trim()), 51)
    caseWalls.push([r * LH, CB0 + 2, CB1 - 2])
  }
  caseWalls.push([36 * LH, CB0 + 2, CB1 - 2])
  // drawers: closed, pulled out, closed, pulled further
  closedDrawer(38); closedDrawer(40)
  openDrawer(42, 3, 60)
  closedDrawer(47); closedDrawer(49)
  openDrawer(51, 4, 70)
  closedDrawer(57); closedDrawer(59)
  for (let c = CB0 - 1; c <= CB1 + 1; c++) { putN('ok', c, 61, '█'); putN('od', c, 62, '█'); putN('cbk', c, 63, '▀') }
  // right side face, receding
  for (let r = 12; r <= 62; r++) putN('od', CB1 + 2, r, r % 2 ? '▓' : '▒')
}
function caseWallsBox() {
  const b = box('.cw')
  for (const [y, c0, c1] of caseWalls) b.at(c0 * CW, y + FS * 0.3, '─'.repeat(c1 - c0 + 1))
  add(`.cw{fill:var(--od);font-size:${FS}px;opacity:.75}`)
  return `<g class="cw">${b.html()}</g>`
}

// ------------------------------------------------------------------ press
let defs = []
// a glyph ring on a circle; static only (never animate textPath text)
let ringN = 0
function ring(b, cx, cy, r, fs, g, decl = '') {
  const id = `k-r${++ringN}`
  defs.push(`<path id="${id}" d="M${f1(cx - r)} ${f1(cy)}a${f1(r)} ${f1(r)} 0 1 1 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 1 ${f1(-2 * r)} 0"/>`)
  const adv = fs * 0.602
  const n = Math.floor((2 * Math.PI * r) / adv)
  const ls = (2 * Math.PI * r) / n - adv
  // baseline on the path: shift glyph center onto the circle with dy-like offset via font metrics
  b.raw(`<text><textPath href="#${id}">${esc(g.repeat(n))}</textPath></text>`, `font-size:${fs}px;letter-spacing:${ls.toFixed(2)}px${decl ? ';' + decl : ''}`)
}
// a vertical bar: a row of glyphs rotated 90deg, centered on x = cx
function vbar(b, cx, y0, y1, fs, g, decl = '') {
  const n = Math.max(1, Math.round((y1 - y0) / (fs * 0.602)))
  b.at(cx - fs * 0.26, y0, g.repeat(n), `font-size:${f1(fs)}px${decl ? ';' + decl : ''}`, 90)
}
// a straight glyph line from (ax,ay) at angle th, length len, centered on the line
function rodAt(b, ax, ay, th, len, fs, g, decl = '') {
  const n = Math.max(1, Math.round(len / (fs * 0.602)))
  b.at(ax + fs * 0.26 * Math.sin(th), ay - fs * 0.26 * Math.cos(th), g.repeat(Math.ceil(n / g.length)).slice(0, n), `font-size:${f1(fs)}px${decl ? ';' + decl : ''}`, th * DEG)
}

const DX = 1432, DY = 262, DR = 58 // ink disc
const FX = 1508, FY = 566, FR = 92 // flywheel
const HX = 1364, HY = 652 // platen hinge
function buildPressGrid() {
  // cast side frame: a trapezoid with an arch cut out, the bed, the arm to
  // the ink disc, and the foot rail
  const frame = (x, y) => {
    if (y < 596 || y > 826) return false
    const t = (y - 596) / 230
    const xl = 1352 - t * 76, xr = 1500 + t * 82
    if (x < xl || x > xr) return false
    return ((x - 1430) / 92) ** 2 + ((y - 830) / 150) ** 2 > 1
  }
  const iron = union(
    frame, rrect(1392, 370, 1432, 612, 3),
    seg(1478, 604, 1460, 320, 20), rrect(1408, 310, 1480, 330, 4),
    rrect(1262, 808, 1592, 828, 4),
  )
  raster('ir', 1250, 300, 1600, 830, iron)
  // gold pinstripe just inside the frame edges and around the arch
  for (let c = colOf(1368); c <= colOf(1486); c++) putN('br', c, rowOf(612), '─')
  'Nº 7'.split('').forEach((ch, i) => putN('lab', colOf(1414) + i, rowOf(650), ch))
  // treadle and its rod up to the flywheel crank
  gline('irh', 1236, 798, 1446, 776, true)
  putN('ok', colOf(1232), rowOf(796), '▬'); putN('ok', colOf(1240), rowOf(796), '▬')
  // forme: type locked in the chase on the bed face
  for (let r = rowOf(398); r <= rowOf(590); r++) { putN('ink', colOf(1394), r, r % 3 ? '▤' : '▥'); putN('irh', colOf(1386), r, '▐') }
  // throw-off lever
  gline('irh', 1350, 640, 1300, 498, true)
  putN('br', colOf(1300), rowOf(492), '●')
  // feed board with a pile of stock, delivery board with printed sheets
  raster('ok', 1200, 548, 1346, 590, seg(1204, 572, 1342, 580, 8))
  for (let r = rowOf(530); r <= rowOf(562); r++) for (let c = colOf(1214); c <= colOf(1330); c++) putN('pp', c, r, r === rowOf(530) ? '▄' : '▆')
  raster('ok', 1200, 630, 1346, 660, seg(1204, 650, 1342, 656, 8))
  for (let c = colOf(1214); c <= colOf(1330); c++) putN('pp', c, rowOf(634), '▄')
  // ink can and knife on the feed shelf corner
  putN('ink', colOf(1222), rowOf(515), '▆'); putN('vm', colOf(1230), rowOf(515), '▆')
}

function buildPressParts() {
  // flywheel rim (static rings) behind the frame
  const fwr = box('.fwr')
  ring(fwr, FX, FY + 3, FR, 13, '█', 'fill:var(--ir)');ring(fwr, FX, FY + 3, FR - 9, 10, '█', 'fill:var(--ir)')
  ring(fwr, FX, FY + 3, FR - 7, 7, '■', 'fill:var(--irh)')
  ring(fwr, FX, FY + 2, FR - 13, 5, '·', 'fill:var(--br)')
  add('.fwr{dominant-baseline:middle}')
  // spokes + hub turn with the press
  const fw = box('.fw')
  for (let i = 0; i < 6; i++) rodAt(fw, FX, FY, (i * Math.PI) / 3 + 0.2, FR - 14, 15, '━', 'fill:var(--ir)')
  for (let i = 0; i < 6; i++) rodAt(fw, FX, FY, (i * Math.PI) / 3 + 0.2, FR - 18, 5, '─', 'fill:var(--irh)')
  fw.at(FX - 11, FY + 10, '◉', 'font-size:30px;fill:var(--irh)');fw.at(FX + 22, FY + 38, '●', 'font-size:12px;fill:var(--br)')
  add(`.fw{transform-origin:${FX}px ${FY}px;animation:fw ${CY / 10}s ease-in-out infinite}@keyframes fw{0%{rotate:0deg}34%{rotate:360deg}100%{rotate:360deg}}`)
  // ink disc: static film rings, a turning group of streaks and glints
  const dk = box('.dkr')
  ring(dk, DX, DY, DR, 8, '■', 'fill:var(--irh)')
  for (let i = 0; i < 5; i++) ring(dk, DX, DY, DR - 8 - i * 9, 11, i % 2 ? '▒' : '▓', `fill:var(--${i % 2 ? 'vm2' : 'vm'})`)
  add('.dkr{dominant-baseline:middle}')
  const ds = box('.dk')
  for (let i = 0; i < 3; i++) {
    const th = (i * Math.PI * 2) / 3 + 0.4
    rodAt(ds, DX + Math.cos(th) * 10, DY + Math.sin(th) * 10, th, DR - 22, 9, '━ ─━━', 'fill:var(--pp);opacity:.28')
  }
  ds.at(DX + 22, DY - 18, '✦', 'font-size:10px;fill:var(--pp);opacity:.8')
  ds.at(DX - 34, DY + 20, '·', 'font-size:16px;fill:var(--pp);opacity:.7')
  ds.at(DX - 7, DY + 5, '●', 'font-size:16px;fill:var(--ir)')
  add(`.dk{transform-origin:${DX}px ${DY}px;animation:dk 26s linear infinite}@keyframes dk{to{rotate:360deg}}`)
  return `<g class="fwr">${fwr.html()}</g><g class="fw">${fw.html()}</g><g class="dkr">${dk.html()}</g><g class="dk">${ds.html()}</g>`
}

// the platen swings shut on the hinge; the rollers run down the forme
function buildPlaten() {
  const b = box('.pl')
  vbar(b, HX - 4, 384, 652, 26, '█', 'fill:var(--ir)')
  vbar(b, HX - 14, 404, 632, 4, '▀', 'fill:var(--irh)')
  vbar(b, HX + 10, 388, 640, 3, '█', 'fill:var(--irh)')
  vbar(b, HX + 15, 398, 618, 8, '█', 'fill:var(--pp)')
  b.at(HX + 12, 410, '▬', 'font-size:7px;fill:var(--ink);opacity:.5')
  b.at(HX + 9, 420, '▪', 'font-size:9px;fill:var(--br)')
  b.at(HX + 9, 600, '▪', 'font-size:9px;fill:var(--br)')
  add(`.pl{transform-origin:${HX}px ${HY}px;rotate:-24deg;animation:pl ${CY / 10}s ease-in-out infinite}@keyframes pl{0%,15%{rotate:-24deg}20%,23%{rotate:0deg}30%,100%{rotate:-24deg}}`)
  const ro = box('.ro')
  for (const [x, y] of [[1384, 334], [1386, 360]]) {
    ro.at(x - 10, y + 8, '●', 'font-size:28px;fill:var(--ink)')
    ro.at(x - 10, y + 8, '◯', 'font-size:28px;fill:var(--vm)')
    ro.at(x - 2, y - 2, '·', 'font-size:14px;fill:var(--pp);animation:gl 2.6s ease-in-out infinite alternate')
  }
  add(`.ro>text{animation:none}.ro{animation:ro ${CY / 10}s ease-in-out infinite}@keyframes ro{0%,2%{translate:0 0}9%{translate:0 236px}15%,100%{translate:0 0}}`)
  add('@keyframes gl{from{opacity:.15}to{opacity:.9}}')
  return `<g class="pl">${b.html()}</g><g class="ro">${ro.html()}</g>`
}

function buildBench() {
  const c0 = colOf(1128)
  for (let c = c0; c < COLS; c++) {
    putN('bkh', c, 58, '▄')
    putN('bkh', c, 59, '█'); putN('bkh', c, 60, '█')
    putN('bk', c, 61, '▀')
    for (let r = 62; r < ROWS; r++) putN('bk', c, r, '█')
  }
  putN('bkh', c0, 61, '▐')
  for (let r = 61; r < ROWS; r++) putN('bkd', c0, r, '▌')
  for (const [a, e] of [[c0 + 4, c0 + 24], [c0 + 28, c0 + 48]]) {
    for (let c = a; c <= e; c++) { putN('bkd', c, 62, '▔'); putN('bkd', c, 64, '▁') }
    putN('bbr', Math.round((a + e) / 2), 63, '◡')
  }
  // sorts and a vermilion ink tin on the bench top
  putN('bty', c0 + 50, 59, '▪'); putN('bty', c0 + 52, 60, '▫'); putN('bty', c0 + 3, 60, '▪')
  putN('bink', c0 + 44, 57, '▄'); putN('bvm', c0 + 44, 58, '▆'); putN('bink', c0 + 45, 57, '▄'); putN('bvm', c0 + 45, 58, '▆')
}

// composing stick: steel channel, knee at the left, clamp at the right;
// a line of type sets itself in it, letter by letter
const STICK = 'FRESH INK TODAY'
const STX = 1188, STY = 836, SFS = 18
function buildStick() {
  const b = box('.cs')
  const adv = SFS * 0.602
  b.at(STX - 16, STY + 15, '▀'.repeat(26), 'fill:var(--st)')
  b.at(STX - 16, STY - 21, '▁'.repeat(39), 'font-size:12px;font-weight:400;fill:var(--st);opacity:.7')
  b.at(STX - 22, STY + 9, '█', 'fill:var(--st)')
  b.at(STX - 16 + 26 * adv, STY + 12, '◖', 'fill:var(--br)')
  b.at(STX + 15 * adv + 4, STY + 2, '▏', 'fill:var(--st)')
  add(`.cs{font-size:${SFS}px;font-weight:700}`)
  // letters: two random sorts flick past, then the right letter lands
  const rnd = 'ABCDEGHKMNPRSTVWXYZ#&§¶%?'
  const sl = box('.sl')
  let k = 0
  STICK.split('').forEach((ch, i) => {
    if (ch === ' ') return
    const t0 = 5 + i * 6.2 // in 1/10 s
    const x = STX + i * adv
    const win = (a, e) => {
      const name = `s${k++}`
      add(`@keyframes ${name}{0%{opacity:0}${f1((a / CY) * 100)}%{opacity:1}${f1((e / CY) * 100)}%{opacity:0}}`)
      return `animation:${name} ${CY / 10}s steps(1,end) infinite`
    }
    sl.at(x, STY, rnd[Math.floor(hash(i, 1, 90) * rnd.length)], win(t0, t0 + 2.4) + ';fill:var(--vm)')
    sl.at(x, STY, ch, win(t0 + 2.4, CY - 3))
  })
  add(`.sl{font-size:${SFS}px;font-weight:700;fill:var(--ty)}.sl>text{opacity:0}`)
  return `<g class="cs">${b.html()}</g><g class="sl">${sl.html()}</g>`
}

// brass work lamp over the press
function buildLamp() {
  const b = box('.lp')
  vbar(b, 1300, -4, 140, 2.2, '█', 'fill:var(--ln)')
  b.at(1300 - 1 * 10.84, 146, '▄▄', 'fill:var(--br)')
  b.at(1300 - 2 * 10.84, 160, '▟██▙', 'fill:var(--br)')
  b.at(1300 - 3 * 10.84, 172, '▟████▙', 'fill:var(--br)')
  b.at(1300 - 1.5 * 10.84, 180, '◡◡◡', 'fill:var(--lb)')
  add('.lp{font-size:18px}')
  return `<g class="lp">${b.html()}</g>`
}

// extra roles: far copies of near colors, bench parts, lamp
Object.assign(LIGHT, {
  fokh: '#c9a174', fbr: '#9c7a45', fvm: '#b45a42', fts: '#7d6a55', bkd: '#5a3b20', bbr: '#a7741d', bty: '#3a3633',
  bink: '#15110e', bvm: '#d1432a', lb: '#d8c8a0', lg: 'none', hz: '#efe6d2', hzo: '.42', win: '#f9fbf6', wtb: '#8a6442', wtl: '#d5ad7c', duo: '.95',
})
Object.assign(DARK, {
  fokh: '#7a5834', fbr: '#7a6030', fvm: '#6a2a1a', fts: '#3a3128', bkd: '#2a1a0d', bbr: '#e6b04c', bty: '#c9c0ad',
  bink: '#070605', bvm: '#ff5f3c', lb: '#fff3cc', lg: 'drop-shadow(0 0 5px #ffd27a) drop-shadow(0 0 14px #ffb54a)', hz: '#1d1611', hzo: '.28', win: '#3a5b8c', wtb: '#2a1c11', wtl: '#8a6640', duo: '1',
})

// ------------------------------------------------------------------ ghost poster
function buildPoster() {
  const b = box('.gh')
  b.raw('<rect/>', 'x:640px;y:194px;width:320px;height:330px;fill:var(--pp);opacity:.32')
  const lines = [
    ['❦   ❦   ❦', 16, 228, ''], ['GRAND', 46, 282, 'font-weight:700'], ['EXHIBITION', 30, 318, ''],
    ['━━━━━━━━━━━━━━━━━━━━━━', 11, 336, ''], ['OF MOVABLE TYPE', 22, 366, 'font-weight:700'],
    ['SPECIMENS · ORNAMENTS · RULES', 10.5, 390, ''], ['❧', 46, 446, ''],
    ['THIS EVENING AT SEVEN', 15, 478, ''], ['ADMISSION ONE PENNY', 11, 502, ''],
  ]
  lines.forEach(([s, fs, y, d], i) => {
    const worn = s.split('').map((ch, k) => (hash(k, i, 95) < 0.14 ? ' ' : ch)).join('')
    b.at(800 - s.length * fs * 0.301, y, worn, `font-size:${fs}px${d ? ';' + d : ''}`)
  })
  add('.gh{fill:var(--gh);opacity:var(--gho)}')
  return `<g class="gh">${b.html()}</g>`
}

// ------------------------------------------------------------------ drying line
const LA = [30, 70], LB = [1570, 56], SAG = 56
const lineY = x => {
  const t = (x - LA[0]) / (LB[0] - LA[0])
  return LA[1] + (LB[1] - LA[1]) * t + SAG * 4 * t * (1 - t)
}
function buildLine() {
  const b = box('.dl')
  const n = 10, fs = 12
  for (let i = 0; i < n; i++) {
    const x0 = LA[0] + ((LB[0] - LA[0]) * i) / n, x1 = LA[0] + ((LB[0] - LA[0]) * (i + 1)) / n
    const y0 = lineY(x0), y1 = lineY(x1)
    rodAt(b, x0, y0, Math.atan2(y1 - y0, x1 - x0), Math.hypot(x1 - x0, y1 - y0) + 4, fs, '─')
  }
  b.at(LA[0] - 5, LA[1] + 5, '●', 'font-size:12px;fill:var(--br)')
  b.at(LB[0] - 5, LB[1] + 5, '●', 'font-size:12px;fill:var(--br)')
  add('.dl{fill:var(--ln)}')
  return `<g class="dl">${b.html()}</g>`
}

const ORN = ['❦', '✦', '❧', '❖', '✢', '☙']
// one broadside: paper, pegs, headline, rules, ornament, body lines
function sheetBody(b, cx, top, w, h, words, k, opts = {}) {
  const x0 = cx - w / 2
  b.raw('<rect/>', `x:${f1(x0)}px;y:${f1(top)}px;width:${w}px;height:${h}px;fill:url(#k-ppr)`)
  const pfs = 10, padv = pfs * 0.602
  b.at(x0 + 5, top + 6, '▮' + ' '.repeat(Math.max(1, Math.round((w - 16 - padv) / padv))) + '▮', `font-size:${pfs}px;fill:var(--ok)`)
  const kids = []
  const T = (x, y, s, d) => kids.push([x, y, s, d])
  let y = top + 14
  const orn = ORN[k % ORN.length]
  T(cx - 6, y + 4, `${orn} ${orn}`.slice(0, k % 2 ? 1 : 3), `font-size:8px;fill:var(--vm)`)
  y += 8
  if (!opts.skipHead)
    words.forEach((wd, i) => {
      const fs = Math.min(14, (w - 10) / (wd.length * 0.602))
      y += fs * 0.95
      T(cx - wd.length * fs * 0.301, y, wd, `font-size:${f1(fs)}px;font-weight:700;fill:var(--${i === 1 && k % 3 === 0 ? 'vm' : 'ink'})`)
    })
  else y += opts.skipHead
  y += 6
  const rn = Math.round((w - 12) / (6 * 0.602))
  T(x0 + 6, y, '━'.repeat(rn), 'font-size:6px;fill:var(--vm)')
  const bfs = 5, bad = bfs * 0.602
  for (let i = 0; y + 8 < top + h - 14 && i < 4; i++) {
    y += 7
    let s = ''
    const n = Math.round((w - 14) / bad)
    for (let j = 0; j < n; j++) s += hash(j, i + k * 7, 97) < 0.16 ? ' ' : '▬'
    T(x0 + 7, y, s, `font-size:${bfs}px;fill:var(--ink);opacity:.45`)
  }
  T(cx - 7, top + h - 6, ORN[(k + 2) % ORN.length], 'font-size:11px;fill:var(--ink);opacity:.75')
  return kids
}
const SHEETS = [
  [92, 64, 92, ['GRAND', 'FAIR']], [196, 72, 106, ['LOST', 'KITE']], [300, 60, 86, ['TEA', 'DANCE']],
  [412, 78, 112, ['AUCTION']], [528, 66, 96, ['BRASS', 'BAND']], [642, 74, 104, ['REWARD']],
  [760, 62, 90, ['MOON', 'BALL']], [872, 76, 110, ['NOTICE']], [982, 64, 94, ['FERRY', 'TIMES']],
  [1190, 70, 100, ['LANTERN', 'SHOW']], [1404, 74, 108, ['CIRCUS']], [1516, 62, 90, ['FINE', 'PAPER']],
]
function buildSheets() {
  let out = ''
  SHEETS.forEach(([cx, w, h, words], k) => {
    const cls = `sh${k}`
    const b = box(`.${cls}>g`)
    const top = lineY(cx) - 4
    const kids = sheetBody(b, cx, top, w, h, words, k)
    const rev = k % 3 === 1
    const inner = box(`.${cls}>g>g`)
    kids.forEach(([x, y, s, d]) => inner.at(x, y, s, d))
    b.raw(`<g>${inner.html()}</g>`)
    if (rev) add(`.${cls}>g>g{transform-origin:${cx}px 0;scale:-1 1;opacity:.42}`)
    const dist = Math.hypot(cx - 1300, top + h / 2 - 175)
    const dim = clamp(dist / 1500, 0.04, 0.5)
    // the sway is on the outer group, the dimming on the still one inside it
    add(`.${cls}>g{opacity:calc(1 - var(--sd)*${dim.toFixed(2)})}.${cls}{transform-origin:${cx}px ${f1(top)}px;animation:sw ${f1(3.4 + hash(k, 1, 98) * 2)}s ease-in-out -${f1(hash(k, 2, 98) * 5)}s infinite alternate}`)
    out += `<g class="${cls}"><g>${b.html()}</g></g>`
  })
  add('@keyframes sw{from{rotate:-2.4deg}to{rotate:2.4deg}}')
  return out
}

// the big event: a fresh sheet leaves the press and is pegged onto the line,
// its headline resolving from random sorts to words
const EX = 1090, EW = 76, EH = 108
function buildEvent() {
  const top = lineY(EX) - 4
  const b = box('.evs')
  const kids = sheetBody(b, EX, top, EW, EH, [], 1, { skipHead: 26 })
  kids.forEach(([x, y, s, d]) => b.at(x, y, s, d))
  const head = 'FRESH INK', fs = 11.5, adv = fs * 0.602
  const hx = EX - head.length * adv / 2, hy = top + 22 + fs
  const rnd = 'ABCDEGHKMNPRSTVWXYZ#&§¶%?'
  let k = 0
  const win = (a, e) => {
    const name = `e${k++}`
    add(`@keyframes ${name}{0%{opacity:0}${f1((a / CY) * 100)}%{opacity:1}${f1((e / CY) * 100)}%{opacity:0}}`)
    return `animation:${name} ${CY / 10}s steps(1,end) infinite`
  }
  head.split('').forEach((ch, i) => {
    if (ch === ' ') return
    const t0 = 58 + i * 1.6
    const x = hx + i * adv
    b.at(x, hy, rnd[Math.floor(hash(i, 3, 91) * rnd.length)], win(t0, t0 + 2.2) + ';fill:var(--vm)')
    b.at(x, hy, ch, win(t0 + 2.2, 118))
  })
  b.at(EX - 5 * 7 * 0.301, hy + 10, 'TODAY', win(74, 118) + ';font-size:7px;fill:var(--vm)')
  add(`.evs>text{font-size:${fs}px;fill:var(--ink)}.evs>:nth-child(n+10){font-weight:700}`)
  const dx = 1272 - EX, dy = 600 - top
  add(`.evs{transform-origin:${EX}px ${f1(top)}px;animation:sw 3.9s ease-in-out infinite alternate}`)
  add(`.ev{transform-origin:${EX}px ${f1(top)}px;animation:ev ${CY / 10}s ease-in-out infinite}` +
    `@keyframes ev{0%,30%{opacity:0;translate:${dx}px ${f1(dy)}px;scale:.45}` +
    `31%{opacity:1;translate:${dx}px ${f1(dy)}px;scale:.45}` +
    `38%{translate:${f1(dx * 0.5)}px ${f1(dy * 0.18)}px;scale:.85}` +
    `44%{translate:0 0;scale:1}46%{translate:0 -7px}48%,95%{translate:0 0;opacity:1;scale:1}98%,100%{opacity:0;translate:0 0;scale:1}}`)
  return `<g class="ev"><g class="evs">${b.html()}</g></g>`
}

// ------------------------------------------------------------------ light
function hull(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lo = [], up = []
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p) }
  for (const p of pts.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p) }
  return lo.slice(0, -1).concat(up.slice(0, -1))
}
const inPoly = (x, y, P) => {
  let ins = false
  for (let i = 0, j = P.length - 1; i < P.length; j = i++)
    if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) ins = !ins
  return ins
}
const pts = P => P.map(p => `${f1(Math.max(392, p[0]))},${f1(p[1])}`).join(' ')
// sun through the skylight: down, toward the viewer and to the right, so
// the shaft lands on the floor in front and on the composing bench
const LDX = 0.2, LDZ = -0.28
function beamShape(k = 1) {
  const sky = [], flr = []
  const zc = (SKZ0 + SKZ1) / 2, zh = ((SKZ1 - SKZ0) / 2) * k
  for (const X of [-SKX * k, SKX * k]) for (const z of [zc - zh, zc + zh]) {
    sky.push([sx(X, z), sy(YC, z)])
    const t = YC - YF
    flr.push([sx(X + LDX * t, z + LDZ * t), sy(YF, z + LDZ * t)])
  }
  return { beam: hull(sky.concat(flr)), patch: hull(flr) }
}
function buildLight() {
  // soft-edged shaft: stacked translucent bands, widest faintest
  let o = '<g class="bm">'
  const ks = [1.22, 1.06, 0.9, 0.72, 0.52]
  ks.forEach(k => { o += `<polygon points="${pts(beamShape(k).beam)}"/>` })
  ks.slice(0, 4).forEach(k => { o += `<polygon points="${pts(beamShape(k).patch)}"/>` })
  o += '</g>'
  add('.bm{opacity:var(--bmo);animation:bmb 9s ease-in-out infinite alternate}.bm>polygon{fill:url(#k-bmg);opacity:.3}.bm>:nth-child(n+6){fill:var(--bm);opacity:.26}')
  add('@keyframes bmb{from{opacity:var(--bmo)}to{opacity:calc(var(--bmo)*.8)}}')
  const { beam } = beamShape(0.9)
  // dust motes drifting in the beam
  const b = box('.du')
  let n = 0
  for (let i = 0; n < 46 && i < 900; i++) {
    const x = 392 + hash(i, 1, 120) * 1100, y = 30 + hash(i, 2, 120) * 800
    if (!inPoly(x, y, beam) || (x > 1270 && y > 300 && y < 820)) continue
    n++
    const fs = n % 2 ? 11 : 15
    b.raw('<circle/>', `cx:${f1(Math.round(x) + fs * 0.301)}px;cy:${f1(Math.round(y) - fs * 0.36)}px;r:${(fs * (hash(i, 3, 120) < 0.6 ? 0.145 : 0.068)).toFixed(2)}px`)
  }
  add('.du>:nth-child(3n){animation-duration:15s,4.1s;animation-delay:-5s,-2s}.du>:nth-child(3n+1){animation-duration:10s,2.7s;animation-delay:-2s,-1s}.du>:nth-child(5n){animation-delay:-11s,-3s}.du>:nth-child(7n){animation-direction:alternate-reverse}')
  add('.du{fill:var(--dust);opacity:var(--duo)}.du>circle{animation-duration:12s,3.4s;animation-name:dd,dt;animation-timing-function:ease-in-out;animation-iteration-count:infinite;animation-direction:alternate}')
  add('@keyframes dd{from{translate:-26px 22px}to{translate:28px -34px}}@keyframes dt{from{opacity:.15}to{opacity:1}}')
  o += `<g class="du">${b.html()}</g>`
  // lamp: halo and cone, dark mode only
  o += '<g class="lw"><rect/><polygon points="1268,182 1332,182 1540,860 1130,860"/><rect/></g>'
  add('.lw{opacity:var(--lmp)}.lw>rect{x:0;y:0;width:1600px;height:900px;fill:url(#k-lmg)}.lw>polygon{fill:url(#k-cone)}.lw>:nth-child(3){x:940px;y:600px;width:660px;height:300px;fill:url(#k-pool)}')
  // glints on the press, dark mode
  const gb = box('.gt')
  ;[[1392, 470], [1372, 540], [1500, 572], [1446, 230], [1302, 494], [1476, 612]].forEach(([x, y], i) =>
    gb.at(x, y, '✦', `animation-delay:-${f1(hash(i, 1, 130) * 4)}s;animation-duration:${f1(2.4 + hash(i, 2, 130) * 2)}s`))
  add('.gt{font-size:9px;fill:#fff2c8}.gt{opacity:var(--mo)}.gt>text{opacity:0;animation:tw 3s ease-in-out infinite}@keyframes tw{0%,100%{opacity:0}50%{opacity:1}}')
  o += `<g class="gt">${gb.html()}</g>`
  return o
}

function gradients() {
  const g = []
  const stops = (id, list) => list.forEach(([c, op], i) => add(`#${id}>:nth-child(${i + 1}){stop-color:${c};stop-opacity:${op}}`))
  g.push('<linearGradient id="k-ppr" x2="0" y2="1"><stop/><stop offset="1"/></linearGradient>')
  add('#k-ppr>:nth-child(1){stop-color:var(--pt)}#k-ppr>:nth-child(2){stop-color:var(--pb)}')
  g.push('<linearGradient id="k-bmg" x2="0" y2="1"><stop/><stop offset=".55"/><stop offset="1"/></linearGradient>')
  add('#k-bmg>:nth-child(1){stop-color:var(--bm);stop-opacity:1}#k-bmg>:nth-child(2){stop-color:var(--bm);stop-opacity:.6}#k-bmg>:nth-child(3){stop-color:var(--bm);stop-opacity:.45}')
  g.push('<radialGradient id="k-shd" gradientUnits="userSpaceOnUse" cx="760" cy="300" r="1100"><stop/><stop offset=".5"/><stop offset="1"/></radialGradient>')
  stops('k-shd', [['#3d2812', 0], ['#3d2812', 0.03], ['#3d2812', 0.3]])
  g.push('<radialGradient id="k-shn" gradientUnits="userSpaceOnUse" cx="1320" cy="560" r="1200"><stop/><stop offset=".22"/><stop offset=".45"/><stop offset=".7"/><stop offset="1"/></radialGradient>')
  stops('k-shn', [['#050302', 0], ['#050302', 0.05], ['#050302', 0.42], ['#050302', 0.64], ['#050302', 0.76]])
  g.push('<radialGradient id="k-lmg" gradientUnits="userSpaceOnUse" cx="1300" cy="200" r="520"><stop/><stop offset=".4"/><stop offset="1"/></radialGradient>')
  stops('k-lmg', [['#ffc977', 0.3], ['#ffb04a', 0.1], ['#ffb04a', 0]])
  g.push('<radialGradient id="k-pool" cx=".56" cy=".72" r=".55"><stop/><stop offset=".5"/><stop offset="1"/></radialGradient>')
  stops('k-pool', [['#ffbe6a', 0.34], ['#ffa848', 0.14], ['#ffa848', 0]])
  g.push('<linearGradient id="k-cone" x2="0" y2="1"><stop/><stop offset="1"/></linearGradient>')
  stops('k-cone', [['#ffd890', 0.26], ['#ffc870', 0.05]])
  g.push('<radialGradient id="k-hz" cx=".5" cy=".45" r=".36"><stop/><stop offset=".65"/><stop offset="1"/></radialGradient>')
  add('#k-hz>:nth-child(1){stop-color:var(--hz);stop-opacity:var(--hzo)}#k-hz>:nth-child(2){stop-color:var(--hz);stop-opacity:calc(var(--hzo)*.45)}#k-hz>:nth-child(3){stop-color:var(--hz);stop-opacity:0}')
  g.push('<linearGradient id="k-swl" x2="1"><stop/><stop offset="1"/></linearGradient><linearGradient id="k-swr" x2="1"><stop/><stop offset="1"/></linearGradient><linearGradient id="k-flg" x2="0" y2="1"><stop/><stop offset="1"/></linearGradient>')
  add('#k-swl>:nth-child(1),#k-swr>:nth-child(2){stop-color:var(--sw1)}#k-swl>:nth-child(2),#k-swr>:nth-child(1){stop-color:var(--sw0)}#k-flg>:nth-child(1){stop-color:var(--fl0)}#k-flg>:nth-child(2){stop-color:var(--fl1)}')
  return g.join('')
}

function planes() {
  const P = a => a.map(p => `${f1(p[0])},${f1(p[1])}`).join(' ')
  const ceil = [[sx(-RX, (F * YC) / VY), 0], [sx(RX, (F * YC) / VY), 0], [BW1, BWT], [BW0, BWT]]
  const zl = (F * RX) / VX
  const lw = [[0, -10], [ceil[0][0], 0], [BW0, BWT], [BW0, BWB], [sx(-RX, (F * -YF) / (H - VY)), H], [0, H]]
  const rw = lw.map(([x, y]) => [W - x, y])
  const fl = [[BW0, BWB], [BW1, BWB], [rw[4][0], H], [lw[4][0], H]]
  add('.pn>:nth-child(1){fill:var(--cei)}.pn>:nth-child(2){fill:var(--bkw)}.pn>:nth-child(3){fill:url(#k-swl)}.pn>:nth-child(4){fill:url(#k-swr)}.pn>:nth-child(5){fill:url(#k-flg)}')
  return `<g class="pn"><polygon points="${P(ceil)}"/><polygon points="${P([[BW0, BWT], [BW1, BWT], [BW1, BWB], [BW0, BWB]])}"/><polygon points="${P(lw)}"/><polygon points="${P(rw)}"/><polygon points="${P(fl)}"/></g>`
}

// ------------------------------------------------------------------ build
export function letterpressSvg() {
  css = []
  defs = []
  ringN = 0
  caseWalls.length = 0
  for (const k of Object.keys(layers)) delete layers[k]
  cover = new Uint8Array(COLS * ROWS)

  // near first (they claim cells), then the room behind
  buildBench()
  buildCabinet()
  buildPressGrid()
  buildBack()
  buildRoom()

  const E = n => emitLayer(n)
  const far = ['cet', 'sk', 'skg', 'rf', 'bwt', 'swt', 'flt', 'fts', 'win', 'fo', 'fod', 'fokh', 'fp', 'fi', 'fvm'].map(E).join('')
  const structure = roomPaths()
  const pressParts = buildPressParts()
  const nearCab = ['cbk', 'cf', 'ok', 'okh', 'od'].map(E).join('') + caseWallsBox() + ['ts', 'ty'].map(E).join('')
  const nearPress = ['ir', 'irh', 'pp', 'ink', 'vm', 'br', 'lab'].map(E).join('')
  const bench = ['bk', 'bkh', 'bkd', 'bbr', 'bty', 'bink', 'bvm'].map(E).join('')
  const vars = o => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const grads = gradients()
  const body = [
    '<rect class="bg"/>',
    planes(),
    structure,
    far,
    buildWoodType(),
    '<rect class="hz"/>',
    pressParts.split('<g class="dkr">')[0],
    nearCab,
    nearPress,
    '<g class="dkr">' + pressParts.split('<g class="dkr">')[1],
    buildPlaten(),
    bench,
    buildStick(),
    buildLamp(),
    '<rect class="sh"/>',
    buildLight(),
    buildLine(),
    buildSheets(),
    buildEvent(),
  ].join('')
  add('.bg{x:0;y:0;width:1600px;height:900px;fill:var(--bg)}.hz{x:0;y:0;width:1600px;height:900px;fill:url(#k-hz)}.sh{x:0;y:0;width:1600px;height:900px;fill:var(--sh)}')
  add('.lp>:nth-child(5){filter:var(--lg)}')
  // keep what moves as finished layers (see Speed above)
  add(`.fw,.dk,.pl,.ro,.ev,.evs,${SHEETS.map((_, k) => `.sh${k}`).join()}{will-change:transform}`)
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}' +
    `[class^=l-]{font-size:${FS}px}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${head}${css.join('')}${reduce}</style><defs>${grads}${defs.join('')}</defs>${body}</svg>`
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/ ').replace(/\*\//g, ' /')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
