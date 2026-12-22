// @ts-nocheck
// christmas-eve.ts - "Christmas Eve": a snowy village under a big moon, with a
// folklore sleigh and reindeer team crossing the sky, as one CSS-animated
// glyph SVG. Dependency-free, deterministic: christmasEveSvg() always returns
// the same string.
//
// Composition (1600x900):
//  - top band: blue-hour / midnight sky, stars, a big block-glyph moon, the
//    sleigh team flying across it with a sparkle trail
//  - margins: snowy houses with chimneys (smoke, a sack of gifts on one rim),
//    warm flickering windows, one big window into a room with a lit tree,
//    gifts and a fireplace with stockings; pines with light strings, a
//    snowman and gifts in the snow
//  - chat column below the top band: a soft snowfield and a faint far village
//  - two layers of falling snow (glyph patterns), lighter over the chat column
//
// Speed: only `transform` and `opacity` move, on groups of finished glyphs that
// carry their own glow. Slides carry a rotation too small to see: without it
// the glyphs are redrawn at each new sub-pixel position. A changing size does
// redraw its glyph, so flames, stars and smoke grow in steps of a fraction of
// a pixel. The hearth dims under a dark copy of the wall.
//
// Host budget (same as forest.ts): every glyph row is one attribute-less
// <text> whose position, color and motion come from a `parent>:nth-child(i)`
// rule. No ( ) [ ] { } and no comment markers may reach the markup after
// </style>. Grid metrics follow Menlo: advance .602em, block .77em above the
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
const r3 = (v: number) => Math.round(v * 1000) / 1000
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

let css: string[] = []
const add = (s: string) => css.push(s)

// A slow scale or tilt redraws its text at every new value. Stepped keyframes
// redraw it only when it has moved a fraction of a pixel: the eased curve is
// cut in `n` parts of `m` steps each.
function bezier(x1: number, y1: number, x2: number, y2: number, x: number): number {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  let lo = 0
  let hi = 1
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2
    if (at(x1, x2, m) < x) lo = m
    else hi = m
  }
  return at(y1, y2, lo)
}
const inOut = (x: number) => bezier(0.42, 0, 0.58, 1, x)
const out = (x: number) => bezier(0, 0, 0.58, 1, x)
function stepped(name: string, n: number, m: number, ease: (x: number) => number, decl: (t: number) => string) {
  let s = ''
  for (let k = 0; k <= n; k++) s += `${f1((k / n) * 100)}%{transform:${decl(ease(k / n))};animation-timing-function:steps(${m},end)}`
  add(`@keyframes ${name}{${s}}`)
}


// 2x2 bitmap cells to quadrant blocks (UL=1, UR=2, LL=4, LR=8)
const QUAD = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'

// ------------------------------------------------------------------ grids
// A grid is a character canvas of named color layers. put() clears the cell
// in every other layer unless keep is set (then glyphs stack, painter order).
// emit() writes one <text> per (layer, row), trimmed to its first and last
// glyph, positioned and colored by nth-child rules on the grid's <g>.
function grid(cls: string, fs: number, ox: number, oy: number, cols: number, rows: number) {
  const cw = fs * 0.602
  const lh = fs
  const bl = fs * 0.77
  const L: Record<string, string[]> = {}
  const names: string[] = []
  const lay = (n: string) => {
    if (!L[n]) {
      L[n] = Array(cols * rows).fill(' ')
      names.push(n)
    }
    return L[n]
  }
  function put(n: string, c: number, r: number, ch: string, keep = false) {
    c = Math.round(c)
    r = Math.round(r)
    if (c < 0 || r < 0 || c >= cols || r >= rows || ch === ' ' || !ch) return
    const i = r * cols + c
    if (!keep) for (const k of names) if (k !== n) L[k][i] = ' '
    lay(n)[i] = ch
  }
  function clear(c: number, r: number) {
    if (c < 0 || r < 0 || c >= cols || r >= rows) return
    for (const k of names) L[k][r * cols + c] = ' '
  }
  const at = (c: number, r: number) => names.find((k) => L[k][r * cols + c] !== ' ') || ''
  function str(n: string, c: number, r: number, s: string, keep = false) {
    ;[...s].forEach((ch, k) => put(n, c + k, r, ch, keep))
  }
  // glyph art: glyph lines + key lines; map key -> layer
  function art(c0: number, r0: number, g: string[], k: string[], map: Record<string, string>, keep = false) {
    g.forEach((line, r) => {
      const gl = [...line]
      const kl = [...(k[r] || '')]
      gl.forEach((ch, c) => {
        const key = kl[c]
        if (!key || key === '.' || key === ' ' || ch === ' ') return
        put(map[key], c0 + c, r0 + r, ch, keep)
      })
    })
  }
  // pixel bitmap of color keys to quadrant glyphs, one layer per key
  function bits(c0: number, r0: number, bm: string[], map: Record<string, string>, keep = true) {
    const hgt = bm.length
    const wid = Math.max(...bm.map((l) => l.length))
    const keys = new Set(bm.join('').replace(/[. ]/g, ''))
    for (const key of keys) {
      const px = (x: number, y: number) => (bm[y] && bm[y][x] === key ? 1 : 0)
      for (let y = 0; y < hgt; y += 2)
        for (let x = 0; x < wid; x += 2) {
          const m = px(x, y) | (px(x + 1, y) << 1) | (px(x, y + 1) << 2) | (px(x + 1, y + 1) << 3)
          if (m) put(map[key], c0 + x / 2, r0 + y / 2, QUAD[m], keep)
        }
    }
  }
  function emit(order: string[], decl: (n: string, r: number, i: number) => string = () => '', fill = (n: string) => `var(--${n})`) {
    const kids: string[] = []
    const seq = [...order.filter((n) => L[n]), ...names.filter((n) => !order.includes(n))]
    for (const n of seq) {
      const g = L[n]
      let i = 0
      for (let r = 0; r < rows; r++) {
        let a = -1
        let e = -1
        for (let c = 0; c < cols; c++) {
          if (g[r * cols + c] === ' ') continue
          if (a < 0) a = c
          e = c
        }
        if (a < 0) continue
        const s = g.slice(r * cols + a, r * cols + e + 1).join('')
        kids.push(`<text>${esc(s)}</text>`)
        const d = decl(n, r, i++)
        add(`.${cls}>:nth-child(${kids.length}){translate:${f1(ox + a * cw)}px ${f1(oy + r * lh + bl)}px;fill:${fill(n)}${d ? ';' + d : ''}}`)
      }
    }
    add(`.${cls}{font-size:${fs}px}`)
    return `<g class="${cls}">${kids.join('')}</g>`
  }
  return { put, clear, at, str, art, bits, emit, cw, lh, cols, rows, L }
}

// ------------------------------------------------------------------ palette
const LIGHT: Record<string, string> = {
  // sky and moon
  s1: '#6d82b6', s2: '#9d9fcf', s3: '#cdbbdc', s4: '#f1dce2',
  mn: '#fbf3dc', mc: '#e7dcc0', hl: 'rgba(255,246,222,.75)', st: '#ffffff', sto: '.55',
  // far village, snowfield
  fv: '#aba4c9', fw: '#f0c27e', f1: '#e4e6f3', f2: '#f7f8fc', sd: '#d3d7ec',
  // houses
  wa: '#3e6660', wb: '#a8473c', rf: '#5a3436', ch: '#7d4b3f', sn: '#ffffff', ss: '#cdd4ec',
  wy: '#ffcd6e', wf: '#f3e7d1', gw: 'drop-shadow(0 0 3px rgba(255,190,90,.55))',
  // outdoors
  pt: '#2e6a4c', tk: '#6b4630', l1: '#e2423a', l2: '#f2b02e', l3: '#3a78d8', l4: '#56c46a',
  lg: 'drop-shadow(0 0 2px currentColor)', hk: '#2c2a3a', sc: '#d63a3a', cr: '#f08a24',
  g1: '#d63a3a', g2: '#3a6ed0', g3: '#2f8f5b', gr: '#f4c64e', sa: '#9b6b42',
  sm: '#ffffff', smo: '.9', fl: '#ffffff', flo: '1',
  // sprite: one silhouette in light mode
  rd: '#2b2443', an: '#2b2443', su: '#2b2443', fu: '#2b2443', bk: '#2b2443', sl: '#2b2443', go: '#2b2443', sp: '#2b2443', sg: '#2b2443',
  tr: '#fff4c4', trg: 'drop-shadow(0 0 3px rgba(255,190,70,1))',
  // the room
  ib1: '#ffe2ad', ib2: '#e9a560', it: '#2e7a4f', ip: '#b8453a', ist: '#ffc531', fs: '#b59a86', fo: '#3a2219',
  fi: '#ff8a2a', fj: '#ffd24a', fm: '#6e4630', ifl: '#a8744a', cuf: '#ffffff', glo: '.32',
}
const DARK: Record<string, string> = {
  s1: '#040818', s2: '#0a1432', s3: '#132050', s4: '#1d2b5e',
  mn: '#fff2c6', mc: '#eadba6', hl: 'rgba(255,232,160,.42)', st: '#fff6dc', sto: '1',
  fv: '#0f1838', fw: '#c08a3e', f1: '#1f2b5a', f2: '#111a3d', sd: '#2a3870',
  wa: '#152c33', wb: '#3a1d2a', rf: '#24141e', ch: '#3b2228', sn: '#c6d1f0', ss: '#7f8fc4',
  wy: '#ffc04f', wf: '#5a3e2e', gw: 'drop-shadow(0 0 6px rgba(255,170,60,.85))',
  pt: '#123a2b', tk: '#3a2418', l1: '#ff5a4a', l2: '#ffcb3a', l3: '#4f9bff', l4: '#5ee57a',
  lg: 'drop-shadow(0 0 4px currentColor)', hk: '#0b0c16', sc: '#c43838', cr: '#e8801e',
  g1: '#c43838', g2: '#3563c4', g3: '#2a8452', gr: '#e8b843', sa: '#7a5232',
  sm: '#9aa8d4', smo: '.55', fl: '#e6ecff', flo: '.85',
  rd: '#76545e', an: '#c9b48c', su: '#c3313a', fu: '#eee8f2', bk: '#141222', sl: '#9b2531', go: '#e8bb4a', sp: '#7a5232', sg: '#2a8452',
  tr: '#fff0b8', trg: 'drop-shadow(0 0 5px rgba(255,214,110,1))',
  ib1: '#ffbf6a', ib2: '#8a3f1e', it: '#24603c', ip: '#a83a30', ist: '#ffd84a', fs: '#7d6656', fo: '#1c0e09',
  fi: '#ff7a1e', fj: '#ffd84a', fm: '#4e2e1e', ifl: '#6e4224', cuf: '#f4efe6', glo: '.6',
}

// ------------------------------------------------------------------ main grid
const MFS = 18
const M = grid('mg', MFS, 0, 0, 148, 50)
const CW = M.cw // 10.836
const LH = M.lh // 18

// stars: even rows of the upper sky, off the moon and the roofs
function buildStars() {
  for (let r = 0; r <= 16; r += 2) {
    for (let c = 0; c < 148; c++) {
      const h = hash(c, r, 11)
      if (h > 0.075) continue
      const x = c * CW
      const y = r * LH
      if (Math.hypot(x - 800, y - 165) < 175) continue
      if (r > 10 && (c < 46 || c > 102)) continue
      const g = h < 0.008 ? '✦' : h < 0.02 ? '⋆' : h < 0.05 ? '·' : '˙'
      M.put('st', c, r, g)
    }
  }
}

// far village on the horizon (y ~690): small gabled roofs, a steeple, pines
function buildFar() {
  const base = 38 // first row below the village
  let c = 2
  let k = 0
  while (c < 146) {
    const kind = hash(k, 1, 21)
    if (kind < 0.22) {
      // a far pine
      const h = 2 + Math.floor(hash(k, 2, 21) * 2)
      for (let j = 0; j < h; j++) {
        M.put('fv', c, base - h + j, j === 0 ? '▲' : '█')
        if (j > 0) {
          M.put('fv', c - 1, base - h + j, '◢')
          M.put('fv', c + 1, base - h + j, '◣')
        }
      }
      c += 3
    } else if (k === 9) {
      // a little chapel with a steeple
      for (let j = 0; j < 5; j++) M.put('fv', c + 2, base - 7 + j, j === 0 ? '▲' : '█')
      M.str('fv', c, base - 2, '◢███◣')
      M.str('fv', c, base - 1, '█████')
      M.put('fw', c + 2, base - 1, '▪')
      M.put('fw', c + 2, base - 4, '▪')
      c += 7
    } else {
      const w = 3 + Math.floor(hash(k, 3, 21) * 3) // half width
      const tall = hash(k, 4, 21) < 0.5 ? 1 : 2
      // gable roof, one column per row
      const roofH = Math.min(w, 2)
      for (let j = 0; j < roofH; j++) {
        const y = base - tall - roofH + j
        M.put('fv', c + w - j - 1, y, '◢')
        M.put('fv', c + w + j + 1, y, '◣')
        for (let x = c + w - j; x <= c + w + j; x++) M.put('fv', x, y, '█')
      }
      for (let j = 0; j < tall; j++)
        for (let x = c + w - roofH; x <= c + w + roofH; x++) M.put('fv', x, base - tall + j, '█')
      if (hash(k, 5, 21) < 0.75) M.put('fw', c + w + (hash(k, 6, 21) < 0.5 ? -1 : 1), base - 1, '▪')
      c += 2 * w + 3 + Math.floor(hash(k, 7, 21) * 3)
    }
    k++
  }
  // soft drifts on the snowfield
  for (const r of [40, 43, 46]) {
    for (let c = 0; c < 148; c++) {
      const h = hash(c, r, 22)
      if (h < 0.06) M.str('sd', c, r, h < 0.03 ? '▁▂▁' : '▁▁')
    }
  }
}

// a lit window: warm block, mullion cross, snow on the sill
function windowAt(c: number, r: number, w: number, h: number) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) M.put('wy', c + x, r + y, '█')
  const mx = c + Math.floor(w / 2)
  for (let y = 0; y < h; y++) M.put('wf', mx, r + y, '┃', true)
  for (let x = 0; x < w; x++) M.put('sn', c + x - 0, r + h, '▀')
  M.put('sn', c - 1, r + h, '▝')
  M.put('sn', c + w, r + h, '▘')
}

// pixel shapes: fn(X, Y) gets a quadrant pixel center in cell units and
// returns a color key or '' for empty
function shape(c0: number, r0: number, c1: number, r1: number, fn: (X: number, Y: number) => string): string[] {
  const bm: string[] = []
  for (let py = 0; py < (r1 - r0 + 1) * 2; py++) {
    let row = ''
    for (let px = 0; px < (c1 - c0 + 1) * 2; px++) row += fn(c0 + (px + 0.5) / 2, r0 + (py + 0.5) / 2) || '.'
    bm.push(row)
  }
  return bm
}
// wall siding: every third row of solid wall gets the dotted block
function siding(wall: string, r0: number, r1: number, from: number) {
  for (let r = r0; r <= r1; r++) {
    if ((r - from) % 3) continue
    for (let c = 0; c < 148; c++) if (M.L[wall][r * 148 + c] === '█') M.L[wall][r * 148 + c] = '▓'
  }
}

// side-on house: trapezoid snow roof (ridge narrower than eaves), walls
function sideHouse(c0: number, c1: number, ridge: number, eave: number, floor: number, wall: string, icicles = true) {
  const bm = shape(c0 - 2, ridge, c1 + 2, floor, (X, Y) => {
    const L = c0 - 0.6 + (eave - Y)
    const R = c1 + 1.6 - (eave - Y)
    const bump = Math.sin(X * 1.1 + ridge) + Math.sin(X * 0.47) > 0.9 ? 0 : 0.5
    if (Y < eave - 0.5) return X >= L && X <= R && Y >= ridge + bump ? 's' : ''
    if (Y < eave) return X >= L && X <= R ? 'h' : ''
    if (Y < eave + 0.5) return X >= c0 - 1.2 && X <= c1 + 2.2 ? 'f' : ''
    return X >= c0 && X < c1 + 1 ? 'w' : ''
  })
  M.bits(c0 - 2, ridge, bm, { s: 'sn', h: 'ss', f: 'rf', w: wall })
  siding(wall, eave + 1, floor, eave)
  // icicles under the eave
  if (icicles) for (let x = c0; x <= c1; x++) if (hash(x, eave, 31) < 0.3) M.put('ss', x, eave + 1, hash(x, eave, 32) < 0.5 ? '▾' : '▿', true)
}

// gable-front house: steep roof, snow and a roof board along both slopes
function gableHouse(cx: number, peak: number, half: number, floor: number, wall: string) {
  const bm = shape(cx - half - 3, peak, cx + half + 3, floor, (X, Y) => {
    const d = Math.abs(X - cx - 0.5)
    const t = Y - peak - d
    if (t < 0 || d > half + 2.6) return ''
    if (t < 1.4) return 's'
    if (t < 2.1) return 'b'
    return d <= half + 0.5 ? 'w' : ''
  })
  M.bits(cx - half - 3, peak, bm, { s: 'sn', b: 'rf', w: wall })
  siding(wall, peak + half + 1, floor, peak)
}

function chimney(c: number, top: number, bottom: number, w = 2) {
  for (let y = top; y <= bottom; y++) for (let x = c; x < c + w; x++) M.put('ch', x, y, (y + x) % 2 ? '█' : '▓')
  M.str('sn', c - 1, top - 1, '▗' + '▄'.repeat(w) + '▖')
}

// pine with snow caps; lights are added by lightsOn()
const PINES: { cx: number; top: number; tiers: number[] }[] = []
function pine(cx: number, top: number, tiers: number[], star = false) {
  PINES.push({ cx, top, tiers })
  let y = top
  if (star) M.put('ist', cx, y - 1, '★')
  let w0 = 0
  tiers.forEach((h, t) => {
    for (let j = 0; j < h; j++) {
      const hw = w0 + j
      const snow = j === 0 || (j === 1 && t === 0)
      for (let x = cx - hw; x <= cx + hw; x++) M.put(snow ? 'sn' : 'pt', x, y, '█')
      M.put(snow ? 'sn' : 'pt', cx - hw - 1, y, '◢')
      M.put(snow ? 'sn' : 'pt', cx + hw + 1, y, '◣')
      if (!snow && j === h - 1) {
        // snow resting on the tier's lower edge tips
        M.put('sn', cx - hw - 1, y, '▗')
        M.put('sn', cx + hw + 1, y, '▖')
      }
      y++
    }
    w0 = Math.max(1, Math.round((w0 + h) * 0.55))
  })
  M.put('tk', cx, y, '█')
  return y
}
// light strings: every second row, alternating two colors per row
function lightsOn() {
  for (const p of PINES) {
    let y = p.top
    let w0 = 0
    p.tiers.forEach((h, t) => {
      for (let j = 0; j < h; j++) {
        const hw = w0 + j
        if (j >= 1 && (y + t) % 2 === 0 && hw >= 1) {
          let n = 0
          for (let x = p.cx - hw; x <= p.cx + hw; x++) {
            if ((x + 2 * y) % 3 !== 0) continue
            const pair = (y >> 1) % 2 ? ['l1', 'l2'] : ['l3', 'l4']
            M.put(pair[n++ % 2], x, y, '●', true)
          }
        }
        y++
      }
      w0 = Math.max(1, Math.round((w0 + h) * 0.55))
    })
  }
}

function buildVillage() {
  // ---------------- left: house A (side-on, mostly under the sidebar)
  sideHouse(0, 20, 21, 26, 41, 'wa')
  windowAt(3, 29, 5, 3)
  windowAt(13, 29, 5, 3)
  windowAt(8, 35, 5, 3)
  // ---------------- left: house B (gable front), chimney on its right slope
  chimney(38, 13, 19)
  gableHouse(33, 16, 9, 41, 'wb')
  M.put('wy', 33, 21, '◉')
  windowAt(26, 28, 5, 3)
  windowAt(36, 28, 5, 3)
  // ---------------- right: house R (side-on, big window)
  chimney(119, 11, 17)
  chimney(139, 11, 17)
  sideHouse(108, 146, 16, 23, 41, 'wa', false)
  // big window frame: interior drawn by the room grid
  for (let x = 113; x <= 139; x++) {
    M.put('wf', x, 26, '▄')
    M.put('wf', x, 39, '▀')
    M.put('sn', x, 39, '▄', true)
  }
  for (let y = 27; y <= 38; y++) {
    for (let x = 114; x <= 138; x++) M.clear(x, y)
    M.put('wf', 113, y, '▐')
    M.put('wf', 139, y, '▌')
    M.put('wf', 126, y, '┃')
  }
  // frost in the pane corners
  M.str('sn', 114, 38, '▆▄▂', true)
  M.str('sn', 124, 38, '▂▄', true)
  M.str('sn', 127, 38, '▄▂', true)
  M.str('sn', 136, 38, '▂▄▆', true)
  // small window right of the big one
  // eave light string on house R
  for (let x = 108; x <= 146; x += 2) M.put(['l1', 'l2', 'l3', 'l4'][(x / 2) % 4], x, 24, '●', true)
  // ---------------- sack of gifts perched on the left chimney rim
  M.bits(
    115,
    7,
    [
      '....GG.RR...',
      '...GGGGRRR..',
      '....GGtRR...',
      '.....ttt....',
      '....pppppp..',
      '...pppppppp.',
      '..pppppppppp',
      '..pppppppppp',
    ],
    { G: 'g3', R: 'g1', t: 'gr', p: 'sa' },
    false,
  )
  // ---------------- pines
  pine(8, 24, [4, 5, 7]) // under the sidebar
  pine(39, 30, [3, 4, 5], true)
  pine(143, 27, [3, 5, 6], true)
  pine(106, 33, [3, 4])
  lightsOn()
  // ---------------- snowman, left front
  // three stacked snowballs, a top hat, coal eyes and buttons, a carrot nose
  {
    const sx = 28.3 * CW // center x in px
    const ell = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
    const bm = shape(24, 28, 35, 41, (X, Y) => {
      const x = X * CW
      const y = Y * LH
      if (y > 560 && y < 596 && Math.abs(x - sx) < 15) return 'k' // crown
      if (y > 594 && y < 603 && Math.abs(x - sx) < 27) return 'k' // brim
      if (Math.abs(y - 618) < 5 && Math.abs(Math.abs(x - sx) - 8) < 3) return 'k' // eyes
      if (Math.abs(y - 626) < 5 && x > sx + 2 && x < sx + 26) return 'c' // carrot
      if (Math.abs(y - 648) < 5 && Math.abs(x - sx) < 25) return 'r' // scarf
      if (y > 648 && y < 676 && x > sx - 22 && x < sx - 13) return 'r' // scarf tail
      if (Math.abs(y - 680) < 4 && Math.abs(x - sx) < 4) return 'k' // button
      if (ell(x, y, sx, 622, 22, 24)) return 's'
      if (ell(x, y, sx, 684, 32, 34)) return 's'
      if (ell(x, y, sx, 734, 44, 32)) return 's'
      return ''
    })
    M.bits(24, 28, bm, { k: 'hk', s: 'sn', c: 'cr', r: 'sc' })
  }
  // ---------------- gifts in the snow, right front
  M.art(113, 40, [' ∞   ∞  ∞ ', '█▌█ ▐██ ██▌', '█▌█ ▐██ ██▌'], [' b   b  b ', 'aga cgc eee', 'aga cgc eee'], { a: 'g1', b: 'gr', c: 'g2', e: 'g3', g: 'gr' })
  M.art(31, 41, ['▐█▌'], ['cgc'], { c: 'g2', g: 'gr' })
  // ---------------- snow bank along the margins
  for (let x = 0; x < 148; x++) {
    if (x > 46 && x < 101) continue
    const g = '▆▇█▇▆▅▆▇'[(x * 5 + 3) % 8]
    if (!/^g/.test(M.at(x, 42)))
      M.put('sn', x, 42, g)
  }
}

// ------------------------------------------------------------------ moon
function buildMoon(): string {
  const G = grid('mo', 18, 0, 0, 148, 20)
  const cx = 800
  const cy = 168
  const R = 140
  const pw = G.cw / 2
  const ph = G.lh / 2
  const cols = Math.ceil((2 * R) / pw) + 4
  const rows = Math.ceil((2 * R) / ph) + 4
  const x0 = Math.floor((cx - R) / G.cw) * 2 - 2
  const y0 = Math.floor((cy - R) / G.lh) * 2 - 2
  const disc: string[] = []
  const mare: string[] = []
  const craters = [
    [-50, -38, 36],
    [34, 30, 30],
    [52, -60, 15],
  ]
  for (let j = 0; j < rows; j++) {
    let d = ''
    let m = ''
    for (let i = 0; i < cols; i++) {
      const x = (x0 + i + 0.5) * pw
      const y = (y0 + j + 0.5) * ph
      const inside = Math.hypot(x - cx, y - cy) < R
      d += inside ? 'm' : '.'
      const inC = craters.some(([dx, dy, r]) => Math.hypot(x - cx - dx, y - cy - dy) < r)
      m += inside && inC ? 'c' : '.'
    }
    disc.push(d)
    mare.push(m)
  }
  G.bits(x0 / 2, y0 / 2, disc, { m: 'mn' })
  G.bits(x0 / 2, y0 / 2, mare, { c: 'mc' })
  return G.emit(['mn', 'mc'])
}

// ------------------------------------------------------------------ the room
// seen through the big window: tree with lights and a star, gifts, fireplace
const RFS = 12
function buildRoom(): string {
  const ox = 114 * CW
  const oy = 27 * LH
  const G = grid('rm', RFS, ox, oy, 38, 19)
  // floor
  for (let x = 0; x < 38; x++) {
    G.put('ifl', x, 16, '▄')
    G.put('ifl', x, 17, '█')
    G.put('ifl', x, 18, '█')
  }
  // tree: three tiers, pixel bitmap, center at pixel 17
  const bm: string[] = []
  const tiers = [
    [0, 8, 1, 7],
    [6, 16, 3, 11],
    [13, 26, 5, 16],
  ] // y0, y1, w at y0, w at y1 (half widths in px)
  for (let y = 0; y < 28; y++) {
    let hw = -1
    for (const [a, b, w0, w1] of tiers) if (y >= a && y < b) hw = Math.max(hw, w0 + ((w1 - w0) * (y - a)) / (b - a))
    let row = ''
    for (let x = 0; x < 36; x++) row += hw >= 0 && Math.abs(x + 0.5 - 18) <= hw ? 't' : '.'
    bm.push(row)
  }
  for (let y = 26; y < 30; y++) bm.push('...............' + (y < 28 ? '...ppp' : '.pppppp') + '...............')
  G.bits(0, 2, bm, { t: 'it', p: 'ip' })
  // star
  G.put('ist', 8, 1, '★')
  // lights on garland lines
  const pts = [
    [8, 4, 0], [10, 4, 1],
    [7, 6, 2], [9, 6, 3],
    [6, 8, 1], [8, 8, 0], [11, 8, 1],
    [5, 10, 3], [8, 10, 2], [12, 10, 3],
    [4, 12, 0], [7, 12, 1], [10, 12, 0], [13, 12, 1],
  ]
  for (const [c, r, k] of pts) G.put(['l1', 'l2', 'l3', 'l4'][k], c, r, '•', true)
  // gifts under the tree
  G.art(0, 13, [' ∞      ', '▐█▌  ∞  ', '▐█▌ ▐█▌ ▄▄'], [' b      ', 'aga  b  ', 'aga cgc ee'], { a: 'g1', b: 'gr', c: 'g2', e: 'g3', g: 'gr' }, true)
  G.art(12, 14, ['  ∞ ', '▐██▌', '▐██▌'], ['  b ', 'eeee', 'eeee'], { e: 'g3', b: 'gr' }, true)
  G.art(12, 14, ['', ' ▐ ', ' ▐ '], ['', ' g ', ' g '], { g: 'gr' }, true)
  // fireplace: mantel, stone surround, arched opening, fire, logs
  for (let x = 20; x <= 37; x++) G.put('fm', x, 6, '▀')
  for (let y = 7; y <= 16; y++)
    for (let x = 21; x <= 36; x++) G.put('fs', x, y, (x + y * 2) % 5 === 0 ? '▓' : '█')
  const arch = ['  ▗▄▄▄▄▄▖  ', ' ▟███████▙ ', '▐█████████▌']
  G.art(24, 9, arch, ['  ooooooo  ', ' ooooooooo ', 'ooooooooooo'], { o: 'fo' }, true)
  for (let y = 12; y <= 16; y++) G.str('fo', 24, y, '▐█████████▌', true)
  G.str('fi', 26, 13, ' ▲ ▴▲ ', true)
  G.str('fi', 25, 14, ' ▟█▙▟█▙▖', true)
  G.str('fj', 26, 15, ' ▲▴▲▴▲', true)
  G.str('fm', 25, 16, '▄▬▬▬▬▬▬▄', true)
  // stockings hang from the mantel
  const stock = ['www.', 'www.', 'sss.', 'sss.', 'sss.', 'ssss', 'sssss', '.ssss']
  G.bits(22, 7, stock.map((l) => l.replace(/s/g, 'r')), { w: 'cuf', r: 'g1' })
  G.bits(27, 7, stock.map((l) => l.replace(/s/g, 'g')), { w: 'cuf', g: 'g3' })
  G.bits(32, 7, stock.map((l) => l.replace(/s/g, 'r')), { w: 'cuf', r: 'g1' })
  // a wreath above the mantel
  G.str('it', 28, 2, '▄▀▀▄')
  G.str('it', 27, 3, '▐    ▌')
  G.str('it', 28, 4, '▀▄▄▀')
  G.str('g1', 29, 4, '∞', true)
  // tree lights twinkle in sequence, fire flickers, star pulses
  const html = G.emit(['ifl', 'it', 'ip', 'fs', 'fo', 'fm', 'fi', 'fj', 'g1', 'g2', 'g3', 'gr', 'cuf', 'l1', 'l2', 'l3', 'l4', 'ist'], (n, r, i) => {
    if (/^l\d$/.test(n)) return `will-change:opacity;filter:var(--lg);color:var(--${n});animation:tw 2.4s ease-in-out ${f1(-(+n[1] * 0.6 + r * 0.17))}s infinite`
    if (n === 'fi' || n === 'fj') return `transform-box:fill-box;transform-origin:50% 100%;animation:${['fire', 'heat'].map((k) => `${k} ${f1(0.9 + i * 0.23)}s ${k === 'fire' ? 'linear' : 'ease-in-out'} ${f1(-i * 0.4)}s infinite alternate`).join()};will-change:transform,opacity`
    if (n === 'ist') return 'transform-box:fill-box;transform-origin:50% 50%;filter:drop-shadow(0 0 4px var(--ist));animation:pulse 2.6s linear infinite,shine 2.6s ease-in-out infinite;will-change:transform,opacity'
    return ''
  })
  // the glow of the hearth: the wall, and a dark copy over it that comes and goes
  const bg = `<rect class="rbg"/><rect class="rbg rdm"/>`
  add(`.rbg{x:${f1(ox)}px;y:${f1(oy)}px;width:${f1(25 * CW)}px;height:${12 * LH}px;fill:url(#room-grad)}`)
  add('.rdm{fill:#000;opacity:0;will-change:opacity;animation:hearth 3.1s steps(8,end) infinite}@keyframes hearth{0%,33%,67%,100%{opacity:0}17%{opacity:.1}50%{opacity:.14}83%{opacity:.07}}')
  return bg + html
}

// ------------------------------------------------------------------ sprite
// The sleigh team, drawn in a quadrant-pixel grid and stretched 1.661x on x
// so every pixel is square (S/2). Facing right. Leg frames swap on a timer,
// odd and even reindeer out of phase.
const SFS = 7.2
const DEER = [
  '..................a.....a.....',
  '...................a..a..a.a..',
  '.................a..a.a.aa.a..',
  '..................a.aa.aaa....',
  '...................aaa.aa.....',
  '....................aaaa......',
  '.....................bbb......',
  '....................bbbbbbb...',
  '....................bbbbbbbb..',
  '...................bbbbb.bb...',
  '..................bbbb........',
  '.................gbbb.........',
  '...ww..........bbgbb..........',
  '....bbbbbbbbbbbbbgbb..........',
  '...bbbbbbbbbbbbbbbbb..........',
  '...bbbbbbbbbbbbbbbb...........',
  '....bbbbbbbbbbbbbbb...........',
  '.....bbbbbbbbbbbbb............',
]
const LEGS_A = [
  '....bb..........bbb...........',
  '...bb.............bb..........',
  '..bb...............bb.........',
  '.bb.................bb........',
  'kk...................kk.......',
  '..............................',
]
const LEGS_B = [
  '......bb.......bb.............',
  '.......bb.....bb..............',
  '......bb.......bb.............',
  '.....bb.......bb..............',
  '.....kk.......kk..............',
  '..............................',
]
const SLEIGH = [
  '..........................................',
  '....w.....................................',
  '...www....................................',
  '....wrr...rrrr............................',
  '......rrrrrrrrr...........................',
  '...........rrrrr..........................',
  '..........wwwwwww.........................',
  '..GG......wwhhhhhh........................',
  '.GGGG....wwwhhhhhhh.......................',
  'pGGGGpp..wwwwwwwwww.......................',
  'ppppppp..rwwwwwwwwr.......................',
  'pppppppprrrwwwwwwrrr......................',
  'ppppppprrrrrwwwwrrrrrrrr..................',
  'pppppprrrrrrrwwrrrrrrrrkk.................',
  'gggggggggggggggggggggggkkgggggggggggggggggg',
  'SSSSSSSSSSSSSSSSSSSSSSSSSSS.........gggg...',
  'SSSSSSSSSSSSSSSSSSSSSSSSSSSS......gg...gg..',
  '.SSSSSSSSSSSSSSSSSSSSSSSSSSSSS...gS.....g..',
  '.SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS..gg.g..',
  '..SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS...ggg..',
  '..SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS.......',
  '...SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS........',
  '....ggggggggggggggggggggggggggggggg.......',
  '......g.........g.........g..............',
  '......g.........g.........g..............',
  'gg..gggggggggggggggggggggggggggggggggg.....',
  '..gggggggggggggggggggggggggggggggggggg.....',
  '.....................................gg....',
]
function buildSprite(): { html: string; w: number; h: number } {
  const DX = 44 // first reindeer x (px)
  const DY = 6 // reindeer y (px)
  const STEP = 31
  const N = 4
  const WIDTH = DX + STEP * (N - 1) + 30
  const HGT = 34
  const canvas: string[][] = Array.from({ length: HGT }, () => Array(WIDTH).fill('.'))
  const stamp = (bm: string[], x0: number, y0: number, remap: Record<string, string> = {}) =>
    bm.forEach((line, y) =>
      [...line].forEach((ch, x) => {
        if (ch === '.') return
        const yy = y0 + y
        const xx = x0 + x
        if (yy >= 0 && yy < HGT && xx >= 0 && xx < WIDTH) canvas[yy][xx] = remap[ch] || ch
      }),
    )
  stamp(SLEIGH, 0, 4)
  for (let i = 0; i < N; i++) {
    const x = DX + i * STEP
    stamp(DEER, x, DY)
    stamp(i % 2 ? LEGS_B : LEGS_A, x, DY + 18, { b: 'x', k: 'X' })
  }
  // second frame canvas for the other leg phase
  const canvas2: string[][] = Array.from({ length: HGT }, () => Array(WIDTH).fill('.'))
  for (let i = 0; i < N; i++) {
    const x = DX + i * STEP
    const bm = i % 2 ? LEGS_A : LEGS_B
    bm.forEach((line, y) =>
      [...line].forEach((ch, xx) => {
        if (ch === '.') return
        const Y = DY + 18 + y
        if (Y < HGT) canvas2[Y][x + xx] = ch === 'b' ? 'y' : 'Y'
      }),
    )
  }
  // reins: a gold line from the mitten to each collar
  for (let x = 25; x < DX + STEP * (N - 1) + 17; x++) {
    const y = DY + 12 + (x < DX + 17 ? Math.round(((DX + 17 - x) / (DX + 17 - 25)) * 5) : 0)
    if (canvas[y][x] === '.') canvas[y][x] = 'g'
  }
  const G = grid('sp', SFS, 0, 0, Math.ceil(WIDTH / 2) + 1, HGT / 2 + 1)
  const map = { b: 'rd', a: 'an', w: 'fu', r: 'su', k: 'bk', h: 'fu', S: 'sl', g: 'go', p: 'sp', G: 'g3', x: 'lx', X: 'lxk', y: 'ly', Y: 'lyk' }
  G.bits(0, 0, canvas.map((r) => r.join('')), map)
  G.bits(0, 0, canvas2.map((r) => r.join('')), map)
  const fills: Record<string, string> = { lx: 'var(--rd)', ly: 'var(--rd)', lxk: 'var(--bk)', lyk: 'var(--bk)', g3: 'var(--sg)' }
  const html = G.emit(
    ['sp', 'g3', 'sl', 'go', 'su', 'fu', 'bk', 'rd', 'an', 'lx', 'lxk', 'ly', 'lyk'],
    (n) => (n[0] === 'l' ? `will-change:opacity;animation:${n.slice(0, 2)} .5s steps(1,end) infinite${n[1] === 'y' ? ';opacity:0' : ''}` : ''),
    (n) => fills[n] || `var(--${n})`,
  )
  return { html, w: WIDTH * 3.6, h: HGT * 3.6 }
}

// sparkle trail behind the sleigh: short segments, each one twinkling
function buildTrail(): string {
  const segs = 8
  const kids: string[] = []
  for (let i = 0; i < segs; i++) {
    let s = ''
    for (let k = 0; k < 6; k++) {
      const h = hash(i, k, 41)
      s += h < 0.3 ? '✦' : h < 0.55 ? '⋆' : h < 0.85 ? '·' : ' '
    }
    kids.push(`<text>${s}</text>`)
    const fs = 22 - i * 1.3
    const x = -6 - (i + 1) * 54
    const y = 72 + i * 6 + Math.sin(i * 0.9) * 7
    add(`.trl>:nth-child(${i + 1}){transform:translate(${f1(x)}px,${f1(y)}px);fill-opacity:${f1(1 - i / (segs + 2))};font-size:${f1(fs)}px;animation:spk ${f1(0.9 + (i % 3) * 0.3)}s ease-in-out ${f1(-i * 0.31)}s infinite alternate}`)
  }
  add('.trl{fill:var(--tr)}.trl>text{filter:var(--trg);will-change:opacity}')
  return `<g class="trl">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ smoke
function buildSmoke(): string {
  const chim = [
    [39 * CW, 12 * LH],
    [140 * CW, 10 * LH],
  ]
  const kids: string[] = []
  chim.forEach(([x, y], ci) => {
    for (let p = 0; p < 3; p++) {
      kids.push('<g><g><text>●</text></g></g>')
      add(`.smk>:nth-child(${kids.length}){--at:translate(${f1(x - 6)}px,${f1(y + 6)}px);--dl:${f1(-(p * 2.4 + ci * 1.3))}s}`)
    }
  })
  // the puff slides and fades as a layer; its glyph grows in steps inside it
  add('.smk{fill:var(--sm)}.smk>g{opacity:0;transform:var(--at);will-change:transform,opacity;animation:puff 7.2s ease-out var(--dl) infinite}.smk>g>g{filter:blur(3px)}.smk text{font-size:22px;animation:grow 7.2s linear var(--dl) infinite}')
  const go = (x: number, y: number) => `transform:var(--at) translate(${x}px,${y}px) rotate(.001deg)`
  add(`@keyframes puff{0%{${go(0, 0)};opacity:0}12%{opacity:var(--smo)}35%{${go(2, -50)}}60%{${go(-16, -96)}}100%{${go(-6, -170)};opacity:0}}`)
  const SIZE = [[0, 22], [35, 40], [60, 58], [100, 92]]
  let grow = ''
  for (let k = 0; k < 3; k++) {
    const [p0, s0] = SIZE[k]
    const [p1, s1] = SIZE[k + 1]
    for (let i = 0; i < 4; i++) grow += `${f1(p0 + ((p1 - p0) * i) / 4)}%{font-size:${f1(s0 + (s1 - s0) * out(i / 4))}px;animation-timing-function:steps(${k < 2 ? 4 : 6},end)}`
  }
  add(`@keyframes grow{${grow}100%{font-size:92px}}`)
  return `<g class="smk">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ snow
function snowTile(id: string, w: number, h: number, n: number, fs: number, glyphs: string[], seed: number): string {
  const kids: string[] = []
  const cols = Math.floor(w / (fs * 0.602))
  for (let i = 0; i < n; i++) {
    let s = ''
    for (let k = 0; k < cols - 1; k++) s += hash(k, i, seed) < 0.09 ? glyphs[Math.floor(hash(k, i, seed + 1) * glyphs.length)] : ' '
    const a = s.length - s.trimStart().length
    if (!s.trim()) continue
    kids.push(`<text>${s.trim()}</text>`)
    add(`#${id}>:nth-child(${kids.length}){transform:translate(${f1(a * fs * 0.602)}px,${f1(fs + (i / n) * (h - fs * 1.2))}px)}`)
  }
  add(`#${id}{font-size:${fs}px;fill:var(--fl)}`)
  return `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${kids.join('')}</pattern>`
}

// ------------------------------------------------------------------ build
export function christmasEveSvg(): string {
  css = []
  PINES.length = 0
  for (const k of Object.keys(M.L)) M.L[k].fill(' ')

  buildStars()
  buildFar()
  buildVillage()
  const moon = buildMoon()
  const room = buildRoom()
  const sprite = buildSprite()
  const trail = buildTrail()

  const LIGHTS = ['l1', 'l2', 'l3', 'l4']
  const main = M.emit(
    ['st', 'fv', 'fw', 'sd', 'wa', 'wb', 'ch', 'rf', 'wy', 'wf', 'ss', 'sn', 'sa', 'g1', 'g2', 'g3', 'gr', 'pt', 'tk', 'hk', 'sc', 'cr', ...LIGHTS, 'ist'],
    (n, r, i) => {
      if (n === 'st') return `will-change:opacity;animation:tw ${f1(2.2 + (i % 4) * 0.7)}s ease-in-out ${f1(-i * 0.9)}s infinite;opacity:var(--sto)`
      if (n === 'wy') return `will-change:opacity;filter:var(--gw);animation:flick ${f1(2.3 + (i % 5) * 0.41)}s steps(6,end) ${f1(-i * 0.7)}s infinite`
      if (LIGHTS.includes(n)) return `will-change:opacity;color:var(--${n});filter:var(--lg);animation:tw 2.8s ease-in-out ${f1(-(LIGHTS.indexOf(n) * 0.7 + r * 0.23))}s infinite`
      if (n === 'ist') return 'transform-box:fill-box;transform-origin:50% 50%;filter:drop-shadow(0 0 4px var(--ist));animation:pulse 2.6s linear infinite,shine 2.6s ease-in-out infinite;will-change:transform,opacity'
      if (n === 'fw') return 'opacity:.75'
      return ''
    },
  )

  // flight path of the sprite's top-left corner, in viewBox px
  const T = 34
  const path = [
    [0, -1250, 150],
    [18, -420, 116],
    [36, 470, 92],
    [52, 1180, 104],
    [66, 1700, 136],
    [100, 1700, 136],
  ]
  const P0 = 33.5 // the still: the sleigh in front of the moon
  add(`@keyframes fly{${path.map(([p, x, y]) => `${p}%{transform:translate(${x}px,${y}px) rotate(.001deg)}`).join('')}}`)
  // the still (also the reduced-motion pose): interpolate the path at P0
  const k = path.findIndex(([p]) => p > P0)
  const [pa, xa, ya] = path[k - 1]
  const [pb, xb, yb] = path[k]
  const u = (P0 - pa) / (pb - pa)
  add(`.fly{will-change:transform;transform:translate(${f1(xa + (xb - xa) * u)}px,${f1(ya + (yb - ya) * u)}px);animation:fly ${T}s linear ${f1((-P0 / 100) * T)}s infinite}`)
  add('.bob{will-change:transform;animation:bob 1.3s ease-in-out infinite alternate}@keyframes bob{from{transform:translate(0,-3px) rotate(.001deg)}to{transform:translate(0,4px) rotate(.001deg)}}')
  add(`.sp{transform:scale(1.661,1)}`)
  add('@keyframes lx{0%{opacity:1}50%{opacity:0}}@keyframes ly{0%{opacity:0}50%{opacity:1}}')

  const defs =
    '<linearGradient id="sky-grad" x2="0" y2="1"><stop/><stop offset=".38"/><stop offset=".66"/><stop offset=".77"/></linearGradient>' +
    '<linearGradient id="field-grad" x2="0" y2="1"><stop/><stop offset="1"/></linearGradient>' +
    '<radialGradient id="halo-grad"><stop offset=".45"/><stop offset=".62"/><stop offset="1"/></radialGradient>' +
    '<radialGradient id="room-grad" cx=".72" cy=".75" r=".8"><stop/><stop offset="1"/></radialGradient>' +
        '<radialGradient id="spill-grad"><stop/><stop offset="1"/></radialGradient>' +
    '<linearGradient id="snow-fade"><stop offset=".2"/><stop offset=".34"/><stop offset=".66"/><stop offset=".8"/></linearGradient>' +
    '<mask id="snow-mask"><rect class="smr"/></mask>' +
    snowTile('snow-a', 190, 190, 5, 11, ['·', '•', '·', '∙', '*'], 51) +
    snowTile('snow-b', 320, 320, 4, 17, ['❄', '❅', '•', '❆', '*'], 52)

  add('#sky-grad>:nth-child(1){stop-color:var(--s1)}#sky-grad>:nth-child(2){stop-color:var(--s2)}#sky-grad>:nth-child(3){stop-color:var(--s3)}#sky-grad>:nth-child(4){stop-color:var(--s4)}')
  add('#field-grad>:nth-child(1){stop-color:var(--f1)}#field-grad>:nth-child(2){stop-color:var(--f2)}')
  add('#halo-grad>:nth-child(1){stop-color:var(--hl)}#halo-grad>:nth-child(2){stop-color:var(--hl);stop-opacity:.35}#halo-grad>:nth-child(3){stop-color:var(--hl);stop-opacity:0}')
  add('#room-grad>:nth-child(1){stop-color:var(--ib1)}#room-grad>:nth-child(2){stop-color:var(--ib2)}')
  add('#spill-grad>:nth-child(1){stop-color:#ffc35e;stop-opacity:var(--glo)}#spill-grad>:nth-child(2){stop-color:#ffc35e;stop-opacity:0}')
  add('#snow-fade>:nth-child(1),#snow-fade>:nth-child(4){stop-color:#fff}#snow-fade>:nth-child(2),#snow-fade>:nth-child(3){stop-color:#fff;stop-opacity:.32}')
  add('.sky{width:1600px;height:900px;fill:url(#sky-grad)}')
  add('.field{y:688px;width:1600px;height:212px;fill:url(#field-grad)}')
  add('.halo{cx:800px;cy:168px;r:290px;fill:url(#halo-grad)}')
  add(`.spill{will-change:opacity;cx:${f1(126.5 * CW)}px;cy:772px;rx:230px;ry:46px;fill:url(#spill-grad);animation:flick 3.1s steps(8,end) infinite}`)
  add('.smr{x:0;y:0;width:1600px;height:900px;fill:url(#snow-fade)}')
  add('.snw{mask:url(#snow-mask);fill:var(--fl);opacity:var(--flo)}.snw *{will-change:transform}.sa1 rect{x:0;y:-380px;width:1800px;height:1290px}.sb1 rect{x:-20px;y:-640px;width:1640px;height:1550px}')
  add('.sa1 rect{fill:url(#snow-a);animation:sa 15s linear infinite}@keyframes sa{from{transform:translate(0,0) rotate(.001deg)}to{transform:translate(-190px,380px) rotate(.001deg)}}')
  add('.sb1{animation:sway 5s ease-in-out infinite alternate}@keyframes sway{from{transform:translate(-14px,0) rotate(.001deg)}to{transform:translate(14px,0) rotate(.001deg)}}')
  add('.sb1 rect{fill:url(#snow-b);animation:sb 11s linear infinite}@keyframes sb{from{transform:translate(0,0) rotate(.001deg)}to{transform:translate(0,640px) rotate(.001deg)}}')
  add('.mo{filter:drop-shadow(0 0 10px var(--hl))}')
  // shared keyframes
  add('@keyframes tw{0%,100%{opacity:1}50%{opacity:.25}}')
  add('@keyframes flick{0%{opacity:1}17%{opacity:.82}33%{opacity:.95}50%{opacity:.78}67%{opacity:1}83%{opacity:.88}}')
  stepped('fire', 6, 2, inOut, (t) => `scale(${r3(1 + 0.04 * t)},${r3(0.82 + 0.3 * t)})`)
  add('@keyframes heat{from{opacity:.85}to{opacity:1}}')
  stepped('pulse', 12, 3, (x) => inOut(1 - Math.abs(2 * x - 1)), (t) => `scale(${r3(1 + 0.28 * t)})`)
  add('@keyframes shine{0%,100%{opacity:.85}50%{opacity:1}}')
  add('@keyframes spk{from{opacity:.4}to{opacity:1}}')

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}'
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const body = [
    `<defs>${defs}</defs>`,
    '<rect class="sky"/>',
    '<circle class="halo"/>',
    moon,
    '<rect class="field"/>',
    '<ellipse class="spill"/>',
    room,
    main,
    buildSmoke(),
    `<g class="fly"><g class="bob">${trail}${sprite.html}</g></g>`,
    '<g class="snw"><g class="sa1"><rect/></g><g class="sb1"><rect/></g></g>',
  ]
  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${head}${css.join('')}${reduce}</style>${body.join('')}</svg>`
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/ ').replace(/\*\//g, ' /')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
