// @ts-nocheck
// underworld.ts - "Underworld": a hidden city carved into the walls of a vast
// cavern, as one CSS-animated glyph SVG. Dependency-free and deterministic:
// underworldSvg() returns the same string on every call.
//
// Composition (1600x900, a 158 x 54 grid of 17px monospace cells):
//  - top band: the cavern roof with stalactites and hanging roots, a hung
//    mine-cart rail that tunnels through the roof shoulders, and a small
//    artificial sun caged on chains, with a rope bridge sagging below it
//  - both side walls: six stepped terraces of carved houses (arched doors,
//    windows, lamps), switchback stairs and a columned hall on the right
//  - lower margins: giant mushrooms; the bottom edge: a lava river, bright at
//    the sides and faint behind the chat column
// Light: the inner sun at full noon, warm sandstone, green-gold mushrooms.
// Dark: the sun banked to a red ember, the city lamp-lit, mushrooms
// bioluminescent, the lava glowing.
// Motion: carts roll along the rail, lamps flicker, spores drift up, the lava
// pulses, the sun slowly breathes.
//
// Speed: only transform and opacity move, and nothing that moves carries a
// filter or sits inside one, so the browser slides finished layers instead of
// redrawing the picture. Lamps, spores and the sun move in a wrapper around a
// still glow; the lava pulse is a bright copy fading over the still rows; the
// sun's halo is a small and a large still copy fading into each other.
//
// Host budget (same as forest.ts): every glyph row is one attribute-less
// <text> per color role, placed and colored by `parent>:nth-child(i)` rules;
// glows are CSS drop-shadow; no ( ) [ ] { } after </style>.

const W = 1600
const H = 900
const FS = 17
const CW = FS * 0.602 // Menlo advance
const LH = 17 // the block glyph is 1.02em tall, so rows overlap a hair
const BL = FS * 0.77 // block top sits .77em above the baseline
const COLS = Math.ceil(W / CW) + 1
const ROWS = Math.ceil(H / LH) + 1

// terraces: level i has facade rows s..s+5 and its floor ledge on s+6
const LV0 = 5
const LVH = 7
const LEVELS = 6
const EL = (i: number) => 46 - 2 * i // left wall: last rock column
const ER = (i: number) => 109 + 2 * i // right wall: first rock column
const SUN_X = 800
const SUN_Y = 160
const SUN_R = 46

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
const pick = (arr: string, h: number) => {
  const a = [...arr]
  return a[Math.floor(h * a.length) % a.length]
}
const cx = (c: number) => (c + 0.5) * CW // cell center x
const cy = (r: number) => (r + 0.5) * LH // cell center y

// ------------------------------------------------------------------ palette
// ai1..ai3 air, rk rock, st carved lines, dr doors and windows, lp lamps,
// rt roots, rl rail, rp rope, mc/mk/mg mushroom cap/shade/spots, ms stem,
// lv/lw lava bright/faint, sp spores, sn/sr/sy sun core/rim/rays, ch chain,
// ct cart, or ore. g* are glow filters.
const LIGHT: Record<string, string> = {
  ai1: '#fcf4e2', ai2: '#f4e8d0', ai3: '#ecdcbf',
  rk: '#cfb185', rk2: '#b48f60', tn: '#4a3220', st: '#946b42', dr: '#6b4529', lp: '#e08a22',
  rt: '#7d7140', rl: '#6a5a4a', rp: '#9b7448',
  mc: '#b3a531', mk: '#8b9029', mg: '#f2df74', ms: '#d6c08e',
  lv: '#e0782a', lw: '#ebc9a0', lv2: '#f0a040', sp: '#b8a43a',
  sn: '#fff7cc', sm: '#ffd24c', sr: '#f7a233', sy: '#eea23a', ch: '#7a6550', ct: '#8c4a28', or: '#d99a36',
  sg1: 'rgba(255,214,110,.75)', sg2: 'rgba(255,226,150,.28)', sg3: 'rgba(255,236,190,0)',
  lg1: 'rgba(240,150,60,.18)', lg2: 'rgba(240,170,90,0)',
  gdr: 'none', glp: 'drop-shadow(0 0 3px rgba(255,170,60,.6))', gmc: 'none', glv: 'drop-shadow(0 0 3px rgba(240,120,40,.35))',
  gsn: 'drop-shadow(0 0 6px #ffe08a) drop-shadow(0 0 18px rgba(255,200,90,.8))', gsp: 'none',
}
const DARK: Record<string, string> = {
  ai1: '#150f17', ai2: '#0e0b11', ai3: '#140b0d',
  rk: '#2e2533', rk2: '#221b26', tn: '#060508', st: '#5e4a59', dr: '#f0a548', lp: '#ffd27a',
  rt: '#3d302b', rl: '#4f414b', rp: '#5f4a38',
  mc: '#29c4ad', mk: '#2479a3', mg: '#bdfcef', ms: '#1d4d58',
  lv: '#ff7a1c', lw: '#5c2a17', lv2: '#ffb347', sp: '#7cf4dd',
  sn: '#ff9a62', sm: '#e8512b', sr: '#a92a18', sy: '#6e2416', ch: '#4f403d', ct: '#7a4a33', or: '#ff9a3a',
  sg1: 'rgba(255,70,30,.42)', sg2: 'rgba(200,40,20,.14)', sg3: 'rgba(120,20,10,0)',
  lg1: 'rgba(255,100,30,.22)', lg2: 'rgba(255,90,20,0)',
  gdr: 'drop-shadow(0 0 3px rgba(255,160,60,.75))', glp: 'drop-shadow(0 0 3px #ffb347) drop-shadow(0 0 9px rgba(255,170,70,.6))',
  gmc: 'drop-shadow(0 0 5px rgba(60,240,210,.45))', glv: 'drop-shadow(0 0 4px #ff6a1a) drop-shadow(0 0 12px rgba(255,100,30,.6))',
  gsn: 'drop-shadow(0 0 5px #ff4a20) drop-shadow(0 0 16px rgba(255,60,20,.6))', gsp: 'drop-shadow(0 0 3px #5ff0d8)',
}

// ------------------------------------------------------------------ grid
const css: string[] = []
const add = (s: string) => css.push(s)
type Cell = { ch: string; ro: string }
type Grid = (Cell | null)[][]
const newGrid = (): Grid => Array.from({ length: ROWS }, () => Array(COLS).fill(null))
const put = (g: Grid, c: number, r: number, ch: string, ro: string) => {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return
  g[r][c] = ch === ' ' ? null : { ch, ro }
}
const str = (g: Grid, c: number, r: number, s: string, ro: string) => {
  ;[...s].forEach((ch, i) => {
    if (ch !== '\u0000') put(g, c + i, r, ch, ro)
  })
}

// fill cells by a shape test sampled at the four quadrant centers of each
// cell, so curves come out in quadrant blocks instead of whole cells.
// role(c, r, mask) picks the color role, or '' to skip the cell.
const QUAD = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'
function blob(g: Grid, r0: number, r1: number, c0: number, c1: number, inside: (x: number, y: number) => boolean, role: (c: number, r: number, m: number) => string) {
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      let m = 0
      if (inside((c + 0.25) * CW, (r + 0.25) * LH)) m |= 1
      if (inside((c + 0.75) * CW, (r + 0.25) * LH)) m |= 2
      if (inside((c + 0.25) * CW, (r + 0.75) * LH)) m |= 4
      if (inside((c + 0.75) * CW, (r + 0.75) * LH)) m |= 8
      if (!m) continue
      const ro = role(c, r, m)
      if (ro) put(g, c, r, QUAD[m], ro)
    }
  }
}

// one <text> per (row, role). `move` puts the row in a wrapper that carries the
// motion, so a glow stays on the still text inside; `over` stacks a second copy
// of the row on top, for a color that comes and goes
type Extra = { ro?: string; still?: string; move?: string; over?: string }
function layered(sel: string, g: Grid, extra: (ro: string, r: number) => Extra = () => ({})): string {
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
      const ex = extra(ro, r)
      const text = `<text>${esc(s)}</text>`
      const pos = `transform:translate(${f1(a * CW)}px,${f1(r * LH + BL)}px)`
      kids.push(ex.move ? `<g>${text}</g>` : text)
      const at = `${sel}>:nth-child(${kids.length})`
      if (ex.move) add(`${at}{${ex.move}}`)
      add(`${at}${ex.move ? '>text' : ''}{${pos};fill:var(--${ex.ro ?? ro})${ex.still ? ';' + ex.still : ''}}`)
      if (ex.over) {
        kids.push(text)
        add(`${sel}>:nth-child(${kids.length}){${pos};${ex.over}}`)
      }
    }
  }
  return `<g class="${sel.slice(1)}">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ roof
// roof bottom row (exclusive) per column: thin over the middle, deep at the walls
function rb(c: number): number {
  const ax = Math.abs(cx(c) - SUN_X)
  if (ax < 250) return 2
  return Math.min(5, 2 + Math.round((ax - 250) / 22))
}
const RAIL_ROW = 3
let RAIL_A = 0
let RAIL_B = 0

function drawRoof(g: Grid) {
  for (let c = 0; c < COLS; c++) {
    const b = rb(c)
    for (let r = 0; r < b; r++) {
      const h = hash(c, r, 11)
      if (r === b - 1) put(g, c, r, h < 0.7 ? '▀' : '█', 'rk')
      else if (r < b - 2 || r === 0) put(g, c, r, h < 0.75 ? '█' : '▓', 'rk2')
      else put(g, c, r, h < 0.45 ? '▒' : h < 0.9 ? '▓' : '░', 'rk')
    }
  }
  // stalactites, wide ones in the margins, slim ones over the middle
  for (let c = 1; c < COLS - 2; c++) {
    const ax = Math.abs(cx(c) - SUN_X)
    const h = hash(c, 0, 21)
    const b = rb(c)
    if (ax < 70) continue
    const p = ax > 280 ? 0.12 : 0.16
    if (h > p) continue
    if (ax > 250 && ax < 330) continue // keep the rail tunnels clear
    const big = ax > 330 && hash(c, 1, 21) < 0.6
    const len = b <= 2 ? 1 : 1 + Math.floor(hash(c, 2, 21) * 2)
    if (big) {
      str(g, c - 1, b, '▜█▛', 'rk')
      for (let k = 1; k < len; k++) put(g, c, b + k, '█', 'rk')
      put(g, c, b + len, '▼', 'rk')
    } else {
      for (let k = 0; k < len - 1; k++) put(g, c, b + k, '█', 'rk')
      put(g, c, b + len - 1, '▼', 'rk')
    }
  }
}

// ------------------------------------------------------------------ roots
function drawRoots(g: Grid) {
  for (let c = 0; c < COLS; c++) {
    const ax = Math.abs(cx(c) - SUN_X)
    const h = hash(c, 3, 31)
    const inWall = c <= EL(0) || c >= ER(0)
    const edge = !inWall && ax > 215
    const p = inWall ? 0.16 : edge ? 0.42 : ax < 85 ? 0 : 0.1
    if (h > p) continue
    let len: number
    if (inWall) len = 2 + Math.floor(hash(c, 4, 31) * 4)
    else if (edge) len = 4 + Math.floor(hash(c, 4, 31) * 11)
    else len = 1 + Math.floor(hash(c, 4, 31) * 2)
    let col = c
    const top = rb(c)
    for (let k = 0; k < len; k++) {
      const r = top + k
      if (r === RAIL_ROW && col >= RAIL_A && col <= RAIL_B) continue
      if (k === len - 1) {
        put(g, col, r, pick('╵╵·', hash(c, r, 33)), 'rt')
        break
      }
      const w = hash(col, r, 34)
      if (k > 1 && w < 0.12 && col + 1 < COLS) {
        put(g, col, r, '╰', 'rt')
        put(g, col + 1, r, '╮', 'rt')
        col++
        continue
      }
      put(g, col, r, pick('│││╎┆╽', hash(col, r, 35)), 'rt')
    }
  }
}

// ------------------------------------------------------------------ walls
// rock texture for one wall cell
function rockAt(g: Grid, c: number, r: number) {
  const h = hash(c, r, 41)
  put(g, c, r, h < 0.62 ? '░' : h < 0.72 ? '▒' : h < 0.8 ? '·' : ' ', 'rk')
}

// one carved house: x0 left col, w width, t top row, base row (standing on base+1)
function house(g: Grid, x0: number, w: number, t: number, base: number, seed: number) {
  for (let r = t; r <= base; r++) for (let c = x0; c < x0 + w; c++) put(g, c, r, ' ', 'rk')
  const dome = hash(seed, 1, 51) < 0.55
  str(g, x0, t, (dome ? '╭' : '┌') + '─'.repeat(w - 2) + (dome ? '╮' : '┐'), 'st')
  if (dome && w >= 7 && t > 0 && hash(seed, 2, 51) < 0.6) {
    put(g, x0 + Math.floor(w / 2), t - 1, '∩', 'st')
  }
  for (let r = t + 1; r <= base; r++) {
    put(g, x0, r, '│', 'st')
    put(g, x0 + w - 1, r, '│', 'st')
  }
  const dc = x0 + Math.floor(w / 2) - (w % 2 ? 0 : hash(seed, 3, 51) < 0.5 ? 1 : 0)
  if (w >= 7) {
    str(g, dc - 1, base - 2, '╭', 'st')
    str(g, dc + 1, base - 2, '╮', 'st')
    put(g, dc, base - 2, '▄', 'dr')
    for (let r = base - 1; r <= base; r++) {
      put(g, dc - 1, r, '│', 'st')
      put(g, dc, r, '█', 'dr')
      put(g, dc + 1, r, '│', 'st')
    }
    // a lamp beside the door
    if (hash(seed, 4, 51) < 0.7) put(g, hash(seed, 5, 51) < 0.5 ? dc - 2 : dc + 2, base - 2, '•', 'lp')
  } else {
    put(g, dc, base - 1, '▄', 'dr')
    put(g, dc, base, '█', 'dr')
  }
  // windows
  const wr = base - 3
  if (wr > t) {
    for (let c = x0 + 1; c < x0 + w - 1; c++) {
      if (Math.abs(c - dc) < 2) continue
      if ((c - x0) % 2 === 1 && hash(c, wr, seed) < 0.75) put(g, c, wr, '▪', 'dr')
    }
  }
  if (base - t >= 5 && w >= 8) {
    for (let c = x0 + 2; c < x0 + w - 2; c += 3) if (hash(c, t + 1, seed) < 0.6) put(g, c, t + 1, '▪', 'dr')
  }
}

// a switchback stair across one level, bottom row y0 = ledge row, 7 rows up
function stair(g: Grid, a: number, y0: number, up: 'R' | 'L') {
  for (let k = 0; k < LVH; k++) {
    const r = y0 - k
    if (up === 'R') {
      const x = a + 2 * k
      for (let c = x - 1; c <= x + 3; c++) put(g, c, r, ' ', 'rk')
      str(g, x, r, '┌─┘', 'st')
    } else {
      const x = a - 2 * k
      for (let c = x - 3; c <= x + 1; c++) put(g, c, r, ' ', 'rk')
      str(g, x - 2, r, '└─┐', 'st')
    }
  }
}

// a run of houses filling cols lo..hi (inclusive) on one level
function fillHouses(g: Grid, lo: number, hi: number, s: number, side: number, lv: number) {
  let x = side < 0 ? hi : lo
  let n = 0
  while (true) {
    const seed = lv * 97 + n * 13 + (side < 0 ? 0 : 500)
    const w = 6 + Math.floor(hash(seed, 7, 61) * 6)
    const tall = hash(seed, 8, 61)
    const t = s + (tall < 0.4 ? 0 : tall < 0.8 ? 1 : 2)
    const x0 = side < 0 ? x - w + 1 : x
    if (x0 < lo || x0 + w - 1 > hi) break
    house(g, x0, w, t, s + 5, seed)
    const gap = 1 + Math.floor(hash(seed, 9, 61) * 3)
    x = side < 0 ? x0 - gap - 1 : x0 + w + gap
    n++
  }
}

function drawWalls(g: Grid) {
  for (let i = 0; i < LEVELS; i++) {
    const s = LV0 + LVH * i
    const el = EL(i)
    const er = ER(i)
    // rock everywhere in the wall
    for (let r = s; r < s + LVH; r++) {
      for (let c = 0; c <= el; c++) rockAt(g, c, r)
      for (let c = er; c < COLS; c++) rockAt(g, c, r)
    }
    // cliff faces at the chasm edge
    for (let r = s; r < s + LVH - 1; r++) {
      put(g, el, r, hash(el, r, 71) < 0.5 ? '▓' : '▒', 'rk')
      put(g, el - 1, r, hash(el, r, 72) < 0.5 ? '▒' : '░', 'rk')
      put(g, er, r, hash(er, r, 71) < 0.5 ? '▓' : '▒', 'rk')
      put(g, er + 1, r, hash(er, r, 72) < 0.5 ? '▒' : '░', 'rk')
    }
    // the floor ledge, jutting out one column, with a lamp post at its lip
    const lr = s + LVH - 1
    for (let c = 0; c <= el + 1; c++) put(g, c, lr, '▀', 'st')
    for (let c = er - 1; c < COLS; c++) put(g, c, lr, '▀', 'st')
    put(g, el + 1, lr, '▘', 'st')
    put(g, er - 1, lr, '▝', 'st')
    // stairs zigzag near the edge, houses fill the rest
    const stL = i % 2 ? 'R' : 'L'
    const stR = i % 2 ? 'L' : 'R'
    const aL = i % 2 ? el - 17 : el - 3
    const aR = i % 2 ? er + 17 : er + 3
    if (i > 0) {
      stair(g, aL, lr, stL)
      stair(g, aR, lr, stR)
    }
    const lL = i > 0 ? el - 20 : el - 4
    fillHouses(g, 0, lL, s, -1, i)
    const lR = i > 0 ? er + 20 : er + 4
    if (i === 1 || i === 2) {
      fillHouses(g, lR, 135, s, 1, i)
    } else fillHouses(g, lR, COLS - 1, s, 1, i)
    // street lamps on the ledge lips
    for (const [c, ok] of [[el - 1, true], [er + 1, true]] as const) {
      if (!ok) continue
      put(g, c, lr - 1, '╽', 'st')
      put(g, c, lr - 2, '●', 'lp')
    }
  }
  hall(g)
  // the canyon floor under the walls
  for (let r = LV0 + LVH * LEVELS; r < ROWS; r++) {
    for (let c = 0; c <= EL(LEVELS - 1) + 2; c++) rockAt(g, c, r)
    for (let c = ER(LEVELS - 1) - 2; c < COLS; c++) rockAt(g, c, r)
  }
}

// a columned hall spanning levels 1 and 2 on the right wall
function hall(g: Grid) {
  const x0 = 137
  const top = LV0 + LVH // 12
  const base = LV0 + LVH * 3 - 2 // standing on the level-2 ledge
  const w = 21
  for (let r = top; r <= base; r++) for (let c = x0; c < x0 + w; c++) put(g, c, r, ' ', 'rk')
  str(g, x0, top, '        ▄▄▄▄▄        ', 'st')
  str(g, x0, top + 1, '    ▄▄▀▀     ▀▀▄▄    ', 'st')
  put(g, x0 + 10, top + 1, '◉', 'lp')
  str(g, x0, top + 2, '▄▄▀▀             ▀▀▄▄', 'st')
  str(g, x0, top + 3, '▀'.repeat(w), 'st')
  for (let r = top + 4; r < base; r++) {
    for (const k of [1, 4, 7, 13, 16, 19]) put(g, x0 + k, r, '║', 'st')
  }
  for (const k of [2, 5, 14, 17]) {
    put(g, x0 + k, top + 5, '▪', 'dr')
    put(g, x0 + k + 1, top + 5, '▪', 'dr')
  }
  for (const k of [2, 5, 14, 17]) put(g, x0 + k + (k % 2), top + 8, '•', 'lp')
  // the great door
  str(g, x0 + 8, base - 5, '╭───╮', 'st')
  for (let r = base - 4; r <= base; r++) {
    put(g, x0 + 8, r, '│', 'st')
    put(g, x0 + 12, r, '│', 'st')
    str(g, x0 + 9, r, '███', 'dr')
  }
  str(g, x0, base + 1, '▀'.repeat(w), 'st')
}

// ------------------------------------------------------------------ rail
function drawRail(g: Grid) {
  RAIL_A = 0
  for (let c = 0; c < COLS; c++) {
    if (rb(c) <= RAIL_ROW && !RAIL_A) RAIL_A = c
    if (rb(c) <= RAIL_ROW) RAIL_B = c
  }
  for (let c = RAIL_A - 1; c <= RAIL_B + 1; c++) put(g, c, RAIL_ROW, '━', 'rl')
  // hanger rods up to the roof
  for (let c = RAIL_A + 3; c < RAIL_B; c += 9) {
    for (let r = rb(c); r < RAIL_ROW; r++) put(g, c, r, '┃', 'rl')
  }
  // tunnel mouths in the roof shoulders
  for (const [a, dir] of [[RAIL_A - 1, -1], [RAIL_B + 1, 1]] as const) {
    const lo = dir < 0 ? a - 3 : a - 1
    str(g, lo, RAIL_ROW - 2, '╭───╮', 'st')
    for (let r = RAIL_ROW - 1; r <= RAIL_ROW + 1; r++) {
      str(g, lo + 1, r, '███', 'tn')
      put(g, dir < 0 ? lo : lo + 4, r, '│', 'st')
      if (r !== RAIL_ROW) put(g, dir < 0 ? lo + 4 : lo, r, '│', 'st')
    }
    put(g, dir < 0 ? lo + 5 : lo - 1, RAIL_ROW - 1, '•', 'lp')
  }
}

// ------------------------------------------------------------------ bridge
// rope bridge between the top ledges: a sagging deck of rotated segments
// ('┴' gives the hanger stubs) and a handrail riding just above it
function bridge(): string {
  const xa = (EL(0) + 2) * CW
  const xb = (ER(0) - 1) * CW
  const ya = (LV0 + LVH - 1) * LH + 2
  const sag = 80
  const N = 6
  const pt = (t: number) => {
    const x = xa + (xb - xa) * t
    const u = 2 * t - 1
    return [x, ya + sag * (1 - u * u)]
  }
  const kids: string[] = []
  for (let i = 0; i < N; i++) {
    const [x0, y0] = pt(i / N)
    const [x1, y1] = pt((i + 1) / N)
    const len = Math.hypot(x1 - x0, y1 - y0)
    const ang = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI
    const n = Math.ceil(len / CW)
    for (const [s, dy] of [['┴'.repeat(n), 4], ['─'.repeat(n), -5]] as const) {
      kids.push(`<text>${s}</text>`)
      add(`.br>:nth-child(${kids.length}){transform:translate(${f1(x0)}px,${f1(y0)}px) rotate(${f1(ang)}deg) translate(0,${dy}px)}`)
    }
  }
  return `<g class="br">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ mushrooms
function mushroom(g: Grid, c0: number, w: number, top: number, hc: number, sw: number, ground: number, seed: number) {
  // cap: the upper half of an ellipse, a px wide and b px tall, brim on row top+hc
  const x0 = (c0 + 0.5) * CW
  const a = (w * CW) / 2
  const yb = (top + hc) * LH
  const b = hc * LH
  blob(g, top - 1, top + hc - 1, Math.floor(c0 - w / 2) - 1, Math.ceil(c0 + w / 2) + 1,
    (x, y) => y < yb && ((x - x0) / a) ** 2 + ((y - yb) / b) ** 2 < 1,
    (c, r, m) => {
      const u = ((c + 0.5) * CW - x0) / a
      const v = (yb - (r + 0.5) * LH) / b
      if (m === 15 && Math.abs(u) < 0.75 && v < 0.8 && v > 0.12 && hash(c, r, seed) < 0.16) return 'mg'
      return u > 0.32 || (v < 0.3 && u > 0) ? 'mk' : 'mc'
    })
  // gill shadow under the brim
  const ga = Math.round(c0 - w / 2) + 2
  const gb = Math.round(c0 + w / 2) - 2
  for (let c = ga; c <= gb; c++) put(g, c, top + hc, '▀', 'mk')
  // stem with a ring and a flared foot
  const s0 = Math.round(c0 - sw / 2 + 0.01)
  for (let r = top + hc + 1; r <= ground; r++) {
    for (let k = 0; k < sw; k++) {
      let ch = k === 0 ? '▐' : k === sw - 1 ? '▌' : '█'
      if (r === ground) ch = k === 0 ? '▟' : k === sw - 1 ? '▙' : '█'
      put(g, s0 + k, r, ch, 'ms')
    }
    if (r === ground) {
      put(g, s0 - 1, r, '▗', 'ms')
      put(g, s0 + sw, r, '▖', 'ms')
    }
  }
  if (top + hc + 2 < ground) {
    for (let k = -1; k <= sw; k++) put(g, s0 + k, top + hc + 2, '▀', 'ms')
  }
}

function drawMushrooms(g: Grid) {
  const GR = 48
  // left margin
  mushroom(g, 22, 13, 37, 4, 3, GR, 3)
  mushroom(g, 32, 21, 32, 6, 4, GR, 1)
  mushroom(g, 42, 9, 41, 3, 2, GR, 2)
  // right margin
  mushroom(g, 156, 13, 34, 4, 3, GR, 6)
  mushroom(g, 141, 25, 26, 7, 5, GR, 4)
  mushroom(g, 122, 13, 37, 4, 3, GR, 5)
  // small fry along the floor
  for (const c of [27, 37, 45, 116, 129, 133, 150]) {
    const r = GR - (hash(c, 1, 81) < 0.5 ? 0 : 1)
    str(g, c - 1, r - 1, '▗▄▖', hash(c, 2, 81) < 0.5 ? 'mc' : 'mk')
    put(g, c, r, '▌', 'ms')
  }
}

// ------------------------------------------------------------------ river
function drawRiver(g: Grid) {
  const yc = (x: number) => (50.7 + 0.7 * Math.sin(x / 75) + 0.35 * Math.sin(x / 31 + 1)) * LH
  const hw = (x: number) => (1.0 + 0.25 * Math.sin(x / 53 + 2)) * LH
  blob(g, 47, ROWS - 1, 0, COLS - 1,
    (x, y) => Math.abs(y - yc(x)) < hw(x),
    (c, r, m) => {
      const x = (c + 0.5) * CW
      const h = hash(c, r, 91)
      if (c > 43 && c < 113) {
        // behind the chat column: only a faint shimmer of the flow
        if (m === 15 && h < 0.3) put(g, c, r, h < 0.15 ? '~' : '░', 'lw')
        return ''
      }
      const d = Math.abs((r + 0.5) * LH - yc(x)) / hw(x)
      if (m === 15 && d < 0.55 && h < 0.45) return 'lv2'
      return 'lv'
    })
  // crust and sparks riding the flow
  for (let c = 0; c < COLS; c++) {
    if (c > 43 && c < 113) continue
    const x = (c + 0.5) * CW
    const r = Math.floor(yc(x) / LH)
    const h = hash(c, r, 92)
    if (h < 0.12) put(g, c, r, '≈', 'lv2')
  }
}

// ------------------------------------------------------------------ sun
function sunLayer(k: number, ro: string): Grid {
  const g = newGrid()
  const R = SUN_R * k
  blob(g, 0, 20, 0, COLS - 1, (x, y) => Math.hypot(x - SUN_X, y - SUN_Y + 3) < R, () => ro)
  return g
}

function sunGrid(): Grid {
  const g = newGrid()
  const R = SUN_R
  const r0 = Math.floor((SUN_Y - R) / LH) - 1
  const r1 = Math.ceil((SUN_Y + R) / LH) + 1
  const c0 = Math.floor((SUN_X - R) / CW) - 1
  const c1 = Math.ceil((SUN_X + R) / CW) + 1
  blob(g, r0, r1, c0, c1, (x, y) => Math.hypot(x - SUN_X, y - SUN_Y) < R, () => 'sr')
  // the crown the chains hold
  const rc = Math.floor((SUN_Y - R) / LH)
  const cc = Math.round(SUN_X / CW - 0.5)
  str(g, cc - 2, rc, '▗▄█▄▖', 'ch')
  // a starburst of dots, leaving the sky above the crown clear
  for (let k = 0; k < 16; k++) {
    const a = (k * 22.5 * Math.PI) / 180
    const deg = k * 22.5
    if (deg > 200 && deg < 340) continue
    const steps = k % 2 ? [1.45, 1.8] : [1.35, 1.7]
    steps.forEach((d, j) => {
      const c = Math.floor((SUN_X + Math.cos(a) * d * R) / CW)
      const r = Math.floor((SUN_Y + Math.sin(a) * d * R) / LH)
      if (!g[r][c]) put(g, c, r, j === 0 ? '•' : '·', 'sy')
    })
  }
  return g
}

// chain: a rotated row of links from (x0,y0) to (x1,y1)
function chain(i: number, x0: number, y0: number, x1: number, y1: number): string {
  const len = Math.hypot(x1 - x0, y1 - y0)
  const ang = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI
  const n = Math.round(len / CW)
  let s = ''
  for (let k = 0; k < n; k++) s += k % 2 ? '○' : '─'
  add(`.cn>:nth-child(${i}){transform:translate(${f1(x0)}px,${f1(y0)}px) rotate(${f1(ang)}deg) translate(0,${f1(FS * 0.3)}px)}`)
  return `<text>${s}</text>`
}

// ------------------------------------------------------------------ carts
function cartDefs(): string {
  const y3 = RAIL_ROW * LH + BL
  const rows = [
    [' ●   ●', 'rl', y3],
    [' │▄▆▄│', 'rl', y3 + LH],
    ['  ▄▆▄', 'or', y3 + LH],
    [' ▜███▛', 'ct', y3 + 2 * LH],
  ] as const
  rows.forEach(([s, ro, y], i) => add(`#ct-a>:nth-child(${i + 1}){transform:translate(0,${f1(y)}px);fill:var(--${ro})}`))
  // the hanger row draws only the rods; the ore row fills between them
  const kids = [`<text> ●   ●</text>`, `<text> │   │</text>`, `<text>  ▄▆▄</text>`, `<text> ▜███▛</text>`]
  return `<defs><g id="ct-a">${kids.join('')}</g></defs>`
}

// ------------------------------------------------------------------ spores
function spores(): string {
  const kids: string[] = []
  let n = 0
  for (let k = 0; k < 6; k++) {
    let s = ''
    let first = -1
    const row = 28 + Math.floor(hash(k, 1, 101) * 18)
    for (let c = 0; c < COLS; c++) {
      const margin = c < 47 || c > 110
      const p = margin ? 0.08 : 0.01
      const h = hash(c, k, 102)
      if (h < p) {
        if (first < 0) first = c
        s += pick('·•°·', hash(c, k, 103))
      } else if (first >= 0) s += ' '
    }
    s = s.replace(/\s+$/, '')
    n++
    kids.push(`<g><text>${esc(s)}</text></g>`)
    const dur = 11 + hash(k, 2, 101) * 8
    const del = -hash(k, 3, 101) * dur
    add(`.sp>:nth-child(${n})>text{transform:translate(${f1(first * CW)}px,${f1(row * LH + BL)}px)}.sp>:nth-child(${n}){animation:spd ${f1(dur)}s linear ${f1(del)}s infinite}`)
  }
  return `<g class="sp">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ build
export function underworldSvg(): string {
  css.length = 0
  const g = newGrid()
  drawRoof(g)
  drawRail(g)
  drawWalls(g)
  drawRoots(g)
  drawRail(g)
  drawRiver(g)
  drawMushrooms(g)

  const lampTiming = (r: number) =>
    `animation:flk ${f1(2.3 + hash(r, 1, 7) * 2.4)}s steps(1,end) ${f1(-hash(r, 2, 7) * 4)}s infinite`
  const world = layered('.w', g, (ro, r) => {
    if (ro === 'lp') return { still: 'filter:var(--glp)', move: lampTiming(r) }
    if (ro === 'dr') return { still: 'filter:var(--gdr)' }
    if (ro === 'mc' || ro === 'mg') return { still: 'filter:var(--gmc)' }
    if (ro === 'lv' || ro === 'lv2') {
      return {
        ro: 'lv',
        still: 'filter:var(--glv)',
        over: `fill:var(--lv2);opacity:${ro === 'lv2' ? 1 : 0};animation:lvp 5s ease-in-out ${f1(-r * 0.7)}s infinite alternate`,
      }
    }
    return {}
  })

  // each disc breathes in a wrapper, its glow stays on the still group inside
  const sun = `<g class="bs">${layered('.sn', sunGrid())}</g><g class="bc">${layered('.sm', sunLayer(0.8, 'sm'))}</g><g class="bc">${layered('.sc', sunLayer(0.5, 'sn'))}</g>`
  const crownY = Math.floor((SUN_Y - SUN_R) / LH) * LH + 9
  const cc = Math.round(SUN_X / CW - 0.5)
  const chains = [
    chain(1, 690, 2 * LH - 2, (cc - 1.5) * CW, crownY),
    chain(2, 910, 2 * LH - 2, (cc + 2.5) * CW, crownY),
  ]

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const railX0 = cx(RAIL_A) - 3 * CW
  const railX1 = cx(RAIL_B) - 3 * CW
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    `text{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:${FS}px;white-space:pre}` +
    `.bg{fill:url(#ug-air)}#ug-air>:nth-child(1){stop-color:var(--ai1)}#ug-air>:nth-child(2){stop-color:var(--ai2)}#ug-air>:nth-child(3){stop-color:var(--ai3)}` +
    `.sgl{fill:url(#ug-sun);animation:brg 9s ease-in-out infinite alternate}.sgs{opacity:0;animation-name:brh}` +
    `#ug-sun>:nth-child(1){stop-color:var(--sg1)}#ug-sun>:nth-child(2){stop-color:var(--sg2)}#ug-sun>:nth-child(3){stop-color:var(--sg3)}` +
    `.lgl{fill:url(#ug-lava);animation:lvg 5s ease-in-out infinite alternate}` +
    `#ug-lava>:nth-child(1){stop-color:var(--lg1)}#ug-lava>:nth-child(2){stop-color:var(--lg2)}` +
    `.sn,.sc{filter:var(--gsn)}.bs,.bc{transform-origin:${SUN_X}px ${SUN_Y}px;will-change:transform,opacity;animation:brs 9s ease-in-out infinite alternate}.bc{animation-name:brc}` +
    `.cn>text{fill:var(--ch)}.br>text{fill:var(--rp)}` +
    `.sp{fill:var(--sp)}.sp text{filter:var(--gsp)}` +
    // the resting places show only when motion is off
    `.ct{translate:${f1(railX0 + (railX1 - railX0) * 0.2)}px 0;animation:cart 26s linear -5s infinite}.ct2{translate:${f1(railX0 + (railX1 - railX0) * 0.7)}px 0;animation-delay:-18s}` +
    `@keyframes cart{0%{translate:${f1(railX0)}px 0;opacity:0}4%,96%{opacity:1}100%{translate:${f1(railX1)}px 0;opacity:0}}` +
    `@keyframes flk{0%,100%{opacity:1}31%{opacity:.62}34%{opacity:1}70%{opacity:.82}73%{opacity:1}}` +
    `@keyframes lvp{from{opacity:0}to{opacity:1}}` +
    `@keyframes lvg{from{opacity:.65}to{opacity:1}}` +
    `@keyframes brg{from{opacity:0}to{opacity:1}}@keyframes brh{from{opacity:.8}to{opacity:0}}` +
    `@keyframes brs{from{scale:.97}to{scale:1.03}}@keyframes brc{from{scale:.9;opacity:.85}to{scale:1.06;opacity:1}}` +
    `@keyframes spd{0%{translate:0 0;opacity:0}15%{opacity:.9}80%{opacity:.6}100%{translate:8px -90px;opacity:0}}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
  const defs =
    `<defs>` +
    `<linearGradient id="ug-air" x2="0" y2="1"><stop offset="0"/><stop offset=".55"/><stop offset="1"/></linearGradient>` +
    `<radialGradient id="ug-sun"><stop offset="0"/><stop offset=".35"/><stop offset="1"/></radialGradient>` +
    `<radialGradient id="ug-lava" cy="1" r="1"><stop offset="0"/><stop offset="1"/></radialGradient>` +
    `</defs>`
  const body = [
    defs,
    `<rect class="bg" width="${W}" height="${H}"/>`,
    // the halo at its small and its large size, one fading into the other
    `<circle class="sgl sgs" cx="${SUN_X}" cy="${SUN_Y}" r="270"/><circle class="sgl" cx="${SUN_X}" cy="${SUN_Y}" r="324"/>`,
    `<rect class="lgl" y="640" width="${W}" height="260"/>`,
    world,
    bridge(),
    `<g class="cn">${chains.join('')}</g>`,
    sun,
    cartDefs(),
    `<use class="ct" href="#ct-a"/><use class="ct ct2" href="#ct-a"/>`,
    spores(),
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
