// hyperspace.ts - the view from an original cockpit, drawn in text glyphs, as
// one CSS-animated SVG. Dependency-free, deterministic: hyperspaceSvg() returns
// the same string on every call.
//
// Built for the host budget described in kage-themes/hooks/forest.ts: glyph
// rows are attribute-less <text> elements placed and colored by
// `parent>:nth-child(i)` rules, glows are CSS drop-shadow, no bracket
// characters reach the markup, and the stylesheet does the work.
//
// One SVG, two scenes, switched by prefers-color-scheme:
//  - dark: mid-jump. Star streaks radiate from a vanishing point at 800,430,
//    each one rotated row of dots and dashes that slides outward and fades.
//    A still veil in the color of space keeps them faint over the chat column
//    (x 450-1150) and strong in the margins.
//  - light: dropped out over a desert world at sunset. Two suns low on the
//    horizon in the right side window, mesas and dune ridges built from
//    eighth-block rows, a peach-to-violet sky, heat shimmer on the horizon.
//  - both: the cockpit frame (canopy beam, two slanted pillars, corner
//    consoles) is a quadrant-block shader on a shared grid, silhouetted with a
//    rim light; instrument clusters sit on the beam and the consoles.
//
// Speed: only transform and opacity move, and no streak sits inside a mask or a
// filter; its glow is painted in as a soft stroke. A layer that only slides is
// cheap, one that changes size is drawn again each time, so a streak slides
// smoothly but grows in small steps. The streaks are paths in the shapes of
// Menlo's dot and dashes, because scaled <text> costs far more to draw again.
//
// Grid metrics follow Menlo: advance .602em, full block from .77em above the
// baseline to .25em below.
// @ts-nocheck

const W = 1600
const H = 900
// per-layer glyph grids: nearer things get bigger cells
function grid(fs: number) {
  const cw = fs * 0.602
  return { fs, cw, lh: fs, bl: fs * 0.77, cols: Math.ceil(W / cw) + 1, rows: Math.ceil(H / fs) + 1 }
}
type Grid = ReturnType<typeof grid>
const VX = 800
const VY = 430

// ------------------------------------------------------------------ utils
function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}
function vnoise(x: number, s = 0): number {
  const xi = Math.floor(x)
  const xf = x - xi
  const u = xf * xf * (3 - 2 * xf)
  const a = hash(xi, 0, s)
  const b = hash(xi + 1, 0, s)
  return a + (b - a) * u
}
const f1 = (v: number) => {
  const s = String(Math.round(v * 10) / 10)
  return s === '-0' ? '0' : s
}
const f3 = (v: number) => String(Math.round(v * 1000) / 1000)
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const mix = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
  const A = p(a)
  const B = p(b)
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')
}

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

// ------------------------------------------------------------------ char layers
// One layer = one color role on its own grid; it emits one <text> per
// non-empty row, trimmed to its first and last glyph.
type Layer = { g: Grid; ch: string[] }
const layers: Record<string, Layer> = {}
function L(name: string, fs = 18): Layer {
  if (!layers[name]) {
    const g = grid(fs)
    layers[name] = { g, ch: Array(g.cols * g.rows).fill(' ') }
  }
  return layers[name]
}
function put(name: string, c: number, r: number, ch: string) {
  const { g, ch: a } = L(name)
  if (c < 0 || r < 0 || c >= g.cols || r >= g.rows) return
  a[r * g.cols + c] = ch
}
function emitLayer(name: string, decl: (r: number, i: number) => string = () => ''): string {
  const { g, ch } = L(name)
  const b = box(`.l-${name}`)
  let i = 0
  for (let r = 0; r < g.rows; r++) {
    let a = -1
    let e = -1
    for (let c = 0; c < g.cols; c++) {
      if (ch[r * g.cols + c] === ' ') continue
      if (a < 0) a = c
      e = c
    }
    if (a < 0) continue
    const s = ch.slice(r * g.cols + a, r * g.cols + e + 1).join('')
    b.at(a * g.cw, r * g.lh + g.bl, s, decl(r, i++))
  }
  add(`.l-${name}{fill:var(--${name});font-size:${g.fs}px}`)
  return `<g class="l-${name}">${b.html()}</g>`
}

// ------------------------------------------------------------------ palette
const LIGHT: Record<string, string> = {
  // frame and instruments (silhouette against a sunset)
  fr: '#3a2a3d', frd: '#5b4157', rim: 'drop-shadow(0 0 1.5px #ffcf9e) drop-shadow(0 0 7px #ff9f6ecc)',
  ink: '#c9a9a8', ink2: '#8f7184',
  la: '#ffb347', lc: '#5fe0d0', lr: '#ff6a5c', lg: '#9be38a',
  gla: 'drop-shadow(0 0 3px #ffa53a)', glc: 'drop-shadow(0 0 3px #3fd8c6)', glr: 'drop-shadow(0 0 3px #ff4f40)',
  // desert
  s0: '#c7bbe0', s1: '#e5c6d9', s2: '#f8d2bd', s3: '#fde0bb',
  cl: '#fff1e6', clo: '.75',
  d0: '#d5b3c6', d1: '#efc4a9', s1d: '#dca59d', d2: '#efbb94', s2d: '#d89c88', d3: '#e9ae85', s3d: '#cf8f78',
  rp: '#f6cfa8', sh: '#fff3d6',
}
const DARK: Record<string, string> = {
  fr: '#070a13', frd: '#1a2234', rim: 'drop-shadow(0 0 1px #6f9cff) drop-shadow(0 0 6px #3d6dd699)',
  ink: '#7f93bb', ink2: '#45547a',
  la: '#ffb547', lc: '#58f0ff', lr: '#ff5a64', lg: '#7dff9a',
  gla: 'drop-shadow(0 0 3px #ffa53a) drop-shadow(0 0 9px #ffa53a88)',
  glc: 'drop-shadow(0 0 3px #2ee6ff) drop-shadow(0 0 9px #2ee6ff88)',
  glr: 'drop-shadow(0 0 3px #ff3d4c) drop-shadow(0 0 9px #ff3d4c88)',
  k1: '#f4f8ff', k2: '#a9c8ff', k3: '#86e6ff', k4: '#8b8dff',
}

// ------------------------------------------------------------------ cockpit frame
// pillar centerlines and half widths, canopy beam bottom, console tops
const pillarL = (y: number) => 404 - y * 0.115
const pillarR = (y: number) => 1196 + y * 0.115
const pillarW = (y: number) => 22 + y * 0.014
function beamBottom(x: number): number {
  let b = 42
  const dl = Math.max(0, 345 - x) / 300
  const dr = Math.max(0, x - 1255) / 345
  b += 230 * dl * dl + 210 * dr * dr
  // gussets where the pillars meet the beam
  for (const px of [pillarL(40), pillarR(40)]) {
    const d = Math.abs(x - px)
    if (d < 96) b += ((96 - d) / 96) ** 2 * 58
  }
  return b
}
const consoleL = (x: number) => 796 + Math.max(0, x - 400) ** 2 / 30
const consoleR = (x: number) => 770 + Math.max(0, 1236 - x) ** 2 / 34
function inFrame(x: number, y: number): boolean {
  if (y < beamBottom(x)) return true
  if (Math.abs(x - pillarL(y)) < pillarW(y)) return true
  if (Math.abs(x - pillarR(y)) < pillarW(y)) return true
  if (x < 470 && y > consoleL(x)) return true
  if (x > 1130 && y > consoleR(x)) return true
  return false
}

const FRAME_FS = 24
function buildFrame() {
  const g = L('fr', FRAME_FS).g
  L('frd', FRAME_FS)
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) {
      let q = 0
      for (let k = 0; k < 4; k++) {
        const x = c * g.cw + ((k & 1) + 0.5) * (g.cw / 2)
        const y = r * g.lh + ((k >> 1) + 0.5) * (g.lh / 2)
        if (inFrame(x, y)) q |= 1 << k
      }
      if (q) put('fr', c, r, QUAD[q])
    }
  }
  // panel detail: a seam along the beam, rivets down the pillars, console lips
  for (let c = 0; c < g.cols; c++) {
    const x = (c + 0.5) * g.cw
    if (x < 520 || x > 1080) put('frd', c, 0, hash(c, 0, 3) < 0.1 ? '▪' : '▁')
    const lip = (fn: (x: number) => number) => {
      const y = fn(x) + 16
      const r = Math.floor(y / g.lh)
      if (r < g.rows && inFrame(x, y) && inFrame(x, y + 24)) put('frd', c, r, '─')
    }
    if (x < 440 && x > 240) lip(consoleL)
    if (x > 1180) lip(consoleR)
  }
  for (let r = 4; r < g.rows; r += 3) {
    const y = r * g.lh + g.lh / 2
    if (y > 740) break
    for (const px of [pillarL(y), pillarR(y)]) put('frd', Math.floor(px / g.cw), r, '▪')
  }
}

// ------------------------------------------------------------------ dark: star streaks
function buildWarp(): string {
  const b = box('.wp')
  const N = 66
  // a streak is drawn at the size it reaches at the end of the slide, around
  // its own middle: `tail` dots, then a light dash and a heavy one, as Menlo
  // draws them. x, y is where that middle rests, seen from the vanishing point
  const FROM = 0.72
  const TO = 1.5
  const streak = (ang: number, r0: number, size: number, tail: number, light: number, heavy: number, decl: string) => {
    const fs = size * TO
    const cw = fs * 0.602
    const half = tail + (light + heavy) / 2
    const mid = (Math.round(r0 / (size * 0.602)) + half) * size * 0.602
    const bar = (x: number, y: number, w: number, h: number) => `M${f1(x)} ${f1(y)}h${f1(w)}v${f1(h)}h${f1(-w)}z`
    let x = -half * cw
    let d = ''
    for (let i = 0; i < tail; i++, x += 2 * cw) d += bar(x + fs * 0.239, -fs * 0.076, fs * 0.123, fs * 0.149)
    d += bar(x, fs * 0.02, light * cw, fs * 0.084) + bar(x + light * cw, -fs * 0.022, heavy * cw, fs * 0.168)
    const a = (ang * Math.PI) / 180
    b.raw(`<path d="${d}"/>`, `--x:${f1(mid * Math.cos(a))}px;--y:${f1(mid * Math.sin(a))}px;rotate:${f1(ang)}deg;${decl}`)
  }
  for (let i = 0; i < N; i++) {
    const h = (k: number) => hash(i, k, 71)
    const tier = h(1) < 0.55 ? 0 : h(1) < 0.86 ? 1 : 2
    // denser toward the horizontal, where the side windows are; sparse up
    // and down the chat column
    const t0 = ((i + (h(2) - 0.5) * 0.8) * 2 * Math.PI) / N
    const ang = (t0 - 0.36 * Math.sin(2 * t0)) * (180 / Math.PI)
    const fs = [9, 12, 16][tier] + Math.floor(h(3) * 2)
    const r0 = [70, 160, 320][tier] + h(4) * [260, 320, 380][tier]
    const len = [9, 12, 16][tier] + Math.floor(h(5) * [12, 14, 16][tier])
    const tail = 2 + Math.floor(h(6) * 3)
    const head = 3 + Math.floor(h(7) * (len / 2))
    const col = ['k2', 'k4', 'k3', 'k2', 'k1'][Math.floor(h(8) * 2) + tier * 1 + (tier === 2 ? 1 : 0)]
    const dur = [4.6, 3.4, 2.4][tier] + h(9) * 1.2
    streak(
      ang, r0, fs, tail, Math.max(2, len - head), head,
      `fill:var(--${col});animation-duration:${f1(dur)}s;animation-delay:-${f1(h(10) * dur)}s`,
    )
  }
  // a few long, bright streaks aimed at the side windows
  for (let i = 0; i < 9; i++) {
    const h = (k: number) => hash(i, k, 73)
    const side = i % 2 ? 180 : 0
    const ang = side + (h(1) - 0.5) * 56
    const fs = 15 + Math.floor(h(2) * 3)
    const r0 = 470 + h(3) * 200
    const len = 14 + Math.floor(h(4) * 12)
    const head = 4 + Math.floor(h(5) * 8)
    const dur = 2.2 + h(6) * 0.8
    streak(
      ang, r0, fs, 2, len - head, head,
      `fill:var(--${h(7) < 0.5 ? 'k1' : 'k3'});animation-duration:${f1(dur)}s;animation-delay:-${f1(h(8) * dur)}s`,
    )
  }
  // the slide is a scale about the vanishing point: a streak moves out and
  // stretches at once. `warp` carries the move, `grow` the stretch, in STEPS
  // equal sizes timed to the same curve
  const at = (k: number) => `translate:calc(${VX}px + var(--x)*${k}) calc(${VY}px + var(--y)*${k})`
  add(`.wp>path{${at(1)};scale:${f3(1 / TO)};will-change:transform,opacity;stroke:#7fb0ff;stroke-width:5px;stroke-opacity:.27;stroke-linejoin:round;paint-order:stroke;animation:warp 3s cubic-bezier(.55,0,1,1) infinite,grow 3s steps(1,end) infinite}`)
  add(`@keyframes warp{0%{${at(FROM)};opacity:0}30%{opacity:1}85%{opacity:.9}100%{${at(TO)};opacity:0}}`)
  const STEPS = 24
  const grow: string[] = []
  for (let k = 0; k < STEPS; k++) {
    // when the curve has covered k/STEPS of the way: solve y(u), then take x(u)
    let lo = 0
    let hi = 1
    for (let n = 0; n < 30; n++) {
      const u = (lo + hi) / 2
      if (3 * u * u * (1 - u) + u ** 3 < k / STEPS) lo = u
      else hi = u
    }
    const t = 3 * lo * (1 - lo) ** 2 * 0.55 + 3 * lo * lo * (1 - lo) + lo ** 3
    grow.push(`${f1(t * 100)}%{scale:${f3((FROM + ((TO - FROM) * (k + 0.5)) / STEPS) / TO)}}`)
  }
  add(`@keyframes grow{${grow.join('')}100%{scale:1}}`)
  // pinpoints at the vanishing point: where the jump is going
  const p = box('.pp')
  p.at(770, 418, '·  ˙  ·')
  p.at(752, 432, '˙   ·  ·   ˙')
  p.at(776, 446, '·   ˙ ·')
  add('.pp{font-size:9px;fill:var(--k2);opacity:.55}')
  return `<g class="wp">${b.html()}</g><rect class="wv1"/><rect class="wv2"/><rect class="tunnel"/><g class="pp">${p.html()}</g>`
}

// ------------------------------------------------------------------ light: desert
const SUN = { x: 1452, y: 574, r: 80 }
const SUN2 = { x: 1338, y: 498, r: 21 }
const HZ = 600 // horizon
function crestMesa(x: number): number {
  const m = vnoise(x * 0.0065, 5)
  const lift = clamp((m - 0.47) / 0.05, 0, 1) * clamp((Math.abs(x - SUN.x) - 110) / 30, 0, 1)
  const plate = 20 + 26 * vnoise(Math.floor(x * 0.0065) * 3.1, 6)
  return HZ - 3 - 5 * vnoise(x * 0.03, 7) - lift * plate
}
function duneProfile(x: number, f: number, p: number, a = 0.3): number {
  const s = (((x * f + p) % 1) + 1) % 1
  let h = s < a ? s / a : (1 - s) / (1 - a)
  h = h * h * (3 - 2 * h) * 0.55 + h * 0.45
  return h
}
// dune k crest y (smaller is higher); the center is held low for the chat column
function crestDune(k: number, x: number): number {
  const mid = clamp(1 - Math.abs(x - 800) / 420, 0, 1)
  if (k === 1) return 628 - 22 * duneProfile(x, 1 / 230, 0.1) * (0.6 + 0.6 * vnoise(x * 0.004, 11))
  if (k === 2) return 712 + 18 * mid - 52 * duneProfile(x, 1 / 330, 0.45) * (0.5 + 0.7 * vnoise(x * 0.003, 12))
  return 810 + 34 * mid - 78 * duneProfile(x, 1 / 470, 0.8) * (0.55 + 0.6 * vnoise(x * 0.0025, 13))
}
const crestAt = (k: number, x: number) => (k === 0 ? crestMesa(x) : crestDune(k, x))
const EIGHTH = ' ▁▂▃▄▅▆▇█'

// dune layers sit on their own grids: far ones fine, near ones chunky
const DUNE_FS = [14, 16, 20, 26]
// x of the crest a lee slope hangs from, or NaN when x is on a sunlit slope
function leePeak(k: number, x: number): number {
  const dir = Math.sign(SUN.x - x) || 1
  let px = x
  let py = crestAt(k, x)
  for (let i = 0; i < 160; i++) {
    const ny = crestAt(k, px + dir * 3)
    if (ny >= py - 0.05) break
    px += dir * 3
    py = ny
  }
  return px === x ? NaN : px
}
function buildDesert() {
  for (let k = 0; k < 4; k++) {
    const name = k === 0 ? 'd0' : `d${k}`
    const g = L(name, DUNE_FS[k]).g
    if (k) L(`s${k}d`, DUNE_FS[k])
    for (let c = 0; c < g.cols; c++) {
      const x = (c + 0.5) * g.cw
      const cr = crestAt(k, x)
      const pk = k ? leePeak(k, x) : NaN
      const py = Number.isNaN(pk) ? 0 : crestAt(k, pk)
      for (let r = 0; r < g.rows; r++) {
        const y0 = r * g.lh
        const y1 = y0 + g.lh
        if (cr >= y1) continue
        // fully hidden behind a nearer layer? (a little overlap, no seams)
        let hidden = false
        for (let j = k + 1; j < 4; j++) if (crestAt(j, x) <= y0 - 8) hidden = true
        if (hidden) continue
        const gl = cr <= y0 ? '█' : EIGHTH[clamp(Math.round(((y1 - cr) / g.lh) * 8), 0, 8)]
        if (gl === ' ') continue
        // a lee slope is shaded down to a line falling from its crest
        const ym = y0 + g.lh / 2
        const shade = !Number.isNaN(pk) && ym < cr + Math.min(Math.abs(pk - x) * 0.9, [0, 30, 70, 110][k])
        put(shade ? `s${k}d` : name, c, r, gl)
      }
    }
  }
}

function disc(cx: number, cy: number, R: number, fs: number, sel: string, top: string, bot: string) {
  const pw = fs * 0.301
  const ph = fs * 0.5
  const cols = Math.ceil((2 * R) / pw / 2) * 2
  const rows = Math.ceil((2 * R) / ph / 2) * 2
  const b = box(sel)
  const x0 = cx - (cols / 2) * pw
  const yTop = cy - (rows / 2) * ph
  for (let ry = 0; ry < rows; ry += 2) {
    let s = ''
    for (let qx = 0; qx < cols; qx += 2) {
      let q = 0
      for (let k = 0; k < 4; k++) {
        const px = x0 + (qx + (k & 1) + 0.5) * pw
        const py = yTop + (ry + (k >> 1) + 0.5) * ph
        if ((px - cx) ** 2 + (py - cy) ** 2 < R * R) q |= 1 << k
      }
      s += QUAD[q]
    }
    const a = s.search(/\S/)
    if (a < 0) continue
    const t = ry / rows
    b.at(x0 + a * pw * 2, yTop + (ry / 2) * fs + fs * 0.77, s.trimEnd().slice(a), `fill:${mix(top, bot, t)}`)
  }
  add(`${sel}{font-size:${fs}px}`)
  return b.html()
}

function buildSky(): string {
  // thin cloud bands, lit from below
  const b = box('.cl')
  const bands = [
    [300, 118, 46], [980, 132, 60], [1270, 176, 40], [640, 236, 70], [1180, 286, 48],
  ]
  bands.forEach(([x, y, n], i) => {
    let s = ''
    for (let k = 0; k < n; k++) {
      const v = vnoise(k * 0.22, 60 + i)
      s += v > 0.62 ? '━' : v > 0.4 ? '─' : v > 0.3 ? '╌' : ' '
    }
    b.at(x, y, s.trim(), `opacity:${f1(0.45 + 0.4 * hash(i, 1, 61))}`)
  })
  add('.cl{font-size:13px;fill:var(--cl)}.cl>text{animation:drift 70s ease-in-out infinite alternate}')
  add('@keyframes drift{from{translate:-24px 0}to{translate:24px 0}}')
  return `<g class="cl">${b.html()}</g>`
}

function buildSuns(): string {
  const big = disc(SUN.x, SUN.y, SUN.r, 16, '.sn1', '#fff0bf', '#f59a4c')
  const small = disc(SUN2.x, SUN2.y, SUN2.r, 10, '.sn2', '#ffffff', '#fff3df')
  add('.sn1{filter:drop-shadow(0 0 10px #ffc46acc) drop-shadow(0 0 34px #ffa04a88)}')
  add('.sn2{filter:drop-shadow(0 0 5px #ffffff) drop-shadow(0 0 16px #fff6e0)}')
  add('.halo{x:0;y:0;width:1600px;height:900px;fill:url(#sun-halo);animation:breathe 7s ease-in-out infinite alternate}')
  add('@keyframes breathe{from{opacity:.65}to{opacity:1}}')
  add('.sn1,.sn2{animation:pulse 7s ease-in-out infinite alternate}@keyframes pulse{from{opacity:.92}to{opacity:1}}')
  return `<rect class="halo"/><g class="sn1">${big}</g><g class="sn2">${small}</g>`
}

function buildShimmer(): string {
  const b = box('.sh')
  for (let i = 0; i < 3; i++) {
    let s = ''
    for (let k = 0; k < 150; k++) {
      const h = hash(k, i, 90)
      s += h < 0.34 ? '∼' : h < 0.48 ? '˜' : ' '
    }
    b.at(-10 - i * 4, HZ - 6 + i * 7, s, `animation-delay:-${i * 1.3}s;opacity:${[0.55, 0.4, 0.28][i]}`)
  }
  add('.sh{font-size:10px;fill:var(--sh)}.sh>text{animation:shimmer 3.2s ease-in-out infinite alternate}')
  add('@keyframes shimmer{0%{translate:0 0}50%{translate:4px -1px}100%{translate:-3px 1px}}')
  return `<g class="sh">${b.html()}</g>`
}

// ------------------------------------------------------------------ instruments
function buildInstruments(): string {
  const o: string[] = []
  // top band, on the canopy beam
  const t = box('.it')
  t.at(560, 26, 'NAV 047.2   HDG 311   ▕▁▂▃▅▆▇▏')
  t.at(880, 26, '▕▇▆▅▃▂▁▏   FLX 0.98   SYS ▪▪▪')
  add('.it{font-size:11px;fill:var(--ink)}')
  o.push(`<g class="it">${t.html()}</g>`)
  const md = box('.md')
  md.at(770, 27, '◁ JUMP ▷')
  add('.md{font-size:12px;fill:var(--lc);filter:var(--glc)}')
  const ml = box('.ml')
  ml.at(764, 27, '◼ ARRIVED ◼')
  add('.ml{font-size:12px;fill:var(--la);filter:var(--gla)}')
  o.push(`<g class="dk md">${md.html()}</g><g class="lt ml">${ml.html()}</g>`)

  // status lights: one text each so each can blink on its own beat
  const lights: [number, number, string, number][] = [
    [520, 26, 'la', 1.1], [536, 26, 'lg', 2.3], [1066, 26, 'lr', 1.7], [1082, 26, 'la', 0.9],
    [288, 884, 'la', 1.3], [304, 884, 'lg', 3.1], [320, 884, 'lr', 0.8], [336, 884, 'la', 2.6],
    [1236, 880, 'lg', 1.9], [1252, 880, 'la', 1.2], [1268, 880, 'lr', 2.4], [1284, 880, 'lc', 1.5],
  ]
  const lb = box('.lb')
  lights.forEach(([x, y, c, d], i) =>
    lb.at(x, y, i % 3 === 1 ? '▪' : '●', `fill:var(--${c});filter:var(--gl${c === 'lg' ? 'c' : c.slice(1)});animation-duration:${d}s;animation-delay:-${f1(hash(i, 2, 5) * d)}s`),
  )
  add('.lb{font-size:10px}.lb>text{animation:blink 2s steps(1,end) infinite}')
  add('@keyframes blink{0%{opacity:1}55%{opacity:.25}80%{opacity:1}}')
  o.push(`<g class="lb">${lb.html()}</g>`)

  // left console
  const lc = box('.ic')
  lc.at(276, 838, 'PWR ▰▰▰▰▰▱  98')
  lc.at(276, 858, 'CRS ═╪══╪═  12')
  lc.at(1208, 818, 'DRV ▰▰▰▰▰▰▰▱▱')
  lc.at(1208, 838, 'FLX ▮▮▮▮▮▯▯▯')
  lc.at(1208, 858, 'TMP ▂▃▄▅▆▇█')
  add('.ic{font-size:11px;fill:var(--ink)}')
  o.push(`<g class="ic">${lc.html()}</g>`)
  // the live bars in each gauge glow amber / cyan
  const gb = box('.gb')
  gb.at(276 + 4 * 6.62, 838, '▰▰▰▰▰', 'fill:var(--la);filter:var(--gla)')
  gb.at(1208 + 4 * 6.62, 818, '▰▰▰▰▰▰▰', 'fill:var(--la);filter:var(--gla)')
  gb.at(1208 + 4 * 6.62, 838, '▮▮▮▮▮', 'fill:var(--lc);filter:var(--glc);animation:flux 1.6s steps(2,end) infinite')
  gb.at(1208 + 8 * 6.62, 858, '▅▆▇█', 'fill:var(--lr);filter:var(--glr)')
  add('.gb{font-size:11px}@keyframes flux{50%{opacity:.6}}')
  o.push(`<g class="gb">${gb.html()}</g>`)
  // dials on the left console
  const dl = box('.dl')
  // placed with `translate` so the spin turns about each glyph's own center
  dl.raw('<text>◔</text>', 'translate:390px 846px;animation-duration:9s')
  dl.raw('<text>◕</text>', 'translate:412px 868px;animation-duration:14s;animation-direction:reverse')
  add('.dl{font-size:16px;fill:var(--la);filter:var(--gla)}.dl>text{transform-box:fill-box;transform-origin:center;animation:spin 9s linear infinite}')
  add('@keyframes spin{to{rotate:360deg}}')
  o.push(`<g class="dl">${dl.html()}</g>`)

  // radar on the right console: two rings on paths, a cross, a sweep, blips
  const RX = 1490
  const RY = 836
  o.push(`<text class="rr1"><textPath href="#radar-o">${'· '.repeat(40)}</textPath></text>`)
  o.push(`<text class="rr2"><textPath href="#radar-i">${'· '.repeat(22)}</textPath></text>`)
  add('.rr1,.rr2{font-size:10px;fill:var(--lc);opacity:.75;dominant-baseline:central}')
  const rx = box('.rx')
  rx.at(RX - 44, RY + 3, '- - - - - ┼ - - - - -')
  add('.rx{font-size:8px;fill:var(--lc);opacity:.45}')
  o.push(`<g class="rx">${rx.html()}</g>`)
  o.push('<text class="sw">━━━━━━━</text>')
  add(`.sw{font-size:7px;fill:var(--lc);translate:${RX}px ${RY}px;dominant-baseline:central;filter:var(--glc);animation:spin 4s linear infinite}`)
  const bl = box('.bl')
  bl.at(RX + 18, RY - 16, '•', 'animation-delay:-.6s')
  bl.at(RX - 30, RY + 14, '•', 'animation-delay:-2.1s')
  bl.at(RX + 6, RY + 30, '•', 'animation-delay:-3.2s')
  add('.bl{font-size:12px;fill:var(--lr);filter:var(--glr)}.bl>text{animation:blip 4s ease-out infinite}')
  add('@keyframes blip{0%,100%{opacity:.15}8%{opacity:1}}')
  o.push(`<g class="bl">${bl.html()}</g>`)
  return o.join('')
}

// ------------------------------------------------------------------ assemble
export function hyperspaceSvg(): string {
  css = []
  for (const k of Object.keys(layers)) delete layers[k]

  buildFrame()
  buildDesert()

  // dark scene
  add('.space{x:0;y:0;width:1600px;height:900px;fill:#03050b}')
  add('.tunnel{x:240px;y:0;width:1120px;height:900px;fill:url(#tunnel-glow);animation:breathe 5s ease-in-out infinite alternate}')
  add('#tunnel-glow>:nth-child(1){stop-color:#3a62c4;stop-opacity:.42}#tunnel-glow>:nth-child(2){stop-color:#1d2c6a;stop-opacity:.22}#tunnel-glow>:nth-child(3){stop-color:#0b1030;stop-opacity:0}')
  // the veil over the streaks: a dark band behind the chat, a dark core
  add('#warp-band>*{stop-color:#03050b;stop-opacity:0}#warp-band>:nth-child(2){stop-opacity:.773}')
  add('#warp-core>*{stop-color:#03050b;stop-opacity:0}#warp-core>:nth-child(1){stop-opacity:1}#warp-core>:nth-child(2){stop-opacity:.6}')
  add('.wv1,.wv2{x:0;y:0;width:1600px;height:900px;fill:url(#warp-band)}.wv2{fill:url(#warp-core)}')
  const dark = `<g class="dk"><rect class="space"/>${buildWarp()}</g>`

  // light scene
  add('#sky-grad>:nth-child(1){stop-color:var(--s0)}#sky-grad>:nth-child(2){stop-color:var(--s1)}#sky-grad>:nth-child(3){stop-color:var(--s2)}#sky-grad>:nth-child(4){stop-color:var(--s3)}')
  add('.sky{x:0;y:0;width:1600px;height:900px;fill:url(#sky-grad)}')
  add('#sun-halo>:nth-child(1){stop-color:#fff1c8;stop-opacity:.95}#sun-halo>:nth-child(2){stop-color:#ffc98a;stop-opacity:.45}#sun-halo>:nth-child(3){stop-color:#ffb27a;stop-opacity:0}')
  add('#calm-grad>:nth-child(1){stop-color:#fde6cc;stop-opacity:.62}#calm-grad>:nth-child(2){stop-color:#fde6cc;stop-opacity:0}')
  add('.calm{x:0;y:0;width:1600px;height:900px;fill:url(#calm-grad)}')
  const desert = emitLayer('d0') + emitLayer('d1') + emitLayer('s1d') + emitLayer('d2') + emitLayer('s2d') + emitLayer('d3') + emitLayer('s3d')
  const light = `<g class="lt"><rect class="sky"/>${buildSky()}${buildSuns()}${desert}${buildShimmer()}<rect class="calm"/></g>`

  const frame = `<g class="frame">${emitLayer('fr')}${emitLayer('frd')}</g>`
  add('.frame{filter:var(--rim)}.l-fr{stroke:var(--fr);stroke-width:.9px}')

  const defs =
    '<linearGradient id="sky-grad" x2="0" y2="1"><stop/><stop offset=".35"/><stop offset=".55"/><stop offset=".68"/></linearGradient>' +
    '<radialGradient id="sun-halo" gradientUnits="userSpaceOnUse" cx="1452" cy="574" r="330"><stop/><stop offset=".3"/><stop offset="1"/></radialGradient>' +
    '<radialGradient id="calm-grad" cx=".5" cy=".78" r=".46"><stop/><stop offset="1"/></radialGradient>' +
    '<radialGradient id="tunnel-glow" gradientUnits="userSpaceOnUse" cx="800" cy="430" r="560"><stop/><stop offset=".35"/><stop offset="1"/></radialGradient>' +
    '<linearGradient id="warp-band"><stop offset=".19"/><stop offset=".5"/><stop offset=".81"/></linearGradient>' +
    '<radialGradient id="warp-core" gradientUnits="userSpaceOnUse" cx="800" cy="430" r="430"><stop/><stop offset=".45"/><stop offset="1"/></radialGradient>' +
    '<path id="radar-o" d="M1446 836a44 44 0 1 1 88 0a44 44 0 1 1-88 0"/>' +
    '<path id="radar-i" d="M1466 836a24 24 0 1 1 48 0a24 24 0 1 1-48 0"/>'

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}.dk{display:none}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}.dk{display:inline}.lt{display:none}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}'
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const body = [`<defs>${defs}</defs>`, dark, light, frame, buildInstruments()]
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
