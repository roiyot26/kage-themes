// @ts-nocheck
// ascent.ts - "Ascent": hot air balloons rising over a river valley at dawn,
// as one CSS-animated glyph SVG. Dependency-free, deterministic: ascentSvg()
// returns the same string on every call.
//
// Composition (1600x900): a dawn sky over a ridge of far hills; below them a
// valley floor in perspective - patchwork fields, converging hedgerows and a
// river that winds out to the left margin. Mist hangs over the valley's
// middle so the chat column stays calm. The balloons sit in the top band and
// the side margins at different depths.
//
// Balloons: three envelope designs (gores, harlequin, banded) live in <defs>
// with one shared rig (skirt, ropes, burner, basket). Each balloon is a <use>
// whose --c1/--c2/--c3 recolor it, placed by `transform` and moved by the
// `translate` property, so the two never fight. Burners flare on their own
// clocks; in dark mode the whole envelope lights up like a lantern then.
//
// Host budget (same as forest.ts): every glyph row is one attribute-less
// <text> placed and colored by a `parent>:nth-child(i)` rule; repeats are
// <use>; glows are CSS drop-shadow; no ( ) [ ] { } reach the markup.
// Grid metrics follow Menlo: advance .602em, full block .77em above the
// baseline to .25em below.

const W = 1600
const H = 900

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
const f2 = (v: number) => String(Math.round(v * 100) / 100)
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// ------------------------------------------------------------------ palette
const LIGHT: Record<string, string> = {
  // sky stops, sun, stars, clouds
  s0: '#8db3dc', s1: '#b9cfe6', s2: '#ecd3c8', s3: '#fbdcbc',
  sg: '#fff1d2', sgo: '.95', sun: '#fff6e2', suo: '1', st: '#ffffff', sto: '0',
  cd: '#fdf1ea', cd2: '#f4c7b8',
  // hills
  h1: '#c2c4dc', h2: '#a3aec9', h3: '#8fa3ae',
  // valley
  fa: '#86ab6c', fb: '#d2ae5c', rv: '#9fc0dc', hg: '#6a8c5c', lt: '#c39a7c',
  hz: '#e8e0dc', g1: '#cfd3b0', g2: '#b9c79a', mi: '#fbf6f1', mio: '.8', mw: '#ffffff', mwo: '.55',
  // balloons
  rp: '#6b5a4f', bk: '#8a5a36', fl: '#ff9a2e', fl2: '#ffe08a', glo: 'rgba(255,170,70,.55)',
}
const DARK: Record<string, string> = {
  s0: '#060a1c', s1: '#0e1433', s2: '#262a57', s3: '#5a3f62',
  sg: '#d77a6a', sgo: '.32', sun: '#fff6e2', suo: '0', st: '#e8ecff', sto: '1',
  cd: '#1d2349', cd2: '#3a3263',
  h1: '#252a58', h2: '#1a1f48', h3: '#12173a',
  fa: '#1d3346', fb: '#2b3150', rv: '#414e7e', hg: '#0d1631', lt: '#ffbf5e',
  hz: '#262a57', g1: '#151c3a', g2: '#0f1a30', mi: '#11173a', mio: '.78', mw: '#8b93c4', mwo: '.22',
  rp: '#8f8aa8', bk: '#7a5236', fl: '#ff9a2e', fl2: '#ffe08a', glo: 'rgba(255,150,60,.8)',
}

// ------------------------------------------------------------------ CSS sink
const css: string[] = []
const add = (s: string) => css.push(s)

type Row = { x: number; y: number; s: string; st?: string }
function group(cls: string, rows: Row[], attr = ''): string {
  const kids = rows.map((r, i) => {
    add(`.${cls}>:nth-child(${i + 1}){transform:translate(${f1(r.x)}px,${f1(r.y)}px)${r.st ? ';' + r.st : ''}}`)
    return `<text>${esc(r.s)}</text>`
  })
  return `<g class="${cls}"${attr}>${kids.join('')}</g>`
}

// A grid layer: cells keyed by role, emitted as one <text> per (row, role).
type Cell = { ch: string; ro: string }
function gridRows(grid: (Cell | null)[][], cw: number, lh: number, x0: number, y0: number, st: (ro: string, r: number) => string): Row[] {
  const out: Row[] = []
  grid.forEach((row, r) => {
    const roles = new Map<string, number[]>()
    row.forEach((cell, c) => {
      if (!cell) return
      if (!roles.has(cell.ro)) roles.set(cell.ro, [])
      roles.get(cell.ro)!.push(c)
    })
    for (const [ro, cols] of roles) {
      const a = cols[0]
      const b = cols[cols.length - 1]
      let s = ''
      for (let c = a; c <= b; c++) s += row[c] && row[c]!.ro === ro ? row[c]!.ch : ' '
      out.push({ x: x0 + a * cw, y: y0 + r * lh + lh * 0.77, s, st: st(ro, r) })
    }
  })
  return out
}

// ------------------------------------------------------------------ balloons
const BF = 14
const BCW = BF * 0.602
const HW = [2, 5, 6, 7, 8, 8, 8, 8, 7, 6, 5, 4, 2] // envelope half-widths by row
const NB = HW.length

function envelope(id: string, color: (dx: number, r: number, hw: number) => string): string {
  const g: (Cell | null)[][] = []
  for (let r = 0; r < NB; r++) {
    const hw = HW[r]
    const row: (Cell | null)[] = Array(17).fill(null)
    for (let dx = -hw; dx <= hw; dx++) {
      const a = Math.abs(dx)
      let ch = '█'
      if (r > 0 && a > HW[r - 1]) ch = '▄'
      else if (r === 0) ch = '▄'
      else if (r < NB - 1 && a > HW[r + 1]) ch = '▀'
      else if (r === NB - 1) ch = '▀'
      // shade the right flank, light the left one
      if (ch === '█' && dx >= hw - 1 && r > 0) ch = '▓'
      row[dx + 8] = { ch, ro: color(dx, r, hw) }
    }
    g.push(row)
  }
  const rows = gridRows(g, BCW, BF, -8.5 * BCW, 0, (ro) => `fill:var(--${ro})`)
  return group(id.replace('bl-', 'e'), rows, ` id="${id}"`).replace(/<\/g>$/, '<use href="#bl-r"/></g>')
}

function gore(dx: number, hw: number, n: number): number {
  const u = clamp(dx / (hw + 0.5), -1, 1)
  return Math.floor((Math.asin(u) / Math.PI + 0.5) * n)
}

function buildBalloonDefs(): string {
  // A: six vertical gores
  const a = envelope('bl-a', (dx, r, hw) => (gore(dx, hw, 6) % 2 ? 'c2' : 'c1'))
  // B: harlequin, gores crossed with bands
  const b = envelope('bl-b', (dx, r, hw) => ((gore(dx, hw, 8) + Math.floor((r + 1) / 2)) % 2 ? 'c2' : 'c1'))
  // C: banded crown, a checked belt, plain skirt
  const c = envelope('bl-c', (dx, r, hw) => {
    if (r <= 2) return 'c2'
    if (r === 4 || r === 7) return 'c3'
    if (r === 5 || r === 6) return (dx + r) % 2 ? 'c3' : 'c2'
    return 'c1'
  })
  // shared rig below the envelope, rows 13..16
  const y = (r: number) => r * BF + BF * 0.77
  const x = (dx: number) => (dx - 0.5) * BCW
  const rig = group(
    'rg',
    [
      { x: x(-1), y: y(13), s: '▀▀▀', st: 'fill:var(--c3)' },
      { x: x(-1), y: y(14), s: '│ │', st: 'fill:var(--rp)' },
      { x: x(-1), y: y(15), s: '│▪│', st: 'fill:var(--rp)' },
      { x: x(-1), y: y(16), s: '▐█▌', st: 'fill:var(--bk)' },
      // the flame: off most of the time, flares on the balloon's own clock
      { x: x(0) - 1, y: y(14) + 2, s: '▲', st: 'fill:var(--fl);font-size:17px;opacity:0;filter:drop-shadow(0 0 4px var(--fl)) drop-shadow(0 -3px 6px var(--fl2));animation:fl var(--fp) linear var(--fd) infinite' },
    ],
    ' id="bl-r"',
  )
  add('#bl-a,#bl-b,#bl-c,#bl-r{font-size:14px}')
  return a + b + c + rig
}

// x center, top y, design, scale, colors, depth haze, burner period, phase, drift
type B = { x: number; y: number; d: string; s: number; c: [string, string, string]; hz: number; p: number; ph: number; m: string }
const BALLOONS: B[] = [
  // riser: climbs the right margin and loops, offscreen at both ends
  { x: 1262, y: 560, d: 'c', s: 0.5, c: ['#d0457a', '#f7d9a8', '#5b4fa8'], hz: 0.25, p: 10, ph: 0.75, m: 'rise' },
  // far, top band
  { x: 812, y: 182, d: 'c', s: 0.3, c: ['#3f8fc4', '#f3e3c2', '#e05a3a'], hz: 0.5, p: 13, ph: 0.2, m: 'bob' },
  { x: 1178, y: 34, d: 'b', s: 0.38, c: ['#e0513e', '#f6d24a', '#2f6fb3'], hz: 0.42, p: 17, ph: 0.55, m: 'bob' },
  { x: 618, y: 58, d: 'a', s: 0.5, c: ['#7a52b3', '#f2a6bd', '#f6c445'], hz: 0.3, p: 11, ph: 0.62, m: 'bob' },
  // mid
  { x: 982, y: 98, d: 'c', s: 0.66, c: ['#2a9d8f', '#f08a3c', '#f6e7c9'], hz: 0.16, p: 15, ph: 0.4, m: 'bob' },
  { x: 446, y: 128, d: 'a', s: 0.78, c: ['#f2c230', '#2e5fa6', '#d8432f'], hz: 0.1, p: 19, ph: 0.85, m: 'bob' },
  { x: 1500, y: 92, d: 'b', s: 0.62, c: ['#2f8f5a', '#f4ecd8', '#d8432f'], hz: 0.18, p: 14, ph: 0.15, m: 'bob' },
  // near, margins
  { x: 1432, y: 236, d: 'a', s: 1.42, c: ['#e0473a', '#f6ead0', '#f0b43c'], hz: 0, p: 12, ph: 0.6, m: 'bob' },
  { x: 352, y: 400, d: 'b', s: 1.0, c: ['#2f6fb3', '#f5cf3a', '#e0473a'], hz: 0.04, p: 16, ph: 0.3, m: 'bob' },
]

function buildBalloons(): string {
  const kids: string[] = []
  BALLOONS.forEach((b, i) => {
    const n = i + 1
    const sel = `.bl>:nth-child(${n})`
    const mix = (c: string) => (b.hz > 0 ? `color-mix(in srgb,var(--hz) ${Math.round(b.hz * 100)}%,${c})` : c)
    const fd = -b.ph * b.p
    let anim = ''
    if (b.m === 'bob') {
      const dur = 46 + hash(i, 1, 40) * 40
      const dx = (hash(i, 2, 40) - 0.5) * 70 * Math.max(0.5, b.s)
      const dy = -(14 + hash(i, 3, 40) * 24) * Math.max(0.5, b.s)
      add(`@keyframes m${n}{0%{translate:0 0}50%{translate:${f1(dx)}px ${f1(dy)}px}100%{translate:${f1(-dx * 0.4)}px ${f1(dy * 0.35)}px}}`)
      anim = `m${n} ${f1(dur)}s ease-in-out ${f1(-hash(i, 4, 40) * dur)}s infinite alternate`
    } else {
      const dur = 150
      add(`@keyframes m${n}{0%{translate:0 ${H - b.y + 60}px}100%{translate:-90px ${-(b.y + 260)}px}}`)
      anim = `m${n} ${dur}s linear ${f1(-0.23 * dur)}s infinite`
    }
    add(
      `${sel}{transform:translate(${b.x}px,${b.y}px) scale(${b.s});--c1:${mix(b.c[0])};--c2:${mix(b.c[1])};--c3:${mix(b.c[2])};` +
        `--fp:${b.p}s;--fd:${f1(fd)}s;animation:${anim},lit ${b.p}s linear ${f1(fd)}s infinite${b.hz > 0.2 ? ';opacity:' + f2(1 - b.hz * 0.5) : ''}}`,
    )
    kids.push(`<use href="#bl-${b.d}"/>`)
  })
  // light: a warm kiss on the envelope; dark: the envelope lights up
  add('.bl>use{filter:var(--off)}')
  add('@keyframes fl{0%,58%{opacity:0}60%{opacity:1}63%{opacity:.55}66%{opacity:1}70%{opacity:.7}74%{opacity:1}79%,100%{opacity:0}}')
  add('@keyframes lit{0%,57%{filter:var(--off)}62%,75%{filter:var(--on)}84%,100%{filter:var(--off)}}')
  return `<g class="bl">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ sky
function buildStars(): string {
  const ys = [16, 44, 78, 104, 142, 186, 232, 284, 336]
  const rows: Row[] = ys.map((y, k) => {
    let s = ''
    for (let c = 0; c < 166; c++) {
      const h = hash(c, k, 11)
      const dens = 0.07 - k * 0.006
      s += h < dens * 0.1 ? '+' : h < dens * 0.28 ? '•' : h < dens ? '·' : ' '
    }
    const o = f2(1 - k * 0.09)
    return { x: hash(k, 1, 12) * 9, y, s, st: `opacity:${o};animation:tw ${f1(5 + k * 1.3)}s ease-in-out ${f1(-k * 2.1)}s infinite alternate` }
  })
  add('.sr{font-size:13px;fill:var(--st);opacity:var(--sto)}')
  add('@keyframes tw{from{fill-opacity:1}to{fill-opacity:.35}}')
  return group('sr', rows)
}

function buildClouds(): string {
  const rows: Row[] = []
  const C: [number, number, number, number][] = [
    // x, y, length, seed
    [150, 238, 26, 1],
    [1040, 214, 30, 2],
    [560, 300, 18, 3],
    [1300, 330, 22, 4],
  ]
  C.forEach(([x, y, n, sd], i) => {
    // a puffy crown of humps, a full body, a flat pink-lit underside
    let top = ''
    let mid = ''
    let bot = ''
    const hump = (c: number) => Math.sin((c / n) * Math.PI) * (0.6 + 0.4 * Math.sin(c * 0.9 + sd))
    for (let c = 0; c < n; c++) {
      const e = Math.min(c, n - 1 - c)
      const h = hump(c)
      top += h > 0.72 ? '▄' : ' '
      mid += h > 0.3 ? '█' : h > 0.12 ? '▄' : ' '
      bot += e > 0 ? '▀' : ' '
    }
    const a = `animation:cl ${90 + i * 25}s ease-in-out ${-i * 30}s infinite alternate`
    rows.push({ x, y: y - 14, s: top, st: `fill:var(--cd);${a}` })
    rows.push({ x, y, s: mid, st: `fill:var(--cd);${a}` })
    rows.push({ x: x - 10, y: y + 9, s: bot, st: `fill:var(--cd2);${a}` })
  })
  add('.cl{font-size:14px;filter:blur(1.6px);opacity:.9}')
  add('@keyframes cl{from{translate:-30px 0}to{translate:40px 0}}')
  return group('cl', rows)
}

// ------------------------------------------------------------------ land
const TF = 16
const TCW = TF * 0.602
const TCOLS = Math.ceil(W / TCW) + 1
const Y0 = 512 // vanishing line of the valley floor
const VTOP = 33 // first valley row (y 528)
const VROWS = Math.ceil(H / TF) - VTOP + 1

function farHill(x: number): number {
  return 472 + 22 * Math.sin(x / 150 + 1.3) + 13 * Math.sin(x / 61 + 0.4) + 7 * Math.sin(x / 23)
}
function nearHill(x: number): number {
  const edge = Math.max(0, (Math.abs(x - 800) - 260) / 540)
  return 516 + 12 * Math.sin(x / 95 + 2) + 6 * Math.sin(x / 37) - 60 * edge * edge - 18 * edge
}
function sideHill(x: number): number {
  const edge = Math.max(0, (Math.abs(x - 800) - 420) / 380)
  return 548 + 8 * Math.sin(x / 41) - 95 * edge - 20 * edge * edge + (edge > 0 ? 0 : 99)
}

function buildHills(): string {
  const layer = (fn: (x: number) => number, r0: number, r1: number, ro: string) => {
    const g: (Cell | null)[][] = []
    for (let r = r0; r <= r1; r++) {
      const row: (Cell | null)[] = []
      for (let c = 0; c < TCOLS; c++) {
        const top = fn((c + 0.5) * TCW)
        const y = r * TF
        row.push(top <= y + 1 ? { ch: '█', ro } : top <= y + TF * 0.55 ? { ch: '▄', ro } : null)
      }
      g.push(row)
    }
    return gridRows(g, TCW, TF, 0, r0 * TF, (ro) => `fill:var(--${ro})`)
  }
  const rows = [...layer(farHill, 26, 33, 'h1'), ...layer(nearHill, 26, 34, 'h2'), ...layer(sideHill, 26, 34, 'h3')]
  return group('hl', rows)
}

// the river's centerline on screen, by row: wide and near at the bottom left,
// winding back and forth as it narrows toward the hills
function river(y: number): { x: number; w: number } {
  const d = y - Y0
  const s = Math.log(Math.max(1, 360 / d))
  const amp = 470 - 120 * s
  return { x: 800 + amp * Math.sin(3.1 * s - 1.05), w: 0.3 * d }
}

function buildValley(): string {
  const g: (Cell | null)[][] = []
  for (let r = 0; r < VROWS; r++) {
    const row: (Cell | null)[] = []
    const yc = (VTOP + r + 0.5) * TF
    const d = yc - Y0
    const gz = 360 / d
    const j = Math.floor(gz * 1.4)
    const jPrev = Math.floor((360 / (d - TF)) * 1.4)
    const rv = river(yc)
    for (let c = 0; c < TCOLS; c++) {
      const xc = (c + 0.5) * TCW
      const gx = (xc - 800) / d
      const off = hash(j, 3, 21) * 1.3
      const fw = 0.9 + hash(j, 4, 21) * 0.7
      const u = (gx + off) / fw
      const i = Math.floor(u)
      const fu = u - i
      const dist = Math.abs(xc - rv.x)
      if (dist < rv.w / 2) {
        row.push({ ch: dist < rv.w / 2 - TCW ? '█' : '▓', ro: 'rv' })
        continue
      }
      if (dist < rv.w / 2 + TCW * 0.9 && hash(c, r, 23) > 0.35) {
        row.push({ ch: hash(c, r, 24) > 0.5 ? '♣' : '▒', ro: 'hg' })
        continue
      }
      // hedgerows along the field edges that run toward the hills
      const px = fw * d // field width on screen, px
      if (fu * px < TCW * 0.9 && px > TCW * 3.5 && d > 40) {
        const slope = (gx * TF) / TCW
        const ch = Math.abs(slope) < 0.6 ? '│' : Math.abs(slope) < 2.4 ? (slope > 0 ? '╲' : '╱') : '─'
        row.push({ ch: hash(i, j, 25) > 0.8 ? '♣' : ch, ro: 'hg' })
        continue
      }
      // hedges along field edges across the valley
      if (j !== jPrev && d > 150 && hash(i, j, 26) > 0.55) {
        row.push({ ch: '▁', ro: 'hg' })
        continue
      }
      // farmhouses: a few, on the margins
      const t = hash(i, j, 27)
      if (d > 40 && Math.abs(xc - 800) > 400 && hash(c, r, 29) > 0.982) {
        row.push({ ch: '▪', ro: 'lt' })
        continue
      }
      if (t > 0.94 && fu > 0.4 && fu < 0.4 + 1.2 * (TCW / px) && Math.abs(xc - 800) > 330) {
        row.push({ ch: '▪', ro: 'lt' })
        continue
      }
      const kind = Math.floor(t * 7)
      if (kind === 6 && Math.abs(xc - 800) > 330) {
        // a wood: clumped trees
        row.push({ ch: hash(c, r, 28) > 0.45 ? '♣' : '▒', ro: 'hg' })
        continue
      }
      const ch = ['▒', '░', '▒', '░', '▓', '≡', '░'][kind]
      row.push({ ch, ro: kind === 2 || kind === 3 || kind === 5 ? 'fb' : 'fa' })
    }
    g.push(row)
  }
  // haze toward the hills: each row mixes its color with the haze color
  const rows = gridRows(g, TCW, TF, 0, VTOP * TF, (ro, r) => {
    const yc = (VTOP + r + 0.5) * TF
    const p = Math.round(clamp((760 - yc) / 2.6, 0, 88))
    const lit = ro === 'lt' ? ';filter:var(--ltg)' : ''
    return `fill:color-mix(in srgb,var(--hz) ${p}%,var(--${ro}))${lit}`
  })
  return group('va', rows)
}

function buildMist(): string {
  const rows: Row[] = []
  const M: [number, number, number][] = [
    [-120, 548, 0],
    [300, 586, 1],
    [-60, 640, 2],
    [700, 610, 3],
    [-200, 720, 4],
  ]
  M.forEach(([x, y, k]) => {
    let s = ''
    for (let c = 0; c < 120; c++) {
      const on = hash(Math.floor(c / 5 + hash(k, 9, 33) * 3), k, 31) > 0.45
      const h = hash(c, k, 32)
      s += on ? (h > 0.55 ? '▄' : h > 0.25 ? '▀' : '▬') : ' '
    }
    const dur = 70 + k * 17
    rows.push({ x, y, s, st: `animation:mw ${dur}s ease-in-out ${-k * 23}s infinite alternate` })
  })
  add('.mw{font-size:22px;fill:var(--mw);opacity:var(--mwo);filter:blur(9px)}')
  add('@keyframes mw{from{translate:-70px 0}to{translate:90px 0}}')
  return group('mw', rows)
}

// ------------------------------------------------------------------ build
export function ascentSvg(): string {
  css.length = 0
  const stars = buildStars()
  const clouds = buildClouds()
  const hills = buildHills()
  const valley = buildValley()
  const mist = buildMist()
  const bdefs = buildBalloonDefs()
  const balloons = buildBalloons()

  const defs =
    '<linearGradient id="sky-grad" x2="0" y2="1"><stop/><stop offset=".38"/><stop offset=".72"/><stop offset="1"/></linearGradient>' +
    '<radialGradient id="sun-glow"><stop/><stop offset=".35"/><stop offset="1"/></radialGradient>' +
    '<linearGradient id="mist-h"><stop offset=".18"/><stop offset=".3"/><stop offset=".7"/><stop offset=".82"/></linearGradient>' +
    '<linearGradient id="gnd-grad" x2="0" y2="1"><stop/><stop offset=".45"/><stop offset="1"/></linearGradient>' +
    '<linearGradient id="mist-v" x2="0" y2="1"><stop/><stop offset=".25"/><stop offset="1"/></linearGradient>' +
    bdefs

  add('#sky-grad>:nth-child(1){stop-color:var(--s0)}#sky-grad>:nth-child(2){stop-color:var(--s1)}#sky-grad>:nth-child(3){stop-color:var(--s2)}#sky-grad>:nth-child(4){stop-color:var(--s3)}')
  add('#sun-glow>:nth-child(1){stop-color:var(--sg);stop-opacity:var(--sgo)}#sun-glow>:nth-child(2){stop-color:var(--sg);stop-opacity:calc(var(--sgo)*.45)}#sun-glow>:nth-child(3){stop-color:var(--sg);stop-opacity:0}')
  add('#mist-h>:nth-child(odd){stop-color:var(--mi);stop-opacity:0}#mist-h>:nth-child(even){stop-color:var(--mi);stop-opacity:var(--mio)}')
  add('#mist-v>:nth-child(1){stop-color:var(--hz);stop-opacity:.75}#mist-v>:nth-child(2){stop-color:var(--hz);stop-opacity:0}#mist-v>:nth-child(3){stop-color:var(--hz);stop-opacity:0}')
  add('.sky{x:0;y:0;width:1600px;height:560px;fill:url(#sky-grad)}')
  add('#gnd-grad>:nth-child(1){stop-color:var(--hz)}#gnd-grad>:nth-child(2){stop-color:var(--g1)}#gnd-grad>:nth-child(3){stop-color:var(--g2)}')
  add('.gnd{x:0;y:520px;width:1600px;height:380px;fill:url(#gnd-grad)}')
  add('.sgl{cx:1205px;cy:470px;r:540px;fill:url(#sun-glow);animation:sgl 30s ease-in-out infinite alternate}@keyframes sgl{from{opacity:.85}to{opacity:1}}')
  add('.sun{cx:1192px;cy:494px;r:30px;fill:var(--sun);opacity:var(--suo);filter:drop-shadow(0 0 18px var(--sg))}')
  add('.mh{x:0;y:520px;width:1600px;height:380px;fill:url(#mist-h)}')
  add('.mv{x:0;y:520px;width:1600px;height:380px;fill:url(#mist-v)}')
  add('.hl,.va{font-size:16px}')

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)};--off:brightness(1);--on:brightness(1.08) drop-shadow(0 0 10px var(--glo));--ltg:none}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)};--off:brightness(.48) saturate(.75);--on:brightness(.95) sepia(.35) saturate(1.5) drop-shadow(0 0 14px var(--glo));--ltg:drop-shadow(0 0 3px var(--lt))}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}'
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const body = [
    `<defs>${defs}</defs>`,
    '<rect class="sky"/>',
    '<circle class="sgl"/>',
    stars,
    '<circle class="sun"/>',
    clouds,
    hills,
    '<rect class="gnd"/>',
    valley,
    '<rect class="mv"/>',
    '<rect class="mh"/>',
    mist,
    balloons,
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
