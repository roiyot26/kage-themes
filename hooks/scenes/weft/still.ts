// weft.ts - "Weft": a loom mid-weave, as one CSS-animated glyph SVG.
// Dependency-free, deterministic: weftSvg() always returns the same string.
//
// The scene is a 167 x 53 grid of monospace glyphs (16px, 9.6px advance,
// 17px rows). Top to bottom: the loom beam, bare warp with a heddle rod, the
// fell row where the shuttle runs, a wide kilim band, two wide side borders
// around a quiet field (the chat column sits on it), an end band and the
// tassel fringe.
//
// Host budget (same as forest.ts): every glyph row is one attribute-less
// <text> whose position, color and motion come from a `parent>:nth-child(i)`
// rule. A row with several colors is drawn as one <text> per color, laid on
// the same baseline with spaces where the other colors go. No ( ) [ ] { }
// and no comment markers may reach the markup after </style>.
// @ts-nocheck

const W = 1600
const H = 900
const FS = 16
const CW = 9.6
const LH = 17
const COLS = 167
const ROWS = 53

// rows
const R_BEAM = 0 // 0..2 beam + lashing
const R_WARP = 3 // 3..7 bare warp, heddle rod on 5
const R_FELL = 8 // the row being woven
const R_TOP0 = 9 // 9..19 top band
const R_TOP1 = 19
const R_BOR0 = 20 // 20..47 side borders + field
const R_BOR1 = 47
const R_END0 = 48 // 48..50 end band
const R_FR0 = 51 // 51..52 fringe
const BORDER = 44 // border width in columns, each side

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
const pick = (arr: string, h: number) => [...arr][Math.floor(h * [...arr].length) % [...arr].length]

// ------------------------------------------------------------------ palette
// Roles: ai air behind the loom, cl cloth, wd/wd2 wood, wp warp, rd madder,
// sf saffron, in indigo, wl undyed wool, gd band ground, fx fringe yarn, f1/f2 field (abrash),
// ko knockout behind the shuttle, gl silk glow (dark only).
const LIGHT: Record<string, string> = {
  ai: '#f7f2e7', cl: '#f3ebd9', wd: '#8e6141', wd2: '#6a4329', wp: '#bba98a', wq: '#a08c6a',
  rd: '#b33a2c', rd2: '#c4566a', sf: '#d49327', in: '#2f4b7c', wl: '#e9dcc0',
  gd: '#d6c6a5', fx: '#b9a582', f1: '#e6dbc3', f2: '#e9dfc9', ko: '#f3ebd9', gl: 'transparent', shd: 'rgba(70,40,15,.35)',
}
const DARK: Record<string, string> = {
  ai: '#090b16', cl: '#0d1122', wd: '#6d4b35', wd2: '#4b3324', wp: '#46507a', wq: '#5a4a6e',
  rd: '#c8473d', rd2: '#b8507e', sf: '#c99434', in: '#2ea39b', wl: '#d9cdb4',
  gd: '#262c4a', fx: '#cfc2a6', f1: '#171c33', f2: '#1a2039', ko: '#0d1122', gl: 'rgba(200,120,90,.35)', shd: 'rgba(0,0,0,.6)',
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

// Emit a grid as layered rows: one <text> per (row, color role).
// extra(role, r) may add declarations (animation) to that text.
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
      const x = a * CW
      const y = r * LH + LH * 0.78
      const ex = extra(ro, r)
      add(`${sel}>:nth-child(${kids.length}){transform:translate(${f1(x)}px,${f1(y)}px);fill:var(--${ro})${ex ? ';' + ex : ''}}`)
    }
  }
  return `<g class="${sel.slice(1)}">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ motifs
// A stepped kilim diamond: d = |dx|/2 + |dy| in row units, rings by d.
// scheme: colors for outline, ring 2, ring 1, center.
const SCHEMES = [
  { o: 'in', r2: 'rd', r1: 'sf', c: 'in' },
  { o: 'rd', r2: 'in', r1: 'wl', c: 'sf' },
]
function diamond(dx: number, dy: number, s: (typeof SCHEMES)[0]): Cell | null {
  const d = Math.abs(dx) / 2 + Math.abs(dy)
  if (d > 3.5) return null
  if (d > 2.5) {
    // outline, stepped two columns per row
    if (dy === 0) return { ch: dx < 0 ? '◀' : '▶', ro: s.o }
    if (dx === 0) return { ch: dy < 0 ? '▲' : '▼', ro: s.o }
    const up = dy < 0
    const left = dx < 0
    return { ch: up === left ? '╱' : '╲', ro: s.o }
  }
  if (d > 1.5) return { ch: '▓', ro: s.r2 }
  if (d > 0.5) return { ch: '▒', ro: s.r1 }
  return { ch: '◆', ro: s.c }
}

// ram's-horn hooks around a diamond's top and bottom tips
function hooks(dx: number, dy: number, ro: string): Cell | null {
  if (Math.abs(dy) !== 3 || Math.abs(dx) !== 1) return null
  const up = dy < 0
  if (dx < 0) return { ch: up ? '╮' : '╯', ro }
  return { ch: up ? '╭' : '╰', ro }
}

const MIRROR: Record<string, string> = {
  '╱': '╲', '╲': '╱', '◀': '▶', '▶': '◀', '╭': '╮', '╮': '╭', '╰': '╯', '╯': '╰', '▌': '▐', '▐': '▌',
}

// ------------------------------------------------------------------ the cloth
function buildCloth(): Grid {
  const g = newGrid()

  // ---- top band, rows 9..19 (most recently woven: the richest)
  for (let c = 0; c < COLS; c++) {
    put(g, c, 9, '▀', 'in')
    put(g, c, 10, c % 2 ? '▼' : '▲', c % 2 ? 'sf' : 'rd')
    put(g, c, 18, c % 2 ? '▲' : '▼', c % 2 ? 'sf' : 'rd')
    put(g, c, 19, '▄', 'in')
    // main motif rows 11..17: diamonds every 24 cols, centered on col 83
    const k = Math.round((c - 11) / 24)
    const dx = c - (11 + 24 * k)
    const s = SCHEMES[((k % 2) + 2) % 2]
    for (let r = 11; r <= 17; r++) {
      const dy = r - 14
      const cell = diamond(dx, dy, s) || hooks(dx, dy, s.r2)
      if (cell) {
        put(g, c, r, cell.ch, cell.ro)
        continue
      }
      // between diamonds: a small hooked lozenge on the gap center
      const gx = c - (23 + 24 * Math.floor((c - 23 + 12) / 24))
      const gd = Math.abs(gx) / 2 + Math.abs(dy)
      if (gd <= 0.5) put(g, c, r, '◇', 'sf')
      else if (gd <= 1.5) put(g, c, r, '◆', 'rd')
      else if (gd <= 2 && Math.abs(dy) === 2) put(g, c, r, '┼', 'in')
      else if ((c + r) % 2 === 0) put(g, c, r, '·', 'gd')
    }
  }

  // ---- side borders rows 20..47, and the field between them
  for (let r = R_BOR0; r <= R_BOR1; r++) {
    for (let c = 0; c < COLS; c++) {
      const right = c >= COLS - BORDER
      const u = right ? COLS - 1 - c : c
      if (u < BORDER) {
        const cell = borderCell(u, r)
        if (cell) put(g, c, r, right ? MIRROR[cell.ch] || cell.ch : cell.ch, cell.ro)
      } else {
        const cell = fieldCell(c, r)
        if (cell) put(g, c, r, cell.ch, cell.ro)
      }
    }
  }

  // ---- end band rows 48..50
  for (let c = 0; c < COLS; c++) {
    put(g, c, 48, '▀', 'in')
    put(g, c, 49, c % 2 ? '▼' : '▲', c % 2 ? 'rd' : 'sf')
    put(g, c, 50, '▄', 'rd')
  }
  return g
}

function borderCell(u: number, r: number): Cell | null {
  // outer guard and a narrow running zigzag
  if (u === 0) return { ch: '║', ro: 'in' }
  if (u >= 2 && u <= 4) {
    const t = ((r % 4) + 4) % 4
    const z = 2 + [0, 1, 2, 1][t]
    if (u === z) return { ch: t < 2 ? '╲' : '╱', ro: 'sf' }
    return { ch: '·', ro: 'gd' }
  }
  if (u === 6) return { ch: '┃', ro: 'rd' }
  // stepped zigzag band: a stepped line splits saffron and madder fields
  if (u >= 8 && u <= 18) {
    const t = ((r % 8) + 8) % 8
    const z = 8 + 2 * (t < 4 ? t : 8 - t)
    if (u === z || u === z + 1) return { ch: t < 4 ? '╲' : '╱', ro: 'in' }
    return u < z ? { ch: '░', ro: 'sf' } : { ch: '░', ro: 'rd' }
  }
  if (u === 20) return { ch: '┃', ro: 'in' }
  // big stacked diamonds, centers on rows 25, 34, 43
  if (u >= 22 && u <= 36) {
    const k = Math.round((r - 25) / 9)
    const dy = r - (25 + 9 * k)
    const dx = u - 29
    const s = SCHEMES[((k % 2) + 2) % 2]
    const cell = diamond(dx, dy, s) || hooks(dx, dy, s.r2)
    if (cell) return cell
    if (dx === 0 && Math.abs(dy) === 4) return { ch: '╋', ro: 'sf' }
    if ((u + r) % 2 === 0) return { ch: '·', ro: 'gd' }
    return null
  }
  if (u === 38) return { ch: '┃', ro: 'rd' }
  // small motif column
  if (u === 40) return r % 2 ? { ch: '◆', ro: r % 4 === 1 ? 'rd' : 'in' } : { ch: '◇', ro: 'sf' }
  if (u === 43) return { ch: '│', ro: 'gd' }
  return null
}

// The quiet field: a faint dotted lattice with abrash bands and one large,
// very low-contrast lozenge medallion. Nothing here may compete with text.
function fieldCell(c: number, r: number): Cell | null {
  const band = Math.floor((r - R_BOR0) / 6 + hash(1, Math.floor((r - R_BOR0) / 6), 7) * 0.6) % 2
  const ro = band ? 'f1' : 'f2'
  // lozenge outline: one stepped glyph per edge per row
  const dy = r - 33.5
  const halfW = 31 * (1 - Math.abs(dy) / 13)
  if (halfW >= 0 && (c === 83 - Math.round(halfW) || c === 83 + Math.round(halfW))) return { ch: '◇', ro }
  const inside = Math.abs(c - 83) < halfW
  if (Math.abs(dy) <= 0.5 && Math.abs(c - 83) <= 1) return { ch: c === 83 ? '◆' : '·', ro }
  const lat = r % 2 === 0 ? c % 6 === 0 : c % 6 === 3
  if (!lat) return null
  return { ch: inside ? '+' : '·', ro }
}

// ------------------------------------------------------------------ the loom
function buildLoom(): string {
  const g = newGrid()
  for (let c = 0; c < COLS; c++) {
    put(g, c, 0, c % 40 === 20 ? '◉' : pick('▓▓▓▒▓▓', hash(c, 0, 3)), c % 40 === 20 ? 'wd2' : 'wd')
    put(g, c, 1, '▀', 'wd2')
    put(g, c, 2, c % 2 ? '─' : '┬', 'wp')
  }
  return layered('.lm', g)
}

function buildWarp(): string {
  const g = newGrid()
  for (let r = R_WARP; r < R_FELL; r++)
    for (let c = 0; c < COLS; c += 2) put(g, c, r, '│', c % 4 ? 'wp' : 'wq')
  for (let c = 0; c < COLS; c++) put(g, c, 5, c % 2 ? '━' : '┿', 'wd')
  // tremble: alternate rows sway a fraction of a pixel, out of phase
  return layered('.wp', g, (ro, r) =>
    ro !== 'wd' ? `animation:tr ${f1(1.6 + (r % 3) * 0.37)}s ease-in-out ${f1(-r * 0.41)}s infinite alternate` : '',
  )
}

// ------------------------------------------------------------------ shuttle
// The fell row is one fixed madder weft. The shuttle drags a saffron weft
// behind its right side, long enough to reach past the selvedge, so madder
// shows to its left and saffron to its right. Running right it lays madder
// over saffron; running back left it lays saffron over madder; offscreen at
// each end the row is all one color, so the loop closes with no clip-path.
const T = 22 // seconds per there-and-back
const DELAY = -7.7 // the still: shuttle on its way right, over the right border
function buildShuttle(): string {
  const rowW = COLS * CW
  const y = R_FELL * LH + LH * 0.78
  const cy = R_FELL * LH + LH * 0.5
  const fell = `<g class="fl"><text>${'━'.repeat(COLS)}</text></g>`
  add(`.fl>text{transform:translate(0,${f1(y)}px);fill:var(--rd)}`)

  // the shuttle, drawn around its own center; child 1 is the trailing weft
  // a boat shuttle: a tapered half-row of rising blocks and its mirror below,
  // with an open slot in the middle where the pirn sits and the weft leaves
  const SF = 18
  const SCW = SF * 0.6
  const hull = '▁▂▃▄▅▆▇█▀▀▀█▇▆▅▄▃▂▁'
  const hx = f1(-(hull.length / 2) * SCW)
  const d = f1(SF * 0.24)
  const kids = [
    `<text>${'━'.repeat(COLS + 12)}</text>`,
    `<text>${hull}</text>`,
    `<text>${hull}</text>`,
    `<text>${'◖◈◗'}</text>`,
  ]
  add(`.sh>:nth-child(1){font-size:${FS}px;transform:translate(0,${f1(y - cy)}px);fill:var(--sf)}`)
  add(`.sh>:nth-child(2){transform:translate(${hx}px,-${d}px);fill:var(--wd)}`)
  add(`.sh>:nth-child(3){transform:translate(${hx}px,${d}px) scale(1,-1);fill:var(--wd2)}`)
  add(`.sh>:nth-child(4){transform:translate(${f1(-1.5 * SCW)}px,${f1(SF * 0.36)}px);fill:var(--rd)}`)
  add(`.sh>:nth-child(n+2){font-size:${SF}px}`)
  add(`.sh{transform:translateY(${f1(cy)}px);animation:sh ${T}s linear ${DELAY}s infinite;filter:drop-shadow(0 2px 2px var(--shd))}`)
  const x0 = -9 * SCW
  const x1 = rowW + 9 * SCW
  add(`@keyframes sh{0%{translate:${f1(x0)}px 0}47%,50%{translate:${f1(x1)}px 0}97%,100%{translate:${f1(x0)}px 0}}`)
  return fell + `<g class="sh">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ fringe
function buildFringe(): string {
  const g = newGrid()
  for (let c = 0; c < COLS; c++) {
    const m = c % 8
    const k = Math.floor(c / 8)
    if (m === 2) put(g, c, 51, '╲', 'fx')
    if (m === 3) put(g, c, 51, '╲', 'fx')
    if (m === 4) put(g, c, 51, '║', 'fx')
    if (m === 5) put(g, c, 51, '╱', 'fx')
    if (m === 6) put(g, c, 51, '╱', 'fx')
    if (m === 4) put(g, c, 52, '◘', k % 2 ? 'rd' : 'sf')
    if (m === 3 || m === 5) put(g, c, 52, '╽', 'fx')
    // loose thread ends between tassels
    if (m === 0 && hash(k, 5, 9) > 0.55) put(g, c, 51, pick('∫ʃ⌇~', hash(k, 6, 9)), 'gd')
  }
  return layered('.fr', g)
}

// ------------------------------------------------------------------ build
export function weftSvg(): string {
  css.length = 0
  const cloth = buildCloth()
  const loom = buildLoom()
  const warp = buildWarp()
  // the top band's saffron slowly ripens toward rose and back
  const cl = layered('.cl', cloth, (ro, r) =>
    r >= R_TOP0 && r <= R_TOP1 && ro === 'sf' ? `animation:hue 40s ease-in-out ${f1(-r * 0.9)}s infinite alternate` : '',
  )
  const shuttle = buildShuttle()
  const fringe = buildFringe()

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}.cl{filter:drop-shadow(0 0 2.5px var(--gl))}}` +
    `text{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:${FS}px;white-space:pre}` +
    `.bg-air{fill:var(--ai)}.bg-cloth{fill:var(--cl)}` +
    `@keyframes tr{from{translate:-.5px 0}to{translate:.5px 0}}` +
    `@keyframes hue{0%,30%{fill:var(--sf)}100%{fill:var(--rd2)}}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
  const clothTop = R_FELL * LH
  const body = [
    `<rect class="bg-air" width="${W}" height="${H}"/>`,
    `<rect class="bg-cloth" y="${clothTop}" width="${W}" height="${H - clothTop}"/>`,
    loom,
    warp,
    cl,
    fringe,
    shuttle,
  ]
  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${head}${css.join('')}${reduce}</style>${body.join('')}</svg>`
  // sanitize the art: no comment markers, no bracket characters after </style>
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/+').replace(/\*\//g, '+/')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
