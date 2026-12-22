// four-elements.ts - four elemental realms around the frame, drawn in text
// glyphs, as one CSS-animated SVG. Dependency-free, deterministic:
// fourElementsSvg() returns the same string on every call.
//
// Built for the same host budget as forest.ts: the app drops a backdrop whose
// markup holds more than 2048 names by bracket nesting, and reads ( ) [ ] { }
// in text as nesting. So glyph rows are attribute-less <text> elements placed
// and colored by `parent>:nth-child(i)` rules, repeats are <use>, glows are
// CSS drop-shadow, and no bracket character reaches the markup.
//
// Composition (1600x900; chat column ~450-1150, sidebar 0-260):
//  - WATER, top-left: a superellipse of rolling wave rows, deep at the corner,
//    with outlined foam stripes, a foam rim, spray and three curling crests
//  - AIR, top-right: long wind ribbons on paths, turning open spirals and
//    scalloped cloud wisps
//  - EARTH, bottom-left: hand-stacked stone pillars on strata, moss on top,
//    rock chunks hovering above them
//  - FIRE, bottom-right: S-curved tongues in quadrant blocks filled with a
//    radial heat gradient, carets sparking at the tips, embers rising on the wind
//  - a thin elliptical ring of all four glyph families in the top band
//  - neighbours mingle: drips fall from the water onto the stones, smoke
//    puffs rise off the fire and turn into cloud, a faint seam joins strata
//    and fire along the floor, water and wind meet the ring's ends
// Light: painted scroll on warm paper. Dark: night, each element glowing.
//
// Speed: only `transform` and `opacity` move, always on a <g> around finished
// glyphs that carry their own glow, never inside a mask or a filtered group.
// Slides carry a rotation too small to see: without it the glyphs are redrawn
// at each new sub-pixel position. A scale or tilt does redraw its glyphs, so
// those run in steps under half a pixel, or are built from slides: the fire
// stretches row by row. Still parts are drawn first, as one picture.
// @ts-nocheck

const W = 1600
const H = 900
const FS = 16
const CW = FS * 0.602
const LH = 17
const BL = FS * 0.77
const COLS = Math.ceil(W / CW) + 1
const ROWS = Math.ceil(H / LH) + 1
const TAU = Math.PI * 2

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
const smooth = (t: number) => {
  const u = clamp(t, 0, 1)
  return u * u * (3 - 2 * u)
}
const pick = (s: string, h: number) => {
  const a = [...s]
  return a[Math.floor(h * a.length) % a.length]
}

// A slow scale or tilt redraws its text at every new value. Stepped keyframes
// redraw it only when it has moved a fraction of a pixel: the eased curve is
// cut in `n` parts of `m` steps each.
function bezier(x1: number, y1: number, x2: number, y2: number, x: number): number {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  let lo = 0
  let hi = 1
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2
    if (at(x1, x2, m) < x) lo = m
    else hi = m
  }
  return at(y1, y2, lo)
}
const inOut = (x: number) => bezier(0.42, 0, 0.58, 1, x)
const out = (x: number) => bezier(0, 0, 0.58, 1, x)
function stepped(name: string, n: number, m: number, ease: (x: number) => number, decl: (t: number) => string) {
  let s = ''
  for (let k = 0; k <= n; k++) s += `${f1((k / n) * 100)}%{transform:${decl(ease(k / n))};animation-timing-function:steps(${m},end)}`
  add(`@keyframes ${name}{${s}}`)
}

// ------------------------------------------------------------------ CSS sink
let css: string[] = []
let defs: string[] = []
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

// ------------------------------------------------------------------ char layers
// One layer = one color role on the shared grid; it emits one <text> per
// non-empty row, trimmed to its first and last glyph.
const layers: Record<string, string[]> = {}
const L = (name: string): string[] => (layers[name] ||= Array(COLS * ROWS).fill(' '))
function put(name: string, c: number, r: number, ch: string) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return
  L(name)[r * COLS + c] = ch
}
const cellX = (c: number) => (c + 0.5) * CW
const cellY = (r: number) => r * LH + LH * 0.5
// With `page` set a row is placed by x and y instead of a transform, so a page
// gradient can fill it straight, without a mask.
function emitLayer(name: string, decl: (r: number) => string = () => '', fill = `var(--${name})`, page = false, cls = name): string {
  const g = L(name)
  const b = box(`.l-${cls}`)
  for (let r = 0; r < ROWS; r++) {
    let a = -1
    let e = -1
    for (let c = 0; c < COLS; c++) {
      if (g[r * COLS + c] === ' ') continue
      if (a < 0) a = c
      e = c
    }
    if (a < 0) continue
    const row = g.slice(r * COLS + a, r * COLS + e + 1).join('')
    if (page) b.raw(`<g><text x="${f1(a * CW)}" y="${f1(r * LH + BL)}">${esc(row)}</text></g>`, decl(r))
    else b.at(a * CW, r * LH + BL, row, decl(r))
  }
  add(`.l-${cls}{fill:${fill}}`)
  return `<g class="l-${cls}">${b.html()}</g>`
}

// polyline path data, one decimal
const pathD = (pts: number[][]) => 'M' + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join('L')
const pathLen = (pts: number[][]) => {
  let n = 0
  for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  return n
}
// glyphs along a path: one <path> in defs, one text + textPath in the body
function onPath(id: string, pts: number[][], text: string): string {
  defs.push(`<path id="${id}" d="${pathD(pts)}"/>`)
  return `<g><text><textPath href="#${id}">${esc(text)}</textPath></text></g>`
}
// archimedean spiral from radius r0 to r1 over `turns`, starting at angle a0
function spiral(cx: number, cy: number, r0: number, r1: number, a0: number, turns: number, dir: number, ex = 0.85): number[][] {
  const n = Math.ceil(turns * 64)
  const pts: number[][] = []
  for (let i = 0; i <= n; i++) {
    const s = i / n
    const a = a0 + dir * s * turns * TAU
    const r = r0 + (r1 - r0) * Math.pow(s, ex)
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
  }
  return pts
}
// fill a path of length len with a repeating glyph cycle
function fillTo(len: number, fs: number, cycle: string, tail = ''): string {
  const n = Math.floor(len / (fs * 0.602)) - [...tail].length
  const a = [...cycle]
  let s = ''
  for (let i = 0; i < n; i++) s += a[i % a.length]
  return s + tail
}

// ------------------------------------------------------------------ palette
// h0..h4 fire, tip to base (in light already mixed with the paper behind it),
// gf whether the fire's glow copy shows, gr2 glow of the ring's lit arcs.
const LIGHT: Record<string, string> = {
  p0: '#f5eddc', p1: '#efe4cc', p2: '#e6d6b6',
  xw: '#7dbcb4', xwo: '.30', xa: '#a6c7e4', xao: '.38', xe: '#cfa868', xeo: '.30', xf: '#ee9a66', xfo: '.30',
  w0: '#2b7883', w1: '#4a9a9c', w2: '#86c0b8', w3: '#c4e0d6',
  wf: '#1f6570', wfs: '#f3ead6', wfw: '3px', gw: 'none',
  a1: '#7fa8cc', a2: '#4f81b2', a3: '#8db4d6', ac: '#fbf8f0', acs: '#6f95bb', ga: 'none',
  el: '#c39350', el2: '#a37637', ed: '#6f5233', ed2: '#55402a', em: '#6c8b37', ge: 'none', gm: 'none',
  f2: '#e2602a', h0: '#a23728', h1: '#cc422b', h2: '#e36935', h3: '#ee9b40', h4: '#f4c966', fe: '#d64a24', gf: 'none', gc: 'none',
  sm: '#e9e3d6', sms: '#9aa6b2',
  rw: '#2a8188', ra: '#4f81b2', rf: '#d0442a', re: '#a6762f', rd: '#b9a98a', gr: 'none', gr2: 'none',
  seam: '.42', calm: '1',
}
const DARK: Record<string, string> = {
  p0: '#0b1019', p1: '#0e1521', p2: '#121b2a',
  xw: '#1b7d86', xwo: '.26', xa: '#3c6fa6', xao: '.26', xe: '#7a5a24', xeo: '.24', xf: '#c2401c', xfo: '.30',
  w0: '#0e4a57', w1: '#17808a', w2: '#2fbdb6', w3: '#76e2d6',
  wf: '#b6fff3', wfs: '#0b1019', wfw: '3px', gw: 'drop-shadow(0 0 3px #2fe3d2) drop-shadow(0 0 10px #2fe3d266)',
  a1: '#4f7fb2', a2: '#8cc4f6', a3: '#6c9fd4', ac: '#1a2a40', acs: '#86bdf0', ga: 'drop-shadow(0 0 4px #7fbfff99)',
  el: '#c99a52', el2: '#946c36', ed: '#5c4529', ed2: '#3d2e1d', em: '#97de5c', ge: 'drop-shadow(0 0 1px #ffd07a99) drop-shadow(0 0 10px #e0a24a77)', gm: 'drop-shadow(0 0 4px #8fe05a)',
  f2: '#ff762c', h0: '#a8221a', h1: '#ff4428', h2: '#ff762c', h3: '#ffad42', h4: '#ffe7a0', fe: '#ffb14a', gf: 'inline', gc: 'drop-shadow(0 0 6px #ffc350)',
  sm: '#202c3c', sms: '#6d7f96',
  rw: '#3fd2c8', ra: '#8cc4f6', rf: '#ff6a3c', re: '#e0aa58', rd: '#4a5a72', gr: 'drop-shadow(0 0 4px #ffffff55)', gr2: 'drop-shadow(0 0 4px #ffffff22)',
  seam: '.55', calm: '.9',
}

// ------------------------------------------------------------------ backdrop
function buildBackdrop(): string {
  defs.push('<linearGradient id="bg-grad" x2="0" y2="1"><stop/><stop offset=".55"/><stop offset="1"/></linearGradient>')
  add('#bg-grad>:nth-child(1){stop-color:var(--p0)}#bg-grad>:nth-child(2){stop-color:var(--p1)}#bg-grad>:nth-child(3){stop-color:var(--p2)}')
  add('.bg{x:0;y:0;width:1600px;height:900px;fill:url(#bg-grad)}')
  // one soft colored wash per corner
  const wash = [
    ['wash-w', 'xw', 60, 40, 640, 430],
    ['wash-a', 'xa', 1560, 40, 640, 450],
    ['wash-e', 'xe', 80, 900, 620, 460],
    ['wash-f', 'xf', 1560, 900, 620, 470],
  ]
  let out = '<rect class="bg"/><g class="wash">'
  wash.forEach(([id, v, cx, cy, rx, ry], i) => {
    defs.push(`<radialGradient id="${id}"><stop/><stop offset="1"/></radialGradient>`)
    add(`#${id}>:nth-child(1){stop-color:var(--${v});stop-opacity:var(--${v}o)}#${id}>:nth-child(2){stop-color:var(--${v});stop-opacity:0}`)
    add(`.wash>:nth-child(${i + 1}){cx:${cx}px;cy:${cy}px;rx:${rx}px;ry:${ry}px;fill:url(#${id})}`)
    out += '<ellipse/>'
  })
  return out + '</g>'
}

// ------------------------------------------------------------------ WATER
// three swells from the top-left corner, each bounded by a superellipse crest
// line (u = x/WA, v = y/WB) with bumps where its crest rears up and curls
const WA = 660
const WB = 430
const WP = 1.12
type Crest = { t: number; a: number; w: number; r: number; turns: number }
const SWELLS: { lvl: number; crests: Crest[] }[] = [
  { lvl: 1, crests: [{ t: 0.4, a: 0.08, w: 0.07, r: 22, turns: 1.25 }, { t: 0.76, a: 0.15, w: 0.09, r: 44, turns: 1.05 }, { t: 1.12, a: 0.13, w: 0.08, r: 40, turns: 1.05 }] },
  { lvl: 0.72, crests: [{ t: 0.55, a: 0.12, w: 0.08, r: 28, turns: 1.05 }, { t: 0.96, a: 0.14, w: 0.09, r: 32, turns: 1.05 }] },
  { lvl: 0.46, crests: [{ t: 0.74, a: 0.12, w: 0.1, r: 22, turns: 1.05 }] },
]
const unitR = (th: number) => 1 / Math.pow(Math.abs(Math.cos(th)) ** WP + Math.abs(Math.sin(th)) ** WP, 1 / WP)
const bumps = (cs: Crest[], th: number) => cs.reduce((s, k) => s + k.a * Math.exp(-(((th - k.t) / k.w) ** 2)), 0)
const swellEdge = (k: number, th: number) => SWELLS[k].lvl * (1 + bumps(SWELLS[k].crests, th)) + 0.025 * (vnoise(th * 12, k, 11) - 0.5)
const swellPt = (k: number, th: number) => {
  const r = swellEdge(k, th) * unitR(th)
  return [WA * r * Math.cos(th), WB * r * Math.sin(th)]
}

function buildWater(): { body: string; foam: string; lines: string; curls: string; drips: string } {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = cellX(c)
      const y = cellY(r)
      const u = x / WA
      const v = y / WB
      const rho = Math.pow(u ** WP + v ** WP, 1 / WP)
      const th = Math.atan2(v, u)
      const h = hash(c, r, 1)
      const e0 = swellEdge(0, th)
      if (rho > e0) {
        // spray beyond the outer crests
        const b = bumps(SWELLS[0].crests, th)
        const d = (rho - e0) * 420
        if (b > 0.03 && d < 60 && h < 0.4 * (1 - d / 60) * Math.min(1, b * 8)) put('wf', c, r, pick('·˙°∘·˙', hash(c, r, 2)))
        continue
      }
      // which swell, and how far below its crest line (0 at the crest)
      let k = 0
      while (k < SWELLS.length - 1 && rho < swellEdge(k + 1, th)) k++
      const outer = swellEdge(k, th)
      const inner = k < SWELLS.length - 1 ? swellEdge(k + 1, th) : 0
      const t = (outer - rho) / Math.max(0.05, outer - inner)
      const tpx = (outer - rho) * 420
      if (tpx < 16) continue // clear lane under the foam line
      const band = (tpx + 6 * vnoise(c * 0.2, r * 0.5, 5)) % 34
      if (band < 8 || h > 0.55 + t * 0.6) continue
      put('wv', c, r, band < 19 ? '~' : '≈')
    }
  }
  const roll = (r: number) => `animation-delay:${f1(-r * 0.41)}s`
  defs.push('<radialGradient id="water-grad" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="820"><stop/><stop offset=".3"/><stop offset=".62"/><stop offset="1"/></radialGradient>')
  add('#water-grad>:nth-child(1){stop-color:var(--w0)}#water-grad>:nth-child(2){stop-color:var(--w1)}#water-grad>:nth-child(3){stop-color:var(--w2)}#water-grad>:nth-child(4){stop-color:var(--w3)}')
  const body = emitLayer('wv', roll, 'url(#water-grad)', true)
  add('.l-wv>g,.l-wf>g{animation:roll 6.5s ease-in-out infinite alternate}@keyframes roll{from{transform:translate(-6px,0) rotate(.001deg)}to{transform:translate(6px,0) rotate(.001deg)}}')
  const foam = emitLayer('wf', roll, 'var(--wf)', true)
  add('.l-wf,.wline,.curl{fill:var(--wf);stroke:var(--wfs);stroke-width:var(--wfw);paint-order:stroke}.l-wf>g>text,.wline>g>text,.curl>g>text{filter:var(--gw)}')

  // crest lines: scallops along each swell edge, from the top edge to the left edge
  const lb = box('.wline')
  const cb = box('.curl')
  SWELLS.forEach((sw, k) => {
    const pts: number[][] = []
    for (let i = 0; i <= 160; i++) pts.push(swellPt(k, (i / 160) * (Math.PI / 2)))
    const fs = k === 0 ? 15 : 13
    lb.raw(onPath(`crest-${k + 1}`, pts, fillTo(pathLen(pts), fs, '◠')), `font-size:${fs}px;animation-delay:${f1(-k * 1.9)}s`)
    // a curling hook at each crest tip, rolling over toward open water
    sw.crests.forEach((cr, j) => {
      const [tx, ty] = swellPt(k, cr.t)
      const [ax, ay] = swellPt(k, cr.t - 0.01)
      const [bx, by] = swellPt(k, cr.t + 0.01)
      let nx = by - ay // outward normal of a path running toward +theta
      let ny = -(bx - ax)
      const nl = Math.hypot(nx, ny)
      nx /= nl
      ny /= nl
      if (nx * tx + ny * ty < 0) {
        nx = -nx
        ny = -ny
      }
      const cx = tx + nx * cr.r
      const cy = ty + ny * cr.r
      const a0 = Math.atan2(ty - cy, tx - cx)
      const pts2 = spiral(cx, cy, cr.r, cr.r * 0.1, a0, cr.turns, 1, 0.75)
      const cfs = cr.r > 30 ? 15 : cr.r > 20 ? 13 : 11
      cb.raw(onPath(`curl-${k + 1}-${j + 1}`, pts2, fillTo(pathLen(pts2), cfs, '~', '·')), `font-size:${cfs}px;--nx:${f1(nx * cr.r * 0.055)}px;--ny:${f1(ny * cr.r * 0.055)}px;transform-origin:${f1(tx)}px ${f1(ty)}px;animation-delay:${f1(-(k * 3 + j) * 1.3)}s`)
    })
  })
  add('.wline>g{animation:swell 6.5s ease-in-out infinite alternate}@keyframes swell{from{transform:translate(-5px,-2px) rotate(.001deg)}to{transform:translate(5px,2px) rotate(.001deg)}}')
  // each hook tips over and pushes out from its crest, in steps under half a pixel
  add('.curl>g{animation:surge 5.2s linear infinite alternate}')
  stepped('surge', 8, 8, inOut, (t) => `rotate(${Math.round((t * 10 - 6) * 100) / 100}deg) translate(calc(${Math.round((2 * t - 1) * 100) / 100}*var(--nx)),calc(${Math.round((2 * t - 1) * 100) / 100}*var(--ny)))`)

  // drips from the water onto the stones: rotated rows sliding down
  const db = box('.drip')
  const drips = [
    [104, 300, 13],
    [242, 300, 12],
    [334, 270, 17],
  ]
  drips.forEach(([x, y, n], i) => {
    let s = ''
    for (let q = 0; q < n; q++) s += q % 3 === 0 ? '╎' : q % 3 === 1 ? '˙' : ' '
    db.raw(`<g><text>${s}·  ˙</text></g>`, `animation-delay:${f1(-i * 0.6)}s`)
    add(`.drip>:nth-child(${i + 1})>text{transform:translate(${x}px,${y}px) rotate(90deg)}`)
  })
  add(`.drip{font-size:13px;fill:var(--w2);fill-opacity:.8}.drip>g{animation:drip 1.4s linear infinite}@keyframes drip{from{transform:translate(0,0) rotate(.001deg)}to{transform:translate(0,${f1(3 * 13 * 0.602)}px) rotate(.001deg)}}`)

  return {
    body,
    foam,
    lines: `<g class="wline">${lb.html()}</g>`,
    curls: `<g class="curl">${cb.html()}</g>`,
    drips: `<g class="drip">${db.html()}</g>`,
  }
}

// ------------------------------------------------------------------ AIR
// wind ribbons sweep in from the right edge; free spirals turn among them;
// scalloped clouds drift. Everything is line work on paths, no fill grid.
function buildAir(): string {
  const wb = box('.wind')
  const ribbons: [number[][], string, number, number][] = [
    // to the ring, through the top band
    [bez([1630, 26], [1450, 70], [1260, 10], [1090, 52], 50).concat(bez([1090, 52], [1060, 60], [1040, 62], [1016, 54], 10).slice(1)), '~~~∿~~~~ ', 15, 1],
    [bez([1630, 96], [1540, 120], [1500, 70], [1420, 82], 30), '~~∿~~ ', 14, 0.9],
    [bez([1630, 178], [1500, 214], [1380, 140], [1270, 196], 40), '~~~∿~~ ', 15, 1],
    [bez([1420, 120], [1300, 150], [1210, 96], [1110, 132], 36), '~ ~~∿ ~ ', 13, 0.7],
    [bez([1630, 262], [1540, 300], [1420, 250], [1340, 300], 36), '~~∿~~~ ', 14, 0.9],
    [bez([1300, 236], [1220, 250], [1180, 216], [1150, 230], 20), '~ ~ · ', 12, 0.6],
    [bez([1630, 372], [1560, 404], [1470, 360], [1400, 410], 30), '~~∿~ ', 14, 0.8],
    // down toward the fire
    [bez([1630, 452], [1540, 480], [1480, 440], [1380, 476], 30), '~ ~∿ ~ ', 13, 0.7],
  ]
  ribbons.forEach(([pts, cyc, fs, o], i) => {
    wb.raw(onPath(`wind-${i + 1}`, pts, fillTo(pathLen(pts), fs, cyc, ' ·')), `font-size:${fs}px;opacity:${o};animation-delay:${f1(-i * 1.7)}s`)
  })
  add('.wind{fill:var(--a3)}.wind>g>text{filter:var(--ga)}.wind>g{animation:gust 8s ease-in-out infinite alternate}@keyframes gust{from{transform:translate(8px,2px) rotate(.001deg)}to{transform:translate(-10px,-3px) rotate(.001deg)}}')

  // spirals: open curls of wind turning on their own centers
  const sb = box('.whirl')
  const SP = [
    { x: 1400, y: 150, r: 70, t: 1.7, d: 50 },
    { x: 1240, y: 300, r: 42, t: 1.6, d: 38 },
    { x: 1520, y: 330, r: 36, t: 1.5, d: 30 },
    { x: 1112, y: 84, r: 20, t: 1.4, d: 26 },
  ]
  SP.forEach((s, i) => {
    const pts = spiral(s.x, s.y, s.r, s.r * 0.16, 0, s.t, -1)
    const fs = s.r > 60 ? 16 : s.r > 30 ? 14 : 12
    sb.raw(onPath(`whirl-${i + 1}`, pts, fillTo(pathLen(pts), fs, '~~∿~', '·')), `font-size:${fs}px;transform-origin:${s.x}px ${s.y}px;animation-duration:${s.d}s`)
  })
  add('.whirl{fill:var(--a2)}.whirl>g>text{filter:var(--ga)}.whirl>g{animation:turn 40s linear infinite}@keyframes turn{from{transform:rotate(0deg)}to{transform:rotate(-360deg)}}')

  // scalloped clouds: two shapes in defs, placed with <use>
  const cloud = (id: string, rows: string[]) => {
    const b = box(`#${id}`)
    rows.forEach((s, i) => {
      const lead = s.length - s.trimStart().length
      b.at(lead * 18 * 0.602, i * 11, s.trim())
    })
    defs.push(`<g id="${id}">${b.html()}</g>`)
  }
  cloud('cloud-a', ['   ◠◠◠', ' ◠◠◠◠◠◠◠ ◠◠', '◠◠◠◠◠◠◠◠◠◠◠◠◠', ' ~~~~~~~~~~~~'])
  cloud('cloud-b', ['  ◠◠', '◠◠◠◠◠◠◠', ' ~~~~~~~'])
  add('#cloud-a,#cloud-b{font-size:18px;fill:var(--ac);stroke:var(--acs);stroke-width:.8px;paint-order:stroke;filter:var(--ga)}')
  const CL = [
    ['cloud-a', 1220, 58, 1.1, 23],
    ['cloud-b', 1470, 236, 1, 17],
    ['cloud-b', 1150, 180, 0.85, 21],
    ['cloud-a', 1500, 40, 0.8, 19],
    ['cloud-b', 1330, 390, 0.75, 25],
  ]
  let clouds = '<g class="cloud">'
  CL.forEach(([id, x, y, s, d], i) => {
    clouds += `<g><use href="#${id}"/></g>`
    add(`.cloud>:nth-child(${i + 1})>use{transform:translate(${x}px,${y}px) scale(${s})}.cloud>:nth-child(${i + 1}){animation:drift ${d}s ease-in-out ${f1(-i * 3)}s infinite alternate}`)
  })
  clouds += '</g>'
  add('@keyframes drift{from{transform:translate(14px,0) rotate(.001deg)}to{transform:translate(-22px,0) rotate(.001deg)}}')

  return clouds + `<g class="wind">${wb.html()}</g>` + `<g class="whirl">${sb.html()}</g>`
}
// cubic bezier sampled to points
function bez(p0: number[], p1: number[], p2: number[], p3: number[], n: number): number[][] {
  const out: number[][] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const m = 1 - t
    out.push([
      m * m * m * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t * t * t * p3[0],
      m * m * m * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t * t * t * p3[1],
    ])
  }
  return out
}

// ------------------------------------------------------------------ EARTH
const PILLARS = [
  { x: 34, w: 6, top: 612 },
  { x: 104, w: 5, top: 552 },
  { x: 168, w: 6, top: 654 },
  { x: 242, w: 7, top: 512 },
  { x: 322, w: 6, top: 598 },
  { x: 392, w: 5, top: 690 },
  { x: 444, w: 4, top: 772 },
]
const STRATA_Y = 842

function buildEarth(): { still: string; rocks: string } {
  PILLARS.forEach((p, pi) => {
    const r0 = Math.round(p.top / LH)
    const rEnd = Math.ceil(STRATA_Y / LH)
    let r = r0
    let k = 0
    while (r < rEnd) {
      const hgt = 2 + Math.floor(hash(pi, k, 31) * 2) // stone: 2-3 rows
      const off = Math.round((hash(pi, k, 32) - 0.5) * 2)
      const hw = hash(pi, k, 33)
      const w = p.w + (hw < 0.3 ? -1 : hw > 0.8 ? 1 : 0)
      const c0 = Math.round(p.x / CW - w / 2) + off
      const dark = w > 4 ? 2 : 1
      for (let j = 0; j < hgt && r + j < rEnd; j++) {
        for (let q = 0; q < w; q++) {
          const lay = q >= w - dark ? 'ed' : 'el'
          let g = hash(c0 + q, r + j, 34) < 0.22 ? '▓' : '█'
          if (j === 0) g = q === 0 ? '▗' : q === w - 1 ? '▖' : '▄'
          else if (j === hgt - 1 && q === 0 && hash(pi, k, 37) < 0.6) g = '▜'
          else if (j === hgt - 1 && q === w - 1 && hash(pi, k, 38) < 0.6) g = '▛'
          put(lay, c0 + q, r + j, g)
        }
      }
      // moss on the top stone
      if (k === 0) {
        for (let q = 0; q < w; q++) if (hash(q, pi, 35) < 0.8) put('em', c0 + q, r - 1, pick('ʷ,ˬʷ.', hash(q, pi, 36)))
      }
      r += hgt
      k++
    }
  })
  // strata: wavy bands, fading out toward the chat column
  for (let r = Math.floor(STRATA_Y / LH); r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = cellX(c)
      const y = cellY(r)
      if (x > 330 + 60 * Math.sin(r * 1.7) + 40 * vnoise(c * 0.05, r, 43)) continue
      const b = Math.floor((y + 7 * Math.sin(c * 0.11) + 6 * vnoise(c * 0.2, r, 42)) / 11) % 4
      const lay = b === 1 || b === 3 ? 'ed' : 'el'
      put(lay, c, r, ['▄', '▀', '▒', '▄'][b])
    }
  }
  const shade = (n: string) => (r: number) => `fill:color-mix(in srgb,var(--${n}2) ${Math.round(clamp((r * LH - 500) / 3.6, 0, 100))}%,var(--${n}))`
  const out = emitLayer('ed', shade('ed')) + emitLayer('el', shade('el')) + emitLayer('em')
  add('.l-el,.l-ed{filter:var(--ge)}.l-em{filter:var(--gm)}')

  // hovering rock chunks: two shapes, placed with <use>, each bobbing
  const rock = (id: string, rows: string[]) => {
    const b = box(`#${id}`)
    rows.forEach((s, i) => {
      const lead = s.length - s.trimStart().length
      b.at(lead * CW, i * LH, s.trim(), `fill:var(--${i === 0 ? 'em' : i === 1 ? 'el' : i === 2 ? 'el2' : 'ed'})`)
    })
    defs.push(`<g id="${id}">${b.html()}</g>`)
  }
  rock('rock-a', ['  ʷ,ʷˬʷ', '▗▄████▄▖', '▀███▓██▀', '  ▀█▀▘'])
  rock('rock-b', [' ˬʷ,', '▗▄██▄', '▀█▓██▘', '  ▀▘'])
  const RK = [
    ['rock-a', 214, 404, 1, 5.6],
    ['rock-b', 330, 470, 0.95, 4.4],
    ['rock-b', 96, 446, 0.8, 6.3],
    ['rock-a', 410, 586, 0.7, 5.1],
  ]
  let rocks = '<g class="rock">'
  // each one tilts about the page corner: that is a slide plus a small tilt
  const tilt = (1.5 * Math.PI) / 180
  const slide = (x: number, y: number) => `--bx:${f1(-y * tilt)}px;--by:${f1(x * tilt + 7)}px`
  RK.forEach(([id, x, y, s, d], i) => {
    rocks += `<g><use href="#${id}"/></g>`
    const t = `${d}s linear ${f1(-i * 1.3)}s infinite alternate`
    add(`.rock>:nth-child(${i + 1})>use{--at:translate(${x}px,${y}px);--sc:scale(${s});transform:var(--at) var(--sc);animation:tilt ${t}}.rock>:nth-child(${i + 1}){${slide(x, y)};animation:bob ${d}s ease-in-out ${f1(-i * 1.3)}s infinite alternate}`)
  })
  stepped('tilt', 6, 3, inOut, (t) => `var(--at) rotate(${Math.round((t * 3 - 1.5) * 1000) / 1000}deg) var(--sc)`)
  // pebbles orbiting loose under the chunks
  const PB = [[250, 488], [168, 470], [366, 540], [300, 430], [430, 650]]
  PB.forEach(([x, y], i) => {
    rocks += `<g><text x="${x}" y="${y}">${i % 2 ? '▪' : '▴'}</text></g>`
    add(`.rock>:nth-child(${RK.length + i + 1}){${slide(x, y)};font-size:${10 + (i % 3) * 2}px;fill:var(--el2);animation:bob ${f1(3.4 + i * 0.7)}s ease-in-out ${f1(-i)}s infinite alternate}`)
  })
  rocks += '</g>'
  add('#rock-a,#rock-b{font-size:16px}.rock>g>*{filter:var(--ge)}@keyframes bob{from{transform:translate(calc(-1*var(--bx)),calc(-1*var(--by))) rotate(.001deg)}to{transform:translate(var(--bx),var(--by)) rotate(.001deg)}}')
  return { still: out, rocks }
}

// ------------------------------------------------------------------ FIRE
// leaning tongues as one block-glyph layer: eighth blocks round off each
// column's top, an inner tongue outline is traced in a lighter shade, carets
// spark above the tips. Rows are filled with one radial heat gradient from the
// corner, so tips run red and the base burns yellow.
const FX0 = 1150
const LEAN = 0.05
const QUAD = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'
const TONGUES: { x: number; h: number; w: number }[] = []
for (let x = FX0 + 10, i = 0; x < W + 40; i++) {
  TONGUES.push({ x, h: 0.4 + 0.6 * hash(i, 1, 51), w: 34 + 26 * hash(i, 2, 51) })
  x += 26 + 22 * hash(i, 3, 51)
}
const fireEnv = (x: number) => 470 * Math.pow(smooth((x - FX0) / 430), 0.6)
function fireH(x: number, core: boolean): number {
  let m = 0
  for (const t of TONGUES) {
    const w = core ? t.w * 0.62 : t.w
    const k = Math.max(0, 1 - Math.abs(x - t.x) / w)
    m = Math.max(m, t.h * Math.pow(k, 1.4))
  }
  return fireEnv(x) * (core ? 0.56 : 1) * Math.max(m, core ? 0.16 : 0.2)
}

function buildFire(): string {
  // inside test at a point: tongues lean left and curl further with height
  const inside = (x: number, up: number) => up < fireH(x + LEAN * up + 13 * Math.sin(up / 64 + x / 47) * smooth(up / 120), false)
  for (let c = 0; c < COLS; c++) {
    const x0 = c * CW
    if (x0 + CW < FX0) continue
    for (let r = 0; r < ROWS; r++) {
      const yT = r * LH
      // 2x2 samples per cell -> quadrant block (UL=1, UR=2, LL=4, LR=8)
      let m = 0
      for (let q = 0; q < 4; q++) {
        const sx = x0 + CW * (q % 2 ? 0.75 : 0.25)
        const sy = yT + LH * (q < 2 ? 0.25 : 0.75)
        if (sx >= FX0 && inside(sx, H - sy)) m |= 1 << q
      }
      if (m) {
        put('fm', c, r, QUAD[m])
        continue
      }
      // a spark just above a tip
      const xm = x0 + CW / 2
      const upB = H - (yT + LH)
      if (xm >= FX0 && inside(xm, upB - LH * 0.6) && hash(c, r, 52) < 0.5) put('fm', c, r, pick('ʌ^ʌ⌃', hash(c, r, 54)))
    }
  }
  // the fire breathes: it stretches up from the floor and settles. Every row
  // slides by its own share of that stretch (--u, --v), and is drawn a touch
  // tall so no gap opens between rows. Inside, the row flickers sideways.
  const flick = (r: number) => {
    const row = L('fm').slice(r * COLS, (r + 1) * COLS)
    const cells = row.map((ch, c) => (ch === ' ' ? -1 : c)).filter((c) => c >= 0)
    const mid = ((cells[0] + cells[cells.length - 1] + 1) / 2) * CW
    return `--u:${f1(H - r * LH - LH)}px;--v:${f1(mid - 1480)}px;--fd:${f1(-hash(r, 5, 53) * 2)}s;--fu:${f1(0.8 + hash(r, 6, 53) * 0.8)}s`
  }
  const mass = emitLayer('fm', flick, 'url(#fire-grad)', true).replace(/<g><text/g, '<g><g><text').replace(/<\/text><\/g>/g, '</text></g></g>')
  // the glow is a still, blurred copy of the tongues underneath, night only:
  // four heights between settled and stretched, fading into one another
  const HEAT = 4
  let glow = `<g class="fgl"><g><g id="fire-low">${emitLayer('fm', () => '', '#ff5a2a', true, 'fg')}</g></g>`
  add('.fgl{display:var(--gf)}.fgl>g{transform-origin:1480px 900px;will-change:opacity}')
  for (let k = 0; k < HEAT; k++) {
    if (k) glow += '<g><use href="#fire-low"/></g>'
    const t = k / (HEAT - 1)
    let kf = ''
    for (let i = 0; i <= 12; i++) {
      const w = Math.max(0, 1 - Math.abs(inOut(i / 12) - t) * (HEAT - 1)) ** 0.8
      kf += `${f1((i / 12) * 100)}%{opacity:${Math.round(w * 100) / 100}}`
    }
    add(`.fgl>:nth-child(${k + 1}){transform:scale(${Math.round((1 + 0.01 * t) * 1000) / 1000},${Math.round((0.97 + 0.07 * t) * 1000) / 1000});opacity:${k ? 0 : 1};animation:glow-${k} 2.6s linear infinite alternate}@keyframes glow-${k}{${kf}}`)
  }
  glow += '</g>'
  defs.push(
    '<filter id="fire-glow"><feGaussianBlur stdDeviation="4" result="a"/><feMerge result="b"><feMergeNode in="a"/><feMergeNode in="SourceGraphic"/></feMerge>' +
      '<feGaussianBlur in="b" stdDeviation="14"/><feComponentTransfer result="c"><feFuncA type="linear" slope=".53"/></feComponentTransfer>' +
      '<feMerge><feMergeNode in="c"/><feMergeNode in="a"/></feMerge></filter>',
  )
  defs.push('<radialGradient id="fire-grad" gradientUnits="userSpaceOnUse" cx="1500" cy="940" r="500"><stop/><stop offset=".28"/><stop offset=".52"/><stop offset=".78"/><stop offset="1"/></radialGradient>')
  add('#fire-grad>:nth-child(1){stop-color:var(--h4)}#fire-grad>:nth-child(2){stop-color:var(--h3)}#fire-grad>:nth-child(3){stop-color:var(--h2)}#fire-grad>:nth-child(4){stop-color:var(--h1)}#fire-grad>:nth-child(5){stop-color:var(--h0)}')
  add('.l-fm,.l-fg{font-size:17.2px;letter-spacing:-.72px}.l-fg{filter:url(#fire-glow)}.l-fm text{transform-box:fill-box;transform-origin:0 100%;transform:scale(1,1.045)}.l-fm>g>g{animation:flick var(--fu) steps(3,end) var(--fd) infinite alternate}@keyframes flick{0%{transform:translate(0,0) rotate(.001deg)}50%{transform:translate(-2px,0) rotate(.001deg)}100%{transform:translate(1.5px,0) rotate(.001deg)}}')
  add('.l-fm>g{animation:breathe 2.6s ease-in-out infinite alternate}@keyframes breathe{from{transform:translate(0,calc(.03*var(--u))) rotate(.001deg)}to{transform:translate(calc(.01*var(--v)),calc(-.04*var(--u))) rotate(.001deg)}}')

  // embers drift up and left on the wind
  const eb = box('.ember')
  for (let i = 0; i < 16; i++) {
    const x = 1190 + hash(i, 1, 61) * 400
    const y = 900 - fireEnv(x) * (0.5 + 0.35 * hash(i, 2, 61))
    const dx = -40 - hash(i, 3, 61) * 110
    const dy = -150 - hash(i, 4, 61) * 170
    eb.raw(`<g><text x="${f1(x)}" y="${f1(y)}">${pick('•·˙∙•·', hash(i, 5, 61))}</text></g>`, `--dx:${f1(dx)}px;--dy:${f1(dy)}px;animation-duration:${f1(4.5 + hash(i, 6, 61) * 4)}s;animation-delay:${f1(-hash(i, 7, 61) * 8)}s;font-size:${12 + Math.round(hash(i, 8, 61) * 8)}px`)
  }
  add('.ember{fill:var(--fe)}.ember>g>text{filter:var(--gc)}.ember>g{animation:rise 6s ease-out infinite;opacity:0}@keyframes rise{0%{opacity:0;transform:translate(0,0) rotate(.001deg)}12%{opacity:1}100%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(.001deg)}}')

  // smoke: grey scalloped puffs rising off the tallest tongues, turning to cloud
  const PUFF = [
    [1500, 470, 0],
    [1420, 520, 2.4],
    [1560, 500, 4.8],
  ]
  let smoke = '<g class="smoke">'
  PUFF.forEach(([x, y, dl], i) => {
    smoke += '<g><use href="#cloud-b"/></g>'
    add(`.smoke>:nth-child(${i + 1})>use{animation-delay:${-dl}s}.smoke>:nth-child(${i + 1}){--px:${x}px;--py:${y}px;animation-delay:${-dl}s}`)
  })
  smoke += '</g>'
  add('.smoke{fill:var(--sm)}.smoke>g{opacity:0;animation:puff 7.2s ease-out infinite;--ac:var(--sm);--acs:var(--sms);--ga:none}@keyframes puff{0%{opacity:0;transform:translate(calc(.5*var(--px)),calc(.5*var(--py))) rotate(.001deg)}20%{opacity:.85}100%{opacity:0;transform:translate(calc(1.25*var(--px) - 90px),calc(1.25*var(--py) - 170px)) rotate(.001deg)}}')
  add('.smoke use{animation:billow 7.2s linear infinite}')
  stepped('billow', 12, 8, out, (t) => `scale(${Math.round((0.5 + 0.75 * t) * 1000) / 1000})`)

  return `<g class="fire">${glow}${mass}</g>${smoke}<g class="ember">${eb.html()}</g>`
}

// ------------------------------------------------------------------ seam
// a faint floor line joining the strata to the embers, calm under the chat
function buildSeam(): string {
  const x0 = 520
  const n = Math.floor((1150 - x0) / (13 * 0.602))
  let s = ''
  for (let i = 0; i < n; i++) s += pick('▁▂▁▁▂▃▂▁ ▁', hash(i, 0, 71))
  defs.push('<linearGradient id="seam-grad" gradientUnits="userSpaceOnUse" x2="630"><stop/><stop offset=".5"/><stop offset="1"/></linearGradient>')
  add('#seam-grad>:nth-child(1){stop-color:var(--el);stop-opacity:.9}#seam-grad>:nth-child(2){stop-color:var(--el);stop-opacity:.15}#seam-grad>:nth-child(3){stop-color:var(--f2);stop-opacity:.9}')
  add(`.seam{font-size:13px;opacity:var(--seam);fill:url(#seam-grad);transform:translate(${x0}px,896px)}`)
  return `<text class="seam">${esc(s)}</text>`
}

// ------------------------------------------------------------------ ring
// a thin elliptical ring in the top band. Clockwise from its left end the
// arcs run water, air, fire, earth, so each family touches the same
// neighbours it touches around the frame; the seams between arcs mingle.
// It does not spin (a spinning ring reads as a loading spinner): it breathes,
// and a pulse of light runs around the four arcs in turn.
function buildRing(): string {
  const RX = 196
  const RY = 30
  const fs = 14
  defs.push(`<path id="ring-path" d="M-${RX} 0A${RX} ${RY} 0 1 1 ${RX} 0A${RX} ${RY} 0 1 1 -${RX} 0"/>`)
  // ellipse perimeter (Ramanujan)
  const per = Math.PI * (3 * (RX + RY) - Math.sqrt((3 * RX + RY) * (RX + 3 * RY)))
  const n = Math.floor(per / (fs * 0.602))
  const fam = ['≈', '∿', 'ʌ', '▪']
  const spans = ['', '', '', '']
  for (let i = 0; i < n; i++) {
    const f = (i / n) * 4
    const k = Math.floor(f)
    const into = f - k
    // near a seam, borrow glyphs from the neighbour
    let g = k
    if (into > 0.82 && hash(i, 1, 81) < (into - 0.82) * 4) g = (k + 1) % 4
    if (into < 0.18 && hash(i, 2, 81) < (0.18 - into) * 4) g = (k + 3) % 4
    const cyc = [...fam[g]]
    spans[k] += i % 3 === 2 ? ' ' : cyc[i % cyc.length]
  }
  // the arcs rest at .7; four copies on top, each showing one arc, fade in turn
  add('.ring{transform:translate(800px,64px)}.breath{animation:breath 9s linear infinite alternate}')
  stepped('breath', 8, 5, inOut, (t) => `scale(${Math.round((0.985 + 0.03 * t) * 10000) / 10000})`)
  add('.breath>text{font-size:14px;font-weight:700;filter:var(--gr)}.breath>:nth-child(1){fill-opacity:.7}')
  add('.breath>:nth-child(n+2){--gr:var(--gr2);opacity:0;animation:pulse 8s ease-in-out infinite}@keyframes pulse{0%,60%,100%{opacity:0}20%{opacity:1}}')
  const arc = ['rw', 'ra', 'rf', 're']
  arc.forEach((v, i) => add(`.ring tspan:nth-child(${i + 1}){fill:var(--${v})}.breath>:nth-child(${i + 2}){animation-delay:${-8 + i * 2}s}.breath>:nth-child(${i + 2}) tspan:not(:nth-child(${i + 1})){fill:none}`))
  const line = '<text><textPath href="#ring-path">' + spans.map(s => `<tspan>${esc(s)}</tspan>`).join('') + '</textPath></text>'
  return `<g class="ring"><g class="breath">${line.repeat(5)}</g></g>`
}

// ------------------------------------------------------------------ build
export function fourElementsSvg(): string {
  css = []
  defs = []
  for (const k of Object.keys(layers)) delete layers[k]

  const back = buildBackdrop()
  const ring = buildRing()
  const air = buildAir()
  const water = buildWater()
  const earth = buildEarth()
  const fire = buildFire()
  const seam = buildSeam()

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}' +
    `[class^=l-]{font-size:${FS}px}` +
    '.l-wv>g,.l-wf>g,.wline>g,.curl>g,.drip>g,.wind>g,.whirl>g,.cloud>g,.rock>g,.l-fm>g,.l-fm>g>g,.breath{will-change:transform}.ember>g,.smoke>g{will-change:transform,opacity}'
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  // still parts first, so they stay one picture under everything that moves
  const body = [
    back,
    seam,
    earth.still,
    ring,
    air,
    water.drips,
    water.body,
    water.lines,
    water.foam,
    water.curls,
    earth.rocks,
    fire,
  ]
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${head}${css.join('')}${reduce}</style><defs>${defs.join('')}</defs>${body.join('')}</svg>`
  // the host reads "/*" or "*/" as comment markers and brackets in text as
  // nesting: neither may reach the markup
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/ ').replace(/\*\//g, ' /')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
