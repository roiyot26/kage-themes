// forge.ts - "Forge": a blacksmith's forge, as one CSS-animated glyph SVG.
// Dependency-free, deterministic: forgeSvg() always returns the same string.
//
// The scene is a 167 x 53 grid of monospace glyphs (16px, 9.6px advance,
// 17px rows) over a coarser stone wall drawn at double size. Right margin:
// brick chimney and hood, the hearth with its coal bed and flames, the anvil
// with a glowing bar, leaning bar stock and a coal bucket. Left margin: the
// tool rack and the quench barrel. The middle stays bare wall.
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
// Roles: bg room, wa wall joints, wf floor, br/br2 brick, st/st2 stone,
// so soot, fe iron, wd wood, an/ah anvil body/lit face, ir hot bar,
// c1..c3 coals cold to hot, f1..f3 flames tip to root, wt water, sm smoke,
// sp sparks, gl glow, g0 room light at the hearth.
const LIGHT: Record<string, string> = {
  bg: '#e8e3db', wa: '#dbd4ca', wf: '#cec5b8', br: '#b0735a', br2: '#9c624b', st: '#a59b91', st2: '#8a8077',
  so: '#4a403b', fe: '#56504b', wd: '#8f6c50', an: '#3f3b38', ah: '#625a54', ir: '#cf2f2a',
  c1: '#3d332f', c2: '#bd5d2e', c3: '#e8893c', f1: '#c94a2c', f2: '#df7b33', f3: '#eeb04c',
  wt: '#7894a0', sm: '#a39a8f', sp: '#e2702b', gl: 'rgba(230,110,50,.45)', g0: 'rgba(240,150,80,.16)',
}
const DARK: Record<string, string> = {
  bg: '#0b0807', wa: '#4a372c', wf: '#3a2a22', br: '#62352a', br2: '#4e2a21', st: '#4b3b32', st2: '#6e5040',
  so: '#120a07', fe: '#3e3430', wd: '#4d3729', an: '#1f1a18', ah: '#7a4a2e', ir: '#ffb83e',
  c1: '#5c1d0c', c2: '#ff6a1a', c3: '#ffcc55', f1: '#ff4f14', f2: '#ff8f26', f3: '#ffdc6e',
  wt: '#3a2c28', sm: '#6a5a4f', sp: '#ffd57c', gl: 'rgba(255,120,30,.85)', g0: 'rgba(255,105,30,.30)',
}

// ------------------------------------------------------------------ CSS sink
const css: string[] = []
const add = (s: string) => css.push(s)

type Cell = { ch: string; ro: string }
type Grid = (Cell | null)[][]
const newGrid = (rows = ROWS, cols = COLS): Grid => Array.from({ length: rows }, () => Array(cols).fill(null))
let occ: boolean[][] = []

const put = (g: Grid, c: number, r: number, ch: string, ro: string) => {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return
  occ[r][c] = true
  if (ch === ' ') return
  g[r][c] = { ch, ro }
}
// a string at (c, r); inner spaces occupy their cell (the wall stays out),
// leading and trailing ones do not. map: char -> role, else role.
const puts = (g: Grid, c: number, r: number, s: string, ro: string, map: Record<string, string> = {}) => {
  const a = [...s]
  let i0 = 0
  let i1 = a.length - 1
  while (i0 <= i1 && a[i0] === ' ') i0++
  while (i1 >= i0 && a[i1] === ' ') i1--
  for (let i = i0; i <= i1; i++) put(g, c + i, r, a[i], map[a[i]] || ro)
}

// Emit a grid as layered rows: one <text> per (row, color role).
function layered(sel: string, g: Grid, extra: (ro: string, r: number) => string = () => '', cw = CW, lh = LH): string {
  const kids: string[] = []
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
      add(`${sel}>:nth-child(${kids.length}){transform:translate(${f1(a * cw)}px,${f1(r * lh + lh * 0.78)}px);fill:var(--${ro})${ex ? ';' + ex : ''}}`)
    }
  }
  return `<g class="${sel.slice(1)}">${kids.join('')}</g>`
}

// masonry: running bond of `unit` columns with a one-column joint
function mason(g: Grid, c0: number, c1: number, r: number, unit: number, ch: string, a: string, b: string, off = 0) {
  for (let c = c0; c <= c1; c++) {
    const u = c - c0 + off + (r % 2) * Math.floor(unit / 2)
    if (u % unit === unit - 1) put(g, c, r, ' ', a)
    else put(g, c, r, ch, hash(Math.floor(u / unit), r, 11) < 0.5 ? a : b)
  }
}

// ------------------------------------------------------------------ hearth
const CX = 145 // hearth center column
const COAL0 = 25 // coal bed rows 25..29
const coalHalf = [6, 11, 14, 16, 17]

function buildHearth(g: Grid, coal: Grid) {
  // chimney cap and stack, rows 4..8
  puts(g, 137, 4, '▄'.repeat(19), 'st2')
  for (let r = 5; r <= 8; r++) mason(g, 139, 153, r, 5, '▇', 'br', 'br2')
  // hood, rows 9..15, flaring two columns a row
  for (let r = 9; r <= 15; r++) {
    const L = 139 - 2 * (r - 8)
    const R = Math.min(COLS - 1, 153 + 2 * (r - 8))
    mason(g, L + 1, R - 1, r, 5, '▇', 'br', 'br2', 1)
    put(g, L, r, '◢', 'br2')
    if (R < COLS - 1) put(g, R, r, '◣', 'br2')
  }
  // mantel band
  puts(g, 123, 16, '▀'.repeat(44), 'fe')
  // cheeks, rows 17..29
  for (let r = 17; r <= 29; r++) {
    mason(g, 123, 128, r, 4, '▓', 'st', 'st2')
    mason(g, 161, 166, r, 4, '▓', 'st', 'st2', 2)
  }
  // fire opening: soot behind, coal bed in front
  for (let r = 17; r <= 29; r++)
    for (let c = 129; c <= 160; c++) {
      const k = r - COAL0
      const hw = k >= 0 ? coalHalf[k] : -1
      if (Math.abs(c - CX) <= hw) {
        const dx = Math.abs(c - CX) / hw
        const heat = 1 - dx * 0.75 - (29 - r) * 0.03 + (hash(c, r, 3) - 0.5) * 0.6
        const ro = heat > 0.62 ? 'c3' : heat > 0.3 ? 'c2' : 'c1'
        const ch = pick(ro === 'c1' ? '▓▒∴░' : ro === 'c2' ? '▓▒※∴▒' : '▒░※∴', hash(c, r, 4))
        coal[r][c] = { ch, ro }
      }
      occ[r][c] = true
    }
  // hearth front, rows 30..36: lip slab and ashlar
  puts(g, 122, 30, '▀'.repeat(45), 'st2')
  for (let r = 31; r <= 36; r++) mason(g, 123, 166, r, 7, '▓', 'st', 'st2', 3)
  // ash door
  for (let r = 33; r <= 36; r++) for (let c = 141; c <= 149; c++) g[r][c] = null
  puts(g, 142, 36, '∴░∴▒∴░∴', 'c1')
}

function coalTop(c: number): number {
  for (let k = 0; k < coalHalf.length; k++) if (Math.abs(c - CX) <= coalHalf[k]) return COAL0 + k
  return 30
}

// flames: tongues of stacked ^ ʌ ⌃ over the coal bed; color by height
function buildFlames(seed: number): Grid {
  const g = newGrid()
  let x = 132 + Math.floor(hash(seed, 1, 5) * 3)
  while (x <= 158) {
    const center = Math.max(0, 1 - Math.abs(x - CX) / 15)
    const h = Math.max(2, Math.round(2 + center * center * 8 + hash(x, seed, 6) * 2.5))
    const b = coalTop(x) - 1
    for (let k = 0; k < h; k++) {
      const r = b - k
      if (r < 17) break
      const t = k / h
      const lean = Math.round(Math.sin(k * 0.9 + seed * 1.7 + x * 0.6) * 0.8)
      const ro = t > 0.62 ? 'f1' : t > 0.3 ? 'f2' : 'f3'
      const mid = t > 0.7 ? '^' : t > 0.35 ? 'ʌ' : '⌃'
      g[r][x + lean] = { ch: mid, ro }
      if (t < 0.3 && h > 3) {
        g[r][x + lean - 1] = { ch: 'ʌ', ro }
        g[r][x + lean + 1] = { ch: '^', ro }
      }
    }
    x += 3 + Math.floor(hash(x, seed, 7) * 2)
  }
  return g
}

// ------------------------------------------------------------------ anvil
function buildAnvil(g: Grid, hot: Grid) {
  const A = [
    '▂▃▄▅▆▇▇██████████████████',
    '   ▝▀▀▀████████████████▀▘',
    '         ▜███████████▛',
    '          ▐█████████▌',
    '          ▐█████████▌',
    '         ▟███████████▙',
    '       ▄███████████████▄',
  ]
  A.forEach((s, i) => puts(g, 121, 41 + i, s, i === 0 ? 'ah' : 'an'))
  for (let r = 48; r <= 49; r++) {
    let s = '▐'
    for (let i = 0; i < 18; i++) s += hash(i, r, 9) < 0.3 ? '▒' : '▓'
    puts(g, 124, r, s + '▌', 'wd')
  }
  // the bar, and the tongs holding it
  for (let c = 127; c <= 138; c++) {
    hot[40][c] = { ch: '▄', ro: 'ir' }
    occ[40][c] = true
  }
  puts(g, 139, 40, '╺━━━━━╮', 'fe')
  puts(g, 145, 41, '╲', 'fe')
  puts(g, 146, 42, '╲', 'fe')
  puts(g, 147, 43, '╲', 'fe')
}

// leaning bar stock and a coal bucket, right of the anvil
function buildCorner(g: Grid) {
  for (const base of [150, 152, 155])
    for (let r = 38; r <= 49; r++) put(g, base + (49 - r), r, '╱', 'fe')
  puts(g, 156, 45, '▂▄▆▇▆▄▂', 'c1')
  puts(g, 155, 46, '▗▄▄▄▄▄▄▄▖', 'fe')
  puts(g, 155, 47, '▐▓▓▓▓▓▓▓▌', 'fe')
  puts(g, 155, 48, '▐▓▓▓▓▓▓▓▌', 'fe')
  puts(g, 155, 49, ' ▀▀▀▀▀▀▀ ', 'fe')
}

// ------------------------------------------------------------------ rack
const TONGS = ['╭╨╮', '┃ ┃', '┃ ┃', '┃ ┃', '┃ ┃', '┃ ┃', '┃ ┃', '┃ ┃', '╲ ╱', ' ╳ ', '╱ ╲', '▌ ▐']
const TONGS_S = ['╭╨╮', '┃ ┃', '┃ ┃', '┃ ┃', '┃ ┃', '╲ ╱', ' ╳ ', '▌ ▐']
function hang(g: Grid, c: number, lines: string[], ro = 'fe') {
  lines.forEach((s, i) => puts(g, c - Math.floor([...s].length / 2), 11 + i, s, ro))
}
function hammer(g: Grid, c: number, head: string, len: number) {
  puts(g, c - Math.floor([...head].length / 2), 9, head, 'fe')
  for (let i = 0; i < len; i++) put(g, c, 11 + i, i === len - 1 ? '╹' : '┃', 'wd')
}
function punch(g: Grid, c: number, n: number) {
  put(g, c, 11, '╿', 'fe')
  for (let i = 1; i < n; i++) put(g, c, 11 + i, '┃', 'fe')
  put(g, c, 11 + n, '▼', 'fe')
}
function buildRack(g: Grid) {
  const pegs: Record<number, string> = {}
  hang(g, 7, TONGS_S)
  hammer(g, 12, '▟██▙', 8); pegs[12] = '╪'
  hang(g, 17, TONGS)
  punch(g, 21, 5)
  hammer(g, 25, '▄█▀', 6); pegs[25] = '╪'
  hang(g, 30, TONGS)
  hammer(g, 35, '▐███▙', 9); pegs[35] = '╪'
  hang(g, 39, TONGS_S)
  punch(g, 43, 6)
  for (const c of [7, 17, 21, 30, 39, 43]) pegs[c] = '╤'
  for (let c = 3; c <= 45; c++) put(g, c, 10, pegs[c] === '╪' ? '┃' : '▀', 'wd')
}

// ------------------------------------------------------------------ barrel
function buildBarrel(g: Grid) {
  const m = { '≈': 'wt', '▒': 'wd', '┃': 'wd' }
  puts(g, 31, 40, '╭───────────╮', 'fe')
  puts(g, 31, 41, '│≈≈≈≈≈≈≈≈≈≈≈│', 'fe', m)
  puts(g, 30, 42, '╞═════════════╡', 'fe')
  for (const r of [43, 44, 46, 47]) puts(g, 30, r, '▐▒▒┃▒▒┃▒▒┃▒▒┃▒▌', 'fe', m)
  puts(g, 30, 45, '╞═════════════╡', 'fe')
  puts(g, 31, 48, '╘═══════════╛', 'fe')
  puts(g, 31, 49, '▝▀▀▀▀▀▀▀▀▀▀▀▘', 'fe')
}

// ------------------------------------------------------------------ wall
// A double-size grid of ashlar courses: a bed joint row, then a face row
// with head joints. Cells over anything in the scene stay empty.
const WCW = CW * 2
const WLH = LH * 2
const WCOLS = Math.ceil(W / WCW)
const WROWS = 25 // to y 850; the floor takes the rest
function buildWall(): string {
  const g = newGrid(WROWS, WCOLS)
  const joints = (k: number) => {
    const s = new Set<number>()
    let c = Math.floor(hash(k, 1, 21) * 6)
    while (c < WCOLS) {
      s.add(c)
      c += 5 + Math.floor(hash(c, k, 22) * 5)
    }
    return s
  }
  const blocked = (wc: number, wr: number) => {
    for (let r = wr * 2; r <= wr * 2 + 1; r++)
      for (let c = wc * 2 - 1; c <= wc * 2 + 2; c++) if (r < ROWS && c >= 0 && c < COLS && occ[r][c]) return true
    return false
  }
  for (let wr = 0; wr < WROWS; wr++) {
    const k = Math.floor(wr / 2)
    const jk = joints(k)
    const jp = joints(k - 1)
    for (let wc = 0; wc < WCOLS; wc++) {
      if (blocked(wc, wr)) continue
      let ch = ''
      if (wr % 2 === 0) {
        const a = jp.has(wc)
        const b = jk.has(wc)
        ch = a && b ? '┼' : a ? '┴' : b ? '┬' : '─'
      } else if (jk.has(wc)) ch = '│'
      else if (hash(wc, wr, 23) < 0.05) ch = pick('·˙.', hash(wc, wr, 24))
      if (ch) g[wr][wc] = { ch, ro: 'wa' }
    }
  }
  return layered('.wl', g, () => '', WCW, WLH)
}

function buildFloor(): string {
  const g = newGrid()
  for (let c = 0; c < COLS; c++) {
    put(g, c, 50, '▔', 'wf')
    const side = c < 83 ? -1 : 1
    const u = Math.abs(c - 83)
    if (u % 14 === 7) put(g, c, 51, side < 0 ? '╱' : '╲', 'wf')
    if (u % 14 === 8 + 1 && u > 3) put(g, c, 52, side < 0 ? '╱' : '╲', 'wf')
    if (hash(c, 51, 31) < 0.04) put(g, c, 51 + (c % 2), '·', 'wf')
  }
  return layered('.fl', g)
}

// ------------------------------------------------------------------ motion
// sparks: two bursts from the bar, each spark its own vector
function buildSparks(): string {
  const ox = 133 * CW
  const oy = 40 * LH + 6
  const out: string[] = []
  const groups = [
    { sel: 'sa', n: 26, T: 4.6, d0: 0.5, seed: 41 },
    { sel: 'sb', n: 9, T: 6.9, d0: 3.1, seed: 43 },
  ]
  for (const gp of groups) {
    const kids: string[] = []
    for (let i = 0; i < gp.n; i++) {
      const h1 = hash(i, gp.seed, 1)
      const h2 = hash(i, gp.seed, 2)
      const h3 = hash(i, gp.seed, 3)
      const ang = (-160 + h1 * 140) * (Math.PI / 180)
      const dist = 70 + h2 * 190
      const dx = Math.max(-125, Math.cos(ang) * dist)
      const dy = Math.sin(ang) * dist
      kids.push(`<text>${pick("··˙'*·.", h3)}</text>`)
      const fs = 13 + Math.floor(h3 * 9)
      add(
        `.${gp.sel}>:nth-child(${i + 1}){--dx:${f1(dx)}px;--dy:${f1(dy)}px;font-size:${fs}px;` +
          `animation-delay:${f1(-(gp.d0 + hash(i, gp.seed, 4) * 0.3))}s}`,
      )
    }
    add(`.${gp.sel}{transform:translate(${f1(ox)}px,${f1(oy)}px)}.${gp.sel}>text{animation:sk ${gp.T}s cubic-bezier(.2,.7,.4,1) infinite}`)
    out.push(`<g class="${gp.sel}">${kids.join('')}</g>`)
  }
  // frozen burst for reduced motion
  add(`.sa>text{translate:calc(var(--dx)*.6) calc(var(--dy)*.85)}.sb>text{opacity:0}`)
  return out.join('')
}

// smoke: puffs leave the chimney, rise, then drift left along the top band
function buildSmoke(): string {
  const S = ['░▒░', '░░▒░', '▒░', '░▒▒░', '░▒░░', '▒░░', '░▒░', '░░▒', '▒▒░', '░▒░░', '░▒', '░░▒░']
  const T = 16
  const kids: string[] = []
  S.forEach((s, i) => {
    kids.push(`<text>${s}</text>`)
    const dx = -300 - hash(i, 7, 1) * 420
    const dy = -30 - hash(i, 7, 2) * 16
    add(`.sm>:nth-child(${i + 1}){--dx:${f1(dx)}px;--dy:${f1(dy)}px;font-size:${22 + (i % 4) * 4}px;animation-delay:-${f1((i * T) / S.length + 0.4)}s}`)
  })
  add(`.sm{transform:translate(${f1(144 * CW)}px,${f1(4 * LH - 2)}px);fill:var(--sm);filter:blur(3px)}.sm>text{animation:sm ${T}s linear infinite}`)
  // reduced motion: a frozen plume
  add(`.sm>text{translate:calc(var(--dx)*.4) var(--dy);opacity:.6}`)
  // steam over the quench barrel
  const st = ['░', '░▒', '░']
  const sk = st.map((s) => `<text>${s}</text>`)
  st.forEach((_, i) => add(`.st>:nth-child(${i + 1}){--dx:${f1(-12 + i * 12)}px;animation-delay:-${f1(i * 1.9)}s}`))
  add(`.st{transform:translate(${f1(35 * CW)}px,${f1(40 * LH - 4)}px);fill:var(--sm);font-size:20px;filter:blur(2.5px)}.st>text{animation:stm 5.7s ease-out infinite;opacity:.5}`)
  return `<g class="sm">${kids.join('')}</g><g class="st">${sk.join('')}</g>`
}

// ------------------------------------------------------------------ build
export function forgeSvg(): string {
  css.length = 0
  occ = Array.from({ length: ROWS }, () => Array(COLS).fill(false))
  const g = newGrid()
  const coal = newGrid()
  const hot = newGrid()
  buildHearth(g, coal)
  buildAnvil(g, hot)
  buildCorner(g)
  buildRack(g)
  buildBarrel(g)
  const floor = buildFloor()
  const wall = buildWall()
  const scene = layered('.bd', g, (ro) => (ro === 'an' || ro === 'ah' ? `stroke:var(--${ro});stroke-width:.9px` : ''))
  const coals = layered('.co', coal, (ro, r) =>
    ro === 'c3' ? `animation:cb ${f1(2.6 + (r % 3) * 0.7)}s ease-in-out ${f1(-r * 0.9)}s infinite alternate` :
    ro === 'c2' ? `animation:cb ${f1(3.8 + (r % 2) * 0.9)}s ease-in-out ${f1(-r * 1.3)}s infinite alternate` : '',
  )
  const fa = layered('.fa', buildFlames(1), (_, r) => `animation:fa ${f1(0.7 + (r % 4) * 0.13)}s ease-in-out ${f1(-r * 0.29)}s infinite alternate`)
  const fb = layered('.fb', buildFlames(7), (_, r) => `animation:fb ${f1(0.9 + (r % 3) * 0.17)}s ease-in-out ${f1(-r * 0.37)}s infinite alternate`)
  const bar = layered('.ir', hot)
  const smoke = buildSmoke()
  const sparks = buildSparks()

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `.co{filter:drop-shadow(0 0 1.5px var(--gl))}.fa,.fb{filter:drop-shadow(0 0 2px var(--gl))}` +
    `.ir{filter:drop-shadow(0 0 2px var(--ir)) drop-shadow(0 0 6px var(--gl))}` +
    `.sa,.sb{fill:var(--sp);filter:drop-shadow(0 0 2px var(--gl))}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}.wl,.fl{mask:url(#forge-m)}` +
    `.co{filter:drop-shadow(0 0 3px var(--gl)) drop-shadow(0 0 10px var(--gl))}.fa,.fb{filter:drop-shadow(0 0 5px var(--gl))}` +
    `.ir{filter:drop-shadow(0 0 3px var(--ir)) drop-shadow(0 0 14px var(--gl))}.sa,.sb{filter:drop-shadow(0 0 3px var(--gl))}}` +
    `text{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:${FS}px;white-space:pre}` +
    `.wl>text{font-size:${FS * 2}px}` +
    `.bg{fill:var(--bg)}.so{fill:var(--so)}.gw{fill:url(#forge-g);animation:gw 4.4s ease-in-out infinite alternate}` +
    `#forge-g>:nth-child(1){stop-color:var(--g0)}#forge-g>:nth-child(2){stop-color:var(--g0);stop-opacity:.45}#forge-g>:nth-child(3){stop-color:var(--g0);stop-opacity:0}` +
    `#forge-l>:nth-child(1){stop-color:#fff}#forge-l>:nth-child(2){stop-color:#8c8c8c}#forge-l>:nth-child(3){stop-color:#4a4a4a}` +
    `#forge-m>rect{fill:url(#forge-l)}` +
    `.ir>text{animation:ir 3.4s ease-in-out infinite alternate}` +
    `@keyframes gw{from{opacity:.72}to{opacity:1}}` +
    `@keyframes cb{from{opacity:.55}to{opacity:1}}` +
    `@keyframes ir{from{opacity:.8}to{opacity:1}}` +
    `@keyframes fa{from{opacity:1;translate:0 0}to{opacity:.3;translate:1.5px -2px}}` +
    `@keyframes fb{from{opacity:.25;translate:-1px 1px}to{opacity:.95;translate:.5px -1.5px}}` +
    `@keyframes sk{0%{translate:0 0;opacity:0}2%{opacity:1}18%{translate:calc(var(--dx)*.75) var(--dy);opacity:1}` +
    `36%{translate:var(--dx) calc(var(--dy)*.5 + 30px);opacity:0}100%{translate:var(--dx) calc(var(--dy)*.5 + 30px);opacity:0}}` +
    `@keyframes sm{0%{translate:0 0;opacity:0;scale:.5}10%{opacity:.9}28%{translate:calc(var(--dx)*.1) var(--dy);scale:1}` +
    `100%{translate:var(--dx) calc(var(--dy)*.7);opacity:0;scale:1.7}}` +
    `@keyframes stm{0%{translate:0 0;opacity:0}20%{opacity:.6}100%{translate:var(--dx) -70px;opacity:0}}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
  const defs =
    `<defs><radialGradient id="forge-g" gradientUnits="userSpaceOnUse" cx="1430" cy="420" r="820"><stop offset="0"/><stop offset=".4"/><stop offset="1"/></radialGradient>` +
    `<radialGradient id="forge-l" gradientUnits="userSpaceOnUse" cx="1430" cy="420" r="1250"><stop offset="0"/><stop offset=".45"/><stop offset="1"/></radialGradient>` +
    `<mask id="forge-m"><rect width="${W}" height="${H}"/></mask></defs>`
  const body = [
    defs,
    `<rect class="bg" width="${W}" height="${H}"/>`,
    wall,
    floor,
    `<rect class="gw" width="${W}" height="${H}"/>`,
    `<rect class="so" x="${f1(129 * CW)}" y="${17 * LH}" width="${f1(32 * CW)}" height="${13 * LH}"/>`,
    `<rect class="so" x="${f1(141.5 * CW)}" y="${f1(33.4 * LH)}" width="${f1(8 * CW)}" height="${f1(3.6 * LH)}"/>`,
    smoke,
    scene,
    coals,
    fb,
    fa,
    bar,
    sparks,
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
