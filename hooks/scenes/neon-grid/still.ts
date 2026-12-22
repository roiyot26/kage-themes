// @ts-nocheck
// neon-grid.ts - "Neon Grid": a retro synthwave horizon as one CSS-animated
// glyph SVG. Dependency-free, deterministic: neonGridSvg() returns the same
// string on every call.
//
// Composition (1600x900, horizon at y 360, vanishing point 800,360):
//  - sky: a gradient with a few twinkling glyph stars, busiest in the margins
//  - the sun: quadrant-block rows on the horizon, each row its own color step;
//    growing sky-colored gaps slide down over its lower half
//  - wireframe mountains both sides: a quadrant-block body, box-drawing
//    flanks and contour rules; a bright band sweeps across them now and then
//  - the floor: rotated rows of box-drawing rules fan out from the vanishing
//    point, and full-width rules scroll toward the viewer in perspective.
//    A still veil of floor color over the grid dims the chat column
//  - palm silhouettes in the margins, a scanline sheen over everything
// Light: a pastel day - lavender to peach sky, mint hills, soft pink grid,
// white sun. Dark: purple-black night, magenta and cyan glow, orange-to-pink
// striped sun.
//
// Speed: only transform and opacity move, and nothing that moves sits inside a
// mask, a filter or a clip. The browser then slides finished layers; any other
// motion makes it redraw the whole picture on every frame. So the glows and
// fades below belong to parts that stay still.
//
// Host budget (same as forest.ts): every glyph row is one attribute-less
// <text> placed and colored by a `parent>:nth-child(i)` rule, glows are CSS
// drop-shadow, no ( ) [ ] { } may reach the markup after </style>.
// Grid metrics follow Menlo: advance .602em, full block from .77em above the
// baseline to .25em below, box-drawing rules centered .26em above it.

const W = 1600
const H = 900
const HZ = 360 // horizon
const VX = 800 // vanishing point x

// ------------------------------------------------------------------ utils
function mulberry(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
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
const DEG = 180 / Math.PI

// ------------------------------------------------------------------ palette
// sk1..3 sky top to horizon, fl1/fl2 floor horizon to bottom, ha sun halo,
// sa/sb/sc sun top/middle/bottom, sg sun glow, sk the sun's gaps, hz horizon rule, gh/gv grid
// rules, gg grid glow, mf/mr/mi mountain body/ridge/facets, ms shimmer, rg1/rg2 rule glow,
// pm palm, pg palm rim, st/st2 stars, sl scanlines, sh sheen.
const LIGHT: Record<string, string> = {
  sk1: '#c7bdf1', sk2: '#ecd2f0', sk3: '#ffd7c4',
  fl1: '#fde6df', fl2: '#d9f3e8', ha: 'rgba(255,255,255,.75)',
  sa: '#ffffff', sb: '#fff8f2', sc: '#ffd3e4', sg: 'rgba(255,255,255,.95)', sgr: '9px', rg1: '0', rg2: '0',
  sk: '#fff6f1', hz: '#f49ac0', gh: '#f28fba', gv: '#e6a0d0', gg: 'rgba(255,255,255,.9)',
  mf: '#d3f1e5', mr: '#62b89e', mi: '#8fcfb9', mc: '#b5e3d3', ms: '#ffffff',
  pm: '#9584cc', pg: 'rgba(255,255,255,.6)',
  st: '#ffffff', st2: '#fff4fb', sl: 'rgba(110,80,160,.045)', sh: 'rgba(255,255,255,.2)',
}
const DARK: Record<string, string> = {
  sk1: '#07030f', sk2: '#170828', sk3: '#4b0f4e',
  fl1: '#1d0629', fl2: '#05020a', ha: 'rgba(255,70,150,.32)',
  sa: '#ffd84a', sb: '#ff8a3a', sc: '#ff2f8e', sg: 'rgba(255,60,140,.7)', sgr: '18px', rg1: '.1', rg2: '.32',
  sk: '#64194f', hz: '#ff5ee0', gh: '#ff2bd1', gv: '#25d4ff', gg: 'rgba(255,60,220,.85)',
  mf: '#0e0519', mr: '#3fe6ff', mi: '#8b3fe8', mc: '#4a2288', ms: '#e9fbff',
  pm: '#06020c', pg: 'rgba(255,70,210,.9)',
  st: '#ffffff', st2: '#9ff2ff', sl: 'rgba(0,0,0,.22)', sh: 'rgba(255,190,255,.05)',
}

// ------------------------------------------------------------------ CSS sink
let css: string[] = []
const add = (s: string) => css.push(s)

type Grid = { cw: number; lh: number; fs: number; x0: number; y0: number; cols: number; rows: number; ch: string[][]; ro: string[][] }
function grid(fs: number, x0: number, y0: number, cols: number, rows: number): Grid {
  return {
    cw: fs * 0.602, lh: fs, fs, x0, y0, cols, rows,
    ch: Array.from({ length: rows }, () => Array(cols).fill(' ')),
    ro: Array.from({ length: rows }, () => Array(cols).fill('')),
  }
}
function put(g: Grid, c: number, r: number, ch: string, ro: string) {
  if (c < 0 || r < 0 || c >= g.cols || r >= g.rows || ch === ' ') return
  g.ch[r][c] = ch
  g.ro[r][c] = ro
}
// one <text> per (row, role), trimmed to its first and last glyph
function emit(sel: string, g: Grid, decl: (ro: string, r: number) => string = (ro) => `fill:var(--${ro})`): string {
  const kids: string[] = []
  for (let r = 0; r < g.rows; r++) {
    const roles = new Map<string, number[]>()
    for (let c = 0; c < g.cols; c++) {
      const ro = g.ro[r][c]
      if (!ro) continue
      if (!roles.has(ro)) roles.set(ro, [])
      roles.get(ro).push(c)
    }
    for (const [ro, cs] of roles) {
      const a = cs[0]
      const b = cs[cs.length - 1]
      let s = ''
      for (let c = a; c <= b; c++) s += g.ro[r][c] === ro ? g.ch[r][c] : ' '
      kids.push(`<text>${esc(s)}</text>`)
      const x = g.x0 + a * g.cw
      const y = g.y0 + r * g.lh + g.fs * 0.77
      add(`${sel}>:nth-child(${kids.length}){transform:translate(${f1(x)}px,${f1(y)}px);${decl(ro, r)}}`)
    }
  }
  add(`${sel}>text{font-size:${g.fs}px}`)
  return `<g class="${sel.slice(1)}">${kids.join('')}</g>`
}

// 2x2 sub-cells per glyph cell to quadrant blocks (UL=1, UR=2, LL=4, LR=8)
const QUAD = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'
function rasterQuads(g: Grid, ro: string, inside: (x: number, y: number) => boolean, box?: number[]) {
  const [bx0, by0, bx1, by1] = box || [g.x0, g.y0, g.x0 + g.cols * g.cw, g.y0 + g.rows * g.lh]
  const c0 = Math.max(0, Math.floor((bx0 - g.x0) / g.cw))
  const c1 = Math.min(g.cols - 1, Math.ceil((bx1 - g.x0) / g.cw))
  const r0 = Math.max(0, Math.floor((by0 - g.y0) / g.lh))
  const r1 = Math.min(g.rows - 1, Math.ceil((by1 - g.y0) / g.lh))
  const sw = g.cw / 2
  const sh = g.lh / 2
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      let m = 0
      for (let q = 0; q < 4; q++) {
        const sx = g.x0 + c * g.cw + (q & 1) * sw
        const sy = g.y0 + r * g.lh + (q >> 1) * sh
        let n = 0
        for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) if (inside(sx + ox * sw, sy + oy * sh)) n++
        if (n >= 2) m |= 1 << q
      }
      if (m) put(g, c, r, QUAD[m], ro)
    }
  }
}

// ------------------------------------------------------------------ sky + stars
function buildStars(): string {
  const rnd = mulberry(77)
  const kids: string[] = []
  const glyphs = ['·', '·', '+', '*', '•', '+', '·']
  let tries = 0
  while (kids.length < 30 && tries++ < 2000) {
    const x = rnd() * W
    const y = 18 + rnd() * 250
    // keep the sun and its halo clear, thin the chat column
    if (Math.hypot(x - VX, y - 265) < 230) continue
    if (x > 470 && x < 1130 && rnd() < 0.6) continue
    const ch = glyphs[Math.floor(rnd() * glyphs.length)]
    const fs = ch === '·' ? 18 + rnd() * 8 : 9 + rnd() * 7
    const dur = 2.6 + rnd() * 4.5
    const del = -rnd() * dur
    const ro = rnd() < 0.3 ? 'st2' : 'st'
    kids.push(`<text>${ch}</text>`)
    add(`.sr>:nth-child(${kids.length}){transform:translate(${f1(x)}px,${f1(y)}px);font-size:${f1(fs)}px;fill:var(--${ro});animation:tw ${f1(dur)}s ease-in-out ${f1(del)}s infinite alternate}`)
  }
  add('@keyframes tw{0%,35%{opacity:.95}100%{opacity:.15}}')
  return `<g class="sr">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ the sun
const SUN_R = 168
const SUN_CY = HZ - 96
function buildSun(): string {
  const fs = 14
  const top = SUN_CY - SUN_R
  const g = grid(fs, VX - SUN_R - 20, top - 4, Math.ceil((2 * SUN_R + 40) / (fs * 0.602)), Math.ceil((HZ - top + 4) / fs))
  // align the grid so the last row ends right on the horizon
  g.y0 = HZ - g.rows * g.lh
  rasterQuads(g, 'sun', (x, y) => y <= HZ && (x - VX) ** 2 + (y - SUN_CY) ** 2 <= SUN_R * SUN_R)
  const body = emit('.su', g, (_ro, r) => {
    const t = clamp((g.y0 + (r + 0.5) * g.lh - top) / (HZ - top), 0, 1)
    const fill = t < 0.5
      ? `color-mix(in srgb,var(--sb) ${Math.round(t * 200)}%,var(--sa))`
      : `color-mix(in srgb,var(--sc) ${Math.round((t - 0.5) * 200)}%,var(--sb))`
    return `fill:${fill}`
  })
  // the stripe gaps: each grows from a hairline at the sun's waist to a wide
  // band at the horizon, staggered so the slide never restarts visibly
  const N = 6
  const D = 15
  const y0 = SUN_CY - 26
  const kf: string[] = []
  for (let k = 0; k <= 10; k++) {
    const t = k / 10
    const y = y0 + (HZ - y0) * t
    const h = 0.4 + 13 * t ** 1.3
    // as wide as the sun is at that height
    const half = Math.sqrt(Math.max(0, SUN_R ** 2 - (y - SUN_CY) ** 2)) + 3
    kf.push(`${k * 10}%{transform:translate(${VX}px,${f1(y - h / 2)}px) scale(${f1(half)},${f1(h)})}`)
  }
  add(`@keyframes sg{${kf.join('')}}`)
  add(`.sm>rect{x:-1px;width:2px;height:1px;fill:var(--sk);animation:sg ${D}s linear infinite}`)
  let rects = ''
  for (let i = 0; i < N; i++) {
    rects += '<rect/>'
    add(`.sm>:nth-child(${i + 1}){animation-delay:${f1((-i * D) / N)}s}`)
  }
  add('.sun-glow{filter:drop-shadow(0 0 var(--sgr) var(--sg))}')
  return `<g class="sun-glow">${body}</g><g class="sm">${rects}</g>`
}

// ------------------------------------------------------------------ mountains
// Each mountain is a triangle in grid cells: apex column, height in rows and
// columns per row on each flank. One column per row is exactly the slope of
// the diagonal box glyph; two columns per row is drawn as an underscore and a
// diagonal, a clean stair. The bodies overlap, so back flanks show through as
// facet lines - the wireframe.
const MFS = 18
const MCW = MFS * 0.602
const MROWS = 9
const MTNS = [
  // left range
  [5, 8, 1, 2], [16, 6, 2, 1], [25, 7, 1, 2], [33, 5, 2, 2], [40, 4, 1, 2], [47, 3, 2, 2], [54, 2, 2, 2],
  // right range
  [89, 2, 2, 2], [96, 3, 2, 1], [104, 4, 2, 2], [111, 6, 2, 1], [121, 8, 1, 2], [131, 5, 2, 1], [139, 7, 1, 1], [147, 6, 2, 1],
]
function buildMountains(): { fill: string; wire: string } {
  const y0 = HZ - MROWS * MFS
  const cols = Math.ceil(W / MCW) + 1
  const tri = MTNS.map(([pc, hr, ml, mr]) => ({ pc, hr, ml, mr, ax: pc * MCW, ay: HZ - hr * MFS }))
  const inTri = (t, x: number, y: number) => {
    if (y > HZ || y < t.ay) return false
    const dy = (y - t.ay) / MFS
    return x >= t.ax - dy * t.ml * MCW && x <= t.ax + dy * t.mr * MCW
  }
  const inside = (x: number, y: number) => tri.some((t) => inTri(t, x, y))
  const g = grid(MFS, 0, y0, cols, MROWS)
  rasterQuads(g, 'mf', inside)
  const fill = emit('.mf', g)

  const w = grid(MFS, 0, y0, cols, MROWS)
  // a cell is hidden behind a nearer (taller) mountain when its center is
  // inside another body by more than half a cell
  const covered = (self, c: number, r: number) => {
    const x = (c + 0.5) * MCW
    const y = y0 + (r + 0.5) * MFS
    return tri.some((t) => t !== self && t.hr > self.hr && inTri(t, x, y - MFS * 0.55) && inTri(t, x - MCW * 0.6, y) && inTri(t, x + MCW * 0.6, y))
  }
  const draw = (t, c: number, r: number, ch: string) => {
    if (covered(t, c, r)) return
    put(w, c, r, ch, 'mi')
  }
  // back to front: low mountains first
  for (const t of [...tri].sort((a, b) => a.hr - b.hr)) {
    const pr = MROWS - t.hr
    for (let j = 0; j < t.hr; j++) {
      const r = pr + j
      // left flank rises to the right
      if (t.ml === 1) draw(t, t.pc - 1 - j, r, '╱')
      else {
        draw(t, t.pc - 1 - 2 * j, r, '╱')
        draw(t, t.pc - 2 - 2 * j, r, '_')
      }
      if (t.mr === 1) draw(t, t.pc + j, r, '╲')
      else {
        draw(t, t.pc + 2 * j, r, '╲')
        draw(t, t.pc + 2 * j + 1, r, '_')
      }
    }
  }
  // contour rules through the bodies, every other row
  for (let r = MROWS - 2; r > 1; r -= 2) {
    for (let c = 0; c < cols; c++) {
      if (w.ro[r][c]) continue
      const x = (c + 0.5) * MCW
      const y = y0 + (r + 0.5) * MFS
      if (inside(x - MCW, y - MFS * 0.6) && inside(x + MCW, y - MFS * 0.6)) put(w, c, r, '─', 'mc')
    }
  }
  // the topmost wire glyph of each column is the ridge
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < MROWS; r++) {
      if (!w.ro[r][c]) continue
      const x = (c + 0.5) * MCW
      // only when nothing of the body sits above it
      if (!inside(x, y0 + r * MFS - 4)) w.ro[r][c] = 'mr'
      break
    }
  }
  const wire = emit('.mw', w)
  return { fill, wire }
}

// ------------------------------------------------------------------ the floor
// floor rules: horizontal ones at depth z sit at y = HZ + K/z
const K = 300
const ZN = 0.5
const NL = 16
const SPEED = 0.42 // depth units per second
function buildFloor(): string {
  const fs = 16
  const cw = fs * 0.602
  const mid = fs * 0.26
  const kids: string[] = []
  // rays fanning out of the vanishing point (static: they run along the scroll)
  const S = 230
  const NR = 37
  const ray = '─'
  for (let i = -NR; i <= NR; i++) {
    const bx = VX + i * S // where the ray meets the bottom edge
    const dx = bx - VX
    const dy = H - HZ
    let t = 1
    if (bx < 0) t = (0 - VX) / dx
    if (bx > W) t = (W - VX) / dx
    const len = Math.hypot(dx * t, dy * t)
    const ang = Math.atan2(dy, dx) * DEG
    const n = Math.ceil(len / cw) + 1
    kids.push(`<text>${ray.repeat(n)}</text>`)
    add(`.fr>:nth-child(${kids.length}){transform:translate(${VX}px,${HZ}px) rotate(${f2(ang)}deg) translateY(${f1(mid)}px)}`)
  }
  const rays = `<g class="fr">${kids.join('')}</g>`
  add(`.fr>text{font-size:${fs}px;fill:var(--gv)}`)

  // scrolling rules: each a bar with its glow painted in, drawn at its largest
  // so it only ever shrinks, and kept as a layer. One shared keyframe walks a rule from the far haze to
  // past the bottom edge; staggered delays keep NL of them in flight
  const ZF = ZN + NL
  const D = NL / SPEED
  const M = 40
  const BIG = 2.6
  const kf: string[] = []
  for (let k = 0; k <= M; k++) {
    // sample densely where the rule moves fast
    const z = ZF * (ZN / ZF) ** (k / M)
    const pct = ((ZF - z) / (ZF - ZN)) * 100
    const y = HZ + K / z
    const s = clamp(1.7 / Math.sqrt(z), 0.55, 2.6)
    const op = clamp(1.25 - (z - 1) / 12, 0, 1) ** 1.6
    kf.push(`${f2(pct)}%{transform:translateY(${f1(y)}px) scaleY(${f2(s / BIG)});opacity:${f2(op)}}`)
  }
  add(`@keyframes fz{${kf.join('')}}`)
  const hk: string[] = []
  for (let i = 0; i < NL; i++) {
    hk.push('<rect/>')
    add(`.fh>:nth-child(${i + 1}){animation-delay:${f2((-i * D) / NL)}s}`)
  }
  add(`.fh>rect{y:-20px;width:${W}px;height:40px;fill:url(#rule-grad);opacity:0;will-change:transform,opacity;animation:fz ${f1(D)}s linear infinite}`)
  add('#rule-grad>*{stop-color:var(--gh)}#rule-grad>:nth-child(1),#rule-grad>:nth-child(8){stop-opacity:0}#rule-grad>:nth-child(2),#rule-grad>:nth-child(7){stop-opacity:var(--rg1)}#rule-grad>:nth-child(3),#rule-grad>:nth-child(6){stop-opacity:var(--rg2)}')
  const hz = `<text class="hzl">${'━'.repeat(Math.ceil(W / cw) + 2)}</text>`
  add(`.hzl{font-size:${fs}px;fill:var(--hz);transform:translateY(${f1(HZ + mid)}px);opacity:.9}`)
  return `${rays}<g class="fh">${hk.join('')}</g><rect class="flo vx"/><rect class="flo vy"/>${hz}`
}

// ------------------------------------------------------------------ palms
type Palm = { bx: number; by: number; cx: number; cy: number; lean: number; s: number; fronds: number[][] }
// fronds: angle above horizontal, length, droop
const PALMS: Palm[] = [
  // right margin, tall
  { bx: 1466, by: 930, cx: 1376, cy: 226, lean: 64, s: 1, fronds: [[160, 196, 1.15], [138, 178, 1.3], [112, 132, 1.1], [86, 92, 0.6], [62, 150, 1.2], [36, 196, 1.2], [12, 176, 1.35], [186, 150, 1.25], [-14, 130, 1.3]] },
  // right margin, short
  { bx: 1584, by: 930, cx: 1550, cy: 520, lean: 24, s: 0.6, fronds: [[160, 190, 1.2], [128, 160, 1.25], [92, 100, 0.7], [52, 170, 1.2], [20, 190, 1.3], [190, 150, 1.3]] },
  // left margin, beside the sidebar
  { bx: 350, by: 930, cx: 392, cy: 302, lean: -42, s: 0.84, fronds: [[162, 196, 1.15], [138, 172, 1.25], [110, 128, 1.1], [84, 84, 0.6], [56, 150, 1.25], [28, 132, 1.25], [4, 112, 1.35], [188, 150, 1.3]] },
  // under the sidebar
  { bx: 92, by: 930, cx: 134, cy: 446, lean: -28, s: 0.6, fronds: [[160, 190, 1.2], [126, 160, 1.25], [90, 100, 0.7], [50, 170, 1.2], [18, 190, 1.3], [192, 150, 1.3]] },
]
function palmInside(p: Palm) {
  // trunk: quadratic curve base -> crown, bowed by `lean`
  const tr: number[][] = []
  for (let i = 0; i <= 60; i++) {
    const t = i / 60
    const mx = (p.bx + p.cx) / 2 + p.lean
    const my = (p.by + p.cy) / 2
    const x = (1 - t) ** 2 * p.bx + 2 * (1 - t) * t * mx + t * t * p.cx
    const y = (1 - t) ** 2 * p.by + 2 * (1 - t) * t * my + t * t * p.cy
    tr.push([x, y, (26 - 13 * t) * p.s])
  }
  // fronds: a spine that arcs out and droops; leaflets hang from its lower
  // side as separate strands, longest mid-frond
  const fr = p.fronds.map(([a, L, droop]) => {
    const pts: number[][] = []
    const ar = a / DEG
    const len = L * p.s
    for (let i = 0; i <= 30; i++) {
      const t = i / 30
      pts.push([p.cx + Math.cos(ar) * len * t, p.cy - Math.sin(ar) * len * t + droop * len * 0.62 * t * t])
    }
    let lo = [1e9, 1e9, -1e9, -1e9]
    for (const [x, y] of pts) lo = [Math.min(lo[0], x), Math.min(lo[1], y), Math.max(lo[2], x), Math.max(lo[3], y)]
    return { pts, len, box: [lo[0] - 40 * p.s, lo[1] - 10, lo[2] + 40 * p.s, lo[3] + 40 * p.s] }
  })
  const near = (pts: number[][], x: number, y: number) => {
    let best = 1e9
    let bt = 0
    let side = 0
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i]
      const [bx, by] = pts[i + 1]
      const vx = bx - ax
      const vy = by - ay
      const u = clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy), 0, 1)
      const d = Math.hypot(ax + vx * u - x, ay + vy * u - y)
      if (d < best) {
        best = d
        bt = (i + u) / (pts.length - 1)
        const cr = vx * (y - ay) - vy * (x - ax)
        side = vx >= 0 ? cr : -cr
      }
    }
    return { d: best, t: bt, low: side > 0 }
  }
  return (x: number, y: number) => {
    // trunk with ring notches
    if (y > p.cy) {
      for (let i = 0; i < tr.length; i++) {
        const [tx, ty, w] = tr[i]
        if (Math.abs(y - ty) < 7) {
          const ring = ((y - p.cy) / (11 * p.s + 4)) % 1 < 0.3 ? 0.72 : 1
          if (Math.abs(x - tx) < w * 0.5 * ring) return true
        }
      }
    }
    if (Math.hypot(x - p.cx, y - p.cy - 4 * p.s) < 11 * p.s) return true
    for (const f of fr) {
      if (x < f.box[0] || x > f.box[2] || y < f.box[1] || y > f.box[3]) continue
      const q = near(f.pts, x, y)
      if (q.t > 0.995) continue
      const env = Math.sin(Math.PI * clamp(q.t * 0.95 + 0.05, 0, 1)) ** 0.8
      if (q.d < (3.5 + 2.5 * (1 - q.t)) * p.s) return true // the rachis
      if (!q.low) continue
      // the blade hangs below the spine; its edge is a sawtooth of leaflet
      // tips raked toward the frond tip
      const ph = (q.t * f.len) / (17 * p.s)
      const saw = 0.25 + 0.75 * (ph % 1)
      if (q.d < (5 + 25 * env * saw) * p.s) return true
    }
    return false
  }
}
function buildPalms(): string {
  const fs = 18
  const g = grid(fs, 0, 150, Math.ceil(W / (fs * 0.602)) + 1, Math.ceil((H - 150) / fs) + 1)
  for (const p of PALMS) {
    const reach = 200 * p.s
    rasterQuads(g, 'pm', palmInside(p), [Math.min(p.bx, p.cx) - reach, p.cy - reach, Math.max(p.bx, p.cx) + reach, H])
  }
  add('.pa{filter:drop-shadow(0 0 2px var(--pg)) drop-shadow(0 0 7px var(--pg))}')
  return emit('.pa', g)
}

// ------------------------------------------------------------------ build
export function neonGridSvg(): string {
  css = []
  const stars = buildStars()
  const sun = buildSun()
  const mtn = buildMountains()
  const floor = buildFloor()
  const palms = buildPalms()

  const SLICE = 80
  const slices = Array.from({ length: W / SLICE }, (_, i) => i * SLICE)
  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}.fr{filter:drop-shadow(0 0 3px var(--gg))}.mw{filter:drop-shadow(0 0 3px var(--mr))}.hzl{filter:drop-shadow(0 0 6px var(--gg))}}` +
    `text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}` +
    // sky, floor, halo
    `.sky{width:${W}px;height:${HZ}px;fill:url(#sky-grad)}` +
    `.flo{y:${HZ}px;width:${W}px;height:${H - HZ}px;fill:url(#floor-grad)}` +
    `#sky-grad>:nth-child(1){stop-color:var(--sk1)}#sky-grad>:nth-child(2){stop-color:var(--sk2)}#sky-grad>:nth-child(3){stop-color:var(--sk3)}` +
    `#floor-grad>:nth-child(1){stop-color:var(--fl1)}#floor-grad>:nth-child(2){stop-color:var(--fl2)}` +
    `.hal{cx:${VX}px;cy:${HZ - 40}px;rx:560px;ry:250px;fill:url(#halo-grad)}` +
    `#halo-grad>:nth-child(1){stop-color:var(--ha)}#halo-grad>:nth-child(2){stop-color:var(--ha);stop-opacity:0}` +
    // the grid fade: dim the chat column, fade into the horizon haze
    `.vx{mask:url(#veil-x)}.vy{mask:url(#veil-y)}` +
    `.mx{y:${HZ - 20}px;width:${W}px;height:${H - HZ + 40}px;fill:url(#fade-x)}` +
    `.my{y:${HZ - 20}px;width:${W}px;height:${H - HZ + 40}px;fill:url(#fade-y)}` +
    `#fade-x>*,#fade-y>*{stop-color:#fff;stop-opacity:0}#fade-x>:nth-child(3),#fade-x>:nth-child(4){stop-opacity:.84}` +
    `#fade-y>:nth-child(1){stop-opacity:1}#fade-y>:nth-child(2){stop-opacity:.65}` +
    // ridge shimmer: a bright copy of the wire, seen through a sweeping band
    `.shm{--mr:var(--ms);--mi:var(--ms);--mc:var(--ms)}.shm>use{filter:none}.shm>g{opacity:0;animation:sw 13s linear infinite}` +
    slices.map((x, i) => `.shm>:nth-child(${i + 1}){clip-path:url(#sl${i});animation-delay:${f2((x / (W + 340)) * 7.15)}s}`).join('') +
    `@keyframes sw{0%,13%,100%{opacity:0}6.5%{opacity:.75}}` +
    // scanlines + sheen
    `.scn{width:${W}px;height:${H}px;fill:url(#scan-lines);pointer-events:none}` +
    `#scan-lines rect{width:4px;height:1px;fill:var(--sl)}` +
    `.shn{width:${W}px;height:240px;fill:url(#sheen-grad);animation:sn 17s linear infinite}` +
    `#sheen-grad>*{stop-color:var(--sh);stop-opacity:0}#sheen-grad>:nth-child(2){stop-opacity:1}` +
    `@keyframes sn{from{transform:translateY(-260px)}to{transform:translateY(${H + 20}px)}}`
  const clips = slices.map((x, i) => `<clipPath id="sl${i}"><rect x="${x}" y="${HZ - 200}" width="${SLICE}" height="220"/></clipPath>`).join('')
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const defs =
    '<defs>' +
    '<linearGradient id="sky-grad" x2="0" y2="1"><stop/><stop offset=".58"/><stop offset="1"/></linearGradient>' +
    '<linearGradient id="floor-grad" x2="0" y2="1"><stop/><stop offset=".7"/></linearGradient>' +
    '<radialGradient id="halo-grad"><stop/><stop offset="1"/></radialGradient>' +
    '<linearGradient id="fade-x"><stop/><stop offset=".21"/><stop offset=".32"/><stop offset=".68"/><stop offset=".79"/><stop offset="1"/></linearGradient>' +
    '<linearGradient id="fade-y" x2="0" y2="1"><stop offset=".04"/><stop offset=".1"/><stop offset=".3"/></linearGradient>' +
    '<linearGradient id="sheen-grad" x2="0" y2="1"><stop/><stop offset=".5"/><stop offset="1"/></linearGradient>' +
    '<pattern id="scan-lines" width="4" height="3" patternUnits="userSpaceOnUse"><rect/></pattern>' +
    '<mask id="veil-x" maskUnits="userSpaceOnUse"><rect class="mx"/></mask>' +
    '<mask id="veil-y" maskUnits="userSpaceOnUse"><rect class="my"/></mask>' +
    clips +
    '<linearGradient id="rule-grad" x2="0" y2="1"><stop/><stop offset=".25"/><stop offset=".44"/><stop offset=".45"/><stop offset=".55"/><stop offset=".56"/><stop offset=".75"/><stop offset="1"/></linearGradient>' +
    '</defs>'

  // the wire layer gets an id so the shimmer can reuse it
  const wire = mtn.wire.replace('<g class="mw">', '<g class="mw" id="mtn-wire">')
  const body = [
    defs,
    '<rect class="sky"/>',
    '<ellipse class="hal"/>',
    stars,
    sun,
    mtn.fill,
    wire,
    `<g class="shm">${slices.map(() => '<g><use href="#mtn-wire"/></g>').join('')}</g>`,
    '<rect class="flo"/>',
    floor,
    palms,
    '<rect class="scn"/>',
    '<rect class="shn"/>',
  ]
  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${css.join('')}${head}${reduce}</style>${body.join('')}</svg>`
  // sanitize the art: no comment markers, no bracket characters after </style>
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/+').replace(/\*\//g, '+/')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
