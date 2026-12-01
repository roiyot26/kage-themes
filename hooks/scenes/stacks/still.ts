// @ts-nocheck
// stacks.ts - "Stacks": an old library, as one CSS-animated glyph SVG.
// Dependency-free, deterministic: stacksSvg() always returns the same string.
//
// Composition (1600x900, flat elevation view):
//  - top band: an upper gallery of shelves behind a turned-baluster railing,
//    a tall arched window with leaded quarries in the middle, the gallery
//    deck with a dentil fascia across the full width
//  - both margins: towering bookcases of two bays each; the left one carries
//    a brass rail and a rolling ladder, the right one has a reading desk in
//    front of its lower shelves (open book, a stack, a green-shaded lamp)
//  - the middle: plaster wall over faint wainscot panels, crossed by a soft
//    diagonal beam from the window with drifting dust motes
// Light: warm morning, cream plaster, oak and leather, golden beam.
// Dark: night, a moon and stars in the window, the room lit by the desk lamp;
// shelves fade into shadow with distance from it.
//
// Host budget (same as forest.ts): glyph rows are attribute-less <text>
// placed and colored by `parent>:nth-child(i)` rules; a shelf of books is
// drawn twice in <defs> and placed with <use>, each placement recoloring the
// spines through custom properties; geometry of paths and circles is CSS.
// No ( ) [ ] { } and no comment markers may reach the markup after </style>.

const W = 1600
const H = 900
const FS = 16
const CW = FS * 0.602 // Menlo advance
const LH = 16
const BL = FS * 0.77 // block glyphs run from .77em above the baseline
const BAYC = 23 // columns per bay
const BW = BAYC * CW
const UNIT_R = 7 // rows per shelf unit: 6 of books, 1 board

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

// ------------------------------------------------------------------ palette
// Roles: wa wall, wb wainscot, wl wainscot lines, fl floor, cb case back,
// wd case wood, bd shelf boards, wk dark wood, gt gilt, c1..c8 leathers,
// sk sky, ld lead, wf window frame, mo moon, st stars, bm beam, mt motes,
// dk/dt desk body/top, br brass, sh/sh2 lamp shade, pp/pq paper, lt lamp light.
const LIGHT: Record<string, string> = {
  wa: '#efe4cb', wb: '#e8dabb', wl: '#dccaa6', fl: '#d2b386', cb: '#6e4729', wd: '#9c6b3d', bd: '#b98650',
  wk: '#5c3a21', gt: '#e6bd5c',
  c1: '#932f25', c2: '#3f6340', c3: '#2f4569', c4: '#c4925a', c5: '#7d4b2a', c6: '#cf9f3a', c7: '#ecdfbf', c8: '#6d3552',
  sk: '#fff8e4', ld: '#e2cc9e', wf: '#a87a48', mo: 'transparent', st: 'transparent', bm: '#ffd884', mt: '#d99a3a',
  dk: '#8e5b33', dt: '#b8854f', br: '#c39a45', sh: '#3f6b48', sh2: '#2e5137', pp: '#fbf4e2', pq: '#efe3c6',
  la: '#5a361c', pl: '#fbe7b0', rl: '#c39a45', ik: '#c2ad84', lt: 'transparent', skg: 'rgba(255,214,130,.9)', sha: 'rgba(60,30,10,.35)',
}
const DARK: Record<string, string> = {
  wa: '#1e1610', wb: '#1a130d', wl: '#251b13', fl: '#16100a', cb: '#0e0905', wd: '#33221a', bd: '#4a3121',
  wk: '#2c1e14', gt: '#eec46a',
  c1: '#a63d2d', c2: '#4f8253', c3: '#46679c', c4: '#d29d5e', c5: '#94603a', c6: '#dcaa45', c7: '#e2d2ac', c8: '#8c4a6c',
  sk: '#0f1a31', ld: '#25304a', wf: '#2e2017', mo: '#f1ebcf', st: '#cdd6ee', bm: '#9fb6ea', mt: '#c9d6f5',
  dk: '#3a2516', dt: '#6a4628', br: '#e0b356', sh: '#3f9058', sh2: '#2a5f3a', pp: '#f6e2b2', pq: '#dcc28c',
  la: '#7a5636', pl: '#eec46a', rl: '#6a5230', ik: '#a8895a', lt: '#ffbe62', skg: 'rgba(120,150,220,.35)', sha: 'rgba(0,0,0,.6)',
}

// ------------------------------------------------------------------ CSS sink
const css: string[] = []
const add = (s: string) => css.push(s)

type Cell = { ch: string; ro: string }
type Grid = (Cell | null)[][]
const newGrid = (rows: number, cols: number): Grid => Array.from({ length: rows }, () => Array(cols).fill(null))
const put = (g: Grid, c: number, r: number, ch: string, ro: string) => {
  if (r < 0 || r >= g.length || c < 0 || c >= g[0].length || ch === ' ') return
  g[r][c] = { ch, ro }
}

// Emit grids as layered rows: one <text> per grid, row and color role, in
// grid order (later grids draw on top). Returns the <text> list; rules go to
// `${sel}>:nth-child(k)`, numbered from `start`.
function emit(sel: string, grids: Grid[], x0: number, y0: number, start = 0, extra: (ro: string, r: number) => string = () => '', fs = FS): string[] {
  const cw = fs * 0.602
  const kids: string[] = []
  for (const g of grids) {
    for (let r = 0; r < g.length; r++) {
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
        add(`${sel}>:nth-child(${start + kids.length}){transform:translate(${f1(x0 + a * cw)}px,${f1(y0 + (r + 0.77) * fs)}px);fill:var(--${ro})${ex ? ';' + ex : ''}}`)
      }
    }
  }
  return kids
}

// ------------------------------------------------------------------ shelves
// One bay of books on its board, 23 columns by 7 rows. Spines are left
// seven-eighths blocks so neighbours keep a hairline gap; sets of matching
// volumes share a color and height and carry two gilt bands; singles vary.
// Colors are slots s1..s5, filled per placement.
function shelfGrids(seed: number): Grid[] {
  const base = newGrid(UNIT_R, BAYC)
  const gilt = newGrid(UNIT_R, BAYC)
  for (let c = 0; c < BAYC; c++) put(base, c, 6, '█', 'bd')
  let c = 1
  let stack = false
  let i = 0
  while (c <= 21) {
    i++
    const h0 = hash(c, i, seed)
    if (!stack && c >= 4 && c <= 14 && h0 < 0.1) {
      // books lying flat, a short pile
      const n = 2 + (hash(c, 2, seed) > 0.5 ? 1 : 0)
      let wmax = 0
      for (let k = 0; k < n; k++) {
        const w = 5 - k + (hash(c, k + 9, seed) > 0.5 ? 1 : 0)
        const off = hash(c, k + 3, seed) > 0.5 ? 1 : 0
        const slot = 's' + (1 + ((k + Math.floor(h0 * 50)) % 5))
        for (let x = 0; x < w; x++) put(base, c + off + x, 5 - k, '█', slot)
        put(gilt, c + off, 5 - k, '▏', 'gt')
        wmax = Math.max(wmax, w + off)
      }
      stack = true
      c += wmax + 1
      continue
    }
    if (h0 > 0.92) {
      c += 1 // a gap where a book is out
      continue
    }
    const isSet = hash(c, 5, seed) > 0.55
    const n = isSet ? 3 + Math.floor(hash(c, 6, seed) * 4) : 1
    const slotSet = 's' + (1 + Math.floor(hash(c, 7, seed) * 5))
    const hSet = 4 + Math.floor(hash(c, 8, seed) * 2.6)
    for (let k = 0; k < n && c <= 21; k++) {
      const hk = hash(c, 11, seed)
      const thin = !isSet && hk < 0.14
      const w = !isSet && !thin && hk > 0.72 && c <= 20 ? 2 : 1
      const ht = isSet ? hSet : 3 + Math.floor(hash(c, 12, seed) * 3.4)
      const slot = isSet ? slotSet : 's' + (1 + Math.floor(hash(c, 13, seed) * 5))
      for (let x = 0; x < w; x++) {
        const ch = thin ? '▌' : x === w - 1 ? '▉' : '█'
        for (let r = 6 - ht; r <= 5; r++) put(base, c + x, r, ch, slot)
        if (!thin && ht >= 4) {
          put(gilt, c + x, 7 - ht, '═', 'gt')
          if (isSet) put(gilt, c + x, 4, '─', 'gt')
          else if (w === 2 && x === 0) put(gilt, c + x, 3, '·', 'gt')
        }
      }
      c += w
    }
  }
  return [base, gilt]
}

// placements: [x, y, variant, mirrored]
type Place = { x: number; y: number; v: number; m: boolean }
function placements(): Place[] {
  const out: Place[] = []
  const lowY = [236, 348, 460, 572, 684, 796]
  // left lower case: bays at 0 and BW
  lowY.forEach((y, k) => {
    for (let b = 0; b < 2; b++) out.push({ x: b * BW, y, v: (k + b) % 3, m: (k * 2 + b) % 3 === 1 })
  })
  // right lower case: bays at 1600 - 2BW and 1600 - BW, the desk hides the last tier
  lowY.slice(0, 5).forEach((y, k) => {
    for (let b = 0; b < 2; b++) out.push({ x: W - (2 - b) * BW, y, v: (k + b + 1) % 3, m: (k + b * 2) % 3 === 0 })
  })
  // upper gallery: three bays each side, two tiers
  ;[-24, 88].forEach((y, k) => {
    for (let b = 0; b < 3; b++) out.push({ x: b * BW, y, v: (k + b + 2) % 3, m: (k + b) % 2 === 1 })
    for (let b = 0; b < 3; b++) out.push({ x: W - (3 - b) * BW, y, v: (k + b) % 3, m: (k + b) % 2 === 0 })
  })
  return out
}

function buildShelves(): { defs: string; uses: string } {
  const defs: string[] = []
  ;['a', 'b', 'c'].forEach((v, k) => {
    const kids = emit(`.s${v}`, shelfGrids(17 + k * 31), 0, 0)
    defs.push(`<g id="shelf-${v}" class="s${v}">${kids.join('')}</g>`)
  })
  const uses: string[] = []
  const LAMP = { x: 1530, y: 690 }
  placements().forEach((p, k) => {
    uses.push(`<use href="#shelf-${'abc'[p.v]}"/>`)
    const t = p.m ? `translate(${f1(p.x + BW)}px,${p.y}px) scale(-1,1)` : `translate(${f1(p.x)}px,${p.y}px)`
    // five of the eight leathers, rotated per placement
    const o = Math.floor(hash(k, 1, 77) * 8)
    const st = 1 + 2 * Math.floor(hash(k, 2, 77) * 3) // 1, 3 or 5, coprime with 8
    const slots = [0, 1, 2, 3, 4].map((j) => `--s${j + 1}:var(--c${1 + ((o + j * st) % 8)})`).join(';')
    add(`.sv>:nth-child(${k + 1}){transform:${t};${slots}}`)
    // night: shelves fall into shadow away from the lamp
    const cx = p.x + BW / 2
    const cy = p.y + 56
    const d = Math.hypot(cx - LAMP.x, (cy - LAMP.y) * 1.3)
    const op = Math.max(0.14, Math.min(1, 1.18 - d / 540))
    add(`@media (prefers-color-scheme:dark){.sv>:nth-child(${k + 1}){opacity:${f1(op * 100) / 100}}}`)
  })
  return { defs: defs.join(''), uses: `<g class="sv">${uses.join('')}</g>` }
}

// ------------------------------------------------------------------ room
// Case backs, uprights, deck slab, wainscot: plain CSS-geometry paths.
function rectsD(rs: number[][]): string {
  return rs.map(([x, y, w, h]) => `M${f1(x)},${f1(y)}h${f1(w)}v${f1(h)}h${f1(-w)}z`).join('')
}
function buildRoom(): string {
  const backs = rectsD([
    [0, 232, 2 * BW, 668],
    [W - 2 * BW, 232, 2 * BW, 668],
    [0, 0, 3 * BW, 200],
    [W - 3 * BW, 0, 3 * BW, 200],
  ])
  const ups: number[][] = []
  for (let b = 0; b <= 2; b++) ups.push([b * BW - 6, 232, 12, 668], [W - b * BW - 6, 232, 12, 668])
  for (let b = 0; b <= 3; b++) ups.push([b * BW - 6, 0, 12, 200], [W - b * BW - 6, 0, 12, 200])
  // wainscot between the cases
  const x0 = 2 * BW + 6
  const x1 = W - 2 * BW - 6
  const wain = rectsD([[x0, 600, x1 - x0, 268]])
  const panels: number[][] = []
  const n = 4
  const pw = (x1 - x0 - 24 * (n + 1)) / n
  for (let i = 0; i < n; i++) panels.push([x0 + 24 + i * (pw + 24), 628, pw, 196])
  const panelD = rectsD(panels) + `M${f1(x0)},612H${f1(x1)}M${f1(x0)},846H${f1(x1)}`
  add(`.rm>:nth-child(1){d:path("${backs}");fill:var(--cb)}`)
  add(`.rm>:nth-child(2){d:path("${wain}");fill:var(--wb)}`)
  add(`.rm>:nth-child(3){d:path("${panelD}");fill:none;stroke:var(--wl);stroke-width:2}`)
  add(`.rm>:nth-child(4){d:path("${rectsD([[x0, 868, x1 - x0, 32]])}");fill:var(--fl)}`)
  add(`.rm>:nth-child(5){d:path("${rectsD(ups)}");fill:var(--wd)}`)
  return `<g class="rm"><path/><path/><path/><path/><path/></g>`
}

// ------------------------------------------------------------------ window
const WX0 = 702
const WX1 = 898
const WSPR = 100 // spring line of the arch
function buildWindow(): { defs: string; body: string } {
  const r = (WX1 - WX0) / 2
  const arch = `M${WX0},204V${WSPR}A${r},${r} 0 0 1 ${WX1},${WSPR}V204Z`
  add(`.wn>:nth-child(1){d:path("${arch}");fill:var(--sk);filter:drop-shadow(0 0 24px var(--skg))}`)
  add(`.wc>path{d:path("${arch}")}`)
  // leaded quarries, clipped to the arch
  const c0 = Math.floor(WX0 / CW) - 1
  const g = newGrid(14, 24)
  for (let rr = 0; rr < 14; rr++) for (let c = 0; c < 24; c++) put(g, c, rr, (c + rr) % 2 ? '╱' : '╲', 'ld')
  const lat = emit('.wq', [g], c0 * CW, 0)
  add(`.wq{clip-path:url(#win-clip)}`)
  // moon and stars, night only
  add(`.wn>:nth-child(3){font-size:34px;transform:translate(742px,74px);fill:var(--mo);filter:drop-shadow(0 0 10px var(--mo))}`)
  add(`.wn>:nth-child(4){font-size:13px;transform:translate(812px,46px);fill:var(--st);animation:tw 5s ease-in-out infinite alternate}`)
  add(`.wn>:nth-child(5){font-size:11px;transform:translate(724px,150px);fill:var(--st);animation:tw 7s ease-in-out -3s infinite alternate}`)
  add('@keyframes tw{from{opacity:1}to{opacity:.35}}')
  // frame and mullions
  const mull = `M800,6V204M${WX0},${WSPR}H${WX1}M${WX0},156H${WX1}`
  add(`.wn>:nth-child(6){d:path("${mull}");fill:none;stroke:var(--wf);stroke-width:5}`)
  add(`.wn>:nth-child(7){d:path("${arch}");fill:none;stroke:var(--wf);stroke-width:12}`)
  // keystone
  add(`.wn>:nth-child(8){font-size:22px;transform:translate(793px,9px);fill:var(--wk)}`)
  const body =
    `<g class="wn"><path/><g class="wq">${lat.join('')}</g>` +
    `<text>●</text><text>·    +       ·</text><text>+       ·   +</text>` +
    `<path/><path/><text>▼</text></g>`
  const defs = `<clipPath id="win-clip" class="wc"><path/></clipPath>`
  return { defs, body }
}

// ------------------------------------------------------------------ beam
// Two blurred quads with one gradient along the beam, window to floor.
const BEAM = { tx: 800, ty: 60, bx: 470, by: 900 }
function buildBeam(): { defs: string; body: string } {
  const q = (wt: number, wb: number) =>
    `M${BEAM.tx - wt},${BEAM.ty}L${BEAM.tx + wt},${BEAM.ty}L${BEAM.bx + wb},${BEAM.by}L${BEAM.bx - wb},${BEAM.by}Z`
  add(`.bm{filter:blur(14px)}@media (prefers-color-scheme:dark){.bm{mix-blend-mode:screen}.mt{opacity:.38}}`)
  add(`.bm>:nth-child(1){d:path("${q(98, 210)}");fill:url(#beam-g);opacity:.55}`)
  add(`.bm>:nth-child(2){d:path("${q(64, 120)}");fill:url(#beam-g);opacity:.7}`)
  add(`.bg0{stop-color:var(--bm);stop-opacity:var(--b0)}.bg1{stop-color:var(--bm);stop-opacity:var(--b1)}.bg2{stop-color:var(--bm);stop-opacity:0}`)
  const defs =
    `<linearGradient id="beam-g" gradientUnits="userSpaceOnUse" x1="${BEAM.tx}" y1="${BEAM.ty}" x2="${BEAM.bx}" y2="${BEAM.by}">` +
    `<stop class="bg0"/><stop class="bg1" offset=".45"/><stop class="bg2" offset="1"/></linearGradient>`
  // dust motes: rows of specks laid along the beam, each drifting slowly
  const ang = (Math.atan2(BEAM.by - BEAM.ty, BEAM.bx - BEAM.tx) * 180) / Math.PI
  const motes: string[] = []
  const N = 8
  for (let i = 0; i < N; i++) {
    let s = ''
    const len = 34 + Math.floor(hash(i, 1, 5) * 16)
    for (let c = 0; c < len; c++) {
      const h = hash(i, c, 6)
      s += h > 0.9 ? '·' : h > 0.86 ? '.' : ' '
    }
    motes.push(`<text>${s}</text>`)
    const off = -70 + (140 * (i + 0.5)) / N // across the beam
    const nx = -Math.sin((ang * Math.PI) / 180)
    const ny = Math.cos((ang * Math.PI) / 180)
    const along = 120 + hash(i, 3, 5) * 60
    const ux = Math.cos((ang * Math.PI) / 180)
    const uy = Math.sin((ang * Math.PI) / 180)
    const x = BEAM.tx + ux * along + nx * off
    const y = BEAM.ty + uy * along + ny * off
    const dur = 14 + hash(i, 4, 5) * 10
    add(
      `.mt>:nth-child(${i + 1}){font-size:${f1(14 + hash(i, 7, 5) * 6)}px;transform:translate(${f1(x)}px,${f1(y)}px) rotate(${f1(ang)}deg);` +
        `animation:md${i % 3} ${f1(dur)}s ease-in-out ${f1(-hash(i, 8, 5) * dur)}s infinite alternate}`,
    )
  }
  add(`.mt{fill:var(--mt);filter:drop-shadow(0 0 2px var(--bm))}`)
  add('@keyframes md0{0%{translate:0 0;opacity:.9}50%{opacity:.3}100%{translate:14px -22px;opacity:.85}}')
  add('@keyframes md1{0%{translate:0 0;opacity:.4}50%{opacity:1}100%{translate:-12px 18px;opacity:.5}}')
  add('@keyframes md2{0%{translate:0 0;opacity:.8}60%{opacity:.25}100%{translate:9px 26px;opacity:.9}}')
  return { defs, body: `<g class="bm"><path/><path/></g><g class="mt">${motes.join('')}</g>` }
}

// ------------------------------------------------------------------ gallery
function buildGallery(): string {
  const COLS = Math.ceil(W / CW) + 1
  // railing: handrail, turned balusters, newel posts at the bay lines
  const g = newGrid(5, COLS)
  for (let c = 0; c < COLS; c++) {
    put(g, c, 0, '▄', 'wk')
    const newel = Math.abs(((c * CW + BW / 2) % BW) - BW / 2) < CW * 0.6 || Math.abs(c * CW - 800) < CW * 0.6
    if (newel) {
      for (let r = 1; r <= 4; r++) put(g, c, r, r === 1 ? '▓' : '█', 'wk')
    } else if (c % 3 === 1) {
      put(g, c, 1, '┃', 'wk')
      put(g, c, 2, '◆', 'wk')
      put(g, c, 3, '┃', 'wk')
      put(g, c, 4, '┻', 'wk')
    }
  }
  const rail = emit('.gl', [g], 0, 124 - LH)
  // deck slab, its top edge and the dentils under it
  const d = newGrid(3, COLS)
  for (let c = 0; c < COLS; c++) {
    put(d, c, 0, '▀', 'bd')
    put(d, c, 2, c % 2 ? ' ' : '▀', 'wk')
  }
  add(`.gl>:nth-child(${rail.length + 1}){d:path("${rectsD([[0, 200, W, 32]])}");fill:var(--wd)}`)
  const deck = emit('.gl', [d], 0, 200, rail.length + 1)
  // an invented plaque on the fascia
  const k = rail.length + 2 + deck.length
  add(`.gl>:nth-child(${k}){font-size:12px;letter-spacing:.42em;transform:translate(726px,224px);fill:var(--pl)}`)
  return `<g class="gl">${rail.join('')}<path/>${deck.join('')}<text>READING ROOM</text></g>`
}

// ------------------------------------------------------------------ ladder
// A brass rail across the left case and a ladder hooked on it, drawn lying
// along +x and stood up with one rotate; the outer group rolls it.
function buildLadder(): string {
  const RY = 246
  const rail = newGrid(1, 46)
  for (let c = 0; c < 46; c++) put(rail, c, 0, c % 23 === 4 ? '┳' : '━', 'rl')
  const rk = emit('.lr', [rail], 0, RY + 4 - BL)
  const LF = 18
  const n = Math.floor(650 / (LF * 0.602))
  const g = newGrid(3, n)
  for (let c = 0; c < n; c++) {
    const rung = c % 3 === 1
    put(g, c, 0, rung ? '┳' : '━', 'la')
    put(g, c, 2, rung ? '┻' : '━', 'la')
    if (rung) put(g, c, 1, '┃', 'la')
  }
  const lad = emit('.ld', [g], -LF * 0.602, -LF * 1.5, 0, () => '', LF)
  add(`.ld>text{font-size:${LF}px;font-weight:700}.ld{transform:translate(402px,${RY}px) rotate(86.6deg)}`)
  add(`.lo{animation:roll 26s ease-in-out infinite;filter:drop-shadow(-4px 4px 3px var(--sha))}`)
  add('@keyframes roll{0%,34%{translate:0 0}50%,70%{translate:-54px 0}86%,100%{translate:0 0}}')
  return `<g class="lr">${rk.join('')}</g><g class="lo"><g class="ld">${lad.join('')}</g></g>`
}

// ------------------------------------------------------------------ desk
const DX = W - 2 * BW - 6 // desk left edge, flush with the case upright
function buildDesk(): { defs: string; body: string } {
  const DTOP = 744
  const c0 = Math.ceil(DX / CW)
  const COLS = Math.ceil((W - c0 * CW) / CW) + 1
  // body and drawers
  add(`.dk>:nth-child(1){d:path("${rectsD([[DX, DTOP, W - DX, H - DTOP]])}");fill:var(--dk)}`)
  const g = newGrid(10, COLS)
  for (let c = 0; c < COLS; c++) {
    put(g, c, 0, '▄', 'dt')
    put(g, c, 1, '▀', 'dt')
  }
  const dw = 13
  for (let r = 0; r < 2; r++) {
    const top = 3 + r * 4
    for (let k = 0; k < 3; k++) {
      const a = 2 + k * (dw + 2)
      for (let c = a; c < a + dw && c < COLS; c++) {
        put(g, c, top, c === a ? '┌' : c === a + dw - 1 ? '┐' : '─', 'wk')
        put(g, c, top + 2, c === a ? '└' : c === a + dw - 1 ? '┘' : '─', 'wk')
        if (c === a || c === a + dw - 1) put(g, c, top + 1, '│', 'wk')
      }
      if (a + 6 < COLS) put(g, a + 6, top + 1, '◆', 'br')
    }
  }
  const dk = emit('.dk', [g], c0 * CW, DTOP - 8, 1)
  // lamp light: a breathing glow over the corner
  const PF = 22
  const pcw = PF * 0.602
  const px0 = DX + 14
  const lc = 26 // lamp column in prop units
  const lx = px0 + (lc + 0.5) * pcw
  const shadeY = DTOP - 3.2 * PF // underside of the shade
  add(`.dk>:nth-child(${dk.length + 2}){cx:${f1(lx)}px;cy:${f1(shadeY + 20)}px;r:470px;fill:url(#lamp-g);mix-blend-mode:screen;animation:br 6s ease-in-out infinite alternate}`)
  add('@keyframes br{from{opacity:.8}to{opacity:1}}')
  add(`.lg0{stop-color:var(--lt);stop-opacity:.9}.lg1{stop-color:var(--lt);stop-opacity:.26}.lg2{stop-color:var(--lt);stop-opacity:0}`)

  // on the desk, at a larger size: a pile, an open book, the lamp
  const t = newGrid(6, 34)
  const pile = [
    [1, 6, 'c3'],
    [0, 8, 'c1'],
    [1, 7, 'c2'],
  ]
  pile.forEach(([o, w, ro], k) => {
    for (let c = 0; c < w; c++) put(t, o + c, 3 + k, '█', ro)
  })
  const gl = newGrid(6, 34)
  pile.forEach(([o, w], k) => {
    put(gl, o + 1, 3 + k, '▎', 'gt')
    put(gl, o + w - 2, 3 + k, '▎', 'gt')
  })
  // open book: two pages on a leather cover, a shadow down the gutter
  const bk = 10
  for (let c = -1; c < 13; c++) put(t, bk + c, 5, '▀', 'c5')
  const left = '▟█████'
  const right = '█████▙'
  ;[...left].forEach((ch, c) => put(t, bk + c, 4, ch, 'pp'))
  ;[...right].forEach((ch, c) => put(t, bk + 6 + c, 4, ch, 'pp'))
  put(gl, bk + 5, 4, '▕', 'pq')
  for (let c = 1; c <= 10; c++) if (c !== 5 && c !== 6) put(gl, bk + c, 4, '═', 'ik')
  // the lamp: base, stem, shade, pull chain
  ;[...'▟███▙'].forEach((ch, c) => put(t, lc - 2 + c, 5, ch, 'br'))
  put(t, lc, 4, '┃', 'br')
  put(t, lc, 3, '┃', 'br')
  ;[...'▗▄▄▄▄▄▄▄▖'].forEach((ch, c) => put(t, lc - 4 + c, 1, ch, 'sh'))
  ;[...'▟█████████▙'].forEach((ch, c) => put(t, lc - 5 + c, 2, ch, 'sh2'))
  put(t, lc + 4, 3, '╎', 'br')
  const py0 = DTOP - 6 * PF + 0.25 * PF
  const base = emit('.dp', [t], px0, py0, 0, () => '', PF)
  const pageK = base.length + 1
  const over = emit('.dp', [gl], px0, py0, pageK, () => '', PF)
  const props = [...base, `<text>${esc(right)}</text>`, ...over]
  // the page that turns, about the gutter
  const sx = px0 + (bk + 6) * pcw
  add(
    `.dp>:nth-child(${pageK}){transform:translate(${f1(sx)}px,${f1(py0 + 4.77 * PF)}px);fill:var(--pp);` +
      `transform-origin:${f1(sx)}px ${f1(py0 + 5 * PF)}px;animation:pg 17s ease-in-out -5s infinite}`,
  )
  add('@keyframes pg{0%,80%{scale:1 1;translate:0 0;fill:var(--pp)}86%{scale:.1 1.3;translate:0 -5px;fill:var(--pq)}93%,100%{scale:-1 1;translate:0 0;fill:var(--pp)}}')
  // the light under the shade
  add(`.dp>:nth-child(${props.length + 1}){transform:translate(${f1(px0 + (lc - 4) * pcw)}px,${f1(py0 + 3.77 * PF - 2)}px);fill:var(--lt);filter:drop-shadow(0 0 8px var(--lt));animation:br 6s ease-in-out infinite alternate}`)
  add(`.dp>text{font-size:${PF}px}.dp{filter:drop-shadow(0 2px 2px var(--sha))}`)
  const defs = `<radialGradient id="lamp-g"><stop class="lg0"/><stop class="lg1" offset=".4"/><stop class="lg2" offset="1"/></radialGradient>`
  const body =
    `<g class="dk"><path/>${dk.join('')}<circle/></g>` +
    `<g class="dp">${props.join('')}<text>▔▔▔▔▔▔▔▔▔</text></g>`
  return { defs, body }
}

// ------------------------------------------------------------------ build
export function stacksSvg(): string {
  css.length = 0
  const room = buildRoom()
  const shelves = buildShelves()
  const win = buildWindow()
  const beam = buildBeam()
  const gallery = buildGallery()
  const ladder = buildLadder()
  const desk = buildDesk()

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)};--b0:.75;--b1:.32}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)};--b0:.22;--b1:.06}.sv{filter:drop-shadow(0 0 1.5px rgba(255,190,98,.18))}}` +
    `text{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:${FS}px;white-space:pre}` +
    `.bg-wall{fill:var(--wa)}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
  const body = [
    `<defs>${shelves.defs}${win.defs}${beam.defs}${desk.defs}</defs>`,
    `<rect class="bg-wall" width="${W}" height="${H}"/>`,
    room,
    shelves.uses,
    win.body,
    ladder,
    gallery,
    desk.body,
    beam.body,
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
