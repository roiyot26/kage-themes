// @ts-nocheck
// night-train.ts - "Night Train": the view from a moving train window, as one
// CSS-animated glyph SVG. Dependency-free, deterministic: nightTrainSvg()
// always returns the same string.
//
// Composition (1600x900): the carriage wall frames the scene - luggage rack
// and curtain rod in the top band, a tied-back curtain on each side, a lamp
// and a high seat back on the right, a little table with a cup of tea at the
// bottom right. Through the rounded window, layered parallax: far mountains,
// hills with a church spire, a middle band of farms, trees and a level
// crossing, rows of wheat that speed up toward the viewer, telegraph poles
// with sagging wires, and a fence that whips past at the bottom.
// Light: golden late afternoon, a low sun, long pole shadows.
// Dark: night, a big moon that keeps pace, lit farmhouse windows, a blinking
// crossing light, the carriage lamp reflected faintly on the glass.
//
// Parallax: every scrolling layer is periodic in K glyph columns and slides
// by exactly K advances (in em, so the period follows the font size), which
// makes each loop seamless. A ground row's speed grows with its distance
// below the horizon, as it does through a real window.
//
// Host budget (same as forest.ts): glyph rows are attribute-less <text>
// elements placed, colored and animated by `parent>:nth-child(i)` rules;
// repeats are <use>; glows are CSS drop-shadow(); no ( ) [ ] { } and no
// comment markers reach the markup after </style>.

const W = 1600
const H = 900
const CWR = 0.60205 // Menlo advance, em
const BL = 0.77 // block top above the baseline, em

// window opening
const WX0 = 292
const WY0 = 112
const WX1 = 1448
const WY1 = 788
const WR = 50
const HOR = 378 // horizon
const GS = 1.62 // ground speed px/s per px below the horizon

// ------------------------------------------------------------------ utils
function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}
const f2 = (v: number) => {
  const s = String(Math.round(v * 100) / 100)
  return s === '-0' ? '0' : s
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const DEG = 180 / Math.PI
const BLOCKS = '▁▂▃▄▅▆▇█'

// ------------------------------------------------------------------ CSS sink
let css: string[] = []
const add = (s: string) => css.push(s)

// a parent whose attribute-less children are placed by nth-child rules
function box(sel: string) {
  const kids: string[] = []
  const raw = (s: string, decl = '') => {
    kids.push(s)
    if (decl) add(`${sel}>:nth-child(${kids.length}){${decl}}`)
  }
  const at = (x: number, y: number, s: string, decl = '', rot?: number) =>
    raw(
      `<text>${esc(s)}</text>`,
      `transform:translate(${f2(x)}px,${f2(y)}px)${rot === undefined ? '' : ` rotate(${f2(rot)}deg)`}${decl ? ';' + decl : ''}`,
    )
  // a straight run of one glyph from a to b, centered on the line
  const seg = (ax: number, ay: number, bx: number, by: number, ch: string, fs: number, decl = '') => {
    const th = Math.atan2(by - ay, bx - ax)
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / (fs * CWR)))
    const o = fs * 0.26
    at(ax + o * Math.sin(th), ay + o * Math.cos(th), ch.repeat(n), `font-size:${fs}px${decl ? ';' + decl : ''}`, th * DEG)
  }
  return { sel, kids, raw, at, seg, html: () => kids.join('') }
}

// a glyph grid; emit() writes one text per (row, role) into a box
type Cell = [string, string]
function grid(fs: number, lh = fs) {
  const rows: Record<number, Record<number, Cell>> = {}
  const cw = fs * CWR
  const put = (c: number, r: number, ch: string, ro: string) => {
    if (ch === ' ' || !ro) return
    ;(rows[r] ||= {})[c] = [ch, ro]
  }
  // stamp a picture: glyph lines + role lines (same shape), bottom row at r
  const stamp = (c0: number, rBottom: number, g: string[], m: string[], roles: Record<string, string>) => {
    const r0 = rBottom - g.length + 1
    g.forEach((line, i) => {
      const gl = [...line]
      const ml = [...m[i]]
      gl.forEach((ch, j) => put(c0 + j, r0 + i, ch, roles[ml[j]] || ''))
    })
  }
  const emit = (b: ReturnType<typeof box>, x0: number, y0: number, extra: (ro: string, r: number) => string = () => '') => {
    for (const r of Object.keys(rows).map(Number).sort((a, b) => a - b)) {
      const cols = Object.keys(rows[r]).map(Number).sort((a, b) => a - b)
      const roles: string[] = []
      for (const c of cols) if (!roles.includes(rows[r][c][1])) roles.push(rows[r][c][1])
      for (const ro of roles) {
        const mine = cols.filter((c) => rows[r][c][1] === ro)
        const a = mine[0]
        const z = mine[mine.length - 1]
        let s = ''
        for (let c = a; c <= z; c++) s += rows[r][c] && rows[r][c][1] === ro ? rows[r][c][0] : ' '
        const ex = extra(ro, r)
        b.at(x0 + a * cw, y0 + r * lh + fs * BL, s, `fill:var(--${ro})${ex ? ';' + ex : ''}`)
      }
    }
  }
  return { fs, cw, lh, rows, put, stamp, emit }
}

// 2x2 bitmap cells to quadrant blocks (UL=1, UR=2, LL=4, LR=8)
const QUAD = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'

// a scrolling layer: K columns per period, `speed` px/s, at font size fs
const scrolls = new Set<number>()
function scrollDecl(K: number, fs: number, speed: number, delay = 0): string {
  scrolls.add(K)
  const dur = (K * fs * CWR) / speed
  return `animation:sc${K} ${f2(dur)}s linear ${f2(delay)}s infinite`
}

// ------------------------------------------------------------------ palette
// sk1..sk4 sky top..horizon, ld1/ld2 land, su sun/moon disc, sc crater,
// sg sun glow, st stars, cd clouds, mt mountains, hl hills, ch church,
// hw hill windows, rf roof, wl farm wall, wn farm window, tr trees, tr2 poplar,
// hy hay, hg hedge, sh long shadow, cx crossing post, cl crossing light,
// wh wheat, wh2 wheat light, pl pole, wi wire, in insulator, fn fence,
// wa wall, wt wall groove, wd wood trim, rb rubber, gl glass glint,
// cu curtain, cu2 curtain fold, br brass, lt leather, ls strap, hb hatbox,
// hb2 hatbox stripe, lp lamp glass, se seat, se2 seat quilting, se3 button,
// lc lace, tb table, tb2 table edge, cp cup, cb cup band, te tea, sm steam,
// bk book, bp pages
const LIGHT: Record<string, string> = {
  sk1: '#f6e6c3', sk2: '#f5d79f', sk3: '#f1bf82', sk4: '#eeaa6e', ld1: '#e9c47a', ld2: '#e2b465',
  su: '#fff6dc', sc: '#fff6dc', sg: '#ffd58a', sgo: '.85', st: '#fff', sto: '0',
  cd: '#fde9cb', cdo: '.8', mt: '#dba98d', hl: '#bf8463', ch: '#9a5f45', hw: '#9a5f45',
  rf: '#a9503a', wl: '#f0d6a8', wn: '#7a5440', tr: '#7d7337', tr2: '#6c6531', hy: '#e3a83f', hg: '#9a8a3f',
  sh: '#b98745', cx: '#5e4636', cl: '#c0392b', wh: '#c18a35', wh2: '#f7dc93', ws: '#a87428',
  pl: '#5b4231', wi: '#4b3a2e', in: '#e9e2cf', pso: '.32', fn: '#8c6a48', fn2: '#a8835a',
  wa: '#ece4cc', wt: '#ddd2b2', wd: '#b5835a', wd2: '#8f6240', rb: '#5c4a3c', gl: '#ffffff', glo: '.16',
  cu: '#c98b45', cu2: '#a86b31', br: '#b99446', lt: '#a45d3a', ls: '#6a3e28', hb: '#5f7d8c', hb2: '#e8dcc2',
  lp: '#e9c98a', lpg: 'none', lgo: '0', se: '#4d6b54', se2: '#5d7d65', se3: '#38503f', lc: '#f6f1e4',
  tb: '#b27e52', tb2: '#8a5d3a', cp: '#fbf8f0', cb: '#5f84ad', te: '#a5612f', sm: '#ffffff', smo: '.75',
  bk: '#8f3b2e', bp: '#f1e8d2', rfo: '0', wng: 'none', clg: 'none',
}
const DARK: Record<string, string> = {
  sk1: '#05081a', sk2: '#0a1029', sk3: '#121a3d', sk4: '#1d2552', ld1: '#0e1328', ld2: '#0b0f21',
  su: '#f3edd8', sc: '#d2cab0', sg: '#cfd8ff', sgo: '.32', st: '#cdd6ff', sto: '1',
  cd: '#1c2350', cdo: '.75', mt: '#151c3f', hl: '#0d1231', ch: '#0a0e27', hw: '#ffc66a',
  rf: '#121733', wl: '#161c38', wn: '#ffc66a', tr: '#0a0e24', tr2: '#090c20', hy: '#151a33', hg: '#0d1229',
  sh: 'transparent', cx: '#1c2240', cl: '#ff4b3a', wh: '#1b2342', wh2: '#36416e', ws: '#141b36',
  pl: '#04060e', wi: '#3a4268', in: '#59618d', pso: '0', fn: '#1a2040', fn2: '#222a4e',
  wa: '#221a15', wt: '#2b221b', wd: '#4a3322', wd2: '#352416', rb: '#120d0a', gl: '#ffd590', glo: '.05',
  cu: '#4d1f1d', cu2: '#3a1716', br: '#8a6a32', lt: '#5a3220', ls: '#3a1f12', hb: '#2e3f48', hb2: '#8f8571',
  lp: '#ffe2a6', lpg: 'drop-shadow(0 0 6px #ffb44a) drop-shadow(0 0 18px #ff9a2e)', lgo: '1',
  se: '#1b2b21', se2: '#24382b', se3: '#111b14', lc: '#8f8672',
  tb: '#4f341f', tb2: '#3a2616', cp: '#ded4c0', cb: '#3f5878', te: '#5e3418', sm: '#d8cdb8', smo: '.35',
  bk: '#4f1f19', bp: '#9d937e', rfo: '1', wng: 'drop-shadow(0 0 3px #ffb347)', clg: 'drop-shadow(0 0 4px #ff3b2a) drop-shadow(0 0 10px #ff3b2a)',
}

// ------------------------------------------------------------------ sky
function buildSky(): { defs: string; body: string } {
  // one gradient: sky to a soft horizon glow, then a hard edge to the land
  const y0 = WY0 - 10
  const hgt = WY1 - y0 + 10
  const o = (y: number) => f2((y - y0) / hgt)
  const stops = [
    [0, 'sk1'], [o(230), 'sk2'], [o(330), 'sk3'], [o(HOR), 'sk4'], [o(HOR), 'ld1'], [1, 'ld2'],
  ]
  const defs =
    '<linearGradient id="sky-grad" x2="0" y2="1">' + stops.map(([off]) => `<stop offset="${off}"/>`).join('') + '</linearGradient>' +
    '<radialGradient id="sun-glow"><stop/><stop offset=".35"/><stop offset="1"/></radialGradient>'
  stops.forEach(([, v], i) => add(`#sky-grad>:nth-child(${i + 1}){stop-color:var(--${v})}`))
  add('#sun-glow>:nth-child(1){stop-color:var(--sg);stop-opacity:.9}#sun-glow>:nth-child(2){stop-color:var(--sg);stop-opacity:.35}#sun-glow>:nth-child(3){stop-color:var(--sg);stop-opacity:0}')
  add(`.sky{x:${WX0 - 20}px;y:${y0}px;width:${WX1 - WX0 + 40}px;height:${hgt}px;fill:url(#sky-grad)}`)
  return { defs, body: '<rect class="sky"/>' }
}

// the sun by day, the moon by night: one quadrant-block disc that keeps pace
function buildOrb(): string {
  const fs = 16
  const cw = fs * CWR
  const R = 58
  const craters = [[-18, -14, 13], [16, 10, 10], [-6, 24, 7], [22, -22, 6], [-26, 14, 5]]
  const pw = cw / 2
  const ph = fs / 2
  const nx = Math.ceil((2 * R) / pw) + 2
  const ny = Math.ceil((2 * R) / ph) + 2
  const ox = -(nx * pw) / 2
  const oy = -(ny * ph) / 2
  const pix = (i: number, j: number) => {
    const x = ox + (i + 0.5) * pw
    const y = oy + (j + 0.5) * ph
    if (x * x + y * y > R * R) return ''
    for (const [cx, cy, cr] of craters) if ((x - cx) ** 2 + (y - cy) ** 2 < cr * cr) return 'sc'
    return 'su'
  }
  const b = box('.orb')
  b.raw('<circle class="og"/>')
  for (const ro of ['su', 'sc']) {
    for (let j = 0; j < ny; j += 2) {
      let s = ''
      for (let i = 0; i < nx; i += 2) {
        const q = (pix(i, j) === ro ? 1 : 0) | (pix(i + 1, j) === ro ? 2 : 0) | (pix(i, j + 1) === ro ? 4 : 0) | (pix(i + 1, j + 1) === ro ? 8 : 0)
        s += QUAD[q]
      }
      if (!s.trim()) continue
      const a = s.length - s.trimStart().length
      b.at(ox + a * cw, oy + (j / 2) * fs + fs * BL, s.trim(), `fill:var(--${ro})`)
    }
  }
  add(`.orb{font-size:${fs}px;transform:translate(1238px,318px);filter:drop-shadow(0 0 10px var(--sg))}`)
  add('.og{r:230px;fill:url(#sun-glow);opacity:var(--sgo)}')
  add('@media (prefers-color-scheme:dark){.orb{transform:translate(1236px,214px)}.og{r:150px}}')
  return `<g class="orb">${b.html()}</g>`
}

function buildStars(): string {
  const g = grid(11, 13)
  const cols = Math.floor((WX1 - WX0) / g.cw)
  for (let r = 0; r < 14; r++) {
    for (let c = 0; c < cols; c++) {
      const x = WX0 + c * g.cw
      const y = WY0 + 8 + r * 13
      if (Math.hypot(x - 1236, y - 214) < 95) continue
      const h = hash(c, r, 5)
      const dens = 0.035 * (1 - r / 16)
      if (h < dens) put2(g, c, r, hash(c, r, 6) < 0.25 ? '+' : '·', hash(c, r, 7) < 0.4 ? 'st' : 'st2')
    }
  }
  const b = box('.stars')
  g.emit(b, WX0, WY0 + 8, (ro, r) => (ro === 'st2' ? `animation:tw ${f2(2.6 + (r % 4) * 0.7)}s ease-in-out ${f2(-r * 0.9)}s infinite alternate` : ''))
  add(`.stars{font-size:11px;opacity:var(--sto)}`)
  add('@keyframes tw{from{opacity:1}to{opacity:.25}}')
  return `<g class="stars">${b.html()}</g>`
}
function put2(g, c, r, ch, ro) {
  g.put(c, r, ch, ro)
}

function buildClouds(): string {
  const fs = 14
  const K = 240
  const g = grid(fs, 16)
  const n = Math.ceil((W + K * g.cw) / g.cw)
  const rowsY = [0, 1, 4]
  rowsY.forEach((r, k) => {
    for (let c = 0; c < n; c++) {
      const u = c % K
      // streaks: a few long runs per period
      const runs = [[10 + k * 30, 34 - k * 6], [92 + k * 17, 22 + k * 4], [170 - k * 21, 40 - k * 8]]
      for (const [s, len] of runs) {
        const d = u - s
        if (d >= 0 && d < len) g.put(c, r, d < 2 || d > len - 3 ? '▁' : (d + k) % 9 < 4 ? '▂' : '▃', 'cd')
      }
    }
  })
  const b = box('.cld')
  g.emit(b, WX0 - 60, 150)
  add(`.cld{font-size:${fs}px;opacity:var(--cdo);${scrollDecl(K, fs, 6, -40)}}`)
  return `<g class="cld">${b.html()}</g>`
}

// periodic ridge heights in rows
function ridge(c: number, K: number, parts: number[][], base: number): number {
  let h = base
  for (const [f, a, p] of parts) h += a * (0.5 + 0.5 * Math.sin((2 * Math.PI * f * c) / K + p))
  return h
}

function silhouette(g, n, K, rows, hf, ro) {
  for (let c = 0; c < n; c++) {
    const h = hf(c % K)
    for (let r = 0; r < rows; r++) {
      const lvl = rows - 1 - r
      const f = clamp(h - lvl, 0, 1)
      const k = Math.round(f * 8)
      if (k > 0) g.put(c, r, BLOCKS[k - 1], ro)
    }
  }
}

function buildMountains(): string {
  const fs = 15
  const K = 180
  const rows = 6
  const g = grid(fs, fs)
  const n = Math.ceil((W - WX0 + 80 + K * g.cw) / g.cw)
  silhouette(g, n, K, rows, (c) => ridge(c, K, [[1, 1.6, 0.4], [3, 1.9, 2.1], [7, 0.9, 0.3], [13, 0.4, 1.2]], 0.9), 'mt')
  const b = box('.mtn')
  g.emit(b, WX0 - 40, HOR - rows * fs + 2)
  add(`.mtn{font-size:${fs}px;${scrollDecl(K, fs, 4, -60)}}`)
  return `<g class="mtn">${b.html()}</g>`
}

function buildHills(): string {
  const fs = 14
  const K = 150
  const rows = 8
  const g = grid(fs, fs)
  const n = Math.ceil((W - WX0 + 80 + K * g.cw) / g.cw)
  const hf = (c: number) => ridge(c, K, [[1, 1.4, 1.9], [2, 1.1, 0.2], [5, 0.7, 2.6], [11, 0.25, 0.5]], 0.6)
  silhouette(g, n, K, rows, hf, 'hl')
  // the church: on the highest hill of each period
  let best = 0
  for (let c = 4; c < K - 8; c++) if (hf(c) > hf(best)) best = c
  const spire = {
    g: ['  ╻    ', '  ▲    ', '  █    ', ' ▐█▌▄▄▄', ' ██▪███', ' ██████'],
    m: ['  C    ', '  C    ', '  C    ', ' CCCCCC', ' CCWCCC', ' CCCCCC'],
  }
  // a hamlet on the second hill: low roofs with a few lit windows
  const hamlet = {
    g: ['▗▖  ▗▄▖ ▗▖', '█▪▌▐█▪█▐▪█'],
    m: ['CC  CCC CC', 'CWCCCWCCWC'],
  }
  let hb = (best + 40) % K
  for (let u = best + 40; u < best + 110; u++) if (hf((u + 4) % K) > hf((hb + 4) % K)) hb = u % K
  for (let k = 0; k * K < n; k++) {
    const top = rows - Math.floor(hf(best))
    put3(g, spire, k * K + best - 3, top + 2)
    const t2 = rows - Math.round(hf((hb + 4) % K))
    put3(g, hamlet, k * K + hb, Math.min(rows - 1, t2 + 1))
  }
  const b = box('.hil')
  g.emit(b, WX0 - 40, HOR - rows * fs + 4, (ro) => (ro === 'hw' ? 'filter:var(--wng)' : ''))
  add(`.hil{font-size:${fs}px;${scrollDecl(K, fs, 13, -20)}}`)
  return `<g class="hil">${b.html()}</g>`
}
function put3(g, st, c0, rb) {
  // overlay (rf roles may overwrite the hill blocks)
  const r0 = rb - st.g.length + 1
  st.g.forEach((line, i) => {
    ;[...line].forEach((ch, j) => {
      const m = st.m[i][j]
      if (m === ' ') return
      g.put(c0 + j, r0 + i, ch, m === 'W' ? 'hw' : 'ch')
      // fill under the church so its foot never floats
    })
  })
  for (let j = 0; j < st.g[0].length; j++) for (let r = rb + 1; r < 8; r++) if (!(g.rows[r] && g.rows[r][c0 + j])) g.put(c0 + j, r, '█', 'hl')
}

// ------------------------------------------------------------------ farms
// stamps: glyph lines + role lines. R roof, W wall, N window, T tree,
// P poplar, Y hay, G hedge, X crossing post, L light, D door
const ROLE: Record<string, string> = { R: 'rf', W: 'wl', N: 'wn', T: 'tr', P: 'tr2', Y: 'hy', G: 'hg', X: 'cx', L: 'cl', D: 'wn' }
const ST = {
  house: {
    g: ['   ▄     ', '  ◢███◣  ', ' ◢█████◣ ', ' █▪███▪█ ', ' ███▪███ '],
    m: ['   W     ', '  RRRRR  ', ' RRRRRRR ', ' WNWWWNW ', ' WWWNWWW '],
  },
  barn: {
    g: ['   ▄▄▄▄▄▄▄   ', '  ◢███████◣  ', ' ◢█████████◣ ', ' ███▪███████ ', ' ███████▐█▌█ '],
    m: ['   RRRRRRR   ', '  RRRRRRRRR  ', ' RRRRRRRRRRR ', ' WWWNWWWWWWW ', ' WWWWWWWWWWW '],
  },
  cottage: {
    g: [' ▄  ', '◢██◣', '█▪██'],
    m: [' W  ', 'RRRR', 'WNWW'],
  },
  clump: {
    g: ['  ▄▆▆▄   ', ' ▟████▙▄ ', '▐███████▌', ' ▀██▀██▀ '],
    m: ['  TTTT   ', ' TTTTTTT ', 'TTTTTTTTT', ' TTTTTTT '],
  },
  poplars: {
    g: [' ▴    ', '▐█▌ ▴ ', '▐█▌▐█▌', '▐█▌▐█▌', '▐█▌▐█▌', ' ┃  ┃ '],
    m: [' P    ', 'PPP P ', 'PPPPPP', 'PPPPPP', 'PPPPPP', ' P  P '],
  },
  hay: {
    g: ['▗▄▖  ▗▄▖', '███▖▐███'],
    m: ['YYY  YYY', 'YYYYYYYY'],
  },
  crossing: {
    g: ['●╳●', ' ┃ ', ' ┃ ', ' ┃ ', '▁┸▁'],
    m: ['LXL', ' X ', ' X ', ' X ', 'XXX'],
  },
}
function buildFarms(): string {
  const fs = 13
  const K = 230
  const rows = 7
  const g = grid(fs, fs)
  const over = grid(fs, fs)
  const n = Math.ceil((W - WX0 + 120 + K * g.cw) / g.cw)
  const plan: [number, string][] = [
    [6, 'poplars'], [16, 'house'], [27, 'clump'], [44, 'hay'], [64, 'barn'], [80, 'clump'],
    [99, 'crossing'], [118, 'clump'], [130, 'house'], [141, 'poplars'], [162, 'cottage'], [168, 'clump'],
    [190, 'hay'], [206, 'house'], [217, 'clump'],
  ]
  for (let k = 0; k * K < n; k++) {
    // hedge along the base, with gaps
    for (let u = 0; u < K; u++) {
      const c = k * K + u
      const h = hash(u, 3, 11)
      if (h < 0.55) g.put(c, rows - 1, BLOCKS[Math.floor(hash(u, 4, 11) * 3)], 'hg')
    }
    for (const [u, name] of plan) {
      const st = ST[name]
      const c0 = k * K + u
      const w = [...st.g[0]].length
      // long shadow to the left on the base row (light mode)
      for (let j = 1; j <= Math.round(w * 1.3); j++) g.put(c0 - j, rows - 1, j < 4 ? '▃' : '▂', 'sh')
      st.g.forEach((line, i) => {
        const r = rows - st.g.length + i
        ;[...line].forEach((ch, j) => {
          const ro = ROLE[st.m[i][j]]
          if (!ro) return
          if (ro === 'wn' || ro === 'cl') {
            g.put(c0 + j, r, '█', 'wl')
            over.put(c0 + j, r, ch, ro)
          } else g.put(c0 + j, r, ch, ro)
        })
      })
    }
  }
  const b = box('.frm')
  const y0 = 450 - rows * fs
  g.emit(b, WX0 - 60, y0)
  over.emit(b, WX0 - 60, y0, (ro, r) =>
    ro === 'cl' ? 'filter:var(--clg);animation:blk 1.1s steps(1) infinite' : ro === 'wn' ? 'filter:var(--wng)' : '',
  )
  add(`.frm{font-size:${fs}px;${scrollDecl(K, fs, GS * (450 - HOR), -0.4)}}`)
  return `<g class="frm">${b.html()}</g>`
}

// ------------------------------------------------------------------ wheat
// rows of stalks; each nearer row is larger and faster
function buildWheat(): string {
  const K = 60
  const b = box('.wht')
  const N = 13
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1)
    const y = 456 + (722 - 456) * Math.pow(t, 1.25)
    const fs = Math.round(8 + 13 * t)
    const cw = fs * CWR
    const n = Math.ceil((WX1 - WX0 + 140 + K * cw) / cw)
    const set = t < 0.3 ? `.,'.` : t < 0.65 ? `',¦'|` : `¦╿|╿'`
    let s1 = ''
    let s2 = ''
    for (let c = 0; c < n; c++) {
      const u = c % K
      const h = hash(u, i, 21)
      const dens = 0.42 + 0.3 * t
      const ch = h < dens ? set[Math.floor(hash(u, i, 22) * set.length)] : ' '
      const hi = hash(u, i, 23) < 0.28
      s1 += ch !== ' ' && !hi ? ch : ' '
      s2 += ch !== ' ' && hi ? ch : ' '
    }
    const v = GS * (y - HOR)
    const x0 = WX0 - 70
    const dl = -hash(i, 1, 24) * 5
    b.at(x0, y, s1, `font-size:${fs}px;fill:var(--wh);${scrollDecl(K, fs, v, dl)}`)
    b.at(x0, y, s2, `font-size:${fs}px;fill:var(--wh2);${scrollDecl(K, fs, v, dl)}`)
  }
  return `<g class="wht">${b.html()}</g>`
}

// ------------------------------------------------------------------ poles
const PP = 760 // pole spacing
function buildPoles(): { defs: string; body: string } {
  const b = box('#pole-tile')
  const top = 124
  const base = 612
  // long shadow on the field (light), then the pole
  b.seg(0, base, -330, base + 92, '█', 7, 'fill:var(--sh);opacity:var(--pso)')
  b.seg(0, top, 0, base, '█', 9, 'fill:var(--pl)')
  b.seg(-34, 153, 34, 153, '█', 6, 'fill:var(--pl)')
  b.seg(-20, 186, 4, 186, '█', 5, 'fill:var(--pl)')
  const att = [[-27, 148, 46], [27, 148, 50], [-14, 181, 40]]
  for (const [ax, ay, sag] of att) {
    const segs = 8
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs
      const t1 = (i + 1) / segs
      const y = (t: number) => ay + 4 * sag * t * (1 - t)
      b.seg(ax + PP * t0, y(t0), ax + PP * t1 + 1.5, y(t1), '─', 12, 'fill:var(--wi)')
    }
  }
  for (const [ax, ay] of att) b.at(ax - 2.4, ay + 3, '●', 'font-size:8px;fill:var(--in)')
  const defs = `<g id="pole-tile">${b.html()}</g>`
  const uses: string[] = []
  const x0 = 380
  for (let k = 0; k < 3; k++) {
    uses.push('<use href="#pole-tile"/>')
    add(`.pol>:nth-child(${k + 1}){transform:translate(${x0 + k * PP}px,0)}`)
  }
  const v = GS * (612 - HOR)
  add(`.pol{animation:pl ${f2(PP / v)}s linear infinite}@keyframes pl{to{translate:-${PP}px 0}}`)
  return { defs, body: `<g class="pol">${uses.join('')}</g>` }
}

// ------------------------------------------------------------------ fence
function buildFence(): string {
  const fs = 17
  const K = 15
  const g = grid(fs, fs)
  const n = Math.ceil((WX1 - WX0 + 120 + K * g.cw) / g.cw)
  for (let c = 0; c < n; c++) {
    const u = c % K
    const post = u === 0
    g.put(c, 0, post ? '▄' : ' ', 'fn2')
    g.put(c, 1, post ? '█' : '━', post ? 'fn' : 'fn2')
    g.put(c, 2, post ? '█' : ' ', 'fn')
    g.put(c, 3, post ? '█' : '━', post ? 'fn' : 'fn2')
    g.put(c, 4, post ? '█' : ' ', 'fn')
  }
  const b = box('.fen')
  g.emit(b, WX0 - 80, 712)
  const v = GS * (742 - HOR)
  add(`.fen{font-size:${fs}px;${scrollDecl(K, fs, v)}}`)
  return `<g class="fen">${b.html()}</g>`
}

// ------------------------------------------------------------------ glass
// light: two faint glare bands; dark: the carriage lamp's ghost and a dim
// echo of the luggage rack on the glass
function buildGlass(): string {
  const b = box('.gls')
  b.seg(330, 470, 560, 150, '█', 46, 'fill:var(--gl);opacity:var(--glo)')
  b.seg(400, 520, 640, 186, '█', 16, 'fill:var(--gl);opacity:var(--glo)')
  b.raw('<circle class="lgh"/>')
  b.at(1318, 488, ' ▗▄█▄▖', 'font-size:20px;fill:var(--lp);opacity:calc(var(--lgo)*.08)')
  b.at(1318, 508, '▗▟███▙▖', 'font-size:20px;fill:var(--lp);opacity:calc(var(--lgo)*.12)')
  b.at(1318, 528, ' ▀███▀', 'font-size:20px;fill:var(--lp);opacity:calc(var(--lgo)*.09)')
  b.seg(WX0 + 30, 134, WX1 - 40, 134, '─', 14, 'fill:var(--lp);opacity:calc(var(--lgo)*.07)')
  add('.lgh{cx:1356px;cy:506px;r:130px;fill:url(#lamp-glow);opacity:calc(var(--lgo)*.2)}')
  return `<g class="gls">${b.html()}</g>`
}

// ------------------------------------------------------------------ carriage
function buildWall(): { defs: string; body: string } {
  const d = `M0 0H${W}V${H}H0Z M${WX0 + WR} ${WY0}H${WX1 - WR}A${WR} ${WR} 0 0 1 ${WX1} ${WY0 + WR}V${WY1 - WR}A${WR} ${WR} 0 0 1 ${WX1 - WR} ${WY1}H${WX0 + WR}A${WR} ${WR} 0 0 1 ${WX0} ${WY1 - WR}V${WY0 + WR}A${WR} ${WR} 0 0 1 ${WX0 + WR} ${WY0}Z`
  // tongue-and-groove paneling: a vertical groove every 26px
  const tex = '<pattern id="wall-tex" width="26" height="18" patternUnits="userSpaceOnUse"><text>│</text></pattern>'
  add('#wall-tex>text{font-size:18px;transform:translate(12px,14px);fill:var(--wt)}')
  add('.wa{fill:var(--wa);fill-rule:evenodd}.wt{fill:url(#wall-tex);fill-rule:evenodd}')
  const fr = (cls: string, inset: number, sw: number, col: string) =>
    add(`.${cls}{x:${WX0 - inset}px;y:${WY0 - inset}px;width:${WX1 - WX0 + 2 * inset}px;height:${WY1 - WY0 + 2 * inset}px;rx:${WR + inset}px;fill:none;stroke:var(--${col});stroke-width:${sw}px}`)
  fr('fr1', 9, 18, 'wd')
  fr('fr2', 16, 3, 'wd2')
  fr('fr3', 0, 6, 'rb')
  fr('fr4', -3.5, 1.2, 'gl')
  add('.fr4{opacity:calc(var(--glo)*2.4)}')
  return {
    defs: `<path id="wall-shape" d="${d}"/>${tex}`,
    body: '<use href="#wall-shape" class="wa"/><use href="#wall-shape" class="wt"/><rect class="fr1"/><rect class="fr2"/><rect class="fr3"/><rect class="fr4"/>',
  }
}

// a tied-back curtain: strips of glyph cloth converging on a tie
function buildCurtains(): string {
  const b = box('.cur')
  const side = (xTop: number, dir: number, tieX: number, tieY: number, botX: number) => {
    const n = 6
    for (let i = 0; i < n; i++) {
      const ro = i % 2 ? 'cu2' : 'cu'
      const xt = xTop + dir * i * 12
      const xm = tieX + dir * i * 5
      const xb = botX + dir * i * 10.5
      b.seg(xt, 104, xm, tieY, '█', 13, `fill:var(--${ro})`)
      b.seg(xm, tieY, xb, WY1 + 6, '█', 13, `fill:var(--${ro})`)
    }
    b.seg(tieX - 6 * (dir < 0 ? 5 : 1), tieY + 2, tieX + dir * 34, tieY + 6, '█', 7, 'fill:var(--br)')
  }
  side(272, 1, 288, 470, 276)
  side(1468, -1, 1452, 470, 1464)
  // the rod and its finials
  b.at(WX0 - 30, 106, '━'.repeat(Math.round((WX1 - WX0 + 60) / (16 * CWR))), 'font-size:16px;fill:var(--br)')
  b.at(WX0 - 40, 111, '●', 'font-size:16px;fill:var(--br)')
  b.at(WX1 + 30, 111, '●', 'font-size:16px;fill:var(--br)')
  return `<g class="cur">${b.html()}</g>`
}

function buildRack(): string {
  const b = box('.rck')
  const fs = 16
  const cw = fs * CWR
  // rack: two brass rails with a net between, brackets at the ends
  const len = Math.round((WX1 - WX0 + 40) / cw)
  b.at(WX0 - 20, 64, '━'.repeat(len), 'fill:var(--br)')
  b.at(WX0 - 20, 77, '╲╱'.repeat(Math.round(len / 2)), 'fill:var(--wd2);opacity:.5')
  b.at(WX0 - 20, 90, '━'.repeat(len), 'fill:var(--br)')
  b.at(WX0 - 30, 98, '◥', 'font-size:22px;fill:var(--br)')
  b.at(WX1 + 14, 98, '◤', 'font-size:22px;fill:var(--br)')
  // a suitcase on the left, a hatbox and a satchel on the right
  const g = grid(14, 14)
  const sc = {
    g: ['    ▗▄▄▄▖     ', '▗▄▄▄█▄▄▄█▄▄▄▄▖', '█▌▐███████▌▐██', '█▌▐███████▌▐██'],
    m: ['    SSSSS     ', 'LLLLSLLLSLLLLL', 'LSSLLLLLLLSSLL', 'LSSLLLLLLLSSLL'],
  }
  const hbx = {
    g: [' ▗▄▄▄▄▄▄▄▖ ', '▐█████████▌', '▐▀▀▀▀▀▀▀▀▀▌', '▐█████████▌'],
    m: [' HHHHHHHHH ', 'HHHHHHHHHHH', 'HBBBBBBBBBH', 'HHHHHHHHHHH'],
  }
  const sat = {
    g: ['  ▄▄▄   ', '▗█▀▀▀█▖ ', '██▄▄▄██ '],
    m: ['  SSS   ', 'LLSSSLL ', 'LLSSSLL '],
  }
  const RR = { L: 'lt', S: 'ls', H: 'hb', B: 'hb2' }
  g.stamp(0, 3, sc.g, sc.m, RR)
  g.stamp(103, 3, hbx.g, hbx.m, RR)
  g.stamp(116, 3, sat.g, sat.m, RR)
  g.emit(b, WX0 + 14, 64 - 4 * 14 - 3)
  add(`.rck{font-size:${fs}px}.rck>:nth-child(n+6){font-size:14px}`)
  return `<g class="rck">${b.html()}</g>`
}

function buildLamp(): string {
  const b = box('.lmp')
  b.raw('<circle class="lwg"/>')
  const x = 1496
  b.at(x, 146, ' ▗▄█▄▖', 'fill:var(--br)')
  b.at(x, 166, '▗▟███▙▖', 'fill:var(--lp);filter:var(--lpg)')
  b.at(x, 186, ' ▀███▀', 'fill:var(--lp);filter:var(--lpg)')
  b.at(x, 206, '   ┃', 'fill:var(--br)')
  b.at(x, 224, ' ══╧══', 'fill:var(--br)')
  add('.lmp{font-size:20px}.lwg{cx:1534px;cy:176px;r:170px;fill:url(#lamp-glow);opacity:calc(var(--lgo)*.55)}')
  return `<g class="lmp">${b.html()}</g>`
}

function buildSeat(): { defs: string; body: string } {
  // quilted velvet: a diamond lattice glyph with a button at each crossing
  const qfs = 40
  const tw = qfs * CWR
  const defs =
    `<pattern id="seat-tex" width="${f2(tw)}" height="40" patternUnits="userSpaceOnUse"><text>╳</text><text>•</text></pattern>` +
    '<pattern id="lace-tex" width="14" height="12" patternUnits="userSpaceOnUse"><text>◦</text></pattern>'
  add(`#seat-tex>:nth-child(1){font-size:${qfs}px;transform:translate(0,${f2(qfs * BL)}px);fill:var(--se2)}`)
  add(`#seat-tex>:nth-child(2){font-size:10px;transform:translate(${f2(tw / 2 - 3)}px,23.5px);fill:var(--se3)}`)
  add('#lace-tex>text{font-size:10px;transform:translate(2px,9px);fill:var(--wt)}')
  const sx = 1476
  const sy = 318
  add(`.st1{x:${sx}px;y:${sy}px;width:180px;height:640px;rx:34px;fill:var(--se);stroke:var(--se3);stroke-width:3px}`)
  add(`.st2{x:${sx + 8}px;y:${sy + 104}px;width:180px;height:540px;rx:20px;fill:url(#seat-tex);opacity:.9}`)
  add(`.st3{x:${sx + 6}px;y:${sy + 6}px;width:160px;height:92px;rx:10px;fill:var(--lc)}`)
  add(`.st4{x:${sx + 6}px;y:${sy + 6}px;width:160px;height:92px;rx:10px;fill:url(#lace-tex)}`)
  const b = box('.sea')
  b.raw('<rect class="st1"/>')
  b.raw('<rect class="st2"/>')
  b.raw('<rect class="st3"/>')
  b.raw('<rect class="st4"/>')
  b.at(sx + 6, sy + 104, '▼▼▼▼▼▼▼▼▼▼▼▼▼▼▼▼', 'font-size:16px;fill:var(--lc)')
  return { defs, body: `<g class="sea">${b.html()}</g>` }
}

function buildTable(): string {
  const b = box('.tbl')
  const fs = 18
  const cw = fs * CWR
  const x0 = 1132
  const n = Math.round((1480 - x0) / cw)
  b.at(x0, 790, '▄'.repeat(n), 'fill:var(--tb)')
  b.at(x0, 806, '█'.repeat(n), 'fill:var(--tb2)')
  b.at(x0, 818, '▀'.repeat(n), 'fill:var(--tb2);opacity:.45')
  // bracket: a brace from the wall up to the table's underside
  b.seg(1344, 816, 1344, 904, '█', 13, 'fill:var(--tb2)')
  b.seg(1344, 872, 1440, 818, '█', 7, 'fill:var(--tb2)')
  b.seg(1344, 872, 1248, 818, '█', 7, 'fill:var(--tb2)')
  // a book
  b.at(1372, 781, '▄▄▄▄▄▄', 'font-size:16px;fill:var(--bp)')
  b.at(1372, 790, '▄▄▄▄▄▄', 'font-size:16px;fill:var(--bk)')
  add(`.tbl{font-size:${fs}px}`)
  return `<g class="tbl">${b.html()}</g>`
}

// the cup: rim, tea surface (trembles), body with a band, saucer, steam
function buildCup(): string {
  const b = box('.cup')
  const fs = 19
  const cw = fs * CWR
  const x = 1222
  const row = (r: number) => 798 - (4 - r) * fs
  b.at(x + cw, row(0), '▁▁▁▁▁', 'fill:var(--cp)')
  b.at(x, row(1), '▐▄▄▄▄▄▌╮', 'fill:var(--cp)')
  b.at(x + cw, row(1), '▀▀▀▀▀', 'fill:var(--te);animation:tea 1.25s ease-in-out infinite')
  b.at(x + 2.6 * cw, row(1) - 12, '·', 'font-size:12px;fill:var(--cp);opacity:.8;animation:gli 2.5s ease-in-out infinite')
  b.at(x, row(2), '▜█████▛╯', 'fill:var(--cp)')
  b.at(x + cw, row(2) - 2, '━━━━━', 'fill:var(--cb)')
  b.at(x + cw, row(3), '▀███▀', 'fill:var(--cp)')
  b.at(x - cw, row(3) + 2, '▄▄▄▄▄▄▄▄▄', 'fill:var(--cp);opacity:.92')
  b.at(x + 1.6 * cw, row(0) - 8, '∫', 'font-size:22px;fill:var(--sm);animation:stm 4.2s ease-in-out infinite')
  b.at(x + 3.4 * cw, row(0) - 8, '∫', 'font-size:18px;fill:var(--sm);animation:stm 4.2s ease-in-out -2.1s infinite')
  add(`.cup{font-size:${fs}px}`)
  add('@keyframes tea{0%,100%{translate:0 0}6%{translate:.6px .9px}12%{translate:-.5px -.3px}20%{translate:.3px .2px}45%{translate:-.2px .1px}70%{translate:.2px -.1px}}')
  add('@keyframes gli{0%,100%{translate:-3px 0}50%{translate:3px .5px}}')
  add('@keyframes stm{0%{translate:0 6px;opacity:0}30%{opacity:var(--smo)}100%{translate:4px -26px;opacity:0}}')
  return `<g class="cup">${b.html()}</g>`
}

// ------------------------------------------------------------------ build
export function nightTrainSvg(): string {
  css = []
  scrolls.clear()

  const sky = buildSky()
  const orb = buildOrb()
  const stars = buildStars()
  const clouds = buildClouds()
  const mtn = buildMountains()
  const hil = buildHills()
  const frm = buildFarms()
  const wht = buildWheat()
  const pol = buildPoles()
  const fen = buildFence()
  const gls = buildGlass()
  const wall = buildWall()
  const cur = buildCurtains()
  const rck = buildRack()
  const lmp = buildLamp()
  const seat = buildSeat()
  const tbl = buildTable()
  const cup = buildCup()

  for (const K of scrolls) add(`@keyframes sc${K}{to{translate:-${f2(K * CWR * 1000) / 1000}em 0}}`)
  add('@keyframes blk{0%{opacity:1}50%{opacity:.18}}')
  // a small jolt at every rail joint
  add('.out{animation:bob 1.25s ease-out infinite}@keyframes bob{0%,100%{translate:0 0}5%{translate:0 1.3px}12%{translate:0 -.4px}20%{translate:0 0}}')
  // the near layers fade over the middle of the window so the chat stays calm
  add('#calm-grad>:nth-child(1){stop-color:#fff;stop-opacity:.34}#calm-grad>:nth-child(2){stop-color:#fff;stop-opacity:.5}#calm-grad>:nth-child(3){stop-color:#fff;stop-opacity:1}')
  add(`.cm{x:0;y:0;width:${W}px;height:${H}px;fill:url(#calm-grad)}.calm{mask:url(#calm-mask)}`)
  add('#lamp-glow>:nth-child(1){stop-color:#ffc070;stop-opacity:.9}#lamp-glow>:nth-child(2){stop-color:#ffa040;stop-opacity:.3}#lamp-glow>:nth-child(3){stop-color:#ff9030;stop-opacity:0}')

  const defs =
    sky.defs +
    '<radialGradient id="calm-grad" cx=".5" cy=".76" r=".44"><stop/><stop offset=".62"/><stop offset="1"/></radialGradient>' +
    '<mask id="calm-mask"><rect class="cm"/></mask>' +
    '<radialGradient id="lamp-glow"><stop/><stop offset=".4"/><stop offset="1"/></radialGradient>' +
    pol.defs +
    wall.defs +
    seat.defs

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}'
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const body = [
    `<defs>${defs}</defs>`,
    '<g class="out">',
    sky.body,
    orb,
    stars,
    clouds,
    mtn,
    hil,
    '<g class="calm">',
    frm,
    wht,
    pol.body,
    fen,
    '</g>',
    '</g>',
    gls,
    wall.body,
    cur,
    rck,
    lmp,
    seat.body,
    tbl,
    cup,
  ]
  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${head}${css.join('')}${reduce}</style>${body.join('')}</svg>`
  // no comment markers and no bracket characters may reach the markup
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/ ').replace(/\*\//g, ' /')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
