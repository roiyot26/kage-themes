// gargoyle.ts - "Gargoyle": a gothic city in a storm, seen from a cathedral
// roof, drawn in block and quadrant glyphs as one CSS-animated SVG.
// Dependency-free, deterministic: gargoyleSvg() returns the same string on
// every call.
//
// Host budget (same as forest.ts): every glyph row is one attribute-less
// <text>; its position, color and motion come from a `parent>:nth-child(i)`
// rule. No ( ) [ ] { } and no comment markers reach the markup after
// </style>; glows are CSS drop-shadow().
//
// How it is drawn: every solid thing is a set of shapes (rects, polygons,
// rotated ellipses, capsule chains) rasterized onto a quadrant grid - each
// glyph cell holds 2x2 samples and becomes one of the quadrant blocks, with
// the 3-sample corners swapped for the diagonal triangles so spires and
// buttress slopes run smooth. One layer = one color role = one <text> per row.
//
// Composition (1600x900):
//  - top band: storm clouds drifting, a searchlight cone sweeping across
//    them from an art-deco tower (right), a lightning bolt in the right margin
//  - middle and lower middle: two hazy skyline depths sinking into lit fog,
//    kept low and quiet behind the chat column (x 450-1150)
//  - left margin: cathedral facade, twin spires, rose window, a buttress and
//    a water tower; a pierced stone parapet with pinnacles in front
//  - right margin: the deco tower and, in the foreground, a stone gargoyle
//    crouched on the corner of a cornice, looking down at the city
// Light: grey-green storm dawn, slate stone, wet highlights, a faint beam.
// Dark: night, near-black stone, sickly yellow windows, bright beam.
// Motion: rain, cloud drift, beam sweep, lightning every 15 s (sky flash,
// bolt, stone rims lit for an instant).
//
// Speed: only transform, rotate and opacity move. A keyframe on a filter or a
// fill makes the browser redraw the whole picture on every frame, so the
// lightning is a second, already lit copy of the clouds and of the stone rims
// whose opacity flashes. Clouds and rain slide with a rotation too small to
// see: without it the glyphs are redrawn at each new sub-pixel position.
// @ts-nocheck

const W = 1600
const H = 900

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
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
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
  return { sel, kids, raw, at, html: () => kids.join('') }
}

// ------------------------------------------------------------------ shapes
type Shape = { bb: number[]; f: (x: number, y: number) => boolean }
const rect = (x0: number, y0: number, x1: number, y1: number): Shape => ({
  bb: [x0, y0, x1, y1],
  f: (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1,
})
function poly(...p: number[]): Shape {
  const xs = p.filter((_, i) => i % 2 === 0)
  const ys = p.filter((_, i) => i % 2 === 1)
  const n = xs.length
  return {
    bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    f: (x, y) => {
      let inside = false
      for (let i = 0, j = n - 1; i < n; j = i++) {
        if (ys[i] > y !== ys[j] > y && x < ((xs[j] - xs[i]) * (y - ys[i])) / (ys[j] - ys[i]) + xs[i]) inside = !inside
      }
      return inside
    },
  }
}
function ell(cx: number, cy: number, rx: number, ry: number, rot = 0): Shape {
  const a = -rot / DEG
  const ca = Math.cos(a)
  const sa = Math.sin(a)
  const r = Math.max(rx, ry)
  return {
    bb: [cx - r, cy - r, cx + r, cy + r],
    f: (x, y) => {
      const dx = x - cx
      const dy = y - cy
      const u = dx * ca - dy * sa
      const v = dx * sa + dy * ca
      return (u / rx) ** 2 + (v / ry) ** 2 < 1
    },
  }
}
// a tapering tube through points, radius r0 at the start to r1 at the end
function caps(pts: number[][], r0: number, r1: number): Shape {
  const xs = pts.map(p => p[0])
  const ys = pts.map(p => p[1])
  const R = Math.max(r0, r1)
  let total = 0
  const acc = [0]
  for (let i = 1; i < pts.length; i++) acc.push((total += Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1])))
  return {
    bb: [Math.min(...xs) - R, Math.min(...ys) - R, Math.max(...xs) + R, Math.max(...ys) + R],
    f: (x, y) => {
      for (let i = 1; i < pts.length; i++) {
        const ax = xs[i - 1]
        const ay = ys[i - 1]
        const dx = xs[i] - ax
        const dy = ys[i] - ay
        const l2 = dx * dx + dy * dy
        const t = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1)
        const r = lerp(r0, r1, (acc[i - 1] + t * Math.sqrt(l2)) / total)
        if ((x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2 < r * r) return true
      }
      return false
    },
  }
}

// ------------------------------------------------------------------ quadrant layers
const QUAD = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'
const DIAG: Record<number, string> = { 14: '◢', 13: '◣', 7: '◤', 11: '◥' }

type Grid = { fs: number; cw: number; lh: number; bl: number; x0: number; cols: number; rows: number }
const grid = (fs: number, x0 = 0, x1 = W): Grid => {
  const cw = fs * 0.602
  return { fs, cw, lh: fs, bl: fs * 0.77, x0, cols: Math.ceil((x1 - x0) / cw) + 1, rows: Math.ceil(H / fs) + 1 }
}
type Layer = { g: Grid; q: Uint8Array; ch: string[]; diag: boolean; tex?: (c: number, r: number) => string }
const layer = (g: Grid, diag = true): Layer => ({ g, q: new Uint8Array(g.cols * 2 * g.rows * 2), ch: Array(g.cols * g.rows).fill(''), diag })
const qget = (L: Layer, qc: number, qr: number) =>
  qc < 0 || qr < 0 || qc >= L.g.cols * 2 || qr >= L.g.rows * 2 ? 0 : L.q[qr * L.g.cols * 2 + qc]

function paint(L: Layer, s: Shape, v = 1) {
  const g = L.g
  const qw = g.cw / 2
  const qh = g.lh / 2
  const c0 = Math.max(0, Math.floor((s.bb[0] - g.x0) / qw) - 1)
  const c1 = Math.min(g.cols * 2 - 1, Math.ceil((s.bb[2] - g.x0) / qw) + 1)
  const r0 = Math.max(0, Math.floor(s.bb[1] / qh) - 1)
  const r1 = Math.min(g.rows * 2 - 1, Math.ceil(s.bb[3] / qh) + 1)
  for (let qr = r0; qr <= r1; qr++)
    for (let qc = c0; qc <= c1; qc++) if (s.f(g.x0 + (qc + 0.5) * qw, (qr + 0.5) * qh)) L.q[qr * g.cols * 2 + qc] = v
}
const put = (L: Layer, c: number, r: number, ch: string) => {
  if (c >= 0 && r >= 0 && c < L.g.cols && r < L.g.rows) L.ch[r * L.g.cols + c] = ch
}
// cell under a point
const cellAt = (L: Layer, x: number, y: number) => [Math.floor((x - L.g.x0) / L.g.cw), Math.floor(y / L.g.lh)]

function cellChar(L: Layer, c: number, r: number): string {
  const o = L.ch[r * L.g.cols + c]
  if (o) return o
  const m = qget(L, 2 * c, 2 * r) | (qget(L, 2 * c + 1, 2 * r) << 1) | (qget(L, 2 * c, 2 * r + 1) << 2) | (qget(L, 2 * c + 1, 2 * r + 1) << 3)
  if (L.diag && DIAG[m]) return DIAG[m]
  if (m === 15 && L.tex) return L.tex(c, r)
  return QUAD[m]
}

// the lit upper edge of a layer: filled samples with open air above (and,
// now and then, to the left), skipping samples covered by `over` layers
function rimOf(src: Layer, dst: Layer, over: Layer[] = [], leftP = 0.35) {
  const g = src.g
  for (let qr = 0; qr < g.rows * 2; qr++)
    for (let qc = 0; qc < g.cols * 2; qc++) {
      if (!qget(src, qc, qr)) continue
      if (over.some(o => qget(o, qc, qr))) continue
      const top = !qget(src, qc, qr - 1)
      const left = !qget(src, qc - 1, qr) && hash(qc, qr >> 1, 5) < leftP
      if (top || left) dst.q[qr * g.cols * 2 + qc] = 1
    }
}

function emit(L: Layer, cls: string, decl: (r: number, i: number) => string = () => ''): string {
  const g = L.g
  const b = box(`.${cls}`)
  let i = 0
  for (let r = 0; r < g.rows; r++) {
    let s = ''
    for (let c = 0; c < g.cols; c++) s += cellChar(L, c, r) || ' '
    const a = s.search(/\S/)
    if (a < 0) continue
    b.at(g.x0 + a * g.cw, r * g.lh + g.bl, s.trim(), decl(r, i++))
  }
  add(`.${cls}{font-size:${g.fs}px;fill:var(--${cls})}`)
  return `<g class="${cls}">${b.html()}</g>`
}

// ------------------------------------------------------------------ palette
const LIGHT: Record<string, string> = {
  s0: '#8b9790', s1: '#aab4ac', s2: '#dcdcc8', s3: '#cfd3c6',
  ca: '#76827c', cb: '#87938c', cr: '#b3bdb4', clo: '.9', cbf: '#ffffff', crf: '#ffffff',
  fb: '#c3cabd', fa: '#a9b3a9', fw: '#ece3b4', hz: '#d9dccd', hzo: '.82',
  md: '#68746f', mw: '#3c4643', rs: '#a8955c', nr: '#323c3a', rm: '#97a39d', rmf: '#ffffff',
  bm: '#fffbe6', bmo: '.2', bo: '#ffffff', fl: '#ffffff', flo: '.32',
  rn: '#4f5f59', rao: '.34', rbo: '.12',
  gw: 'none', gr: 'none', gb: 'drop-shadow(0 0 3px #ffffff)', gl: 'none',
}
const DARK: Record<string, string> = {
  s0: '#090e0c', s1: '#111814', s2: '#2b3019', s3: '#1b1f13',
  ca: '#141c18', cb: '#1b241f', cr: '#334136', clo: '.9', cbf: '#3b4f44', crf: '#708f77',
  fb: '#20261a', fa: '#161b12', fw: '#9a8f38', hz: '#252a1b', hzo: '.86',
  md: '#070a08', mw: '#d6c24e', rs: '#e3ab3c', nr: '#010201', rm: '#3a4a40', rmf: '#d6e4d8',
  bm: '#f4f0c6', bmo: '.62', bo: '#f2f7ff', fl: '#b9cbc0', flo: '.55',
  rn: '#b3c2ae', rao: '.5', rbo: '.3',
  gw: 'drop-shadow(0 0 4px #d8c03a99)',
  gr: 'drop-shadow(0 0 5px #e0a83c) drop-shadow(0 0 14px #e0a83c88)',
  gb: 'drop-shadow(0 0 4px #dfe9ff) drop-shadow(0 0 14px #b8c8ff)',
  gl: 'drop-shadow(0 0 4px #f4f0c6)',
}

// ------------------------------------------------------------------ sky + clouds
function buildClouds(): string {
  const g = grid(18, -130, W + 130)
  const hi = layer(g)
  const lo = layer(g)
  const lit = layer(g)
  // the high mass: a lid of big rounded cells with a bumpy underside
  paint(hi, rect(-140, -20, W + 140, 40))
  for (let i = 0; i < 15; i++) {
    const x = -110 + i * 130 + 50 * hash(i, 1, 40)
    paint(hi, ell(x, 30 + 50 * hash(i, 2, 40), 100 + 80 * hash(i, 3, 40), 46 + 34 * hash(i, 4, 40)))
  }
  // low billows, the ones the searchlight crosses
  for (let i = 0; i < 22; i++) {
    if (hash(i, 5, 41) < 0.2) continue
    const x = -110 + i * 86 + 40 * hash(i, 6, 41)
    const y = 128 + 84 * hash(i, 7, 41)
    const rx = 54 + 70 * hash(i, 8, 41)
    paint(lo, ell(x, y, rx, 18 + 20 * hash(i, 9, 41)))
    paint(lo, ell(x + rx * 0.45, y - 16, rx * 0.5, 16 + 10 * hash(i, 10, 41)))
  }
  // undersides lit from the city below
  const G = g.cols * 2
  for (let qr = 0; qr < g.rows * 2 - 1; qr++)
    for (let qc = 0; qc < G; qc++) {
      const below = (L: Layer) => qget(L, qc, qr + 1)
      if (qget(lo, qc, qr) && !below(lo) && !below(hi)) lit.q[qr * G + qc] = 1
      else if (qget(hi, qc, qr) && !below(hi) && !qget(lo, qc, qr) && !below(lo) && hash(qc >> 2, qr, 42) < 0.4) lit.q[qr * G + qc] = 1
    }
  hi.tex = (c, r) => {
    const n = vnoise(c * 0.22, r * 0.7, 43)
    return n > 0.68 ? '▒' : n > 0.56 ? '▓' : '█'
  }
  lo.tex = (c, r) => (vnoise(c * 0.3, r * 0.8, 44) > 0.7 ? '▓' : '█')
  add('.ca{animation:cd 90s ease-in-out infinite alternate}.cm{animation:cd 70s ease-in-out infinite alternate-reverse}@keyframes cd{from{transform:translate(-56px,0) rotate(.001deg)}to{transform:translate(56px,0) rotate(.001deg)}}')
  // the low clouds drift as one group; the lightning fades in a lit copy
  add('.cr{opacity:var(--clo)}.lit{opacity:0;animation:lit 15s linear infinite}@keyframes lit{0%,84%,88%,100%{opacity:0}84.4%,85.6%{opacity:1}}')
  add('.cfl{--cb:var(--cbf);--cr:var(--crf)}')
  return emit(hi, 'ca') + `<g class="cm"><g id="low">${emit(lo, 'cb')}${emit(lit, 'cr')}</g><use class="lit cfl" href="#low"/></g>`
}

// ------------------------------------------------------------------ searchlight
const LAMP = [1462, 324]
function buildBeam(): string {
  const b = box('.br')
  for (const a of [-5, -2.5, 0, 2.5, 5]) b.at(18, 4, '░'.repeat(Math.round(70 - Math.abs(a) * 3)), Math.abs(a) > 3 ? 'opacity:.6' : '', a)
  add('.sl{transform:translate(' + LAMP[0] + 'px,' + LAMP[1] + 'px);opacity:var(--bmo);mix-blend-mode:screen}')
  add('.sw{animation:sw 18s ease-in-out infinite alternate}@keyframes sw{from{rotate:-167deg}to{rotate:-137deg}}')
  add('.cone{d:path("M0 -5L900 -118L900 118L0 5Z");fill:url(#beam-grad)}.core{d:path("M0 -2L620 -34L620 34L0 2Z");fill:url(#beam-grad)}')
  add('.br{font-size:12px;fill:url(#beam-grad);filter:var(--gl)}')
  add('#beam-grad>:nth-child(1){stop-color:var(--bm);stop-opacity:.95}#beam-grad>:nth-child(2){stop-color:var(--bm);stop-opacity:.32}#beam-grad>:nth-child(3){stop-color:var(--bm);stop-opacity:0}')
  return `<g class="sl"><g class="sw"><path class="cone"/><path class="core"/><g class="br">${b.html()}</g></g></g>`
}

// ------------------------------------------------------------------ lightning
function buildBolt(): string {
  const b = box('.bt')
  const main = [[1346, 196], [1324, 246], [1336, 282], [1300, 338], [1312, 380], [1278, 436], [1290, 470], [1266, 540]]
  const branch = [[1300, 338], [1338, 374], [1346, 412], [1372, 440]]
  const seg = (pts: number[][], fs: number) => {
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1]
      const [bx, by] = pts[i]
      const th = Math.atan2(by - ay, bx - ax)
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / (fs * 0.602)))
      b.at(ax + fs * 0.26 * Math.sin(th), ay + fs * 0.26 * Math.cos(th), '━'.repeat(n), `font-size:${fs}px`, th * DEG)
    }
  }
  seg(main, 15)
  seg(branch, 10)
  add('.bt{fill:var(--bo);filter:var(--gb);opacity:0;animation:fl 15s linear infinite}')
  add('@keyframes fl{0%,84%{opacity:0}84.4%{opacity:1}85%{opacity:.15}85.5%{opacity:.9}87.6%,100%{opacity:0}}')
  return `<g class="bt">${b.html()}</g>`
}

// ------------------------------------------------------------------ far skyline
type Bld = { x0: number; x1: number; top: number }
function skyline(L: Layer, bottom: number, seed: number, wmin: number, wmax: number, chatTop: number[], sideTop: number[], towers: boolean): Bld[] {
  const out: Bld[] = []
  let x = -30
  let i = 0
  while (x < W + 30) {
    const w = lerp(wmin, wmax, hash(i, 1, seed))
    const cx = x + w / 2
    const m = clamp((Math.abs(cx - 800) - 300) / 160, 0, 1) // 0 behind the chat column, 1 in the margins
    const h = hash(i, 2, seed)
    const top = lerp(lerp(chatTop[0], chatTop[1], h), lerp(sideTop[0], sideTop[1], h), m)
    paint(L, rect(x, top, x + w, bottom))
    const t = hash(i, 3, seed)
    const tall = 0.4 + m * 0.9
    if (t < 0.22) paint(L, poly(x + w * 0.28, top + 1, x + w * 0.72, top + 1, cx, top - (40 + 60 * hash(i, 4, seed)) * tall)) // spire
    else if (t < 0.38) paint(L, poly(x - 2, top + 1, x + w + 2, top + 1, cx, top - w * 0.5)) // gable
    else if (t < 0.5) {
      // stepped deco crown with a needle
      paint(L, rect(x + w * 0.14, top - 16, x + w * 0.86, top + 1))
      paint(L, rect(x + w * 0.3, top - 32, x + w * 0.7, top - 15))
      paint(L, rect(cx - 2, top - 32 - 36 * tall, cx + 2, top - 31))
    } else if (t < 0.58) paint(L, ell(cx, top, w * 0.36, w * 0.3)) // dome
    else if (t < 0.68 && w > 46) {
      // twin spires
      for (const s of [-1, 1]) {
        const sx = cx + s * w * 0.3
        paint(L, rect(sx - w * 0.12, top - 20, sx + w * 0.12, top + 1))
        paint(L, poly(sx - w * 0.13, top - 19, sx + w * 0.13, top - 19, sx, top - 20 - 52 * tall))
      }
    } else if (towers && t < 0.84) {
      // water tower on stilts
      const tx = x + w * (0.3 + 0.4 * hash(i, 5, seed))
      paint(L, rect(tx - 12, top - 38, tx + 12, top - 16))
      paint(L, poly(tx - 14, top - 37, tx + 14, top - 37, tx, top - 50))
      paint(L, rect(tx - 11, top - 17, tx - 7, top + 1))
      paint(L, rect(tx + 7, top - 17, tx + 11, top + 1))
    }
    out.push({ x0: x, x1: x + w, top })
    x += w + (hash(i, 6, seed) < 0.3 ? 6 + 14 * hash(i, 7, seed) : -4)
    i++
  }
  return out
}

function farWindows(L: Layer, blds: Bld[]) {
  const g = L.g
  for (const b of blds) {
    const cx = (b.x0 + b.x1) / 2
    const m = clamp((Math.abs(cx - 800) - 300) / 160, 0, 1)
    for (let r = 0; r < g.rows; r++) {
      const y0 = r * g.lh
      if (y0 < b.top + 10 || y0 > 820 || r % 2) continue
      for (let c = 0; c < g.cols; c++) {
        const x0 = g.x0 + c * g.cw
        if (x0 < b.x0 + 5 || x0 + g.cw > b.x1 - 5 || c % 2) continue
        if (hash(c, r, 90) < 0.03 + m * 0.09) put(L, c, r, '▪')
      }
    }
  }
}

// ------------------------------------------------------------------ cathedral + tower (mid)
function buildMid(md: Layer, mw: Layer) {
  const P = (s: Shape) => paint(md, s)
  const Wn = (s: Shape) => paint(mw, s)
  // spire with crockets: small barbs up both edges
  const spire = (x0: number, x1: number, y: number, apex: number) => {
    const cx = (x0 + x1) / 2
    P(poly(x0, y + 1, x1, y + 1, cx, apex))
    P(ell(cx, apex - 4, 3, 6))
    for (let k = 1; k < 4; k++) {
      const t = k / 4.4
      const yy = lerp(y, apex, t)
      const hw = ((x1 - x0) / 2) * (1 - t)
      P(poly(cx - hw + 2, yy, cx - hw - 9, yy - 8, cx - hw + 4, yy - 14))
      P(poly(cx + hw - 2, yy, cx + hw + 9, yy - 8, cx + hw - 4, yy - 14))
    }
  }
  const pinnacle = (cx: number, y: number, hw: number, hgt: number) => {
    P(rect(cx - hw, y, cx + hw, y + 30))
    P(poly(cx - hw - 1, y + 1, cx + hw + 1, y + 1, cx, y - hgt))
  }
  // lancet: tall window with a pointed head; lit ones are glass, the
  // belfry ones are open to the sky (cut out of the stone)
  const lancet = (x0: number, x1: number, y0: number, y1: number, open = false) => {
    const f = open ? (s: Shape) => paint(md, s, 0) : Wn
    f(rect(x0, y0, x1, y1))
    f(poly(x0, y0 + 1, x1, y0 + 1, (x0 + x1) / 2, y0 - (x1 - x0) * 0.9))
  }
  const deferred: (() => void)[] = []
  // left tower
  P(rect(168, 300, 238, H + 10))
  spire(176, 230, 300, 128)
  pinnacle(170, 270, 6, 34)
  pinnacle(236, 270, 6, 34)
  deferred.push(() => lancet(186, 196, 336, 400, true), () => lancet(210, 220, 336, 400, true))
  lancet(197, 209, 500, 570)
  // right tower, the taller one
  P(rect(350, 270, 426, H + 10))
  spire(360, 416, 270, 58)
  pinnacle(352, 240, 6, 36)
  pinnacle(424, 240, 6, 36)
  deferred.push(() => lancet(368, 380, 300, 372, true), () => lancet(396, 408, 300, 372, true))
  lancet(382, 394, 450, 530)
  // nave front: gable, rose window (its own layer), portal
  P(rect(236, 400, 352, H + 10))
  P(poly(232, 401, 356, 401, 294, 322))
  P(ell(294, 318, 4, 7))
  lancet(282, 306, 590, 668)
  lancet(254, 264, 610, 660)
  lancet(324, 334, 610, 660)
  // a string course and the portal arch, cut as thin lines of open air
  deferred.push(() => paint(md, rect(236, 536, 352, 540), 0))
  // flying buttress and pier on the left flank
  P(rect(86, 560, 114, H + 10))
  pinnacle(100, 530, 8, 40)
  P(poly(114, 640, 168, 560, 168, 590, 114, 668))
  P(poly(114, 760, 168, 690, 168, 716, 114, 790))
  // water tower on the roof far left
  P(rect(-10, 650, 70, H + 10))
  P(rect(14, 560, 62, 606))
  P(poly(10, 561, 66, 561, 38, 532))
  P(rect(17, 606, 22, 651))
  P(rect(54, 606, 59, 651))
  P(poly(20, 606, 26, 606, 58, 646, 52, 646))

  // art-deco tower, right margin
  const X0 = 1440
  P(rect(X0, 330, 1610, H + 10))
  P(rect(X0 + 26, 236, 1604, 331))
  P(rect(X0 + 52, 164, 1578, 237))
  P(rect(X0 + 72, 116, 1556, 165))
  P(poly(X0 + 78, 117, 1550, 117, 1532, 22))
  // stepped wings at each setback
  P(poly(X0, 331, X0 + 27, 331, X0 + 27, 300))
  P(poly(X0 + 26, 237, X0 + 53, 237, X0 + 53, 206))
  P(poly(X0 + 52, 165, X0 + 73, 165, X0 + 73, 140))
  // vertical window strips, lit in runs
  for (let k = 0; k < 8; k++) {
    const x = X0 + 14 + k * 20
    for (let y = 350; y < 770; y += 30) if (hash(k, y, 13) < 0.42) Wn(rect(x, y, x + 6, y + 22 + (hash(k, y, 14) < 0.4 ? 30 : 0)))
  }
  for (let k = 0; k < 5; k++) {
    const x = X0 + 40 + k * 22
    if (hash(k, 3, 15) < 0.6) Wn(rect(x, 256, x + 6, 312))
  }
  for (const f of deferred) f()
}

// rose window: glass petals on a finer grid; the gaps are stone tracery
function buildRose(): string {
  const L = layer(grid(9), false)
  const cx = 294
  const cy = 468
  const R = 40
  paint(L, {
    bb: [cx - R, cy - R, cx + R, cy + R],
    f: (x, y) => {
      const dx = x - cx
      const dy = (y - cy) * 1.0
      const r = Math.hypot(dx, dy)
      if (r > R) return false
      const a = (Math.atan2(dy, dx) * DEG + 360) % 360
      if (r < 6) return true
      if (r > 24) return Math.abs(((a + 15) % 30) - 15) > 4.5 && r < R - 3
      if (r > 20) return false
      return Math.abs(((a + 30) % 60) - 30) > 8 && r > 9
    },
  })
  add('.rs{filter:var(--gr)}')
  return emit(L, 'rs')
}

// ------------------------------------------------------------------ near stone
function buildNear(nr: Layer, rmL: Layer) {
  let P = (s: Shape) => paint(nr, s)
  const E = (s: Shape) => paint(nr, s, 0)
  // --- left: pierced parapet with two pinnacles
  P(rect(-20, 836, 444, 852))
  P(rect(-20, 852, 436, H + 10))
  for (let x = 8; x < 410; x += 38) {
    E(rect(x, 868, x + 20, 892))
    E(poly(x, 869, x + 20, 869, x + 10, 856))
  }
  const pin = (cx: number, base: number, top: number, hw: number) => {
    P(rect(cx - hw, top + 70, cx + hw, base))
    P(poly(cx - hw - 4, top + 71, cx + hw + 4, top + 71, cx, top))
    P(ell(cx, top - 5, 4, 7))
    for (let k = 1; k < 4; k++) {
      const yy = lerp(top + 70, top, k / 4)
      const hw2 = (hw + 4) * (1 - k / 4)
      P(poly(cx - hw2, yy, cx - hw2 - 8, yy - 6, cx - hw2 + 2, yy - 11))
      P(poly(cx + hw2, yy, cx + hw2 + 8, yy - 6, cx + hw2 - 2, yy - 11))
    }
    P(rect(cx - hw - 4, base - 8, cx + hw + 4, base))
  }
  pin(414, 840, 676, 15)
  pin(150, 840, 716, 12)

  // --- right: cornice, frieze, wall
  P(rect(1176, 792, W + 20, 808))
  P(poly(1182, 807, W + 20, 807, W + 20, 826, 1194, 826))
  P(rect(1194, 825, W + 20, 848))
  P(rect(1200, 847, W + 20, H + 10))
  for (let x = 1206; x < W; x += 22) paint(rmL, rect(x, 832, x + 9, 842)) // dentil faces
  for (let x = 1214; x < W; x += 64) paint(rmL, rect(x, 868, x + 40, 871)) // a block course

  // --- the gargoyle: sitting up on the corner, facing left, head thrust out
  // (drawn at 1.12x about its front paws)
  const K = 1.12
  const OX = 1290
  const OY = 792
  const big = (sh: Shape): Shape => ({
    bb: [OX + (sh.bb[0] - OX) * K, OY + (sh.bb[1] - OY) * K, OX + (sh.bb[2] - OX) * K, OY + (sh.bb[3] - OY) * K],
    f: (x, y) => sh.f(OX + (x - OX) / K, OY + (y - OY) / K),
  })
  const P0 = P
  P = (sh: Shape) => P0(big(sh))
  P(ell(1392, 744, 46, 50)) // haunch
  P(poly(1356, 772, 1420, 768, 1440, 793, 1348, 793)) // hind foot
  P(ell(1340, 694, 78, 46, 52)) // torso, rising from the haunch to the chest
  P(ell(1300, 646, 46, 42)) // chest and shoulders
  P(caps([[1290, 636], [1262, 626]], 24, 22)) // neck
  P(ell(1236, 618, 34, 27, 6)) // skull
  P(ell(1246, 598, 26, 12, -12)) // brow ridge
  P(poly(1222, 604, 1180, 616, 1174, 632, 1218, 638)) // muzzle
  P(poly(1226, 646, 1184, 644, 1190, 658, 1232, 660)) // open lower jaw
  P(poly(1184, 632, 1192, 632, 1188, 643)) // fang
  P(caps([[1250, 598], [1268, 582], [1282, 558], [1284, 532]], 9, 2)) // horn
  P(caps([[1262, 602], [1290, 592], [1308, 572], [1312, 552]], 7, 2)) // far horn
  P(poly(1262, 614, 1294, 602, 1280, 626)) // ear
  // folded wings: two stone blades behind the shoulders, tips up and back
  P(poly(1288, 622, 1312, 582, 1342, 548, 1372, 518, 1386, 512, 1388, 548, 1394, 610, 1404, 668, 1376, 708, 1326, 676))
  P(poly(1330, 600, 1352, 566, 1376, 540, 1404, 524, 1414, 532, 1410, 580, 1414, 640, 1400, 680))
  // spines down the back
  for (const [x, y] of [[1408, 690], [1416, 712], [1424, 734]]) P(poly(x - 6, y, x + 10, y - 4, x + 4, y + 8))
  // front legs braced on the cornice
  P(caps([[1288, 656], [1278, 706], [1268, 756], [1262, 790]], 21, 12))
  P(ell(1250, 790, 22, 8))
  P(caps([[1314, 668], [1308, 730], [1300, 790]], 17, 10))
  P(ell(1290, 791, 16, 6))
  // tail along the cornice, the tip curled up
  P(caps([[1420, 778], [1462, 788], [1504, 791], [1544, 786], [1572, 772], [1582, 752]], 12, 3))

  // carved creases: wing ridges, jaw line, haunch, eye
  const crease = (pts: number[][]) => paint(rmL, big(caps(pts, 1.8, 1.8)))
  crease([[1290, 626], [1326, 676], [1378, 706]]) // wing against the flank
  crease([[1316, 600], [1346, 626]])
  crease([[1338, 574], [1372, 602]])
  crease([[1360, 550], [1392, 572]])
  crease([[1384, 528], [1406, 544]])
  crease([[1360, 770], [1372, 730], [1398, 708]])
  crease([[1196, 641], [1222, 642]])
  paint(rmL, big(ell(1228, 612, 4, 3)))
}

// ------------------------------------------------------------------ rain
function rainTile(id: string, w: number, hgt: number, n: number, fs: number, glyphs: string[], seed: number): string {
  const b = box(`#${id}`)
  const cols = Math.floor((w * 0.84) / (fs * 0.602))
  for (let i = 0; i < n; i++) {
    let s = ''
    for (let k = 0; k < cols; k++) s += hash(k, i, seed) < 0.15 ? glyphs[Math.floor(hash(k, i, seed + 1) * glyphs.length)] : ' '
    const y = fs * 1.2 + ((i + 0.5 * hash(i, 2, seed)) / n) * (hgt - fs * 3)
    const a = s.length - s.trimStart().length
    if (s.trim()) b.at(w * 0.06 + a * fs * 0.602, y, s.trim(), '', 12)
  }
  add(`#${id}{font-size:${fs}px}`)
  return `<pattern id="${id}" width="${w}" height="${hgt}" patternUnits="userSpaceOnUse">${b.html()}</pattern>`
}

function buildRain(): { defs: string; body: string } {
  const defs =
    rainTile('rain-a', 140, 170, 4, 11, ['|', "'", '|', '¦', ','], 31) +
    rainTile('rain-b', 230, 280, 3, 19, ['|', '│', '|'], 32) +
    '<radialGradient id="rain-fade" cx=".5" cy=".7" r=".55"><stop/><stop offset=".55"/><stop offset="1"/></radialGradient>' +
    '<mask id="rain-mask"><rect class="rm-k"/></mask>'
  add('#rain-fade>:nth-child(1){stop-color:#fff;stop-opacity:.22}#rain-fade>:nth-child(2){stop-color:#fff;stop-opacity:.45}#rain-fade>:nth-child(3){stop-color:#fff;stop-opacity:1}')
  add('.rm-k{x:0;y:0;width:1600px;height:900px;fill:url(#rain-fade)}')
  add('.rn{mask:url(#rain-mask);fill:var(--rn)}.rn rect{x:0}')
  // each sheet is just big enough to cover the scene over its whole run
  add('.ra{opacity:var(--rao)}.ra rect{y:-640px;width:1736px;height:1540px;fill:url(#rain-a);animation:rfa 1.1s linear infinite}@keyframes rfa{from{transform:rotate(.001deg)}to{transform:translate(-136px,640px) rotate(.001deg)}}')
  add('.rb{opacity:var(--rbo)}.rb rect{y:-1080px;width:1830px;height:1980px;fill:url(#rain-b);animation:rfb .6s linear infinite}@keyframes rfb{from{transform:rotate(.001deg)}to{transform:translate(-230px,1080px) rotate(.001deg)}}')
  return { defs, body: '<g class="rn"><g class="ra"><rect/></g><g class="rb"><rect/></g></g>' }
}

// ------------------------------------------------------------------ build
export function gargoyleSvg(): string {
  css = []

  // far skyline, two depths
  const gf = grid(18)
  const fb = layer(gf)
  const fa = layer(gf)
  const fw = layer(gf, false)
  skyline(fb, 860, 61, 34, 80, [548, 610], [430, 540], false)
  const near = skyline(fa, 860, 62, 44, 110, [618, 690], [500, 610], true)
  farWindows(fw, near)

  // mid + near share one grid so rims can be cut against both
  const gm = grid(16)
  const md = layer(gm)
  const mw = layer(gm)
  const nr = layer(gm)
  const rmL = layer(gm, false) // stepped, not diagonal: thin carved lines stay unbroken
  buildMid(md, mw)
  mw.tex = () => '▓'
  buildNear(nr, rmL)
  rimOf(md, rmL, [nr], 0)
  const piers = layer(gm)
  for (const x of [1446, 1472, 1500, 1528, 1556, 1584]) paint(piers, rect(x, x < 1470 ? 334 : 240, x + 2.6, H + 10))
  for (const x of [1500, 1524, 1548]) paint(piers, rect(x, 168, x + 2.6, 236))
  for (let i = 0; i < piers.q.length; i++) if (piers.q[i] && !nr.q[i]) rmL.q[i] = 1
  rimOf(nr, rmL, [], 0)

  const rain = buildRain()

  add('#sky-grad>:nth-child(1){stop-color:var(--s0)}#sky-grad>:nth-child(2){stop-color:var(--s1)}#sky-grad>:nth-child(3){stop-color:var(--s2)}#sky-grad>:nth-child(4){stop-color:var(--s3)}')
  add('.bg{x:-100px;y:-100px;width:1800px;height:1100px;fill:url(#sky-grad)}')
  add('#flash-grad>:nth-child(1){stop-color:var(--fl);stop-opacity:1}#flash-grad>:nth-child(2){stop-color:var(--fl);stop-opacity:.35}#flash-grad>:nth-child(3){stop-color:var(--fl);stop-opacity:0}')
  add('.fx{x:0;y:0;width:1600px;height:900px;fill:url(#flash-grad);opacity:0;animation:fx 15s linear infinite}')
  add('@keyframes fx{0%,84%{opacity:0}84.4%{opacity:var(--flo)}85%{opacity:.05}85.5%{opacity:var(--flo)}88%,100%{opacity:0}}')
  add('#haze-grad>:nth-child(1){stop-color:var(--hz);stop-opacity:0}#haze-grad>:nth-child(2){stop-color:var(--hz);stop-opacity:calc(var(--hzo)*.55)}#haze-grad>:nth-child(3){stop-color:var(--hz);stop-opacity:1}')
  add('.hz{x:0;y:0;width:1600px;height:900px;fill:url(#haze-grad)}')
  add('.fw{filter:var(--gw)}.mw{filter:var(--gw)}')
  add('.rfl{--rm:var(--rmf)}')
  add(`.lamp{font-size:14px;fill:var(--bm);filter:var(--gl);transform:translate(${LAMP[0] - 6}px,${LAMP[1] + 5}px)}`)

  const defs =
    '<linearGradient id="sky-grad" x2="0" y2="1"><stop/><stop offset=".36"/><stop offset=".7"/><stop offset="1"/></linearGradient>' +
    '<radialGradient id="flash-grad" cx=".82" cy=".2" r=".75"><stop/><stop offset=".45"/><stop offset="1"/></radialGradient>' +
    '<linearGradient id="haze-grad" x2="0" y2="1"><stop offset=".55"/><stop offset=".8"/><stop offset=".94"/></linearGradient>' +
    '<linearGradient id="beam-grad"><stop/><stop offset=".45"/><stop offset="1"/></linearGradient>' +
    rain.defs

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}'
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const body = [
    `<defs>${defs}</defs>`,
    '<rect class="bg"/>',
    '<rect class="fx"/>',
    buildClouds(),
    buildBolt(),
    buildBeam(),
    emit(fb, 'fb'),
    emit(fa, 'fa'),
    emit(fw, 'fw'),
    '<rect class="hz"/>',
    emit(md, 'md'),
    emit(mw, 'mw'),
    buildRose(),
    '<text class="lamp">●</text>',
    emit(nr, 'nr'),
    `<g id="rims">${emit(rmL, 'rm')}</g>`,
    '<use class="lit rfl" href="#rims"/>',
    rain.body,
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
