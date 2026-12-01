// @ts-nocheck
// mainframe.ts - "Mainframe": a 1960s computer room, as one CSS-animated glyph SVG.
// Dependency-free, deterministic: mainframeSvg() always returns the same string.
//
// Layout, on a 167 x 53 grid of 16px glyphs (9.6px advance, 17px rows):
//  - a ceiling of light panels across the top
//  - the back wall, drawn in a finer 10px grid: a chalkboard with a
//    flowchart, a ticking clock, a lit doorway, a raised glass operator booth
//  - three rows of machines receding toward it: ONE row group (tape drive,
//    drum plotter, core memory cabinet, disk drive) is used three times,
//    scaled and fogged with distance, plus a faded floor reflection of each
//  - tall machines in both margins: tape tower, card sorter, the central
//    processor front panel with a 16 x 8 lamp matrix, a line printer whose
//    fan-fold paper piles on the floor; the operator console, a clipboard,
//    a second tape tower, and a desk with a printer terminal, oscilloscope,
//    open manual, coffee, ashtray, desk lamp, and a jacket left on a chair
//  - the raised floor in perspective, a lifted tile, cables underneath
//
// Host budget (same as forest.ts): every glyph row is one attribute-less
// <text> whose position, color and motion come from a `parent>:nth-child(i)`
// rule, one <text> per color on a row. Bodies are attribute-less <rect>s
// placed by CSS geometry. Repeats are <use>; lamp fields are pattern-filled
// rects. No ( ) [ ] { } and no comment markers may reach the markup after
// </style>.

const W = 1600
const H = 900
const FS = 16
const CW = 9.6
const LH = 17
const COLS = 167
const ROWS = 53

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
const f2 = (v: number) => {
  const s = String(Math.round(v * 100) / 100)
  return s === '-0' ? '0' : s
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const v = (k: string) => `var(--${k})`

// ------------------------------------------------------------------ palette
// Light: a cool fluorescent ceiling over warm beige machines, cool shadows.
// Dark: after hours; amber and green lamps, a desk lamp, a lit corridor.
const LIGHT: Record<string, string> = {
  ce: '#dfe2e3', wa: '#e6dfd0', fo: '#dadedd', vo: '#d2cfc6', fog: '#e9e4d8',
  bd: '#dcd1b8', bp: '#b6c0c6', gw: '#c3ced2', dkf: '#cdbd9b', ttb: '#bcb4a2', pp: '#fbf9f1', ppt: '#55545c',
  ac: '#4f7686', tb: '#bdbfbd', lp: '#f7fbff', ed: '#857f71', dk: '#6c675d', pl: '#47505a', sw: '#363c43', tp: '#5d4837',
  cd: '#dcc68c', fl: '#c9cecc', fe: '#bdbcb3', pd: '#a39d90', cb: '#7a766d', cr: '#b2593a', cu: '#4f6f95',
  la: '#e08b1c', lg: '#2f9a55', lo: '#b4ad9c', lA: '#e88f18', lG: '#2fa057', bu: '#e9e3cc',
  fg: '#a6aeb3', tk: '#4c3b2f', hb: '#6f777e', jk: '#86603f', pf: '#eef3e6', cm: '#9a6a3a',
  ck: '#eef0e6', cbk: '#3e5547', bwf: '#9d968a', bgl: '#cbdbe3', dl: '#fbfdff', scr: '#2c3a33', trc: '#7dffa8',
  clf: '#f7f4ec', clh: '#3a3f45', cls: '#c0392b',
  lpg: 'rgba(225,240,255,.95)', lag: 'transparent', ggl: 'transparent', rgl: 'transparent', dlg: 'rgba(255,255,255,.6)',
  glo: '0', wsh: '1', shd: 'rgba(64,86,118,.34)', rfl: '.1',
  fz2: 'contrast(.72) brightness(1.1)', fz3: 'contrast(.5) brightness(1.2)',
}
const DARK: Record<string, string> = {
  ce: '#08090c', wa: '#0b0c0f', fo: '#0b0c0f', vo: '#060608', fog: '#07080a',
  bd: '#131519', bp: '#171a1f', gw: '#07080b', dkf: '#15120e', ttb: '#19191b', pp: '#bfab86', ppt: '#3a3128',
  ac: '#1c242b', tb: '#121418', lp: '#191c22', ed: '#2a2f37', dk: '#22262c', pl: '#3e4651', sw: '#525a66', tp: '#2b221b',
  cd: '#5f5440', fl: '#15171b', fe: '#1a1c21', pd: '#1d2025', cb: '#24272c', cr: '#4a281f', cu: '#1f2c3d',
  la: '#ffab38', lg: '#5ce787', lo: '#28241e', lA: '#ffb13f', lG: '#62f08e', bu: '#ffd79a',
  fg: '#56637a', tk: '#1c1611', hb: '#8a98ab', jk: '#3a2a1d', pf: '#3d4238', cm: '#7a4a24',
  ck: '#56625a', cbk: '#0f1712', bwf: '#22262c', bgl: '#3b2e1c', dl: '#e9eef5', scr: '#06140c', trc: '#62f08e',
  clf: '#1d2024', clh: '#7d8794', cls: '#d9553f',
  lpg: 'transparent', lag: 'rgba(255,160,40,.85)', ggl: 'rgba(80,240,130,.75)', rgl: 'rgba(160,190,230,.45)', dlg: 'rgba(200,220,255,.9)',
  glo: '1', wsh: '0', shd: 'rgba(0,0,0,.55)', rfl: '.32',
  fz2: 'brightness(.62)', fz3: 'brightness(.4)',
}

// ------------------------------------------------------------------ CSS sink
const css: string[] = []
const add = (s: string) => css.push(s)

// A layer is one parent element whose children are styled by nth-child.
class Layer {
  kids: string[] = []
  sel: string
  constructor(sel: string) {
    this.sel = sel
  }
  push(html: string, decl: string) {
    this.kids.push(html)
    if (decl) add(`${this.sel}>:nth-child(${this.kids.length}){${decl}}`)
    return this.kids.length
  }
  rect(fill: string, x: number, y: number, w: number, h: number, extra = '') {
    this.push('<rect/>', `x:${f1(x)}px;y:${f1(y)}px;width:${f1(w)}px;height:${f1(h)}px;fill:${fill}${extra ? ';' + extra : ''}`)
  }
  // rect in cells of the main grid
  crect(fill: string, c: number, r: number, w: number, h: number, extra = '') {
    this.rect(fill, c * CW, r * LH, w * CW, h * LH, extra)
  }
  html(open: string, close = '</g>') {
    return open + this.kids.join('') + close
  }
}

// ------------------------------------------------------------------ grids
type Cell = { ch: string; ro: string }
class Grid {
  g: (Cell | null)[][] = []
  rows: number
  cols: number
  cw: number
  lh: number
  constructor(rows: number, cols: number, cw = CW, lh = LH) {
    this.rows = rows
    this.cols = cols
    this.cw = cw
    this.lh = lh
    for (let r = 0; r < rows; r++) this.g.push(Array(cols).fill(null))
  }
  put(c: number, r: number, ch: string, ro: string) {
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows || ch === ' ') return
    this.g[r][c] = { ch, ro }
  }
  str(c: number, r: number, s: string, ro: string) {
    ;[...s].forEach((ch, i) => this.put(c + i, r, ch, ro))
  }
  strC(c0: number, c1: number, r: number, s: string, ro: string) {
    this.str(c0 + Math.floor((c1 - c0 + 1 - [...s].length) / 2), r, s, ro)
  }
  hl(c0: number, c1: number, r: number, ch: string, ro: string) {
    for (let c = c0; c <= c1; c++) this.put(c, r, ch, ro)
  }
  clear(c0: number, c1: number, r0: number, r1: number) {
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (r >= 0 && r < this.rows && c >= 0 && c < this.cols) this.g[r][c] = null
  }
  box(c0: number, r0: number, c1: number, r1: number, ro: string, heavy = false) {
    const [h, vv, a, b, d, e] = heavy ? '━┃┏┓┗┛' : '─│┌┐└┘'
    this.hl(c0 + 1, c1 - 1, r0, h, ro)
    this.hl(c0 + 1, c1 - 1, r1, h, ro)
    for (let r = r0 + 1; r < r1; r++) {
      this.put(c0, r, vv, ro)
      this.put(c1, r, vv, ro)
    }
    this.put(c0, r0, a, ro)
    this.put(c1, r0, b, ro)
    this.put(c0, r1, d, ro)
    this.put(c1, r1, e, ro)
  }
  // one <text> per (row, role) into the layer
  emit(L: Layer, extra: (ro: string, r: number) => string = () => '', x0 = 0, y0 = 0) {
    for (let r = 0; r < this.rows; r++) {
      const roles = new Map<string, number[]>()
      this.g[r].forEach((cell, c) => {
        if (!cell) return
        if (!roles.has(cell.ro)) roles.set(cell.ro, [])
        roles.get(cell.ro)!.push(c)
      })
      for (const [ro, cols] of roles) {
        const a = cols[0]
        const b = cols[cols.length - 1]
        let s = ''
        for (let c = a; c <= b; c++) s += this.g[r][c] && this.g[r][c]!.ro === ro ? this.g[r][c]!.ch : ' '
        const ex = extra(ro, r)
        L.push(
          `<text>${esc(s)}</text>`,
          `transform:translate(${f1(x0 + a * this.cw)}px,${f1(y0 + r * this.lh + this.lh * 0.78)}px);fill:var(--${ro})${ex ? ';' + ex : ''}`,
        )
      }
    }
  }
}

// ------------------------------------------------------------------ reels
// One reel drawn around its own center at diameter 100: tape pack, flange
// ring, four spokes, hub. Each reel is a <use> placed by its transform and
// spun in bursts by the rotate property about its own center.
const REEL_DEF = `<g id="reel-a"><text>●</text><text>◯</text><text>✣</text><text>◉</text></g>`
function reelCss() {
  // glyph centers measured from Menlo: circles sit 532/2048 em above the
  // baseline, the spoke star 572/2048 em
  const parts: [number, number, string][] = [
    [117, 0.2598, 'tk'],
    [160, 0.2598, 'fg'],
    [104, 0.2795, 'fg'],
    [30, 0.2598, 'hb'],
  ]
  add(`#reel-a>text{text-anchor:middle}`)
  parts.forEach(([fs, k, ro], i) =>
    add(`#reel-a>:nth-child(${i + 1}){font-size:${fs}px;transform:translate(0,${f1(fs * k)}px);fill:var(--${ro})}`),
  )
}
// burst patterns: spin, hold, nudge back, spin again; each loop ends on a
// whole number of turns so it closes seamlessly
const SPINS: Record<string, [number, number][]> = {
  'sp-a': [[0, 0], [8, 420], [30, 420], [33, 330], [52, 330], [64, 1080], [100, 1080]],
  'sp-b': [[0, 0], [12, 0], [20, -270], [45, -270], [55, 450], [80, 450], [90, 720], [100, 720]],
  'sp-c': [[0, 0], [15, 720], [60, 720], [63, 630], [75, 630], [85, 1080], [100, 1080]],
}
let reelN = 0
function reel(L: Layer, x: number, y: number, s: number, anim: string) {
  const k = reelN++ >> 1
  L.push(
    `<use href="#reel-a"/>`,
    `transform-origin:${f1(x)}px ${f1(y)}px;transform:scale(${s}) translate(${f1(x)}px,${f1(y)}px);animation:${anim} ${f1(11 + k * 1.7)}s ease-in-out ${f1(-k * 2.3)}s infinite`,
  )
}

// ------------------------------------------------------------------ lamps
// Off lamps, and three lit layers whose periods differ, so every panel shows
// its own constellation. Lamps sit on a 2-column x 1-row lattice anchored at
// the rect's user-space origin.
const LP_W = 2 * CW
const LAMP_FS = 11
type LampPat = { id: string; cols: number; rows: number; density: number; seed: number; ro: string }
const LAMP_PATS: LampPat[] = [
  { id: 'lamp-off', cols: 1, rows: 1, density: 1, seed: 0, ro: 'lo' },
  { id: 'lamp-a', cols: 7, rows: 5, density: 0.34, seed: 3, ro: 'lA' },
  { id: 'lamp-b', cols: 5, rows: 3, density: 0.3, seed: 8, ro: 'lG' },
  { id: 'lamp-c', cols: 9, rows: 4, density: 0.22, seed: 13, ro: 'lA' },
]
function lampDefs(): string {
  const out: string[] = []
  for (const p of LAMP_PATS) {
    const kids: string[] = []
    for (let j = 0; j < p.rows; j++) {
      let s = ''
      for (let i = 0; i < p.cols; i++) s += hash(i, j, p.seed) < p.density ? '●' : ' '
      if (!s.trim()) s = s.slice(0, -1) + '●'
      kids.push(`<text>${s}</text>`)
      add(`#${p.id}>:nth-child(${j + 1}){transform:translate(${f2(CW - LAMP_FS * 0.301)}px,${f2(j * LH + LH / 2 + LAMP_FS * 0.26)}px)}`)
    }
    add(`#${p.id}>text{font-size:${LAMP_FS}px;letter-spacing:${f2(LP_W - LAMP_FS * 0.602)}px;fill:var(--${p.ro})}`)
    out.push(`<pattern id="${p.id}" width="${f2(p.cols * LP_W)}" height="${p.rows * LH}" patternUnits="userSpaceOnUse">${kids.join('')}</pattern>`)
  }
  return out.join('')
}
// a lamp field at pixel (x, y), n lamps wide and m rows tall, optionally
// scaled; the rect sits at its own origin so the lattice lines up
let blinkN = 0
function lampField(L: Layer, x: number, y: number, n: number, m: number, layers: string[], s = 1) {
  const geo = `x:0;y:0;width:${f1(n * LP_W)}px;height:${m * LH}px;transform:translate(${f1(x)}px,${f1(y)}px)${s !== 1 ? ` scale(${s})` : ''}`
  L.push('<rect/>', `${geo};fill:url(#lamp-off)`)
  layers.forEach((id, k) => {
    blinkN++
    const dur = f1(0.9 + hash(blinkN, k, 21) * 2.6)
    const del = f1(-hash(blinkN, k, 22) * 4)
    const glow = id === 'lamp-b' ? 'var(--ggl)' : 'var(--lag)'
    L.push('<rect/>', `${geo};fill:url(#${id});animation:bl${(blinkN + k) % 3} ${dur}s steps(1) ${del}s infinite;filter:drop-shadow(0 0 2.5px ${glow})`)
  })
}

// ------------------------------------------------------------------ machines
type Ctx = { G: Grid; R: Layer; reels: Layer }
function switches(G: Grid, c0: number, c1: number, r: number, seed: number) {
  for (let c = c0; c <= c1; c += 2) G.put(c, r, hash(c, r, seed) < 0.5 ? '╿' : '╽', 'sw')
}

function tapeUnit(X: Ctx, c0: number, c1: number, r0: number, r1: number, label: string, anim: string, wide: boolean) {
  const { G, R } = X
  const w = c1 - c0 + 1
  R.crect(v('bd'), c0, r0, w, r1 - r0 + 1)
  G.strC(c0, c1, r0, label, 'pl')
  G.put(c0 + 1, r0, '●', 'la')
  G.put(c1 - 1, r0, '●', 'lg')
  const wb = wide ? r0 + 8 : r0 + 6
  R.crect(v('gw'), c0 + 1.5, r0 + 1.5, w - 3, wb - r0 - 1)
  G.box(c0 + 1, r0 + 1, c1 - 1, wb, 'ed')
  const cy = ((r0 + 1.5 + wb + 0.5) / 2) * LH
  const s = wide ? 0.84 : 0.6
  reel(X.reels, c0 * CW + w * CW * 0.27, cy, s, anim)
  reel(X.reels, c0 * CW + w * CW * 0.73, cy, s, anim)
  const hr = wb + 1
  G.hl(c0 + 1, c1 - 1, hr, '═', 'ed')
  const mid = c0 + Math.floor(w / 2)
  G.str(mid - 1, hr, '▤▣▤', 'sw')
  const v0 = hr + 1
  const v1 = r1 - 3
  ;[c0 + Math.round(w * 0.27), c0 + Math.round(w * 0.73) - 1].forEach((cc, k) => {
    const loop = v0 + 1 + Math.floor(hash(c0, k, 4) * (v1 - v0))
    for (let r = v0; r <= v1; r++) {
      G.put(cc - 2, r, '║', 'ed')
      G.put(cc + 2, r, '║', 'ed')
      if (r < loop) {
        G.put(cc - 1, r, '│', 'tp')
        G.put(cc + 1, r, '│', 'tp')
      } else if (r === loop) G.str(cc - 1, r, '╰─╯', 'tp')
    }
  })
  for (let c = c0 + 2; c <= c1 - 2; c += 3) G.put(c, r1 - 1, '▣', 'sw')
  G.hl(c0, c1, r1, '▀', 'dk')
}

// chasers: one lit lamp stepping along a register row
const chasers: { x: number; y: number; n: number; dur: number }[] = []

// ------------------------------------------------------------------ row group
// One row of machines drawn at full scale in main-grid cells, rows 6-20,
// with an aisle in the middle: tape drive + drum plotter on the left, core
// memory + disk drive (and a stack of spare packs) on the right. It is used
// three times: the near row, and two rows further back.
function buildRowGroup(): string {
  const G = new Grid(ROWS, COLS)
  const R = new Layer('#row-a')
  // bodies go into R first, glyph rows after. tapeUnit pushes reels into
  // its own layer; build them in a scratch layer and append them after the
  // glyphs so they sit on top.
  const scratch = new Layer('#row-a-tmp')
  const XX: Ctx = { G, R, reels: scratch }
  tapeUnit(XX, 30, 44, 6, 20, 'QN-48', 'sp-a', false)
  // drum plotter, cols 46-60
  R.crect(v('bd'), 46, 6, 15, 15)
  G.strC(46, 60, 6, 'QN-8 PLOTTER', 'pl')
  R.crect(v('pp'), 48, 8.4, 11, 4.6)
  G.box(47, 7, 59, 13, 'ed')
  G.hl(48, 58, 8, '═', 'sw')
  // a plotted curve on the drum
  const curve = ['  ╭─╮    ╭', ' ╱  ╰╮  ╱ ', '╱    ╰──╯ ']
  curve.forEach((s, i) => G.str(48, 10 + i, s, 'ppt'))
  G.str(47, 14, '◖' + '▬'.repeat(11) + '◗', 'sw')
  for (let r = 16; r <= 18; r++) G.hl(48, 58, r, '═', 'dk')
  G.hl(46, 60, 20, '▀', 'dk')
  // core memory cabinet, cols 106-120, door open on a core plane
  R.crect(v('bp'), 106, 6, 15, 15)
  G.strC(106, 120, 6, 'QN-60 CORE', 'pl')
  R.crect(v('gw'), 108, 9, 11, 7)
  G.box(107, 8, 119, 16, 'ed')
  for (let c = 108; c <= 118; c += 2) G.put(c, 7, '●', c % 4 ? 'la' : 'lg')
  for (let r = 17; r <= 19; r++) G.hl(108, 118, r, '═', 'dk')
  G.hl(106, 120, 20, '▀', 'dk')
  // disk drive, cols 122-136, a pack under a clear cover on top
  R.crect(v('bd'), 122, 10, 15, 11)
  G.str(125, 7, '◢▀▀▀▀▀▀▀◣', 'ed')
  for (let r = 8; r <= 9; r++) G.str(125, r, '▕▬▬▬▬▬▬▬▏', 'sw')
  G.strC(122, 136, 11, 'QN-31 DISK', 'pl')
  G.put(124, 13, '●', 'la')
  G.put(126, 13, '●', 'lg')
  G.str(130, 13, '▣ ▣ ▣', 'sw')
  for (let r = 15; r <= 19; r++) G.hl(124, 134, r, '═', 'dk')
  G.hl(122, 136, 20, '▀', 'dk')
  // spare packs stacked beside it
  for (let k = 0; k < 3; k++) {
    G.str(138, 15 + k * 2, '▄▄▄▄▄', 'dk')
    G.str(138, 16 + k * 2, '▬▬▬▬▬', 'dk')
  }
  G.emit(R)
  // reels above the glyphs
  scratch.kids.forEach((html) => R.kids.push(html))
  // rewrite the scratch rules to the row group's own child indices
  const base = R.kids.length - scratch.kids.length
  for (let i = 0; i < css.length; i++) {
    const m = css[i].match(/^#row-a-tmp>:nth-child\((\d+)\)/)
    if (m) css[i] = css[i].replace(`#row-a-tmp>:nth-child(${m[1]})`, `#row-a>:nth-child(${base + Number(m[1])})`)
  }
  // core plane: a tight lattice whose rows brighten in a travelling wave
  for (let r = 0; r < 6; r++) {
    const s = r % 2 ? '╳┼╳┼╳┼╳┼╳┼╳' : '┼╳┼╳┼╳┼╳┼╳┼'
    R.push(
      `<text>${s}</text>`,
      `transform:translate(${f1(108 * CW)}px,${f1((9.3 + r) * LH + LH * 0.62)}px);fill:var(--cm);animation:cw 2.6s ease-in-out ${f1(-r * 0.32)}s infinite`,
    )
  }
  // the plotter pen rides the rail
  R.push(
    `<text>▼</text>`,
    `transform:translate(${f1(48 * CW)}px,${f1(9 * LH + LH * 0.78)}px);fill:var(--cr);animation:pen 7s ease-in-out infinite`,
  )
  add(`@keyframes pen{0%,8%{translate:0 0}30%{translate:${f1(6 * CW)}px 0}38%{translate:${f1(4 * CW)}px 0}62%,70%{translate:${f1(10 * CW)}px 0}100%{translate:0 0}}`)
  add(`@keyframes cw{0%,100%{opacity:.35}50%{opacity:1}}`)
  return R.html('<g id="row-a">')
}

// ------------------------------------------------------------------ back wall
// A finer grid, 10px glyphs, for the far wall: chalkboard flowchart, booth,
// doorway, sign, skirting and far floor seams.
const BW_CW = 6.02
const BW_LH = 10.6
const HORIZON = 230
const NEAR_BASE = 21 * LH // 357, where the near row stands
function buildBackWall(B: Layer, R: Layer) {
  const G = new Grid(34, 266, BW_CW, BW_LH)
  // chalkboard, x 548-746, y 64-150
  R.rect(v('cbk'), 548, 63, 198, 87)
  G.box(91, 6, 124, 14, 'bwf', true)
  const FLOW = [
    'FLOW 7 - NIGHT SORT',
    '╭──────╮   ┌──────┐',
    '│ READ ├──▶│ SORT │',
    '╰──────╯   └──┬───┘',
    '   ▲          ◇ EOF?',
    '   └── NO ────┤',
    '          YES ▼ END',
  ]
  FLOW.forEach((s, i) => G.str(94, 7 + i, s, 'ck'))
  // raised operator booth, x 846-1012
  R.rect(v('bd'), 846, 96, 166, 116)
  R.rect(v('bgl'), 852, 116, 154, 58)
  G.strC(141, 167, 9, 'OPERATIONS', 'pl')
  for (let r = 11; r <= 16; r++) for (let c = 141; c <= 167; c += 6) G.put(c, r, '│', 'bwf')
  G.hl(141, 167, 10, '▁', 'bwf')
  G.hl(141, 167, 17, '▀', 'bwf')
  for (let r = 18; r <= 23; r++) {
    G.put(141 + (23 - r), r, '▟', 'bwf')
    G.hl(150, 167, r, r === 20 ? '═' : ' ', 'bwf')
  }
  // doorway with corridor light, x 772-828
  R.rect(v('dl'), 778, 170, 44, 92, 'filter:drop-shadow(0 0 8px var(--dlg))')
  G.box(128, 15, 137, 24, 'bwf', true)
  G.strC(128, 137, 14, 'EXIT', 'lg')
  // signs
  G.strC(141, 167, 7, 'MACHINE ROOM B', 'pl')
  // skirting
  G.hl(72, 195, 24, '▁', 'bwf')
  // far floor seams, between the back wall and the near row
  for (let r = 25; r <= 33; r++) {
    const yc = r * BW_LH + BW_LH / 2
    const span = (yc - HORIZON) / (NEAR_BASE - HORIZON)
    for (let i = -9; i <= 9; i++) {
      const c = Math.round((800 + i * 57.6 * span) / BW_CW - 0.5)
      if (c >= 72 && c <= 194) G.put(c, r, i === 0 ? '│' : i < 0 ? '╱' : '╲', 'fl')
    }
    if (r === 26 || r === 29) G.hl(72, 194, r, '─', 'fl')
  }
  G.emit(B, (ro) => (ro === 'lg' ? 'filter:drop-shadow(0 0 3px var(--ggl))' : ''))
  add(`.bw>text{font-size:10px}`)
}

// ------------------------------------------------------------------ clock
// A wall clock above the door; the second hand ticks once a second.
function buildClock(): string {
  const L = new Layer('.ck')
  const cx = 800
  const cy = 108
  const ring = 64
  L.push('<text>●</text>', `font-size:${ring - 6}px;transform:translate(${cx}px,${f1(cy + (ring - 6) * 0.2598)}px);fill:var(--clf)`)
  L.push('<text>◯</text>', `font-size:${ring}px;transform:translate(${cx}px,${f1(cy + ring * 0.2598)}px);fill:var(--clh)`)
  const hand = (fs: number, deg: number, ro: string, anim = '') =>
    L.push(
      '<text>│</text>',
      `font-size:${fs}px;transform-origin:${cx}px ${cy}px;transform:translate(${cx}px,${f1(cy - fs * 0.3018)}px);rotate:${deg}deg;fill:var(--${ro})${anim}`,
    )
  hand(11, 305, 'clh')
  hand(16, 52, 'clh')
  hand(17, 0, 'cls', ';animation:tick 60s steps(60) infinite')
  add(`@keyframes tick{from{rotate:0deg}to{rotate:360deg}}`)
  add(`.ck>text{text-anchor:middle}`)
  return L.html('<g class="ck">')
}

// ------------------------------------------------------------------ the room
const VPX = 800
const VPY = HORIZON
function buildMain(G: Grid, C: Layer, reels: Layer) {
  const X: Ctx = { G, R: C, reels }
  // ---- ceiling: light panels between t-bars, rows 0-1, t-bar row 2
  for (let c = 0; c < COLS; c++) {
    const bar = c % 15 === 0
    const fl = Math.floor(c / 15) === 8
    for (let r = 0; r <= 1; r++) G.put(c, r, bar ? '┃' : '█', bar ? 'tb' : fl ? 'lpf' : 'lp')
    G.put(c, 2, bar ? '┻' : '━', 'tb')
  }

  // ---- floor in perspective, rows 21-46
  const fy = (k: number) => VPY + (NEAR_BASE - VPY) * 8 / k
  const hrows = new Set<number>()
  for (let k = 7; k >= 2; k--) hrows.add(Math.floor(fy(k) / LH))
  for (let r = 21; r <= 46; r++) {
    const yc = r * LH + LH / 2
    const span = (yc - VPY) / (NEAR_BASE - VPY)
    if (hrows.has(r)) G.hl(46, 120, r, '─', 'fl')
    for (let i = -9; i <= 9; i++) {
      const x = VPX + i * 57.6 * span
      const c = Math.round(x / CW - 0.5)
      if (c < 46 || c > 120) continue
      const ch = i === 0 ? '│' : i < 0 ? '╱' : '╲'
      G.put(c, r, hrows.has(r) ? '┼' : ch, 'fl')
      if (Math.abs(i) >= 2) {
        const x2 = VPX + i * 57.6 * ((yc - LH / 2 - VPY) / (NEAR_BASE - VPY))
        const c2 = Math.round(x2 / CW - 0.5)
        if (c2 !== c && c2 >= 46 && c2 <= 120) G.put(c2, r, hrows.has(r) ? '─' : ch, 'fl')
      }
    }
  }

  // ---- left: tape tower 0-21, card sorter below it
  tapeUnit(X, 0, 21, 4, 19, 'QN-48 TAPE', 'sp-b', true)
  tapeUnit(X, 0, 21, 20, 35, 'QN-48 TAPE', 'sp-c', true)
  C.crect(v('bp'), 0, 36, 22, 11)
  G.strC(0, 21, 37, 'QN-14 CARD SORTER', 'pl')
  G.hl(2, 8, 38, '▄', 'cd')
  G.hl(2, 8, 39, '▀', 'cd')
  G.str(10, 39, '══════════', 'ed')
  for (let c = 1; c <= 20; c += 2) {
    G.put(c, 41, '┳', 'ed')
    G.put(c, 42, '┃', 'ed')
    G.put(c, 43, '┻', 'ed')
    if (c < 20) {
      const h = hash(c, 3, 31)
      if (h > 0.3) G.put(c + 1, 43, h > 0.7 ? '▆' : '▃', 'cd')
      if (h > 0.75) G.put(c + 1, 42, '▄', 'cd')
    }
  }
  G.hl(2, 19, 45, '═', 'dk')
  G.hl(0, 21, 46, '▀', 'dk')

  // ---- left: the central processor front panel, cols 22-44 rows 3-27
  C.crect(v('bp'), 22, 3.5, 23.8, 24.5)
  G.hl(22, 44, 3, '▄', 'ac')
  G.hl(0, 21, 3, '▄', 'ac')
  for (let r = 3; r <= 27; r++) G.put(22, r, '│', 'ed')
  G.strC(22, 44, 4, 'QN-900', 'pl')
  G.strC(22, 44, 5, 'CENTRAL PROCESSOR', 'pl')
  G.box(23, 6, 43, 12, 'ed', true)
  // the 16 x 8 matrix: the lamp patterns at 0.58 scale
  lampField(C, 231.5, 121, 16, 8, ['lamp-a', 'lamp-b', 'lamp-c'], 0.58)
  // register row with a chaser
  lampField(C, 24 * CW, 13 * LH, 9, 1, [])
  chasers.push({ x: 24 * CW, y: 13 * LH, n: 9, dur: 4 })
  for (let c = 24; c <= 42; c += 2) G.put(c, 14, '┴', 'dk')
  for (let k = 0; k < 4; k++) switches(G, 24 + (k % 2), 42, 15 + k, k + 3)
  G.str(24, 19, 'ADDRESS', 'pl')
  G.str(36, 19, 'DATA', 'pl')
  for (let c = 25; c <= 41; c += 4) G.put(c, 21, '▣', 'sw')
  G.put(41, 21, '⊙', 'sw')
  G.str(24, 22, 'LOAD', 'pl')
  G.str(38, 22, 'STOP', 'pl')
  for (let r = 24; r <= 26; r++) G.hl(24, 42, r, '═', 'dk')
  G.hl(22, 44, 27, '▀', 'dk')

  // ---- left: line printer, cols 22-37 rows 29-46, fan-fold paper falling
  // to a pile on the floor
  C.crect(v('bd'), 22, 30, 16, 17)
  G.hl(22, 37, 30, '▀', 'ac')
  G.hl(24, 31, 29, '▄', 'cd')
  G.strC(22, 37, 31, 'QN-70 PRINTER', 'pl')
  G.box(23, 32, 36, 35, 'ed')
  G.hl(24, 35, 33, '▒', 'dk')
  G.put(24, 34, '●', 'la')
  G.put(26, 34, '●', 'lg')
  for (let r = 38; r <= 44; r++) G.hl(24, 35, r, '═', 'dk')
  G.hl(22, 37, 46, '▀', 'dk')
  G.str(36, 29, '╭──╮', 'pf')
  // the pile
  const PILE = ['  ▁▂▂▁', ' ▄▀▀▀▀▄', '▄▀▀▀▀▀▀▄', '▀▀▀▀▀▀▀▀▀', '▀▀▀▀▀▀▀▀▀▀']
  PILE.forEach((s, i) => G.str(37, 42 + i, s, 'pf'))
  C.crect(v('pf'), 38.4, 30, 3.2, 12.2)

  // a lifted floor tile with a cable bundle coming up
  G.str(43, 45, '◢▀', 'dk')

  // ---- right: operator console, cols 122-143 rows 3-35
  C.crect(v('bp'), 121.2, 3.5, 22.8, 32.5)
  G.hl(122, 143, 3, '▄', 'ac')
  G.hl(145, 166, 3, '▄', 'ac')
  G.strC(122, 143, 4, 'QN-900', 'pl')
  G.strC(122, 143, 5, 'OPERATOR CONSOLE', 'pl')
  G.box(123, 6, 142, 14, 'ed', true)
  lampField(C, 124 * CW, 7 * LH, 9, 7, ['lamp-a', 'lamp-b', 'lamp-c'])
  lampField(C, 124 * CW, 15 * LH, 9, 1, [])
  chasers.push({ x: 124 * CW, y: 15 * LH, n: 9, dur: 3 })
  for (let c = 124; c <= 141; c += 2) G.put(c, 16, '┴', 'dk')
  switches(G, 124, 141, 17, 122)
  switches(G, 125, 141, 18, 123)
  for (let c = 125; c <= 140; c += 4) G.put(c, 20, '▣', 'sw')
  G.str(124, 21, 'LOAD', 'pl')
  G.str(137, 21, 'STOP', 'pl')
  // clipboard hung on the console
  C.crect(v('cd'), 137.3, 23.4, 5.4, 6.6, 'filter:drop-shadow(2px 3px 2px var(--shd))')
  G.str(139, 23, '▄█▄', 'sw')
  for (let r = 25; r <= 29; r++) G.str(138, r, r === 25 ? '▀▀▀' : '────', 'dk')
  for (let r = 31; r <= 34; r++) G.hl(137, 142, r, '═', 'dk')

  tapeUnit(X, 145, 166, 4, 19, 'QN-48 TAPE', 'sp-a', true)
  tapeUnit(X, 145, 166, 20, 35, 'QN-48 TAPE', 'sp-b', true)
  for (let r = 3; r <= 35; r++) G.put(144, r, '│', 'ed')

  // the terminal's paper rises in front of the console
  G.clear(124, 136, 22, 30)

  // ---- desk across the right margin, rows 36-46
  G.clear(120, 166, 36, 46)
  C.crect(v('dkf'), 120, 36, 47, 11)
  G.hl(120, 166, 36, '▀', 'ed')
  G.box(141, 38, 165, 41, 'dk')
  G.box(141, 42, 165, 45, 'dk')
  G.strC(141, 165, 39, '▬▬▬', 'sw')
  G.strC(141, 165, 43, '▬▬▬', 'sw')
  G.hl(120, 166, 46, '▀', 'dk')

  // printer terminal on the desk, rows 31-35
  G.clear(120, 140, 31, 35)
  C.crect(v('ttb'), 120, 31, 21, 5)
  G.str(121, 31, '◖' + '▬'.repeat(17) + '◗', 'sw')
  G.hl(121, 139, 32, '▔', 'dk')
  for (let c = 122; c <= 138; c += 2) G.put(c, 33, '▪', 'sw')
  for (let c = 123; c <= 137; c += 2) G.put(c, 34, '▪', 'sw')
  G.str(134, 32, 'QN-30', 'pl')
  G.hl(120, 140, 35, '▀', 'dk')

  // oscilloscope, cols 141-150 rows 29-35
  G.clear(141, 166, 27, 35)
  C.crect(v('ttb'), 141, 29, 10, 7)
  C.crect(v('scr'), 142.3, 30.3, 6.4, 3.6)
  G.box(142, 30, 148, 33, 'ed')
  G.str(142, 29, 'QN-5', 'pl')
  G.put(149.6 | 0, 31, '◉', 'sw')
  G.put(149, 33, '◎', 'sw')
  G.str(142, 35, '▀▀▀▀▀▀▀▀▀', 'dk')
  // open manual, coffee, ashtray
  C.crect(v('pp'), 151.2, 33.2, 8.6, 2.6, 'filter:drop-shadow(1px 2px 1px var(--shd))')
  G.str(151, 33, '≡≡≡≡ ≡≡≡≡', 'ppt')
  G.str(151, 34, '≡≡≡≡│≡≡≡≡', 'ppt')
  G.str(151, 35, '▔▔▔▔▔▔▔▔▔', 'dk')
  G.put(160, 35, '▆', 'cd')
  G.put(161, 35, '◗', 'cd')
  G.str(160, 34, '~', 'dk')
  G.str(162, 35, '▂▃▂', 'sw')
  G.str(163, 34, '~', 'dk')
  // desk lamp at the right edge, shade aimed at the desk
  G.str(160, 28, '▄▄', 'sw')
  G.str(158, 29, '◢████◣', 'sw')
  G.hl(159, 162, 30, '▀', 'bu')
  G.put(164, 30, '╲', 'sw')
  G.put(165, 31, '╲', 'sw')
  for (let r = 32; r <= 34; r++) G.put(166, r, '│', 'sw')
  G.put(165, 35, '▄', 'sw')
  G.put(166, 35, '█', 'sw')

  // chair with a jacket left on it, in front of the desk
  G.clear(125, 138, 37, 46)
  G.str(127, 37, '◢▆▆▆▆▆▆▆◣', 'jk')
  for (let r = 38; r <= 41; r++) G.str(127, r, r === 38 ? '█◥▓▓▓▓▓◤█' : '█▓▓▓█▓▓▓█', 'jk')
  G.str(127, 42, '▀▀▀▀▀▀▀▀▀', 'jk')
  for (let r = 38; r <= 43; r++) G.put(136, r, r < 43 ? '▌' : '▘', 'jk')
  G.str(126, 42, '▐', 'sw')
  G.str(136, 42, ' ', 'sw')
  G.hl(126, 135, 43, '▀', 'sw')
  G.put(131, 44, '┃', 'sw')
  G.str(127, 45, '◢━━━┻━━━◣', 'sw')
  G.str(127, 46, '●   ●   ●', 'sw')

  // ---- floor front edge and the cutaway underneath
  for (let c = 0; c < COLS; c++) if (c < 28 || c > 32) G.put(c, 47, '▀', 'fe')
  for (let c = 0; c < COLS; c++) {
    const post = c % 11 === 5
    G.put(c, 48, post ? '┳' : '━', 'pd')
    for (let r = 49; r <= 51; r++) if (post) G.put(c, r, '┃', 'pd')
    G.put(c, 52, post ? '┻' : '▁', 'pd')
  }
  G.clear(28, 32, 48, 48)
  // cable bundles wander between rows 49-51
  const CABLES: [string, number, number][] = [
    ['cb', 0.06, 1],
    ['cr', 0.045, 4],
    ['cr', 0.08, 7],
    ['cb', 0.035, 11],
  ]
  CABLES.forEach(([ro, f, ph], k) => {
    const rowAt = (c: number) => 49 + Math.max(0, Math.min(2, Math.round(1 + 1.2 * Math.sin(c * f + ph + k))))
    for (let c = 0; c < COLS; c++) {
      const r = rowAt(c)
      const n = rowAt(c + 1)
      const p = rowAt(c - 1)
      let ch = k === 0 || k === 3 ? '═' : '─'
      if (n > r) ch = '╮'
      else if (n < r) ch = '╯'
      if (p < r && (ch === '─' || ch === '═')) ch = '╰'
      else if (p > r && (ch === '─' || ch === '═')) ch = '╭'
      if (!G.g[r][c] || G.g[r][c]!.ro === 'pd' || k === 0) G.put(c, r, ch, ro)
    }
  })
  // the bundle rising through the lifted tile
  for (let r = 46; r <= 49; r++) G.put(30, r, '║', 'cb')
}

// ------------------------------------------------------------------ build
export function mainframeSvg(): string {
  css.length = 0
  chasers.length = 0
  blinkN = 0
  reelN = 0
  reelCss()
  const lamps = lampDefs()
  const rowGroup = buildRowGroup()

  // backgrounds and far-wall bodies
  const BG = new Layer('.rk')
  BG.rect(v('ce'), 0, 0, W, 51)
  BG.rect(v('wa'), 0, 51, W, HORIZON + 32 - 51)
  BG.rect(v('fo'), 0, HORIZON + 32, W, 48 * LH - HORIZON - 32)
  BG.rect('url(#floor-far)', 0, HORIZON + 32, W, NEAR_BASE - HORIZON - 32)
  BG.rect(v('vo'), 0, 48 * LH, W, H - 48 * LH)
  BG.rect('url(#wash-top)', 0, 34, W, 420, 'opacity:var(--wsh)')
  const B = new Layer('.bw')
  buildBackWall(B, BG)
  // light spilling from the door and the booth lamp, dark mode
  BG.rect('url(#glow-cool)', 700, 230, 200, 110, 'opacity:var(--glo)')
  BG.rect('url(#glow-desk)', 880, 100, 130, 100, 'opacity:var(--glo)')

  // the three rows: far, middle, near, each with a fading reflection
  const ROWL = new Layer('.rw')
  // the far rows are shifted sideways so each shows different machines
  // through the aisle in front of it
  const rows: [number, number, string, number][] = [
    [0.38, HORIZON + 0.38 * (NEAR_BASE - HORIZON), 'fz3', -60],
    [0.6, HORIZON + 0.6 * (NEAR_BASE - HORIZON), 'fz2', 86],
    [1, NEAR_BASE, '', 0],
  ]
  for (const [s, base, fz, dx] of rows) {
    const tx = 800 - 800 * s + dx
    const ty = base - NEAR_BASE * s
    const fil = fz ? `filter:var(--${fz}) drop-shadow(0 ${f1(6 * s)}px ${f1(8 * s)}px var(--shd))` : `filter:drop-shadow(0 6px 8px var(--shd))`
    if (s > 0.5) ROWL.push('<use href="#row-a"/>', `transform:translate(${f1(tx)}px,${f1(2 * base - ty)}px) scale(${s},${-s});opacity:var(--rfl);mask:url(#refl-mask)${fz ? `;filter:var(--${fz})` : ''}`)
    ROWL.push('<use href="#row-a"/>', `transform:translate(${f1(tx)}px,${f1(ty)}px) scale(${s});${fil}`)
  }

  // margin machines: bodies, lamp fields, glyphs, reels
  const C = new Layer('.cab')
  const reels = new Layer('.rl')
  const G = new Grid(ROWS, COLS)
  buildMain(G, C, reels)
  // paper behind the terminal's scrolling print
  const PC0 = 124
  const PC1 = 136
  const PR0 = 22.4
  const PR1 = 31
  C.crect(v('pp'), PC0, PR0, PC1 - PC0 + 1, PR1 - PR0, 'filter:drop-shadow(0 2px 2px var(--shd))')
  const M = new Layer('.gr')
  G.emit(M, (ro) => {
    if (ro === 'lp') return 'filter:drop-shadow(0 0 5px var(--lpg))'
    if (ro === 'lpf') return 'fill:var(--lp);filter:drop-shadow(0 0 5px var(--lpg));animation:fk 9s linear -2s infinite'
    if (ro === 'la' || ro === 'bu') return 'filter:drop-shadow(0 0 3px var(--lag))'
    if (ro === 'lg') return 'filter:drop-shadow(0 0 3px var(--ggl))'
    return ''
  })

  // moving paper: the terminal printout and the fan-fold sheet
  const PLH = 14
  const PFS = 9
  const LINES = [
    'JOB 0417  PAYROLL',
    'MOUNT QN-48 UNIT 3',
    'READ   0212 CARDS',
    'SORT PASS 2 OF 5',
    'MERGE  UNIT 3 TO 5',
    'UNIT 3 REWIND',
    'TOTAL 004 112 907',
    'PRINT 0040 LINES',
    'END JOB 0417  OK',
    'READY',
  ]
  const pw = (PC1 - PC0 + 1) * CW
  const ptop = PR0 * LH
  const pbot = PR1 * LH - 2
  const plines = LINES.map((s, i) => {
    add(`#paper-lines>:nth-child(${i + 1}){transform:translate(6px,${f1(i * PLH + 8)}px)}`)
    return `<text>${esc(s)}</text>`
  })
  add(`#paper-lines>text{font-size:${PFS}px;fill:var(--ppt)}`)
  const STEP = 2.4
  const PT = STEP * LINES.length
  const MV = new Layer('.mv')
  // moving things are clipped by a still parent: a clip on the moving
  // element itself would travel with it
  const PW = new Layer('.pw')
  const FF = new Layer('.ff')
  const SC = new Layer('.sc')
  const printH = pbot - ptop + LINES.length * PLH
  PW.push(
    '<rect/>',
    `x:${f1(PC0 * CW)}px;y:${f1(ptop)}px;width:${f1(pw)}px;height:${f1(printH)}px;fill:url(#paper-lines);animation:pf ${f1(PT)}s steps(${LINES.length}) infinite`,
  )
  add(`@keyframes pf{from{transform:translateY(0)}to{transform:translateY(-${LINES.length * PLH}px)}}`)
  add(`#paper-clip>rect{x:${f1(PC0 * CW)}px;y:${f1(ptop + 6)}px;width:${f1(pw)}px;height:${f1(pbot - ptop - 6)}px}`)
  // fan-fold: green bars and sprocket holes sliding down out of the printer
  const FX = 38.4 * CW
  const FW = 3.2 * CW
  const FY0 = 30 * LH
  const FY1 = 42.2 * LH
  FF.push(
    '<rect/>',
    `x:${f1(FX)}px;y:${f1(FY0 - 34)}px;width:${f1(FW)}px;height:${f1(FY1 - FY0 + 34)}px;fill:url(#fan-bars);animation:ff 3.4s steps(4) infinite`,
  )
  add(`@keyframes ff{from{transform:translateY(0)}to{transform:translateY(34px)}}`)
  add(`#fan-clip>rect{x:${f1(FX)}px;y:${f1(FY0)}px;width:${f1(FW)}px;height:${f1(FY1 - FY0)}px}`)
  add(`#fan-bars>:nth-child(1){transform:translate(0,9px);fill:var(--lg);opacity:.32}#fan-bars>:nth-child(2){transform:translate(0,26px);fill:var(--dk);opacity:.5}`)
  // oscilloscope: a scrolling wave and a sweeping beam
  const SX = 142.3 * CW
  const SY = 30.3 * LH
  const SW = 6.4 * CW
  const SH = 3.6 * LH
  SC.push(
    `<text>${'◠◡'.repeat(14)}</text>`,
    `font-size:9px;transform:translate(${f1(SX)}px,${f1(SY + SH / 2 + 3)}px);fill:var(--trc);filter:drop-shadow(0 0 2px var(--trc));animation:osc 1.1s linear infinite`,
  )
  add(`@keyframes osc{from{translate:0 0}to{translate:-${f1(9 * 0.602 * 2)}px 0}}`)
  SC.push(
    '<text>▏</text>',
    `font-size:${f1(SH)}px;transform:translate(${f1(SX)}px,${f1(SY + SH * 0.78)}px);fill:var(--trc);opacity:.5;animation:swp 2.2s linear infinite`,
  )
  add(`@keyframes swp{from{translate:0 0}to{translate:${f1(SW)}px 0}}`)
  add(`#scope-clip>rect{x:${f1(SX)}px;y:${f1(SY)}px;width:${f1(SW)}px;height:${f1(SH)}px}`)
  // chasers and the type head
  chasers.forEach((ch, i) => {
    MV.push(
      '<text>●</text>',
      `font-size:${LAMP_FS}px;transform:translate(${f2(ch.x + CW - LAMP_FS * 0.301)}px,${f2(ch.y + LH / 2 + LAMP_FS * 0.26)}px);fill:var(--lA);filter:drop-shadow(0 0 3px var(--lag));animation:ch${i} ${ch.dur}s steps(${ch.n}) infinite`,
    )
    add(`@keyframes ch${i}{from{translate:0 0}to{translate:${f1(ch.n * LP_W)}px 0}}`)
  })
  MV.push(
    '<text>▮</text>',
    `transform:translate(${f1(123 * CW)}px,${f1(32 * LH + LH * 0.78)}px);fill:var(--sw);animation:th ${STEP}s linear infinite`,
  )
  add(`@keyframes th{0%{translate:0 0}80%{translate:${f1(12 * CW)}px 0}92%,100%{translate:0 0}}`)

  // light: the desk lamp, panel glow on the floor, the dimmed underfloor
  const GL = new Layer('.gl')
  GL.rect('url(#glow-desk)', 1180, 330, 420, 520, 'opacity:var(--glo)')
  GL.rect('url(#glow-amb)', 180, 560, 330, 300, 'opacity:var(--glo)')
  GL.rect('url(#glow-amb)', 1080, 560, 200, 260, 'opacity:var(--glo)')
  GL.rect('url(#dim-mid)', 0, 47 * LH, W, H - 47 * LH)

  const defs =
    `<defs>${REEL_DEF}${lamps}${rowGroup}` +
    `<pattern id="paper-lines" width="${f1(pw)}" height="${LINES.length * PLH}" patternUnits="userSpaceOnUse" x="${f1(PC0 * CW)}" y="${f1(pbot - LINES.length * PLH + 3)}">${plines.join('')}</pattern>` +
    `<pattern id="fan-bars" width="${f1(FW)}" height="34" patternUnits="userSpaceOnUse"><text>████</text><text>· · ·</text></pattern>` +
    `<clipPath id="paper-clip"><rect/></clipPath><clipPath id="fan-clip"><rect/></clipPath><clipPath id="scope-clip"><rect/></clipPath>` +
    `<mask id="refl-mask"><rect/></mask>` +
    `<radialGradient id="glow-desk"><stop offset="0"/><stop offset="1"/></radialGradient>` +
    `<radialGradient id="glow-amb"><stop offset="0"/><stop offset="1"/></radialGradient>` +
    `<radialGradient id="glow-cool" cy=".2"><stop offset="0"/><stop offset="1"/></radialGradient>` +
    `<linearGradient id="dim-mid"><stop offset=".22"/><stop offset=".5"/><stop offset=".78"/></linearGradient>` +
    `<linearGradient id="wash-top" x2="0" y2="1"><stop offset="0"/><stop offset="1"/></linearGradient>` +
    `<linearGradient id="floor-far" x2="0" y2="1"><stop offset="0"/><stop offset="1"/></linearGradient>` +
    `<linearGradient id="refl-grad" x2="0" y2="1"><stop offset="0"/><stop offset="1"/></linearGradient>` +
    `</defs>`
  add(`#refl-mask>rect{x:0;y:200px;width:${W}px;height:${NEAR_BASE - 200}px;fill:url(#refl-grad)}`)
  add(`#refl-grad>:nth-child(1){stop-color:#000}#refl-grad>:nth-child(2){stop-color:#fff}`)
  add(`#glow-desk>:nth-child(1){stop-color:#ffc477;stop-opacity:.4}#glow-desk>:nth-child(2){stop-color:#ff9f45;stop-opacity:0}`)
  add(`#glow-amb>:nth-child(1){stop-color:#ffa83a;stop-opacity:.17}#glow-amb>:nth-child(2){stop-color:#3cdc78;stop-opacity:0}`)
  add(`#glow-cool>:nth-child(1){stop-color:#cfe0ff;stop-opacity:.28}#glow-cool>:nth-child(2){stop-color:#cfe0ff;stop-opacity:0}`)
  add(`#dim-mid>stop{stop-color:var(--vo)}#dim-mid>:nth-child(1),#dim-mid>:nth-child(3){stop-opacity:0}#dim-mid>:nth-child(2){stop-opacity:.72}`)
  add(`#wash-top>:nth-child(1){stop-color:#f4f9ff;stop-opacity:.6}#wash-top>:nth-child(2){stop-color:#f4f9ff;stop-opacity:0}`)
  add(`#floor-far>:nth-child(1){stop-color:var(--fog);stop-opacity:.9}#floor-far>:nth-child(2){stop-color:var(--fog);stop-opacity:0}`)

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, val]) => `--${k}:${val}`).join(';')
  const spinKf = Object.entries(SPINS)
    .map(([name, kf]) => `@keyframes ${name}{${kf.map(([p, a]) => `${p}%{rotate:${a}deg}`).join('')}}`)
    .join('')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}.rl{filter:drop-shadow(0 0 2px var(--rgl))}}` +
    `text{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:${FS}px;white-space:pre}` +
    `.cab{filter:drop-shadow(7px 10px 12px var(--shd))}` +
    spinKf +
    `@keyframes fk{0%,61%,63.5%,66%,100%{opacity:1}62%,64.5%{opacity:.45}}` +
    `@keyframes bl0{0%{opacity:1}55%{opacity:.08}}` +
    `@keyframes bl1{0%{opacity:.08}30%{opacity:1}70%{opacity:.08}}` +
    `@keyframes bl2{0%{opacity:1}20%{opacity:.08}40%{opacity:1}80%{opacity:.08}}`
  add(`.pw{clip-path:url(#paper-clip)}.ff{clip-path:url(#fan-clip)}.sc{clip-path:url(#scope-clip)}`)
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
  const body = [
    defs,
    BG.html('<g class="rk">'),
    B.html('<g class="bw">'),
    buildClock(),
    ROWL.html('<g class="rw">'),
    C.html('<g class="cab">'),
    M.html('<g class="gr">'),
    reels.html('<g class="rl">'),
    PW.html('<g class="pw">'),
    FF.html('<g class="ff">'),
    SC.html('<g class="sc">'),
    MV.html('<g class="mv">'),
    GL.html('<g class="gl">'),
  ]
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${head}${css.join('')}${reduce}</style>${body.join('')}</svg>`
  // sanitize the art: no comment markers, no bracket characters after </style>
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/+').replace(/\*\//g, '+/')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
