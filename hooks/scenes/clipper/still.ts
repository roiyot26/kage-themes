// @ts-nocheck
// clipper.ts - "Clipper": a three-masted tall ship under full sail at sea,
// drawn in block, quadrant and line glyphs as one CSS-animated SVG.
// Dependency-free and deterministic: clipperSvg() returns the same string on
// every call.
//
// Composition (1600x900, horizon at y 660):
//  - right margin: the ship, sailing left. Hull, masts and bellied square
//    sails are a quadrant-block pixel canvas (two pixels per glyph each way);
//    yards, bowsprit and rigging are single rotated rows of line glyphs.
//  - left margin: a distant headland with a lighthouse, the sun (day) or the
//    moon (night) above it and its glitter path on the water below.
//  - top band: clouds (two shapes reused with <use>), gulls, stars at night.
//  - bottom: rolling wave rows in perspective; a soft haze calms the middle.
// Light: bright day, deep blue sea with white caps, white canvas.
// Dark: starry night, moonlight path, lit stern lantern, pale grey-blue
// sails, the lighthouse beam turning.
//
// Host budget (same as forest.ts): every glyph row is one attribute-less
// <text> placed and colored by a `parent>:nth-child(i)` rule; repeats are
// <use>; glows are CSS drop-shadow; no ( ) [ ] { } after </style>.
// Grid metrics follow Menlo: advance .602em, full block .77em above the
// baseline to .25em below.

const W = 1600
const H = 900
const HOR = 660
const DEG = 180 / Math.PI
const ADV = 0.602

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
  const s = String(Math.round(v * 1000) / 1000)
  return s === '-0' ? '0' : s
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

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
  // a straight rigging-like line of one glyph from (x1,y1) to (x2,y2),
  // stretched to the exact length
  const line = (x1: number, y1: number, x2: number, y2: number, ch: string, fs: number, decl = '') => {
    const L = Math.hypot(x2 - x1, y2 - y1)
    const ang = Math.atan2(y2 - y1, x2 - x1) * DEG
    const n = Math.max(1, Math.round(L / (fs * ADV)))
    const sx = L / (n * fs * ADV)
    raw(
      `<text>${esc(ch.repeat(n))}</text>`,
      `transform:translate(${f1(x1)}px,${f1(y1)}px) rotate(${f1(ang)}deg) translate(0,${f1(fs * 0.26)}px) scale(${f2(sx)},1);font-size:${fs}px${decl ? ';' + decl : ''}`,
    )
  }
  return { sel, kids, raw, at, line, html: () => kids.join('') }
}

// ------------------------------------------------------------------ pixel canvas
// Two pixels per glyph each way; one <text> per (glyph row, color role).
const QUAD = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'
function canvas(x0: number, y0: number, fs: number, cols: number, rows: number) {
  const cw = fs * ADV
  const lh = fs
  const pw = cols * 2
  const ph = rows * 2
  const px: (string | null)[] = Array(pw * ph).fill(null)
  const order: string[] = []
  const paint = (pred: (x: number, y: number) => string | null) => {
    for (let j = 0; j < ph; j++)
      for (let i = 0; i < pw; i++) {
        const role = pred(x0 + (i + 0.5) * (cw / 2), y0 + (j + 0.5) * (lh / 2))
        if (!role) continue
        if (!order.includes(role)) order.push(role)
        px[j * pw + i] = role
      }
  }
  const emit = (b: ReturnType<typeof box>, decl: (role: string, r: number) => string = () => '') => {
    const q = (j: number, i: number, role: string) => (px[j * pw + i] === role ? 1 : 0)
    for (let r = 0; r < rows; r++)
      for (const role of order) {
        let s = ''
        for (let c = 0; c < cols; c++)
          s += QUAD[q(2 * r, 2 * c, role) | (q(2 * r, 2 * c + 1, role) << 1) | (q(2 * r + 1, 2 * c, role) << 2) | (q(2 * r + 1, 2 * c + 1, role) << 3)]
        const t = s.trimEnd()
        if (!t.trim()) continue
        const a = t.length - t.trimStart().length
        const ex = decl(role, r)
        b.at(x0 + a * cw, y0 + r * lh + 0.77 * fs, t.trimStart(), `fill:var(--${role})${ex ? ';' + ex : ''}`)
      }
  }
  return { paint, emit, cw, lh }
}

// ------------------------------------------------------------------ palette
const LIGHT: Record<string, string> = {
  sk0: '#2f86d3', sk1: '#86c1ea', sk2: '#dbeef8', se0: '#5a99c6', se1: '#174c80',
  hzl: '#ffffff', hzlo: '.7',
  wv: '#1f5a92', wv2: '#4b8cc2', wc: '#f4fbff', wco: '.8',
  gl: '#ffffff', sun: '#fffbe8', sun2: '#fffbe8', sung: 'drop-shadow(0 0 22px #ffe9a3) drop-shadow(0 0 6px #fff3c4)',
  c1: '#ffffff', c2: '#d5e7f4', clo: '.96',
  st: '#ffffff', sto: '0',
  gu: '#3a4756',
  hd: '#7f9f9c', hd2: '#9dbb98', hf: '#a9c6cf', hd3: '#cfd1c6', lt: '#f7f5ef', lr: '#c8483a', ll: '#f1e4b0', llg: 'none',
  bm: '#ffe3a0', bmo: '0',
  sl: '#fdfaf2', ss: '#d2cdc0', mt: '#4b3425', rg: '#4f4034', rgo: '.7', hl: '#1b222c', hs: '#ece2c8', hc: '#b8683c',
  pn: '#c8372d', ln: '#6a5530', lng: 'none', lrf: '#ffb84d', lro: '0',
  fm: '#ffffff', fmo: '.9', hr: '#0b2c50', hro: '.35',
  hz: '#d6e9f4', hzo: '.78',
}
const DARK: Record<string, string> = {
  sk0: '#02050d', sk1: '#071027', sk2: '#15274f', se0: '#0c1a38', se1: '#030813',
  hzl: '#4a5f8f', hzlo: '.6',
  wv: '#12234a', wv2: '#1b3263', wc: '#6b80aa', wco: '.7',
  gl: '#eef3fb', sun: '#eef2fa', sun2: '#c9d2e4', sung: 'drop-shadow(0 0 16px #8ea6d8) drop-shadow(0 0 4px #dfe7f7)',
  c1: '#1d2a49', c2: '#131c35', clo: '.92',
  st: '#e4ebf8', sto: '1',
  gu: '#7d8bab',
  hd: '#050a17', hd2: '#0d1830', hf: '#0b1531', hd3: '#0a1427', lt: '#2b3450', lr: '#3c2634', ll: '#ffd27a', llg: 'drop-shadow(0 0 6px #ffc45a) drop-shadow(0 0 16px #ffae3a)',
  bm: '#ffd98e', bmo: '.55',
  sl: '#b9c7dc', ss: '#7a8aa8', mt: '#2b3450', rg: '#4a5a80', rgo: '.95', hl: '#060a15', hs: '#56617f', hc: '#272231',
  pn: '#a9434b', ln: '#ffc55e', lng: 'drop-shadow(0 0 5px #ffb543) drop-shadow(0 0 14px #ff9a2a)', lrf: '#ffb84d', lro: '.75',
  fm: '#8fa4c9', fmo: '.7', hr: '#000000', hro: '.45',
  hz: '#060d20', hzo: '.78',
}

// ------------------------------------------------------------------ sky
function buildStars(): string {
  const b = box('.st')
  const glyphs = ['·', '·', '·', '˚', '•', '✦', '·', '·']
  for (let k = 0; k < 10; k++) {
    const y = 16 + k * 31
    const fs = 11
    const cw = fs * ADV
    let s = ''
    for (let c = 0; c < Math.floor(W / cw); c++) {
      const x = c * cw
      const mid = x > 440 && x < 1160
      let p = 0.075 - k * 0.004
      if (mid && y > 190) p *= 0.25
      if (Math.hypot(x - 360, y - 118) < 70) p = 0
      if (x > 1160 && y > 230) p *= 0.4
      s += hash(c, k, 5) < p ? glyphs[Math.floor(hash(c, k, 6) * glyphs.length)] : ' '
    }
    const t = s.trimEnd()
    const a = t.length - t.trimStart().length
    b.at(a * cw, y, t.trimStart(), `animation:tw ${f1(3 + hash(k, 1, 7) * 4)}s ease-in-out ${f1(-hash(k, 2, 7) * 5)}s infinite alternate`)
  }
  add('.st{font-size:11px;fill:var(--st);opacity:var(--sto)}@keyframes tw{from{opacity:1}to{opacity:.35}}')
  return `<g class="st">${b.html()}</g>`
}

function buildSun(): string {
  // sun by day, moon by night: one disc, a few maria that vanish in light
  const b = box('.sn')
  const fs = 62
  b.at(360 - fs * ADV * 0.5, 118 + fs * 0.3, '●', `font-size:${fs}px;fill:var(--sun);filter:var(--sung)`)
  b.at(344, 112, '•', 'font-size:15px;fill:var(--sun2)')
  b.at(362, 128, '•', 'font-size:11px;fill:var(--sun2)')
  b.at(368, 107, '·', 'font-size:14px;fill:var(--sun2)')
  return `<g class="sn">${b.html()}</g>`
}

// clouds: two blob shapes in <defs>, placed with <use>
function cloudShape(id: string, blobs: number[][], w: number, h: number, base: number): string {
  const fs = 10
  const cv = canvas(0, 0, fs, Math.ceil(w / (fs * ADV)), Math.ceil(h / fs))
  cv.paint((x, y) => {
    if (y > base) return null
    let inside = false
    for (const [cx, cy, r] of blobs) if (Math.hypot((x - cx) / 1.25, y - cy) < r) inside = true
    if (!inside) return null
    return y > base - 11 ? 'c2' : 'c1'
  })
  const b = box(`#${id}`)
  cv.emit(b)
  return `<g id="${id}">${b.html()}</g>`
}
function buildClouds(): { defs: string; body: string } {
  const defs =
    cloudShape('cloud-a', [[40, 50, 18], [78, 38, 24], [122, 34, 27], [165, 44, 20], [198, 54, 13], [100, 52, 18]], 230, 70, 64) +
    cloudShape('cloud-b', [[30, 40, 14], [62, 30, 19], [96, 36, 16], [124, 44, 10]], 150, 56, 50)
  add('#cloud-a,#cloud-b{font-size:10px}')
  const places = [
    ['cloud-a', 520, 34, 1, 70],
    ['cloud-b', 880, 118, 0.85, 90],
    ['cloud-a', 1210, 46, 0.78, 80],
    ['cloud-b', 1430, 150, 0.62, 60],
    ['cloud-b', 250, 232, 0.6, 75],
    ['cloud-a', 640, 196, 0.5, 100],
  ]
  const body = places
    .map(([id, x, y, s, t], i) => {
      add(`.u${i}{transform:translate(${x}px,${y}px) scale(${s});animation:dr ${t}s ease-in-out ${f1(-hash(i, 3, 9) * t)}s infinite alternate}`)
      return `<use href="#${id}" class="u${i}"/>`
    })
    .join('')
  add('.cl{opacity:var(--clo)}@keyframes dr{from{translate:-26px 0}to{translate:26px 0}}')
  return { defs, body: `<g class="cl">${body}</g>` }
}

function buildGulls(): string {
  const b = box('.gu')
  const gs = [
    [600, 150, 24], [664, 124, 18], [742, 176, 15], [1000, 92, 21], [1062, 122, 15], [410, 300, 16], [1490, 238, 19],
  ]
  gs.forEach(([x, y, fs], i) => {
    const t = 18 + hash(i, 1, 13) * 16
    b.at(x, y, '⌒◡⌒', `font-size:${fs}px;transform-origin:${f1(x + fs * 0.9)}px ${f1(y - fs * 0.3)}px;animation:gl ${f1(t)}s ease-in-out ${f1(-hash(i, 2, 13) * t)}s infinite alternate,fp ${f1(4 + hash(i, 3, 13) * 5)}s ease-in-out ${f1(-hash(i, 4, 13) * 6)}s infinite`)
  })
  add('.gu{fill:var(--gu);letter-spacing:-.18em}')
  add('@keyframes gl{0%{translate:0 0}50%{translate:34px -9px}100%{translate:70px 4px}}')
  add('@keyframes fp{0%,80%,100%{scale:1 1}85%{scale:1 .45}90%{scale:1 1.1}95%{scale:1 .5}}')
  return `<g class="gu">${b.html()}</g>`
}

// ------------------------------------------------------------------ headland + lighthouse
const LX = 395 // lighthouse axis
function headTop(x: number): number {
  if (x < 408) return 632 - 30 * Math.sin(Math.min(1, x / 300) * Math.PI * 0.5) + 6 * Math.sin(x / 41) * (1 - x / 408)
  return 602 + (x - 408) * 1.45
}
function buildHeadland(): string {
  const fs = 12
  const x0 = 0
  const y0 = 498
  const cv = canvas(x0, y0, fs, Math.ceil(470 / (fs * ADV)), 14)
  cv.paint((x, y) => {
    const top = headTop(x)
    if (y > HOR + 2) return null
    // keeper's cottage
    if (x > 352 && x < 376 && y > 588 && y < top) return y < 594 ? 'lr' : 'lt'
    // a farther, hazier ridge behind
    if (y < top && x < 300 && y > 584 + 9 * Math.sin(x / 47) + x * 0.02) return 'hf'
    if (y < top) {
      // tower: tapered, red bands, gallery, lantern, cap
      const yb = 603
      const ytop = 540
      if (y >= ytop && y < yb) {
        const t = (y - ytop) / (yb - ytop)
        const hw = lerp(5.2, 8.5, t)
        if (Math.abs(x - LX) < hw) return Math.floor((y - ytop) / 12) % 2 === 1 ? 'lr' : 'lt'
      }
      if (y >= 534 && y < 540 && Math.abs(x - LX) < 9) return 'mt'
      if (y >= 522 && y < 534 && Math.abs(x - LX) < 5) return 'll'
      if (y >= 514 && y < 522 && Math.abs(x - LX) < 6 - (522 - y) * 0.6) return 'lr'
      return null
    }
    if (y < top + 6) return 'hd2'
    // a few dark bushes along the crest
    if (x < 340 && y < top + 12 && hash(Math.floor(x / 11), 3, 41) < 0.3) return 'hd2'
    if (x > 408) return 'hd3'
    return 'hd'
  })
  const b = box('.hl')
  cv.emit(b)
  add('.hl{font-size:12px}')
  return `<g class="hl">${b.html()}</g>`
}
function buildBeam(): { defs: string; poly: string; lamp: string } {
  const defs = '<linearGradient id="beam-grad"><stop/><stop offset=".55"/><stop offset="1"/></linearGradient>'
  add('#beam-grad>:nth-child(1){stop-color:var(--bm);stop-opacity:.9}#beam-grad>:nth-child(2){stop-color:var(--bm);stop-opacity:.3}#beam-grad>:nth-child(3){stop-color:var(--bm);stop-opacity:0}')
  add(`.bm{fill:url(#beam-grad);opacity:var(--bmo);transform-origin:${LX}px 528px;animation:bm 9s linear infinite}`)
  add('@keyframes bm{0%{scale:1 1}12%{scale:.72 1}25%{scale:0 1}38%{scale:-.72 1}50%{scale:-1 1}62%{scale:-.72 1}75%{scale:0 1}88%{scale:.72 1}100%{scale:1 1}}')
  const b = box('.lp')
  b.at(LX - 10 * ADV * 0.5, 528 + 3.5, '●', `font-size:10px;fill:var(--ll);filter:var(--llg);animation:lp 4.5s ease-in-out infinite`)
  add(`.lp>text{transform-origin:${LX}px 528px}@keyframes lp{0%,100%{opacity:.55;scale:1}50%{opacity:1;scale:1.6}}`)
  return {
    defs,
    poly: `<polygon class="bm" points="${LX},528 ${LX + 230},512 ${LX + 230},544"/>`,
    lamp: `<g class="lp">${b.html()}</g>`,
  }
}

// ------------------------------------------------------------------ sea
function buildSea(): string {
  const b = box('.sea')
  const N = 14
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1)
    const y = HOR + 9 + (H - HOR - 4) * Math.pow((i + 0.35) / N, 1.45)
    const fs = Math.round(8 + 15 * Math.pow(t, 1.15))
    const cw = fs * ADV
    const P = 22
    let wv = ''
    let wc = ''
    let k = 0
    while (k < P) {
      const seg = 2 + Math.floor(hash(k, i, 21) * 4)
      const gap = 2 + Math.floor(hash(k, i, 22) * 5)
      for (let s = 0; s < seg && k < P; s++, k++) {
        wv += hash(k, i, 23) < 0.25 ? '≈' : s % 2 ? '~' : '∼'
        wc += s === 1 && hash(k, i, 24) < 0.18 + t * 0.3 ? (hash(k, i, 26) < 0.5 ? '⌒' : '◠') : ' '
      }
      for (let s = 0; s < gap && k < P; s++, k++) {
        wv += ' '
        wc += ' '
      }
    }
    const per = P * cw
    const reps = Math.ceil((W + 2 * per) / per)
    const x = -per * hash(i, 1, 25)
    const dur = f1(lerp(46, 16, t))
    const del = f1(-hash(i, 2, 25) * 20)
    const anim = `--p:${f1(-per)}px;--b:${f1(0.6 + t * 1.6)}px;animation:roll ${dur}s linear ${del}s infinite`
    const op = f2(0.5 + 0.5 * t)
    b.at(x, y, wv.repeat(reps).trimEnd(), `font-size:${fs}px;fill:color-mix(in srgb,var(--wv2) ${Math.round(t * 100)}%,var(--wv));opacity:${op};${anim}`)
    if (wc.trim()) b.at(x, y - fs * 0.42, wc.repeat(reps).trimEnd(), `font-size:${fs}px;fill:var(--wc);opacity:calc(var(--wco)*${op});${anim}`)
  }
  add('@keyframes roll{25%{translate:calc(var(--p)*.25) var(--b)}50%{translate:calc(var(--p)*.5) 0}75%{translate:calc(var(--p)*.75) calc(var(--b)*-1)}100%{translate:var(--p) 0}}')
  return `<g class="sea">${b.html()}</g>`
}

// sun or moon glitter path below the disc, and the stern lantern's
// reflection at night
function buildGlints(): string {
  const b = box('.gt')
  for (let k = 0; k < 11; k++) {
    const y = HOR + 12 + 225 * Math.pow((k + 0.3) / 11, 1.3)
    const fs = Math.round(9 + k * 0.6)
    const cw = fs * ADV
    const w = 4 + k * 1.4
    let s = ''
    for (let c = 0; c < w; c++) {
      const h = hash(c, k, 32)
      s += hash(c, k, 31) < 0.6 ? (h < 0.45 ? '━' : h < 0.85 ? '─' : h < 0.93 ? '·' : '✦') : ' '
    }
    const x = 360 - (s.length * cw) / 2 + (hash(k, 3, 33) - 0.5) * 14
    b.at(x, y, s.trim(), `font-size:${fs}px;animation:gt ${f1(1.6 + hash(k, 4, 33) * 2.2)}s ease-in-out ${f1(-hash(k, 5, 33) * 3)}s infinite alternate`)
  }
  add('.gt{fill:var(--gl)}@keyframes gt{from{opacity:.95;translate:-3px 0}to{opacity:.3;translate:3px 0}}')
  const r = box('.lf')
  for (let k = 0; k < 4; k++) {
    const y = 752 + k * 13
    r.at(1548 - k * 2, y, k % 2 ? '─━─' : '━ ━', `font-size:${10 + k}px;animation:gt ${f1(2 + k * 0.4)}s ease-in-out ${f1(-k * 0.7)}s infinite alternate`)
  }
  add('.lf{fill:var(--lrf);opacity:var(--lro)}')
  return `<g class="gt">${b.html()}</g><g class="lf">${r.html()}</g>`
}

// ------------------------------------------------------------------ the ship
type Sail = { cx: number; yt: number; yb: number; wt: number; wb: number; bl: number }
function mastSails(cx: number, s: number, first: number, n: number, yb0: number): Sail[] {
  const HS = [74, 60, 54, 46, 38, 28]
  const WS = [52, 46, 41, 35, 29, 22]
  const out: Sail[] = []
  let yb = yb0
  for (let k = first; k < first + n; k++) {
    const h = HS[k] * s
    const w = WS[k] * s
    out.push({ cx, yt: yb - h, yb, wt: w * 0.88, wb: w, bl: 7 * s })
    yb = yb - h - 8
  }
  return out
}
const FORE = 1272
const MAIN = 1378
const MIZ = 1470
const SAILS: Sail[] = [
  ...mastSails(FORE, 0.92, 0, 5, 640),
  ...mastSails(MAIN, 1, 0, 6, 640),
  ...mastSails(MIZ, 0.76, 1, 3, 482),
]
const TOPS: Record<number, number> = {}
for (const sl of SAILS) TOPS[sl.cx] = Math.min(TOPS[sl.cx] ?? 1e9, sl.yt - 22)

function sailRole(S: Sail, x: number, y: number): string | null {
  const uu = clamp((x - (S.cx - S.wb)) / (2 * S.wb), 0, 1)
  const foot = S.yb + 5 * Math.sin(Math.PI * uu)
  if (y < S.yt || y > foot) return null
  const t = clamp((y - S.yt) / (S.yb - S.yt), 0, 1)
  const hw = lerp(S.wt, S.wb, t)
  const bl = S.bl * Math.sin(Math.PI * Math.min(1, t * 1.1))
  const L = S.cx - hw - bl
  const R = S.cx + hw + bl * 0.3
  if (x < L || x > R) return null
  const u = (x - L) / (R - L)
  if (y - S.yt < 4) return 'ss'
  return u > 0.7 ? 'ss' : 'sl'
}
function inTri(x: number, y: number, a: number[], b: number[], c: number[]): boolean {
  const s = (p: number[], q: number[]) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])
  const d1 = s(a, b)
  const d2 = s(b, c)
  const d3 = s(c, a)
  return (d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0)
}
const BOW_TIP = [1146, 650]
const JIBS = [
  { a: [1268, 352], b: [1150, 650], c: [1236, 596], role: 'sl' },
  { a: [1268, 430], b: [1172, 662], c: [1248, 624], role: 'ss' },
  { a: [1268, 500], b: [1200, 670], c: [1258, 646], role: 'sl' },
]
const sheer = (x: number) => 676 // on the pixel grid, so the rail and stripe stay straight

function buildShip(): string {
  const fs = 12
  const x0 = 1128
  const y0 = 250
  const cv = canvas(x0, y0, fs, Math.ceil((W - x0) / (fs * ADV)), Math.ceil((748 - y0) / fs))
  cv.paint((x, y) => {
    // hull
    const top = sheer(x)
    if (y >= top && y <= 744 && x >= 1196 + (y - 672) * 0.55 && x <= 1552 - (y - 672) * 0.4) {
      if (y < top + 6) return 'hs'
      if (y >= top + 18 && y < top + 24) return 'hs'
      if (y > 724) return 'hc'
      return 'hl'
    }
    // sails in front of masts
    for (const S of SAILS) {
      const r = sailRole(S, x, y)
      if (r) return r
    }
    // spanker: gaff sail aft of the mizzen
    if (x > MIZ + 3 && y < 642) {
      const gy = 498 - (x - MIZ) * 0.3
      const t = clamp((y - 478) / (642 - 478), 0, 1)
      const lx = lerp(1534, 1546, t) + 7 * Math.sin(Math.PI * t)
      if (y > gy && x < lx) return x > lx - 16 ? 'ss' : 'sl'
    }
    for (let k = JIBS.length - 1; k >= 0; k--) {
      const j = JIBS[k]
      if (inTri(x, y, j.a, j.b, j.c)) return j.role
    }
    // masts
    for (const m of [FORE, MAIN, MIZ]) if (Math.abs(x - m) <= 1.81 && y > TOPS[m] && y < top) return 'mt'
    return null
  })
  const b = box('.sh')
  cv.emit(b)

  // yards, bowsprit, gaff and boom
  for (const S of SAILS) b.line(S.cx - S.wt - 6, S.yt - 1, S.cx + S.wt + 6, S.yt - 1, '━', 11, 'fill:var(--mt)')
  b.line(1210, 677, BOW_TIP[0], BOW_TIP[1], '━', 15, 'fill:var(--mt)')
  b.line(MIZ, 497, 1540, 476, '━', 10, 'fill:var(--mt)')
  b.line(MIZ, 642, 1550, 642, '━', 10, 'fill:var(--mt)')
  // topmasts above the highest yard
  for (const m of [FORE, MAIN, MIZ]) b.line(m, TOPS[m] + 4, m, TOPS[m] - 14, '│', 12, 'fill:var(--mt)')

  // rigging
  const rg = 'fill:var(--rg);opacity:var(--rgo)'
  const T = (m: number) => TOPS[m] - 10
  const R = [
    [FORE, T(FORE), BOW_TIP[0], BOW_TIP[1]],
    [FORE, T(FORE) + 70, 1162, 657],
    [MAIN, T(MAIN), FORE + 2, T(FORE) + 64],
    [MIZ, T(MIZ), MAIN + 2, T(MAIN) + 132],
    [FORE, T(FORE), 1322, sheer(1322)],
    [MAIN, T(MAIN), 1430, sheer(1430)],
    [MIZ, T(MIZ), 1528, sheer(1528)],
    [BOW_TIP[0], BOW_TIP[1], 1206, 700],
  ]
  for (const [x1, y1, x2, y2] of R) b.line(x1, y1, x2, y2, '─', 9, rg)
  // rail stanchions: a dotted rail along the bulwark
  b.line(1202, sheer(1202) - 5, 1545, sheer(1545) - 5, '╷', 8, 'fill:var(--mt);opacity:.8')

  // pennant at the main truck, streaming forward
  const py = T(MAIN) - 2
  b.at(MAIN - 12 * 7.2, py + 3.5, '━━━━━━━━━━──', `font-size:12px;fill:var(--pn);transform-origin:${MAIN}px ${py}px;animation:pn 1.6s ease-in-out infinite alternate`)
  add('@keyframes pn{0%{rotate:-3deg;scale:1 1.6}50%{rotate:2deg;scale:.95 1}100%{rotate:5deg;scale:.9 1.8}}')

  // stern lantern on its bracket
  b.line(1543, 680, 1556, 668, '─', 9, 'fill:var(--mt)')
  b.at(1552, 672, '◆', 'font-size:14px;fill:var(--ln);filter:var(--lng)')

  add('.sh{font-size:12px}')
  // pitch around the waterline amidships, and a slower heave
  add('.pitch{transform-origin:1370px 735px;animation:pit 8s ease-in-out infinite alternate}@keyframes pit{from{rotate:-1.1deg}to{rotate:1.3deg}}')
  add('.heave{animation:hv 5.5s ease-in-out -2s infinite alternate}@keyframes hv{from{translate:0 -2px}to{translate:0 3px}}')
  return `<g class="heave"><g class="pitch"><g class="sh">${b.html()}</g></g></g>`
}

// foam at the bow and the wake, hull shadow on the water
function buildFoam(): string {
  const b = box('.fm')
  const rows = [
    [1218, 741, 12, '≈∼≈~'],
    [1196, 753, 13, '~∼ ≈∼~'],
    [1520, 744, 12, '∼≈~≈∼'],
    [1540, 757, 13, '~ ∼≈ ~∼'],
    [1250, 762, 12, '∼   ~  ∼   ≈   ~  ∼'],
  ]
  rows.forEach(([x, y, fs, s], i) =>
    b.at(x, y, s, `font-size:${fs}px;animation:fm ${f1(2.2 + i * 0.5)}s ease-in-out ${f1(-i * 0.6)}s infinite alternate`),
  )
  add('.fm{fill:var(--fm);opacity:var(--fmo)}@keyframes fm{from{translate:-4px 0;opacity:1}to{translate:4px 1px;opacity:.55}}')
  const r = box('.hr')
  r.at(1240, 752, '▀'.repeat(38), 'font-size:12px;animation:fm 3s ease-in-out infinite alternate')
  add('.hr{fill:var(--hr);opacity:var(--hro)}')
  return `<g class="hr">${r.html()}</g><g class="fm">${b.html()}</g>`
}

// ------------------------------------------------------------------ build
export function clipperSvg(): string {
  css = []
  const clouds = buildClouds()
  const beam = buildBeam()
  const defs =
    '<linearGradient id="bg-grad" x2="0" y2="1"><stop/><stop offset=".42"/><stop offset=".733"/><stop offset=".734"/><stop offset="1"/></linearGradient>' +
    '<radialGradient id="haze-grad" cx=".5" cy="1.04" r=".43"><stop/><stop offset=".6"/><stop offset="1"/></radialGradient>' +
    beam.defs +
    clouds.defs
  add('#bg-grad>:nth-child(1){stop-color:var(--sk0)}#bg-grad>:nth-child(2){stop-color:var(--sk1)}#bg-grad>:nth-child(3){stop-color:var(--sk2)}#bg-grad>:nth-child(4){stop-color:var(--se0)}#bg-grad>:nth-child(5){stop-color:var(--se1)}')
  add('.bg{x:0;y:0;width:1600px;height:900px;fill:url(#bg-grad)}')
  add('#haze-grad>:nth-child(1){stop-color:var(--hz);stop-opacity:var(--hzo)}#haze-grad>:nth-child(2){stop-color:var(--hz);stop-opacity:calc(var(--hzo)*.55)}#haze-grad>:nth-child(3){stop-color:var(--hz);stop-opacity:0}')
  add('.hz{x:0;y:0;width:1600px;height:900px;fill:url(#haze-grad)}')
  const hb = box('.hzl')
  hb.at(0, HOR + 3, '─'.repeat(Math.ceil(W / (10 * ADV))), 'font-size:10px')
  add('.hzl{fill:var(--hzl);opacity:var(--hzlo)}')

  const body = [
    `<defs>${defs}</defs>`,
    '<rect class="bg"/>',
    buildStars(),
    buildSun(),
    clouds.body,
    beam.poly,
    buildHeadland(),
    beam.lamp,
    `<g class="hzl">${hb.html()}</g>`,
    buildSea(),
    buildGlints(),
    '<rect class="hz"/>',
    buildShip(),
    buildFoam(),
    buildGulls(),
  ]
  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}'
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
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
