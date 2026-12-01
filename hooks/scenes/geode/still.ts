// @ts-nocheck
// geode.ts - "Geode": a crystal cave, as one CSS-animated glyph SVG.
// Dependency-free, deterministic: geodeSvg() always returns the same string.
//
// Composition (1600x900): a ceiling of layered rock with a crack of daylight
// near the top right, walls at both edges whose inner faces are lined with
// druzy points, crystal clusters hanging from the ceiling and growing out of
// the walls into the margins, two floor clusters on low ledges, and a still
// pool along the bottom that mirrors them. The chat column stays open air.
// Light: daylight falls through the crack onto pale stone; violet, clear
// and rose-quartz crystals sparkle. Dark: the crystals glow violet, teal and
// rose from inside and tint the wet rock and the pool.
// Motion: drops fall from four stalactites and ripple the pool, crystal tips
// glint in turn, the glow pulses, motes drift in the light.
//
// Host budget (same as forest.ts): rock rows are attribute-less <text>
// elements placed and colored by `parent>:nth-child(i)` rules; crystals are
// two faceted shapes in <defs> placed many times with <use>, each turned and
// scaled by CSS and colored through inherited custom properties; glows are
// CSS drop-shadow and gradient halos referenced from the stylesheet. No
// bracket characters reach the markup after </style>.

const W = 1600
const H = 900
const FS = 16
const CW = FS * 0.602
const LH = 17
const COLS = 167
const ROWS = 53
const WL = 46 // waterline row
const YW = WL * LH // waterline y
const CRACK = 101 // the daylight crack, column

// ------------------------------------------------------------------ utils
function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}
const f1 = (v: number) => {
  const s = String(Math.round(v * 10) / 10)
  return s === '-0' ? '0' : s
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const rad = (d: number) => (d * Math.PI) / 180

// ------------------------------------------------------------------ palette
// bg0/bg1 cave air, sk crack sky, bm beam, rk rock, dz druzy lining,
// pl pool, wl waterline, rp ripples, dp drops, gt glint, gs glint shadow,
// mo motes, crystal families v (amethyst), q (clear quartz / teal), r (rose)
// with h highlight face, b body, s shadow face, g glow; ho halo strength.
const LIGHT: Record<string, string> = {
  bg0: '#efeae1', bg1: '#e3dcd0', sk: '#fdfcf6', bm: '#fffbea', bmo: '.75',
  rk: '#b2a696', dz: '#9a78cc',
  pl: '#d6e0e2', wl: '#aab8bd', rp: '#b4c1c5', dp: '#7f98a6',
  gt: '#ffffff', gs: 'rgba(120,80,190,.9)', mo: '#c9a75e',
  vh: '#dcc8f6', vb: '#9a6dd6', vs: '#6a42a6', vg: 'rgba(170,130,240,.22)',
  qh: '#ffffff', qb: '#d3dbe4', qs: '#8e9bad', qg: 'rgba(255,255,255,.5)',
  rh: '#fbe0e9', rb: '#df9ab6', rs: '#aa6382', rg: 'rgba(240,160,195,.22)',
  ho: '.5', blend: 'normal', rfo: '.32', shd: 'rgba(60,40,20,.25)',
}
const DARK: Record<string, string> = {
  bg0: '#0d0a15', bg1: '#08070e', sk: '#1d2748', bm: '#8fa6ff', bmo: '.12',
  rk: '#2b2435', dz: '#8f62e6',
  pl: '#07070d', wl: '#2a3352', rp: '#232c48', dp: '#9fd8ff',
  gt: '#ffffff', gs: 'rgba(200,170,255,.95)', mo: '#b9a8ff',
  vh: '#f0e0ff', vb: '#a777ff', vs: '#5a33b8', vg: 'rgba(160,110,255,.85)',
  qh: '#dcfffb', qb: '#45d4cc', qs: '#1b7c84', qg: 'rgba(60,220,210,.8)',
  rh: '#ffdcea', rb: '#ff7db0', rs: '#a23a6c', rg: 'rgba(255,100,170,.8)',
  ho: '1', blend: 'screen', rfo: '.55', shd: 'rgba(0,0,0,0)',
}

// ------------------------------------------------------------------ CSS sink
const css: string[] = []
const add = (s: string) => css.push(s)

type Cell = { ch: string; ro: string }
type Grid = (Cell | null)[][]
const newGrid = (): Grid => Array.from({ length: ROWS }, () => Array(COLS).fill(null))
const put = (g: Grid, c: number, r: number, ch: string, ro: string) => {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS || ch === ' ') return
  g[r][c] = { ch, ro }
}

// One <text> per (row, color role), spaces where other roles go.
function layered(sel: string, g: Grid, extra: (ro: string, r: number) => string = () => ''): string {
  const kids: string[] = []
  for (let r = 0; r < ROWS; r++) {
    const roles = new Map<string, number[]>()
    g[r].forEach((cell, c) => {
      if (!cell) return
      if (!roles.has(cell.ro)) roles.set(cell.ro, [])
      roles.get(cell.ro)!.push(c)
    })
    for (const [ro, cols] of roles) {
      const a = cols[0]
      const b = cols[cols.length - 1]
      let s = ''
      for (let c = a; c <= b; c++) s += g[r][c] && g[r][c]!.ro === ro ? g[r][c]!.ch : ' '
      kids.push(`<text>${esc(s)}</text>`)
      const ex = extra(ro, r)
      add(`${sel}>:nth-child(${kids.length}){transform:translate(${f1(a * CW)}px,${f1(r * LH + LH * 0.78)}px);fill:var(--${ro})${ex ? ';' + ex : ''}}`)
    }
  }
  return `<g class="${sel.slice(1)}">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ the cave
// left wall: rock at c <= L(r); right wall: rock at c >= R(r)
function L(r: number): number {
  let v = 29 + 3 * Math.sin(r * 0.27 + 0.6) + 2 * Math.sin(r * 0.71 + 2.1) + hash(r, 1, 3) * 1.4
  if (r < 10) v += (10 - r) ** 2 * 0.24
  if (r > 40) v -= (r - 40) * 1.1
  return Math.round(v)
}
function R(r: number): number {
  let v = 140 - 3 * Math.sin(r * 0.25 + 2.2) - 2 * Math.sin(r * 0.66 + 0.4) - hash(r, 2, 3) * 1.4
  if (r < 10) v -= (10 - r) ** 2 * 0.24
  if (r > 40) v += (r - 40) * 1.1
  return Math.round(v)
}
// last ceiling row at column c (-1: open)
function ceilB(c: number): number {
  const d = Math.abs(c - CRACK)
  if (d <= 1) return -1
  let t = 4.3 + 1.5 * Math.sin(c * 0.09 + 0.7) + 1.1 * Math.sin(c * 0.23 + 2) + hash(c, 0, 1) * 1.2
  if (d < 9) t = Math.min(t, 0.6 + d * 0.55)
  return Math.round(t)
}
const isRock = (c: number, r: number) => c <= L(r) || c >= R(r) || r <= ceilB(c)

// stalactites: column, length; the first four drip
const STAL = [
  { c: 46, n: 4 }, { c: 51, n: 3 }, { c: 118, n: 3 }, { c: 123, n: 4 },
  { c: 64, n: 2 }, { c: 77, n: 3 }, { c: 91, n: 2 },
]
const MOUNDS = [[27, 41], [127, 141]]
const stalTip = (s: { c: number; n: number }) => {
  let r = 0
  while (isRock(s.c, r + 1)) r++
  return r + s.n
}

function buildRock(): string {
  const g = newGrid()
  const TONES = ['▓', '▒', '▓', '█', '▒', '░', '▒']
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      if (!isRock(c, r)) continue
      const u = r + 3.6 * Math.sin(c * 0.06 + 1.3) + 1.2 * Math.sin(c * 0.17 + r * 0.25)
      const band = Math.floor(u / 2.2 + 100 + (hash(c, r, 7) - 0.5) * 0.8)
      let ch = TONES[band % TONES.length]
      if (hash(c, r, 5) > 0.9) ch = '░'
      const near = (k: number) => !isRock(c + k, r) || !isRock(c - k, r) || !isRock(c, r + k)
      if (r < WL && near(1)) ch = '█'
      else if (r < WL && near(2)) ch = '▓'
      put(g, c, r, ch, 'rk')
    }
  // low rock mounds where the floor clusters rise from the water
  for (const [c0, c1] of MOUNDS) {
    const rowsM = [
      [c0 + 5, c1 - 4, '▗', '▄', '▖'],
      [c0 + 2, c1 - 1, '▟', '█', '▙'],
      [c0, c1 + 1, '▟', '█', '▙'],
    ]
    rowsM.forEach(([a, b, lo, mid, hi], k) => {
      for (let c = a; c <= b; c++) put(g, c, WL - 2 + k, c === a ? lo : c === b ? hi : hash(c, k, 31) > 0.8 ? '▓' : mid, 'rk')
    })
  }
  // stalactites hang from the rock above
  for (const s of STAL) {
    const top = stalTip(s) - s.n + 1
    put(g, s.c - 1, top, '◥', 'rk')
    put(g, s.c, top, '█', 'rk')
    put(g, s.c + 1, top, '◤', 'rk')
    for (let k = 1; k < s.n - 1; k++) put(g, s.c, top + k, k === 1 ? '█' : '▓', 'rk')
    put(g, s.c, top + s.n - 1, '▼', 'rk')
  }
  // druzy: small points lining the inner faces
  for (let r = 0; r < WL; r++)
    for (let c = 1; c < COLS - 1; c++) {
      if (isRock(c, r) || g[r][c]) continue
      const h = hash(c, r, 9)
      if (isRock(c - 1, r) && c < 83) put(g, c, r, h > 0.55 ? '▸' : h > 0.25 ? '◆' : '▪', 'dz')
      else if (isRock(c + 1, r) && c > 83) put(g, c, r, h > 0.55 ? '◂' : h > 0.25 ? '◆' : '▪', 'dz')
      else if (r > 0 && isRock(c, r - 1) && h > 0.3) put(g, c, r, h > 0.7 ? '▾' : '◆', 'dz')
      else if ((isRock(c - 2, r) && c < 83) || (isRock(c + 2, r) && c > 83)) {
        if (h > 0.6) put(g, c, r, '·', 'dz')
      }
    }
  return layered('.rk', g)
}

// ------------------------------------------------------------------ crystals
// Two faceted shapes drawn upright with the base at 0,0: one <text> per row
// and face. h = lit face, b = body, s = shadow face.
const SHAPES: Record<string, { g: string; r: string }[]> = {
  'x-big': [
    { g: ' ◢◣ ', r: ' hs ' },
    { g: '◢██◣', r: 'hbbs' },
    { g: '████', r: 'hbbs' },
    { g: '█▓█▓', r: 'hbbs' },
    { g: '████', r: 'hbbs' },
    { g: '██▓▓', r: 'hbbs' },
    { g: '████', r: 'hbbs' },
    { g: '█▓██', r: 'hbbs' },
  ],
  'x-slim': [
    { g: '◢◣', r: 'hs' },
    { g: '██', r: 'hs' },
    { g: '█▓', r: 'hs' },
    { g: '██', r: 'hs' },
    { g: '▓█', r: 'hs' },
    { g: '██', r: 'hs' },
  ],
}
const SLH = 16 // row pitch inside a crystal: no seams
const tipH = (id: string) => SHAPES[id].length * SLH - 2

function buildShapes(): string {
  let out = ''
  for (const [id, rows] of Object.entries(SHAPES)) {
    const kids: string[] = []
    const w = rows[0].g.length
    rows.forEach((row, k) => {
      const y = -(rows.length - 1 - k) * SLH - 4
      const gs = [...row.g]
      const rs = [...row.r]
      for (const ro of ['h', 'b', 's']) {
        const cols = rs.map((x, i) => (x === ro ? i : -1)).filter((i) => i >= 0)
        if (!cols.length) continue
        const a = cols[0]
        const b = cols[cols.length - 1]
        let s = ''
        for (let i = a; i <= b; i++) s += rs[i] === ro ? gs[i] : ' '
        kids.push(`<text>${s}</text>`)
        add(`#${id}>:nth-child(${kids.length}){transform:translate(${f1((a - w / 2) * CW)}px,${f1(y)}px);fill:var(--${ro})}`)
      }
    })
    out += `<g id="${id}">${kids.join('')}</g>`
  }
  return out
}

type Xt = { id: string; dx: number; dy: number; a: number; s: number; f?: string }
type Cl = { x: number; y: number; f: string; xs: Xt[]; halo: number }

// a fan of crystals around a base angle (0 = up, clockwise positive)
function fan(seed: number, n: number, base: number, spread: number, along: number, smin: number, smax: number, mix?: string): Xt[] {
  const out: Xt[] = []
  const tx = Math.cos(rad(base))
  const ty = Math.sin(rad(base))
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1) - 0.5
    const j = hash(seed, i, 11) - 0.5
    const a = base + spread * t + j * 14
    const off = along * t + j * 10
    const big = Math.abs(t) < 0.2
    const s = smax - (smax - smin) * Math.abs(t) * 2 + j * 0.08
    out.push({
      id: big ? 'x-big' : 'x-slim',
      dx: tx * off,
      dy: ty * off,
      a,
      s,
      f: mix && hash(seed, i, 13) > 0.6 ? mix : undefined,
    })
  }
  // big ones drawn last so they sit in front
  return out.sort((p, q) => (p.id === q.id ? 0 : p.id === 'x-big' ? 1 : -1))
}

// open-air edge of the rock at a column (ceiling) or a row (walls)
const ceilY = (c: number) => {
  let r = 0
  while (isRock(c, r)) r++
  return r * LH - 2
}
const leftX = (r: number) => (L(r) + 1) * CW - 2
const rightX = (r: number) => R(r) * CW + 2

function clusters(): { top: Cl[]; floor: Cl[] } {
  const top: Cl[] = [
    // ceiling, hanging
    { x: 33 * CW, y: ceilY(33) - 6, f: 'v', xs: fan(1, 5, 150, 70, 60, 0.45, 0.95, 'q'), halo: 130 },
    { x: 58 * CW, y: ceilY(58), f: 'q', xs: fan(2, 4, 180, 60, 40, 0.4, 0.72), halo: 90 },
    { x: 70 * CW, y: ceilY(70), f: 'v', xs: fan(3, 5, 185, 80, 54, 0.36, 0.74, 'r'), halo: 100 },
    { x: 83 * CW, y: ceilY(83), f: 'r', xs: fan(4, 3, 175, 50, 30, 0.34, 0.6), halo: 80 },
    { x: 108 * CW, y: ceilY(108), f: 'q', xs: fan(5, 4, 185, 60, 36, 0.36, 0.68, 'v'), halo: 90 },
    { x: 129 * CW, y: ceilY(129), f: 'v', xs: fan(6, 5, 178, 70, 50, 0.4, 0.78), halo: 100 },
    { x: 140 * CW, y: ceilY(140) - 6, f: 'q', xs: fan(7, 5, 212, 70, 60, 0.45, 0.95, 'v'), halo: 130 },
    // left wall, growing right
    { x: leftX(19), y: 19 * LH, f: 'v', xs: fan(8, 6, 72, 80, 90, 0.4, 1.0, 'q'), halo: 140 },
    { x: leftX(31), y: 31 * LH, f: 'r', xs: fan(9, 4, 96, 60, 60, 0.35, 0.72, 'v'), halo: 110 },
    // right wall, growing left
    { x: rightX(17), y: 17 * LH, f: 'q', xs: fan(10, 6, -70, 80, 90, 0.4, 1.0, 'v'), halo: 140 },
    { x: rightX(30), y: 30 * LH, f: 'v', xs: fan(11, 5, -95, 70, 70, 0.35, 0.8, 'r'), halo: 120 },
  ]
  const floor: Cl[] = [
    { x: 34.5 * CW, y: YW - 28, f: 'v', xs: fan(12, 6, 18, 90, 70, 0.35, 0.92, 'q'), halo: 130 },
    { x: 134.5 * CW, y: YW - 28, f: 'q', xs: fan(13, 6, -16, 90, 74, 0.35, 0.95, 'r'), halo: 130 },
  ]
  return { top, floor }
}

const famVars = (f: string) => `--h:var(--${f}h);--b:var(--${f}b);--s:var(--${f}s);--g:var(--${f}g)`

function emitClusters(sel: string, cls: Cl[]): string {
  return cls
    .map((cl, i) => {
      add(`${sel}>:nth-child(${i + 1}){transform:translate(${f1(cl.x)}px,${f1(cl.y)}px);${famVars(cl.f)}}`)
      const uses = cl.xs.map((x, k) => {
        add(
          `${sel}>:nth-child(${i + 1})>:nth-child(${k + 1}){transform:translate(${f1(x.dx)}px,${f1(x.dy)}px) rotate(${f1(x.a)}deg) scale(${Math.round(x.s * 125) / 100},${Math.round(x.s * 100) / 100})${x.f ? ';' + famVars(x.f) : ''}}`,
        )
        return `<use href="#${x.id}"/>`
      })
      return `<g>${uses.join('')}</g>`
    })
    .join('')
}

// tip of a crystal, in scene coordinates
function tipOf(cl: Cl, x: Xt): [number, number] {
  const h = tipH(x.id) * x.s
  return [cl.x + x.dx + Math.sin(rad(x.a)) * h, cl.y + x.dy - Math.cos(rad(x.a)) * h]
}

// ------------------------------------------------------------------ build
export function geodeSvg(): string {
  css.length = 0
  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const { top, floor } = clusters()
  const all = [...top, ...floor]

  // ---- defs: gradients and crystal shapes
  const defs =
    '<defs>' +
    '<radialGradient id="g-bg" cx=".62" cy=".72" r=".75"><stop/><stop offset="1"/></radialGradient>' +
    '<linearGradient id="g-bm" x2="0" y2="1"><stop/><stop offset="1"/></linearGradient>' +
    ['v', 'q', 'r'].map((f) => `<radialGradient id="g-h${f}"><stop/><stop offset="1"/></radialGradient>`).join('') +
    buildShapes() +
    '</defs>'
  add('#g-bg>:nth-child(1){stop-color:var(--bg0)}#g-bg>:nth-child(2){stop-color:var(--bg1)}')
  add('#g-bm>:nth-child(1){stop-color:var(--bm);stop-opacity:var(--bmo)}#g-bm>:nth-child(2){stop-color:var(--bm);stop-opacity:0}')
  for (const f of ['v', 'q', 'r']) add(`#g-h${f}>:nth-child(1){stop-color:var(--${f}g)}#g-h${f}>:nth-child(2){stop-color:var(--${f}g);stop-opacity:0}`)

  // ---- air, crack sky, light beam, pool
  add(`.bg{x:0;y:0;width:${W}px;height:${H}px;fill:url(#g-bg)}`)
  const cx = CRACK * CW + CW / 2
  add(`.sk{x:${f1(cx - 26)}px;y:0;width:52px;height:44px;fill:var(--sk);filter:drop-shadow(0 0 10px var(--sk))}`)
  add(`.pl{x:0;y:${YW}px;width:${W}px;height:${H - YW}px;fill:var(--pl)}`)
  add('.bm{fill:url(#g-bm);animation:bm 14s ease-in-out infinite alternate}@keyframes bm{from{opacity:.75}to{opacity:1}}')
  const beam = `${f1(cx - 14)},40 ${f1(cx + 16)},40 ${f1(cx + 330)},${YW} ${f1(cx + 70)},${YW}`

  // ---- halos: one soft glow per cluster, pulsing in turn
  const halos = all
    .map((cl, i) => {
      const dir = cl.xs.reduce((a, x) => a + x.a, 0) / cl.xs.length
      const hx = cl.x + Math.sin(rad(dir)) * cl.halo * 0.45
      const hy = cl.y - Math.cos(rad(dir)) * cl.halo * 0.45
      add(`.ho>:nth-child(${i + 1}){cx:${f1(hx)}px;cy:${f1(hy)}px;r:${cl.halo}px;fill:url(#g-h${cl.f});animation-delay:${f1(-i * 1.7)}s}`)
      return '<circle/>'
    })
    .join('')
  add('.ho{mix-blend-mode:var(--blend);opacity:var(--ho)}.ho>circle{animation:pu 9s ease-in-out infinite}@keyframes pu{0%,100%{opacity:.55}50%{opacity:1}}')

  const rock = buildRock()

  // ---- crystals
  const cr = emitClusters('.cr', top)
  const fl = emitClusters('#cr-fl', floor)
  add('.cr>g,#cr-fl>g{filter:drop-shadow(0 1px 1px var(--shd)) drop-shadow(0 0 5px var(--g))}')

  // ---- reflection of the floor clusters
  add(`.rf{transform:translate(0,${2 * YW}px) scale(1,-1);opacity:var(--rfo)}`)
  add(`.rf>use{transform-origin:0 ${YW}px;animation:wb 7s ease-in-out infinite}@keyframes wb{0%,100%{transform:skewX(0deg) scaleY(1)}50%{transform:skewX(1.6deg) scaleY(.95)}}`)

  // ---- water: waterline and ripple rows
  const wg = newGrid()
  for (let c = L(WL) + 1; c < R(WL); c++) put(wg, c, WL, hash(c, WL, 21) > 0.12 ? '▁' : '─', 'wl')
  for (let r = WL + 1; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      if (c <= L(r) || c >= R(r)) continue
      const mid = c > 47 && c < 120
      const h = hash(c, r, 23)
      if (h > (mid ? 0.9 : 0.78)) put(wg, c, r, h > 0.96 ? '~' : '─', 'rp')
    }
  const water = layered('.wt', wg, (ro, r) =>
    ro === 'rp' ? `animation:rw ${f1(5 + (r % 3) * 1.3)}s ease-in-out ${f1(-r * 0.7)}s infinite alternate` : '',
  )
  add('@keyframes rw{from{translate:-7px 0}to{translate:7px 0}}')

  // ---- drops and their ripples
  const drops: string[] = []
  const rings: string[] = []
  STAL.slice(0, 4).forEach((s, i) => {
    const x = s.c * CW + CW / 2
    const y0 = stalTip(s) * LH + LH * 0.78 + 3
    const d = YW - y0 + 2
    const T = [6.4, 8.2, 7.3, 9.1][i]
    const dl = f1(-i * 2.3)
    drops.push('<text>•</text>')
    add(`.dr>:nth-child(${i + 1}){transform:translate(${f1(x - CW / 2)}px,${f1(y0)}px);animation:d${i} ${T}s ${dl}s infinite}`)
    add(
      `@keyframes d${i}{0%{translate:0 0;opacity:0}40%{opacity:1;translate:0 0}74%{translate:0 0;animation-timing-function:cubic-bezier(.55,0,1,.6)}86%{translate:0 ${f1(d)}px;opacity:1}86.5%,100%{translate:0 ${f1(d)}px;opacity:0}}`,
    )
    rings.push('<ellipse/><ellipse/>')
    for (const [k, lag] of [[0, 0], [1, 3]]) {
      add(`.rg>:nth-child(${2 * i + k + 1}){cx:${f1(x)}px;cy:${YW + 4}px;animation:r${i}${k} ${T}s ${dl}s infinite}`)
      add(
        `@keyframes r${i}${k}{0%,${86 + lag}%{rx:0;ry:0;opacity:0}${86.5 + lag}%{rx:2px;ry:.6px;opacity:.9}100%{rx:${40 - lag * 4}px;ry:${f1(8 - lag)}px;opacity:0}}`,
      )
    }
  })
  add('.dr{fill:var(--dp)}.rg{fill:none;stroke:var(--dp);stroke-width:1.2px}')

  // ---- glints on the biggest tips, in turn
  const tips: [number, number][] = []
  all.forEach((cl) => {
    const big = cl.xs.filter((x) => x.id === 'x-big')
    for (const x of big.slice(0, 1)) tips.push(tipOf(cl, x))
  })
  const gl = tips
    .map(([x, y], i) => {
      add(`.gl>:nth-child(${i + 1}){transform:translate(${f1(x)}px,${f1(y)}px);animation-delay:${f1(-((i * 7) % tips.length) * 1.4)}s}`)
      return '<text>✦</text>'
    })
    .join('')
  add(
    `.gl>text{fill:var(--gt);text-anchor:middle;dominant-baseline:central;filter:drop-shadow(0 0 3px var(--gs));opacity:0;animation:gl ${f1(tips.length * 1.4)}s ease-in-out infinite}` +
      '@keyframes gl{0%,82%,100%{opacity:0;font-size:4px}90%{opacity:1;font-size:28px}}',
  )

  // ---- motes: a few in the beam, a few by the crystals
  const MOTES = [
    [cx + 30, 120], [cx + 70, 260], [cx + 120, 380], [cx + 160, 520], [cx + 230, 640], [cx + 60, 560],
    [340, 300], [1230, 360], [1320, 600],
  ]
  const motes = MOTES.map(([x, y], i) => {
    add(`.mo>:nth-child(${i + 1}){transform:translate(${f1(x)}px,${f1(y)}px);animation-duration:${f1(16 + (i % 5) * 3.5)}s;animation-delay:${f1(-i * 3.1)}s}`)
    return '<text>·</text>'
  }).join('')
  add('.mo>text{fill:var(--mo);opacity:0;animation:mo 18s linear infinite}@keyframes mo{0%{translate:0 0;opacity:0}20%,75%{opacity:.85}100%{translate:26px 70px;opacity:0}}')

  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    `text{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:${FS}px;white-space:pre}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const body = [
    defs,
    '<rect class="bg"/>',
    '<rect class="sk"/>',
    `<polygon class="bm" points="${beam}"/>`,
    '<rect class="pl"/>',
    `<g class="ho">${halos}</g>`,
    rock,
    `<g class="rf"><use href="#cr-fl"/></g>`,
    water,
    `<g class="rg">${rings.join('')}</g>`,
    `<g class="cr">${cr}</g>`,
    `<g id="cr-fl">${fl}</g>`,
    `<g class="dr">${drops.join('')}</g>`,
    `<g class="gl">${gl}</g>`,
    `<g class="mo">${motes}</g>`,
  ]
  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${head}${css.join('')}${reduce}</style>${body.join('')}</svg>`
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/+').replace(/\*\//g, '+/')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
