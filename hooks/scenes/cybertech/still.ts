// @ts-nocheck
// cybertech.ts - "Cybertech": a living megacity seen from a high command deck,
// as one CSS-animated glyph SVG. Dependency-free, deterministic:
// cybertechSvg() always returns the same string.
//
// Composition (1600x900), back to front:
//  - sky, then four city layers fading into haze: a far field of slim towers,
//    a mid city with two tapering arcologies, an orbital tether with ring
//    stations and a climber, and the near megastructures in the margins with
//    stepped crowns, sky-bridges, lit floors and holo ad panels. The far
//    layers are filled with a window <pattern>, so countless tiny lights cost
//    no extra rows.
//  - flying-vehicle lanes at three altitudes and two maglev tubes; still veils
//    fade them to a whisper behind the chat column.
//  - the deck: a ceiling light strip, straight and angled mullions, glass
//    glare, a faint mirror of the HUD on the glass, the floor dot grid and a
//    console edge in the bottom margins.
//  - the HUD: title rail, heading tape, hex-map, dials, spectrum, status,
//    ticker, a fanned stack of windows, a wireframe globe, a rotating terrain
//    map, an exploded drone schematic, a radial menu, a data feed, thrust bars,
//    a biometric trace, micro-text, drones in corner-glyph target brackets.
//
// Host budget (same as forest.ts): the app drops a backdrop whose markup holds
// more than 2048 names by bracket nesting and reads ( ) [ ] { } in text as
// nesting. Every glyph row is an attribute-less <text> placed, colored and
// animated by a `parent>:nth-child(i)` rule; repeats are <use>; glows are CSS
// drop-shadow; no bracket characters or comment markers reach the markup.
// Grid metrics follow Menlo: advance .602em.
//
// Speed: only transform and opacity move, always on a group and never on a
// <text>, and every slide carries a rotation too small to see. Without it the
// browser redraws the glyphs at each new sub-pixel position; with it the
// finished layer just slides. No mask holds a moving part: a veil is a still
// second copy of the city behind a lane, laid over it.

const W = 1600
const H = 900
const ADV = 0.602
const SILL = 646
const TRANSOM = 236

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

// ------------------------------------------------------------------ CSS sink
let css: string[] = []
const add = (s: string) => css.push(s)

// A container whose children are styled by nth-child rules.
function box(sel: string) {
  const kids: string[] = []
  const raw = (s: string, decl = '') => {
    kids.push(s)
    if (decl) add(`${sel}>:nth-child(${kids.length}){${decl}}`)
  }
  // text at x,y via the translate property, so transform and scale stay free
  const at = (x: number, y: number, s: string, decl = '') =>
    raw(`<text>${esc(s)}</text>`, `translate:${f1(x)}px ${f1(y)}px${decl ? ';' + decl : ''}`)
  return { sel, kids, raw, at, html: () => kids.join('') }
}
const g = (cls: string, inner: string) => `<g class="${cls}">${inner}</g>`
// a transform for things that slide: see "Speed" above
const mv = (x: number, y: number) => `transform:translate(${f1(x)}px,${f1(y)}px) rotate(.001deg)`

// ------------------------------------------------------------------ palette
const LIGHT: Record<string, string> = {
  bg: '#f6f8fa', bg2: '#e9edf1', sk: '#e2e9ef', sk2: '#f5f8fa', hz: '#ffffff', hzo: '.72',
  f4: '#e9eef2', w4a: '#d8e0e7', w4b: '#f5f8fa', f3: '#e0e7ec', w3a: '#ccd6df', w3b: '#eff3f6',
  ne: '#c6d0da', nl: '#a6dbe6', bc: '#f08a24',
  te: '#a9bccb', tb: '#bcc8d2', tr: '#6f8aa0', hl: '#4f9cb4', tl: '#ee7a16',
  a1: '#0b97b0', a2: '#ee7a16', a3: '#14a38f',
  mu: '#c3ccd5', fl: '#c3cdd6', cl: '#ffffff', cls: 'rgba(90,110,130,.28)', cs: '#e4e9ee', ce: '#9fb0bf',
  hc: '#0b97b0', hd: '#93c6d1', ht: '#14a38f', al: '#ee7a16',
  hi: '#5a6878', hm: '#8795a4', hp: 'rgba(255,255,255,.62)', hpe: 'rgba(120,150,170,.3)', gw: 'rgba(11,151,176,0)', sc: '#0b97b0', sco: '.35',
  gl: 'rgba(246,250,252,.82)', rf: 'rgba(255,255,255,.55)', rfx: '.05', hw: 'rgba(255,255,255,.9)', ag: 'rgba(11,151,176,.25)',
}
const DARK: Record<string, string> = {
  bg: '#060a1a', bg2: '#0a1129', sk: '#050918', sk2: '#0a1634', hz: '#0f3250', hzo: '.5',
  f4: '#0a1330', w4a: '#17344c', w4b: '#3a3125', f3: '#0d1938', w3a: '#1c4a60', w3b: '#4c3e29',
  ne: '#16264e', nl: '#1f9fb2', bc: '#ff3fa4',
  te: '#2a7394', tb: '#1b2e56', tr: '#4fe3ff', hl: '#a6ecff', tl: '#ff4f86',
  a1: '#4fe3ff', a2: '#ff3fa4', a3: '#2fe0c0',
  mu: '#1a2748', fl: '#173550', cl: '#c6f6ff', cls: 'rgba(79,227,255,.3)', cs: '#0a1126', ce: '#2a6f92',
  hc: '#4fe3ff', hd: '#1f6c86', ht: '#2fe0c0', al: '#ff3fa4',
  hi: '#7d95ba', hm: '#4f6688', hp: 'rgba(8,22,50,.55)', hpe: 'rgba(79,227,255,.22)', gw: 'rgba(79,227,255,.55)', sc: '#4fe3ff', sco: '.5',
  gl: 'rgba(6,14,36,.82)', rf: 'rgba(79,227,255,.05)', rfx: '.07', hw: 'rgba(8,22,50,.88)', ag: 'rgba(79,227,255,.6)',
}

// ------------------------------------------------------------------ glyph grids
// A grid draws one or more color roles; each role emits one <text> per
// non-empty row. Rows are stretched by sy (sleek, tall glyphs, fewer rows).
type Grid = { fs: number; sy: number; cw: number; lh: number; cols: number; rows: number; roles: Record<string, string[]> }
function grid(fs: number, sy: number): Grid {
  const cw = fs * ADV
  const lh = fs * sy
  return { fs, sy, cw, lh, cols: Math.ceil(W / cw) + 1, rows: Math.ceil(SILL / lh), roles: {} }
}
function put(G: Grid, n: string, c: number, r: number, ch: string) {
  if (c < 0 || r < 0 || c >= G.cols || r >= G.rows) return
  ;(G.roles[n] ||= Array(G.cols * G.rows).fill(' '))[r * G.cols + c] = ch
}
function emit(G: Grid, n: string, decl: (r: number) => string = () => ''): string {
  const ch = G.roles[n]
  const b = box(`.l-${n}`)
  for (let r = 0; r < G.rows; r++) {
    let a = -1
    let e = -1
    for (let c = 0; c < G.cols; c++) {
      if (ch[r * G.cols + c] === ' ') continue
      if (a < 0) a = c
      e = c
    }
    if (a < 0) continue
    b.at(a * G.cw, r * G.fs + G.fs * 0.77, ch.slice(r * G.cols + a, r * G.cols + e + 1).join(''), decl(r))
  }
  add(`.l-${n}{font-size:${G.fs}px;scale:1 ${G.sy}}`)
  return g(`l-${n}`, b.html())
}

// a tower block: flat or tapered crown, optional mast
function block(G: Grid, n: string, c0: number, w: number, r0: number, body: (u: number, r: number) => string, mast = 0) {
  for (let r = r0; r < G.rows; r++)
    for (let u = 0; u < w; u++) put(G, n, c0 + u, r, r === r0 ? (u === 0 ? '▗' : u === w - 1 ? '▖' : '▄') : body(u, r))
  for (let q = 1; q <= mast; q++) put(G, n, c0 + (w >> 1), r0 - q, '│')
}
// an arcology: a tapering spire with terraces, center x in px, top y, half width at the sill
function arcology(G: Grid, n: string, x: number, top: number, hw: number, mast: number) {
  const r0 = Math.round(top / G.lh)
  const mc = Math.round(x / G.cw)
  let prev = 0
  for (let r = r0; r < G.rows; r++) {
    const t = (r - r0 + 1) / (G.rows - r0)
    const h = Math.max(1, Math.round((hw / G.cw) * Math.pow(t, 0.75)))
    // a slope glyph only where the spire widens, so the flank reads as one line
    for (let u = -h; u <= h; u++) put(G, n, mc + u, r, h > prev && u === -h ? '◢' : h > prev && u === h ? '◣' : '█')
    prev = h
  }
  for (let q = 1; q <= mast; q++) put(G, n, mc, r0 - q, q === mast ? '╻' : '┃')
}

const G4 = grid(8, 3.2) // far field
const G3 = grid(14, 1.6) // mid city and the near margins
const BEACONS: [number, number][] = []

// near megastructures in the margins: x0, x1 in px, top y, spire, crown steps
const TOWERS = [
  { x0: 150, x1: 250, top: 150, sp: 0, cr: 0 },
  { x0: 268, x1: 328, top: 150, sp: 2, cr: 2 },
  { x0: 338, x1: 404, top: 124, sp: 2, cr: 2 },
  { x0: 414, x1: 446, top: 260, sp: 0, cr: 0 },
  { x0: 1156, x1: 1204, top: 300, sp: 0, cr: 1 },
  { x0: 1250, x1: 1310, top: 190, sp: 2, cr: 2 },
  { x0: 1320, x1: 1350, top: 330, sp: 0, cr: 0 },
  { x0: 1360, x1: 1446, top: 140, sp: 1, cr: 3 },
  { x0: 1458, x1: 1514, top: 196, sp: 3, cr: 0 },
  { x0: 1526, x1: 1600, top: 130, sp: 2, cr: 2 },
]

function buildCity() {
  // far field: slim towers everywhere, a few masts and tapered tops
  let c = 0
  let k = 0
  while (c < G4.cols) {
    const w = 2 + Math.floor(hash(k, 1, 21) * 5)
    const x = (c + w / 2) * G4.cw
    const top = 300 + hash(k, 2, 21) * 120 - (hash(k, 3, 21) > 0.8 ? 70 : 0) - 40 * Math.exp(-(((x - 760) / 200) ** 2))
    const r0 = Math.round(top / G4.lh)
    block(G4, 'f4', c, w, r0, () => '█', hash(k, 5, 21) > 0.75 ? 1 + Math.floor(hash(k, 6, 21) * 3) : 0)
    c += w + (hash(k, 4, 21) > 0.5 ? 1 : 0)
    k++
  }

  // mid city: blocks low in the middle, taller toward the margins
  c = 0
  k = 0
  while (c < G3.cols) {
    const w = 3 + Math.floor(hash(k, 1, 11) * 5)
    const x = (c + w / 2) * G3.cw
    const mid = Math.exp(-(((x - 800) / 330) ** 2))
    const top = 300 + 150 * mid + hash(k, 2, 11) * 60 - (hash(k, 3, 11) > 0.85 ? 60 : 0)
    block(G3, 'fa', c, w, Math.round(top / G3.lh), (u, r) => (r % 3 === 2 ? '▀' : '█'), hash(k, 5, 11) > 0.8 ? 2 : 0)
    c += w + (hash(k, 4, 11) > 0.55 ? 1 : 0)
    k++
  }
  arcology(G3, 'fa', 600, 230, 70, 3)
  arcology(G3, 'fa', 1018, 170, 92, 3)
  // tether base station
  for (let u = -4; u <= 4; u++) put(G3, 'fa', Math.round(1228 / G3.cw) + u, Math.round(560 / G3.lh), Math.abs(u) === 4 ? (u < 0 ? '◢' : '◣') : '█')

  // near towers: fins, floor slabs, a stepped crown, lit floors and a rim
  TOWERS.forEach((t, i) => {
    const c0 = Math.round(t.x0 / G3.cw)
    const c1 = Math.round(t.x1 / G3.cw)
    const r0 = Math.round(t.top / G3.lh)
    const w = c1 - c0
    for (let q = 1; q <= t.cr; q++) {
      const ins = q * 2
      for (let u = ins; u <= w - ins; u++) put(G3, 'ne', c0 + u, r0 - q, q === t.cr ? (u === ins ? '▗' : u === w - ins ? '▖' : '▄') : u === ins ? '▐' : u === w - ins ? '▌' : '█')
    }
    for (let r = r0; r < G3.rows; r++) {
      for (let u = 0; u <= w; u++) {
        const cc = c0 + u
        const st = i % 3
        let ch: string
        if (r === r0) ch = u === 0 ? '▟' : u === w ? '▙' : '▄'
        else if (r % 3 === 1) ch = '▀'
        else if (st === 0) ch = u % 2 ? '▐' : '█'
        else if (st === 1) ch = u % 3 === 0 ? '▌' : '█'
        else ch = u === 0 || u === w ? '█' : '▓'
        put(G3, 'ne', cc, r, ch)
        if (r > r0 + 1 && r % 3 === 0 && u > 0 && u < w && hash(cc >> 2, r, 31 + i) > 0.5) put(G3, 'nl', cc, r, '▂')
      }
      if (r > r0 + 1 && r % 3 === 0) put(G3, 'nl', c1, r, '▐')
    }
    const mc = Math.round((c0 + c1) / 2)
    const rt = r0 - t.cr
    for (let s = 1; s <= t.sp; s++) put(G3, 'ne', mc, rt - s, s === t.sp ? '╻' : '┃')
    if (t.sp) BEACONS.push([mc * G3.cw + G3.cw * 0.5, (rt - t.sp) * G3.lh + 2])
  })
  // sky-bridges at several heights, with a lit underside
  const bridge = (x0: number, x1: number, y: number) => {
    const r = Math.round(y / G3.lh)
    for (let cc = Math.round(x0 / G3.cw); cc <= Math.round(x1 / G3.cw); cc++) {
      put(G3, 'ne', cc, r, '▀')
    }
  }
  bridge(250, 270, 380)
  bridge(320, 346, 300)
  bridge(400, 420, 520)
  bridge(1200, 1258, 420)
  bridge(1300, 1366, 560)
  bridge(1440, 1530, 250)
  bridge(1506, 1530, 470)
}

// tiny lit windows as a pattern tile; text in the far layers is filled with it
function winPattern(id: string, w: number, h: number, fs: number, body: string, wa: string, wb: string, seed: number): string {
  const n = Math.floor(w / (fs * ADV))
  const row = (s: number, p: number) => {
    let out = ''
    for (let i = 0; i < n; i++) out += hash(i, s, seed) < p ? '▪' : ' '
    return out
  }
  add(`#${id}>rect{width:${w}px;height:${h}px;fill:var(--${body})}#${id}>text{font-size:${fs}px}`)
  add(`#${id}>:nth-child(2){translate:0 ${f1(h * 0.42)}px;fill:var(--${wa})}#${id}>:nth-child(3){translate:${f1(fs * ADV * 0.5)}px ${f1(h * 0.92)}px;fill:var(--${wb})}`)
  return `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse"><rect/><text>${row(1, 0.45)}</text><text>${row(2, 0.22)}</text></pattern>`
}

function buildBeacons(): string {
  const b = box('.bc')
  BEACONS.forEach(([x, y], i) => b.at(x - 14 * ADV * 0.5, y + 4, '•', `animation-delay:-${f1(hash(i, 3, 50) * 2.4)}s`))
  add('.bc{font-size:14px;fill:var(--bc);filter:drop-shadow(0 0 3px var(--bc))}.bc>text{animation:blk 2.4s steps(1,end) infinite}')
  add('@keyframes blk{0%,62%{opacity:1}63%,100%{opacity:.12}}')
  return g('bc', b.html())
}

// orbital tether: a thread out of frame, ring stations, a climber
function buildTether(): string {
  const x = 1228
  add(`.te{fill:var(--te)}.te>rect{x:${x - 1}px;y:0;width:2px;height:570px;opacity:.8}`)
  add(`.te>use{fill:var(--te);opacity:.9}.te>:nth-child(2){translate:${x}px 120px;scale:.2 .045}.te>:nth-child(3){translate:${x}px 330px;scale:.15 .034}`)
  add(`.te>g>text{font-size:10px;fill:var(--a1);filter:drop-shadow(0 0 3px var(--a1))}.te>g{${mv(x - 3, 250)};animation:climb 26s linear infinite}`)
  add(`@keyframes climb{from{${mv(x - 3, 560)}}to{${mv(x - 3, -20)}}}`)
  return g('te', '<rect/><use href="#gl-ring"/><use href="#gl-ring"/><g><text>◆</text></g>')
}

// holo ad panels: two words each, cycling
function buildAds(): string {
  const b = box('.ad')
  const ad = (x: number, y: number, a: string, bw: string, col: string, d: number) => {
    b.at(x, y, a, `fill:var(--${col});animation:ada 7s steps(1,end) -${d}s infinite`)
    b.at(x, y, bw, `fill:var(--${col});animation:ada 7s steps(1,end) -${d + 3.5}s infinite`)
  }
  ad(1158, 474, '▐NOVA·7▌', '▐FLY ON▌', 'a1', 0)
  ad(1530, 420, '▐ZEPHRA▌', '▐AIRLUX▌', 'a2', 1.7)
  ad(1160, 388, '▐KIRU▌', '▐NET 9▌', 'a3', 4.1)
  add('.ad{font-size:11px;font-weight:700}.ad>text{filter:drop-shadow(0 0 4px var(--ag))}')
  add('@keyframes ada{0%,46%{opacity:1}47%,49%{opacity:.3}50%,100%{opacity:0}}')
  return g('ad', b.html())
}

// vehicle lanes and maglevs: long light strings that slide by one period
function lane(b, y: number, fs: number, dir: number, col: string, dur: number, seed: number, glyph: string) {
  const cw = fs * ADV
  const P = Math.ceil(W / cw) + 2
  let unit = ''
  for (let i = 0; i < P; i++) {
    const h = hash(i >> 1, seed, 9)
    unit += h > 0.84 ? glyph : h > 0.8 ? '·' : ' '
  }
  const px = P * cw
  const x0 = dir > 0 ? -px : 0
  b.raw(`<g><text>${unit + unit}</text></g>`, `${mv(x0, y)};font-size:${fs}px;fill:var(--${col});animation:ln${seed} ${dur}s linear -${f1(hash(seed, 1, 9) * dur)}s infinite`)
  add(`@keyframes ln${seed}{from{${mv(x0, y)}}to{${mv(x0 + dir * px, y)}}}`)
}
function buildTraffic(level: number): string {
  const b = box(`.tf${level}`)
  if (level === 0) {
    lane(b, 470, 6, 1, 'hl', 70, 1, '•')
    lane(b, 476, 6, -1, 'tl', 80, 2, '•')
    // far maglev
    b.at(-4, 494, '═'.repeat(Math.ceil(W / (7 * ADV)) + 2), 'font-size:7px;fill:var(--tb)')
    b.raw('<g><text>▗▄▄▄▄▄▄▄▄▄▄▄▖</text></g>', mv(300, 494) + ';font-size:7px;fill:var(--tr);animation:mgb 30s linear -3s infinite')
  } else if (level === 1) {
    lane(b, 392, 9, 1, 'hl', 46, 3, '•')
    lane(b, 400, 9, -1, 'tl', 52, 4, '•')
    b.at(900, 452, '▐KIRU NET▌', 'font-size:9px;fill:var(--a3);animation:ada 9s steps(1,end) infinite')
  } else {
    lane(b, 290, 12, 1, 'hl', 30, 5, '•')
    lane(b, 300, 12, -1, 'tl', 34, 6, '•')
    let tube = ''
    for (let i = 0; i < Math.ceil(W / (10 * ADV)) + 2; i++) tube += i % 24 === 0 ? '╦' : '═'
    b.at(-4, 584, tube, 'font-size:10px;fill:var(--tb)')
    b.raw('<g><text>▗▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▖</text></g>', mv(120, 584) + ';font-size:12px;fill:var(--tr);animation:mga 22s linear -12s infinite')
  }
  return g(`tf tf${level}`, b.html())
}
// the fade of the lanes behind the chat column: the still city behind them once
// more, laid over them in thin bands that are strongest in the middle
const BANDS = [[[460, 502]], [[378, 406], [440, 458]], [[274, 306], [570, 592]]]
function buildVeil(level: number): string {
  add(`.ve${level}{mask:url(#ve-${level})}`)
  let back = ''
  for (let i = 0; i <= level; i++) back += `<use href="#bk-${i}"/>`
  return g(`ve${level}`, back)
}
function veilDefs(): string {
  add('.vb{x:0;width:1600px;fill:url(#side-grad)}')
  return BANDS.map((bs, l) => `<mask id="ve-${l}">${bs.map(([a, b]) => `<rect class="vb" y="${a}" height="${b - a}"/>`).join('')}</mask>`).join('')
}

// ------------------------------------------------------------------ room
function buildRoom() {
  const defs =
    '<linearGradient id="sky-grad" x2="0" y2="1"><stop/><stop offset=".55"/><stop offset="1"/></linearGradient>' +
    '<linearGradient id="haze-grad" x2="0" y2="1"><stop/><stop offset=".6"/><stop offset="1"/></linearGradient>' +
    '<linearGradient id="floor-grad" x2="0" y2="1"><stop/><stop offset="1"/></linearGradient>' +
    '<linearGradient id="refl-grad"><stop/><stop offset=".5"/><stop offset="1"/></linearGradient>' +
    '<linearGradient id="side-grad"><stop/><stop offset=".27"/><stop offset=".36"/><stop offset=".64"/><stop offset=".73"/><stop offset="1"/></linearGradient>' +
    veilDefs()
  add('#sky-grad>:nth-child(1){stop-color:var(--sk)}#sky-grad>:nth-child(2){stop-color:var(--sk2)}#sky-grad>:nth-child(3){stop-color:var(--hz)}')
  add('#haze-grad>:nth-child(1){stop-color:var(--hz);stop-opacity:0}#haze-grad>:nth-child(2){stop-color:var(--hz);stop-opacity:var(--hzo)}#haze-grad>:nth-child(3){stop-color:var(--hz);stop-opacity:var(--hzo)}')
  add('#floor-grad>:nth-child(1){stop-color:var(--bg2)}#floor-grad>:nth-child(2){stop-color:var(--bg)}')
  add('#refl-grad>:nth-child(1){stop-color:var(--rf);stop-opacity:0}#refl-grad>:nth-child(2){stop-color:var(--rf)}#refl-grad>:nth-child(3){stop-color:var(--rf);stop-opacity:0}')
  add('#side-grad>stop{stop-color:#fff;stop-opacity:0}#side-grad>:nth-child(3),#side-grad>:nth-child(4){stop-opacity:.74}')
  add(`.sky{x:0;y:0;width:${W}px;height:${SILL}px;fill:url(#sky-grad)}`)
  add(`.haze{x:0;y:330px;width:${W}px;height:${SILL - 330}px;fill:url(#haze-grad)}`)
  add(`.haze2{x:0;y:420px;width:${W}px;height:${SILL - 420}px;fill:url(#haze-grad);opacity:.8}`)
  add(`.floor{x:0;y:${SILL}px;width:${W}px;height:${H - SILL}px;fill:url(#floor-grad)}`)

  // glass: mullions framing the chat column, angled struts, transom, sill, glare
  const m = box('.mu')
  m.raw('<rect/>', `x:449px;y:0;width:5px;height:${SILL}px`)
  m.raw('<rect/>', `x:1146px;y:0;width:5px;height:${SILL}px`)
  m.raw('<rect/>', `x:300px;y:0;width:4px;height:${SILL}px;transform:skewX(-6deg)`)
  m.raw('<rect/>', `x:1530px;y:0;width:4px;height:${SILL}px;transform:skewX(6deg)`)
  m.raw('<rect/>', `x:0;y:${TRANSOM}px;width:${W}px;height:2px;opacity:.7`)
  m.raw('<rect/>', `x:0;y:${SILL - 4}px;width:${W}px;height:6px`)
  add('.mu{fill:var(--mu)}')
  const rf = box('.rf')
  rf.raw('<rect/>', `x:560px;y:-200px;width:120px;height:1100px;transform:skewX(-24deg)`)
  rf.raw('<rect/>', `x:1340px;y:-200px;width:70px;height:1100px;transform:skewX(-24deg)`)
  add(`.rf{fill:url(#refl-grad);clip-path:inset(0 0 ${H - SILL}px 0) view-box}`)
  // ceiling light strip
  const cl = box('.cl')
  cl.raw('<rect/>', `x:0;y:0;width:${W}px;height:4px;fill:var(--cls)`)
  cl.raw('<rect/>', `x:0;y:0;width:${W}px;height:2px;fill:var(--cl);filter:drop-shadow(0 1px 3px var(--cl))`)

  // deck floor: perspective dot rows, each row's font size sets its spacing
  const fb = box('.fl')
  for (let i = 0; i < 6; i++) {
    const y = SILL + 14 + Math.pow(i / 5, 1.5) * (H - SILL - 4)
    const s = (y - 470) / (H - 470)
    const fs = 9 + 26 * s
    const cw = fs * ADV
    const n = Math.ceil(W / (cw * 5)) + 2
    let str = ''
    for (let k = 0; k < n; k++) str += (k % 2 ? '·' : '+') + '    '
    fb.at(800 - Math.ceil(n / 2) * cw * 5 - cw * 0.5, y, str, `font-size:${f1(fs)}px;opacity:${f1(0.3 + 0.45 * s)}`)
  }
  add('.fl{fill:var(--fl)}')

  // console edge in the bottom margins
  const co = box('.cs')
  co.raw('<rect/>', 'x:262px;y:852px;width:200px;height:60px;transform:skewX(-14deg)')
  co.raw('<rect/>', 'x:1136px;y:852px;width:480px;height:60px;transform:skewX(14deg)')
  co.raw('<rect/>', 'x:262px;y:850px;width:200px;height:2px;transform:skewX(-14deg);fill:var(--ce)')
  co.raw('<rect/>', 'x:1136px;y:850px;width:480px;height:2px;transform:skewX(14deg);fill:var(--ce)')
  const ck = (l: string, r: string) => l + ' '.repeat(Math.round((1170 - 270) / (10 * ADV)) - l.length) + r
  co.at(270, 872, ck('▪▪ ▪▪▪ ▫▪ ▬▬▬ ▪▪', '▪▪▪ ▫▪▪ ▬▬▬▬ ▪▪ ▪▫▪ ▬▬ ▪▪▪▪ ▫▫ ▪▪▪ ▬▬▬▬▬ ▪▪ ▫▪▪ ▪▪▪ ▬▬▬'), 'font-size:10px;fill:var(--hd)')
  co.at(274, 890, ck('•  •   •      •', ' •    •  •      •   •        •    •  •     •'), 'font-size:10px;fill:var(--al);animation:blk 1.7s steps(1,end) infinite')
  add('.cs{fill:var(--cs)}.cs>rect{transform-box:fill-box;transform-origin:50% 0}')

  return {
    defs,
    back: '<rect class="sky"/>',
    haze: '<rect class="haze"/>',
    haze2: '<rect class="haze2"/>',
    glass: g('rf', rf.html()) + g('mu', m.html()) + g('cl', cl.html()),
    floor: '<rect class="floor"/>' + g('fl', fb.html()),
    console: g('cs', co.html()),
  }
}

// ------------------------------------------------------------------ HUD parts
// a dotted ring of radius RR as glyph rows, centered on its own origin
const RR = 118
function ringDef(): string {
  const fs = 10
  const cw = fs * ADV
  const lh = 12
  const rows = new Map<number, Set<number>>()
  for (let i = 0; i < 150; i++) {
    const a = (i / 150) * Math.PI * 2
    const r = Math.round((RR * Math.sin(a)) / lh)
    if (!rows.has(r)) rows.set(r, new Set())
    rows.get(r)!.add(Math.round((RR * Math.cos(a)) / cw))
  }
  const b = box('#gl-ring')
  ;[...rows.keys()].sort((a, b) => a - b).forEach((r) => {
    const cols = [...rows.get(r)!].sort((a, b) => a - b)
    let s = ''
    for (let c = cols[0]; c <= cols[cols.length - 1]; c++) s += rows.get(r)!.has(c) ? '·' : ' '
    b.at(cols[0] * cw - cw * 0.5, r * lh + fs * 0.28, s)
  })
  add('#gl-ring{font-size:10px}')
  return `<g id="gl-ring">${b.html()}</g>`
}

// 9 radial segments over 240 degrees
function gaugeDef(): string {
  const b = box('#ga-seg')
  for (let i = 0; i < 9; i++) {
    const col = i >= 7 ? 'al' : i >= 4 ? 'hc' : 'hd'
    b.raw('<text>━</text>', `transform:rotate(${f1(150 + i * 30)}deg) translate(31px,3.5px);fill:var(--${col})`)
  }
  add('#ga-seg{font-size:12px}')
  return `<g id="ga-seg">${b.html()}</g>`
}

function buildGlobe(): string {
  const b = box('.gb')
  b.raw('<circle/>')
  // a ring half a turn on looks the same, so three meridians do for six
  for (let i = 0; i < 3; i++) b.raw('<use href="#gl-ring"/>', `transform:scale(${[1, 0.5, -0.5][i]},1);animation-delay:-${i * 4}s`)
  b.raw('<use href="#gl-ring"/>', 'animation:none;fill:var(--hc);opacity:.9')
  ;[-45, 0, 45].forEach((lat) => {
    const y = RR * Math.sin((lat * Math.PI) / 180)
    const n = Math.floor((2 * RR * Math.cos((lat * Math.PI) / 180)) / 6.02)
    b.at(-n * 3.01, y + 2.8, '·'.repeat(n), `font-size:10px;fill:var(--${lat === 0 ? 'hc' : 'hd'})`)
  })
  const ax = '─ '.repeat(23)
  b.raw(`<text>${ax}</text>`, `font-size:10px;fill:var(--hd);transform:rotate(-74deg) translate(-${f1(ax.length * 3.01)}px,3px)`)
  b.raw('<use href="#gl-ring"/>', 'animation:none;scale:1.42 .3;rotate:-16deg;fill:var(--ht);opacity:.8')
  b.raw(g('gb-sat', '<g><text>◆</text></g>'))
  b.raw(g('gb-tg', '<use href="#gl-ring"/><text>┌     ┐</text><text>└     ┘</text><text>+</text>'))
  b.at(-128, -150, '┌─ ORB-GRID 04 ──────────── ROT 0.27/S ─┐', 'font-size:11px;fill:var(--hi)')
  b.at(-128, 160, '└─ LAT 31.7 N · LON 118.2 E ── LOCK ───┘', 'font-size:11px;fill:var(--hi)')
  add('.gb{translate:1395px 330px}')
  add(`.gb>circle{r:${RR}px;fill:var(--gl)}`)
  add('.gb>use{fill:var(--hc);opacity:.8;animation:mer 24s linear infinite}')
  add('@keyframes mer{0%{transform:scale(1,1);animation-timing-function:ease-in}25%{transform:scale(.02,1);animation-timing-function:ease-out}50%{transform:scale(-1,1);animation-timing-function:ease-in}75%{transform:scale(-.02,1);animation-timing-function:ease-out}100%{transform:scale(1,1)}}')
  // kept as layers, so a change of size or angle does not redraw the dots
  add('.gb>use,.gb-sat>g,.gb-tg>use,.tm-r{will-change:transform}')
  add('.gb-sat{rotate:-16deg;scale:1.42 .3}.gb-sat>g{animation:orb 14s linear infinite}.gb-sat text{translate:112px 5px;font-size:12px;fill:var(--ht)}')
  add('@keyframes orb{to{transform:rotate(360deg)}}')
  add('.gb-tg{translate:-38px -46px;fill:var(--al)}.gb-tg>use{fill:var(--al);transform:scale(.2);animation:ping 3.2s ease-out infinite}')
  add('.gb-tg>text{font-size:12px}.gb-tg>:nth-child(2){translate:-22px -5px}.gb-tg>:nth-child(3){translate:-22px 13px}.gb-tg>:nth-child(4){translate:-3.6px 4px;animation:blk 1.6s steps(1,end) infinite}')
  add('@keyframes ping{0%{transform:scale(.02);opacity:1}70%{opacity:.25}100%{transform:scale(.32);opacity:0}}')
  return g('gb', b.html())
}

function buildGauges(): string {
  const out: string[] = []
  const G = [
    { x: 548, y: 132, lab: 'FLUX', v: '072', a0: 160, a1: 300, d: 3.1 },
    { x: 650, y: 132, lab: 'LOAD', v: '041', a0: 170, a1: 250, d: 4.7 },
    { x: 752, y: 132, lab: 'HEAT', v: '088', a0: 220, a1: 380, d: 6.3 },
  ]
  G.forEach((q, i) => {
    out.push(g(`ga ga${i}`, '<use href="#gl-ring"/><use href="#ga-seg"/>' + g('nd', '<text>━━━━━╸</text>') + `<text>${q.lab} ${q.v}</text>`))
    add(`.ga${i}{translate:${q.x}px ${q.y}px}.ga${i} .nd{transform:rotate(${(q.a0 + q.a1) / 2}deg);animation:nd${i} ${q.d}s ease-in-out infinite alternate}`)
    add(`@keyframes nd${i}{from{transform:rotate(${q.a0}deg)}to{transform:rotate(${q.a1}deg)}}`)
  })
  add('.ga>use:first-child{scale:.36;fill:var(--hd)}')
  add('.ga .nd text{translate:-4px 3.4px;font-size:10px;fill:var(--hc)}')
  add('.ga>text{font-size:11px;fill:var(--hi);translate:-26px 56px}')
  return out.join('')
}

function buildHex(): string {
  const x = 282
  const y = 92
  const lh = 14
  const rows = [' __    __    __    __', '/  \\__/  \\__/  \\__/  \\', '\\__/  \\__/  \\__/  \\__/', '/  \\__/  \\__/  \\__/  \\', '\\__/  \\__/  \\__/  \\__/']
  const b = box('.hx')
  rows.forEach((s, i) => b.at(x, y + i * lh, s))
  const fa = box('.hxa')
  const cell = (col: number, row: number, s: string) => fa.at(x + col * 12 * ADV, y + row * lh, s)
  cell(1, 1, '07')
  cell(7, 2, '3A')
  cell(13, 3, 'C4')
  cell(19, 3, '61')
  add('.hx{font-size:12px;fill:var(--hd)}.hxa{font-size:12px;fill:var(--hc);animation:swa 3.6s steps(1,end) infinite}')
  add('@keyframes swa{0%,49%{opacity:1}50%,100%{opacity:.15}}')
  const fr = box('.hxf')
  fr.at(276, 70, '┌─ HEX-MAP 7 ─────────┐')
  fr.at(276, 172, '└────── SEC 4-K ─────┘')
  fr.at(x + 7 * 12 * ADV, y + 4 * lh, '!!', 'font-size:12px;fill:var(--al);animation:blk 1.3s steps(1,end) infinite')
  add('.hxf{font-size:11px;fill:var(--hi)}')
  return g('hx', b.html()) + g('hxa', fa.html()) + g('hxf', fr.html())
}

function buildSpectrum(): string {
  const b = box('.sp')
  ;['▂▅▇▃▆▂▄█▅▃▁▄', '▄▃▅█▂▄▇▃▂▆▄▂', '▆▂▃▅▇▅▂▆▄▂▅▇'].forEach((s, i) => b.at(836, 168, s, `animation-delay:-${f1(i * 0.3)}s`))
  add('.sp{font-size:22px;fill:var(--ht)}.sp>text{opacity:0;animation:fb3 .9s steps(1,end) infinite}')
  add('@keyframes fb3{0%,32%{opacity:1}33%,100%{opacity:0}}')
  const f = box('.spf')
  f.at(826, 84, '┌─ SPECTRUM ──────┐')
  f.at(826, 196, '└─ 2.4 - 9.6 GHZ ─┘')
  f.at(832, 186, '└┴┴┴┴┴┴┴┴┴┴┴┴┴┴┴┘', 'fill:var(--hd)')
  add('.spf{font-size:11px;fill:var(--hi)}')
  return g('sp', b.html()) + g('spf', f.html())
}

function buildStatus(): string {
  const b = box('.st')
  const x = 1012
  b.at(x, 84, '┌─ STATUS ────┐')
  b.at(x + 4, 106, 'SYS    NOMINAL', 'fill:var(--hc)')
  b.at(x + 4, 124, 'UPLINK ▮▮▮▮▯', 'fill:var(--hc)')
  b.at(x + 4, 142, 'PWR    98.4')
  b.at(x + 4, 160, 'DRONES 03 AIR')
  b.at(x + 4, 178, 'BREACH')
  b.at(x, 196, '└─────────────┘')
  b.at(x + 52, 178, '● ALERT', 'fill:var(--al);animation:blk 2s steps(1,end) infinite')
  add('.st{font-size:11px;fill:var(--hi)}')
  return g('st', b.html())
}

function buildTitle(): string {
  const b = box('.tpk')
  const cw = 12 * ADV
  const n = Math.floor((1586 - 276) / cw)
  const left = '┌─ AXIS-7 · OBSERVATION DECK · LEVEL 212 '
  const right = ' T+ 04:17:22 · GRID 04 ─┐'
  b.at(276, 26, left + '─'.repeat(n - left.length - right.length) + right, 'font-size:12px;fill:var(--hi)')
  let t = ''
  for (let d = 0; d < 102; d++) {
    const deg = (d * 5) % 360
    t += deg % 30 === 0 ? String(deg).padStart(3, '0') + ' ' : deg % 10 === 0 ? '╹   ' : '·   '
  }
  const tw = 72 * 4 * 11 * ADV
  add('.tp-s{font-size:11px;fill:var(--hd);animation:tape 60s linear infinite}')
  add('.tp-c{clip-path:inset(30px 476px 830px 476px) view-box}')
  add(`@keyframes tape{from{${mv(0, 0)}}to{${mv(-tw, 0)}}}`)
  const tb = box('.tp-s')
  tb.at(480, 52, t)
  b.at(797, 40, '▼')
  add('.tpk{font-size:11px;fill:var(--al)}')
  return g('tp-c', g('tp-s', tb.html())) + g('tpk', b.html())
}

function buildTicker(): string {
  const msg = '▸ GRID 04 NOMINAL  ▸ MAGLEV M2 ON TIME  ▸ TETHER-3 CLIMBER AT 412 KM  ▸ LANE C HEAVY  ▸ WIND 14 KT NE  ▸ UPLINK 98%  ▸ SECTOR 4-K CLEAR  '
  const w = msg.length * 11 * ADV
  const b = box('.tk-s')
  b.at(470, 224, msg + msg)
  add('.tk-c{clip-path:inset(200px 470px 660px 470px) view-box}.tk-s{font-size:11px;fill:var(--hi);animation:tick 50s linear infinite}')
  add(`@keyframes tick{from{${mv(0, 0)}}to{${mv(-w, 0)}}}`)
  return g('tk-c', g('tk-s', b.html()))
}

// scrolling data column in the left margin
function buildData(): string {
  const lh = 20
  const n = 8
  const b = box('#dc-col')
  for (let i = 0; i < n; i++) {
    const h = (k: number) => Math.floor(hash(i, k, 77) * 65536).toString(16).toUpperCase().padStart(4, '0')
    const bars = '▮'.repeat(1 + Math.floor(hash(i, 9, 77) * 4)).padEnd(5, '▯')
    const v = (hash(i, 8, 77) * 99).toFixed(1).padStart(4, '0')
    b.at(0, i * lh, `${h(1)} ${h(2).slice(0, 2)} ${bars} ${v}`, i === 2 || i === 5 ? 'fill:var(--al)' : i % 3 === 0 ? 'fill:var(--hc)' : '')
  }
  const colH = n * lh
  add('#dc-col{font-size:11px;fill:var(--hd)}')
  add('.dc{clip-path:inset(274px 1140px 474px 270px) view-box}.dc-s{' + mv(282, 292) + ';animation:dcs 14s linear infinite}')
  add(`.dc-s>use{translate:0 ${colH}px}`)
  add(`@keyframes dcs{from{${mv(282, 292)}}to{${mv(282, 292 - colH)}}}`)
  const f = box('.dcf')
  f.at(276, 262, '┌─ FEED 03 ── RX ─────┐')
  f.at(276, 440, '└─ 2.1 MB/S ──────────┘')
  add('.dcf{font-size:11px;fill:var(--hi)}')
  return g('dc', g('dc-s', `<g id="dc-col">${b.html()}</g><use href="#dc-col"/>`)) + g('dcf', f.html())
}

// exploded drone schematic: parts spread along an axis, callouts to the side
function buildSchematic(): string {
  const b = box('.sch')
  b.raw(`<text>${'╌'.repeat(32)}</text>`, 'font-size:10px;fill:var(--hd);transform:translate(318px,486px) rotate(90deg)')
  const parts = [
    ['┌─ UNIT D-21 ─ EXPLODED┐', 276, 466, 'hi'],
    ['━━━━╋━━━━ ─ ROTOR A4', 290, 500, 'hc'],
    [' ╭──┴──╮  ── HUB 07', 290, 534, 'hd'],
    [' ▐█◆█▌   ── CORE M2', 290, 568, 'hc'],
    [' │▓▓▓│   ── CELL 4K', 290, 602, 'hd'],
    ['  ◖●◗    ── EYE IR', 290, 636, 'al'],
    ['└─ 5 PARTS · REV 3 ────┘', 276, 690, 'hi'],
  ]
  // the parts drift apart from the core, each as a finished piece
  parts.forEach(([t, x, y, col], i) => {
    const at = (k: number) => mv(x as number, 568 + ((y as number) - 568) * k)
    b.raw(`<g><text>${t}</text></g>`, `fill:var(--${col});${at(1)}${y === 568 ? '' : `;animation:ex${i} 7s ease-in-out infinite alternate`}`)
    if (y !== 568) add(`@keyframes ex${i}{from{${at(0.9)}}to{${at(1.04)}}}`)
  })
  add('.sch{font-size:10px}')
  return g('sch', b.html())
}

// radial menu: a ring, a 240 degree arc of segments, a selector that steps round
function buildRadial(): string {
  const b = box('.rm')
  b.raw('<use href="#gl-ring"/>', 'scale:.4;fill:var(--hd)')
  b.raw('<use href="#ga-seg"/>', 'scale:1.12')
  b.raw(g('rm-s', '<text>━━</text>'))
  b.at(-6, 4, '◉', 'font-size:12px;fill:var(--hc)')
  b.at(-9, -50, 'NAV', 'fill:var(--hi)')
  b.at(-72, 4, 'ARM            MAP', 'fill:var(--hi)')
  b.at(-9, 58, 'COM', 'fill:var(--al)')
  add('.rm{translate:358px 786px;font-size:9px}.rm-s{transform:rotate(270deg);animation:rms 8s steps(8,end) infinite}.rm-s text{font-size:12px;fill:var(--al);translate:22px 4px;filter:drop-shadow(0 0 3px var(--al))}')
  add('@keyframes rms{from{transform:rotate(150deg)}to{transform:rotate(390deg)}}')
  return g('rm', b.html())
}

// a fanned stack of translucent windows, top right
function buildWindows(): string {
  const out: string[] = []
  const win = [
    { x: 1162, y: 46, t: 'SYS LOG · 0x3F', l: '▸ uplink ok  ▸ sync 3' },
    { x: 1204, y: 74, t: 'CAM 04 · NORTH', l: '░▒▓█▓▒░ ▒▓█▓▒ ░▒' },
    { x: 1246, y: 102, t: 'ROUTE ARC-B', l: '──•────•──•──────•' },
  ]
  win.forEach((w, i) => {
    out.push(g(`wo${i}`, g('wn', `<rect/><text>${esc(w.t)}</text><text>${esc(w.l)}</text>`)))
    add(`.wo${i}{translate:${w.x}px ${w.y}px}.wo${i}>g{animation:flt ${f1(5 + i * 1.3)}s ease-in-out -${i}s infinite alternate}`)
  })
  add('.wn{transform:skewY(-8deg)}.wn>rect{width:150px;height:56px;rx:3px;fill:var(--hw);stroke:var(--hpe);stroke-width:1px}')
  add('.wn>text{font-size:9px;fill:var(--hi)}.wn>:nth-child(2){translate:8px 14px}.wn>:nth-child(3){translate:8px 34px;fill:var(--hc)}')
  add('@keyframes flt{from{transform:rotate(0deg) skewY(-8deg)}to{transform:rotate(-1.5deg) skewY(-8deg)}}')
  return out.join('')
}

// rotating wireframe terrain: a disc of lattice points with peaks, laid flat
function buildTerrain(): string {
  const R = 100
  const lh = 18
  const fs = 10
  const cw = fs * ADV
  const b = box('.tm-r')
  const pk = box('.tm-p')
  const peaks = [[-30, -20, 40], [35, 25, 30], [10, -55, 22], [-50, 40, 18]]
  for (let y = -90; y <= 90; y += lh) {
    const hw = Math.sqrt(R * R - y * y)
    const n = Math.floor(hw / cw)
    let s = ''
    let p = ''
    for (let i = -n; i <= n; i++) {
      const x = i * cw
      let h = 0
      peaks.forEach(([px, py, r]) => (h += Math.exp(-((x - px) ** 2 + (y - py) ** 2) / (r * r))))
      const on = i % 2 === 0
      s += h > 0.9 ? ' ' : on ? (h > 0.35 ? '+' : '·') : h > 0.45 ? '─' : ' '
      p += h > 0.9 ? '▲' : ' '
    }
    b.at(-n * cw, y + 3, s)
    if (p.trim()) pk.at(-n * cw, y + 3, p)
  }
  add('.tm{translate:1272px 594px;scale:1 .42}.tm-r{animation:spin 48s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}')
  add('.tm-r{font-size:10px;fill:var(--hc);opacity:.85}.tm-r>g{fill:var(--al)}.tm-r>use{scale:.86;fill:var(--hc);opacity:.6}')
  const f = box('.tmf')
  f.at(1166, 530, '┌─ TERRAIN 3D · SEC 4 ────────┐')
  f.at(1166, 664, '└─ ELEV 0-412 M · ROT 7.5°/S ─┘')
  add('.tmf{font-size:9px;fill:var(--hi)}')
  return g('tm', g('tm-r', b.html() + '<use href="#gl-ring"/>' + g('tm-p', pk.html()))) + g('tmf', f.html())
}

// the time at which an ease-in-out move has covered the share p, in percent
function easeAt(p: number): number {
  let a = 0
  let b = 1
  for (let i = 0; i < 24; i++) {
    const m = (a + b) / 2
    if (3 * m * m - 2 * m * m * m < p) a = m
    else b = m
  }
  return 100 * (3 * a * (1 - a) ** 2 * 0.42 + 3 * a * a * (1 - a) * 0.58 + a ** 3)
}
// bar meters: every cell that comes and goes is a glyph of its own that fades
// in when the level reaches it; the first five are always lit
function buildBars(x: number, y: number, cls: string, title: string, labels: string[]): string {
  const b = box(`.${cls}`)
  const n = 14
  const lo = n * 0.38
  const hi = n * 0.96
  const k0 = Math.floor(lo)
  b.at(x - 6, y - 22, title)
  labels.forEach((lab, i) => {
    const t = `${f1(2.2 + hash(i, 1, x) * 3)}s linear -${f1(hash(i, 2, x) * 3)}s infinite alternate`
    b.at(x, y + i * 18, lab.padEnd(6) + '▌'.repeat(n), 'fill:var(--hd)')
    const cells = '<text>▌</text>'.repeat(n - k0)
    b.raw(g('ba', `<text>${'▌'.repeat(k0)}</text>${cells}`), `translate:${f1(x + 40)}px ${y + i * 18}px;fill:var(--${i === labels.length - 1 ? 'al' : i % 2 ? 'ht' : 'hc'});--t:${t}`)
  })
  add(`.${cls}{font-size:11px;fill:var(--hi)}`)
  for (let k = k0; k < n; k++) {
    // the glyph fills the left half of its cell
    const lit = (v: number) => Math.min(1, Math.max(0, (v - k) * 2))
    const at = (v: number) => f1(easeAt(Math.min(1, Math.max(0, (v - lo) / (hi - lo)))))
    add(`.ba>:nth-child(${k - k0 + 2}){translate:${f1(k * 11 * ADV)}px 0;opacity:${k < 9 ? 1 : 0};animation:ba${k} var(--t)}`)
    add(`@keyframes ba${k}{0%,${at(k)}%{opacity:${f1(lit(lo))}}${at(k + 0.5)}%,100%{opacity:${f1(lit(hi))}}}`)
  }
  return g(cls, b.html())
}

// biometric trace: a scrolling pulse line and readouts
function buildBio(): string {
  const beat = '▁▁▁▁▁▂▁▁▇▁▃▁▁▁▂▂▁▁▁▁▁▁'
  const w = beat.length * 14 * ADV
  const b = box('.bi-s')
  b.raw(`<g><text>${beat.repeat(4)}</text></g>`, mv(1404, 752))
  add('.bi-c{clip-path:inset(722px 14px 140px 1404px) view-box}.bi-s{font-size:14px;fill:var(--ht)}')
  add(`.bi-s>g{animation:bio 4.2s linear infinite}@keyframes bio{from{${mv(1404, 752)}}to{${mv(1404 - w, 752)}}}`)
  const f = box('.bif')
  f.at(1400, 706, '┌─ BIO · OPR-2 ───────┐')
  f.at(1404, 776, 'HR 062  O2 98  T 36.6', 'fill:var(--hc)')
  f.at(1400, 792, '└───────────── ● REC ┘')
  add('.bif{font-size:10px;fill:var(--hi)}')
  return g('bi-c', g('bi-s', b.html())) + g('bif', f.html())
}

// micro-text: rulers on the mullions and small labels
function buildMicro(): string {
  const b = box('.mc')
  let ru = ''
  for (let i = 0; i < 40; i++) ru += i % 5 === 0 ? ` ${String(240 + i * 10).padStart(4, '0')} ` : '·'
  b.raw(`<text>${ru}</text>`, 'transform:translate(458px,250px) rotate(90deg)')
  b.raw(`<text>${ru}</text>`, 'transform:translate(1140px,250px) rotate(90deg)')
  b.at(498, 202, 'CAL 7.2.1 · REF 0x2A-77 · DRIFT 0.004')
  b.at(1236, 228, 'TETHER-3 · 36 000 KM ▲')
  b.at(828, 214, 'BAND C · AGC ON · SNR 31 DB')
  b.at(1168, 680, 'MAP SRC SAT-9 · 04:17')
  b.at(282, 248, 'NODE 14 · PKT 88 213 · CRC OK')
  b.at(1404, 680, 'OPR-2 · SHIFT B · 6H 12M')
  b.at(282, 704, 'CTL-A · PRESS TO SELECT')
  add('.mc{font-size:7px;fill:var(--hm)}')
  return g('mc', b.html())
}

// drones: a craft glyph with a blinking light
function drone(cls: string, decl: string, lock = false): string {
  const inner = '<text>◂━┳◆┳━▸</text><text>•</text>' + (lock ? '<text>┌           ┐</text><text>└           ┘</text><text>TRK-21</text>' : '')
  add(`.${cls}{${decl}}`)
  return g(`dr ${cls}`, g('dr-b', inner))
}
function buildDrones(): string {
  add('.dr text{font-size:14px}.dr-b>:nth-child(1){fill:var(--hi)}.dr-b>:nth-child(2){translate:21px 9px;fill:var(--al);animation:blk 1.1s steps(1,end) infinite}')
  add('.dr-b{animation:bob 3.4s ease-in-out infinite alternate}@keyframes bob{from{' + mv(0, -3) + '}to{' + mv(0, 3) + '}}')
  add('.dr-b>:nth-child(3){translate:-17px -12px;fill:var(--al)}.dr-b>:nth-child(4){translate:-17px 16px;fill:var(--al)}.dr-b>:nth-child(5){translate:96px -9px;font-size:10px;fill:var(--al)}')
  add('.dr-b>:nth-child(3),.dr-b>:nth-child(4){animation:blk 2.2s steps(1,end) infinite}')
  add(`@keyframes dr1{from{${mv(1640, 252)}}to{${mv(-80, 246)}}}`)
  add(`@keyframes dr2{0%{${mv(1412, 520)}}40%{${mv(1470, 548)}}70%{${mv(1430, 600)}}100%{${mv(1480, 640)}}}`)
  return drone('dr1', mv(1090, 250) + ';animation:dr1 46s linear -16s infinite') + drone('dr2', mv(1470, 548) + ';animation:dr2 22s ease-in-out infinite alternate', true)
}

function buildScan(): string {
  add('.scan{x:0;y:0;transform:translate(0,-10px);width:1600px;height:3px;fill:url(#scan-grad);animation:scan 13s linear -4s infinite;opacity:var(--sco)}')
  add('#scan-grad>:nth-child(1),#scan-grad>:nth-child(4){stop-color:var(--sc)}#scan-grad>:nth-child(2),#scan-grad>:nth-child(3){stop-color:var(--sc);stop-opacity:.15}')
  add('@keyframes scan{0%{transform:translate(0,-10px)}22%,100%{transform:translate(0,900px)}}')
  return '<rect class="scan"/>'
}

function buildPanels(): string {
  const b = box('.pn')
  const p = (x: number, y: number, w: number, h: number) => b.raw('<rect/>', `x:${x}px;y:${y}px;width:${w}px;height:${h}px`)
  p(270, 56, 178, 126)
  p(490, 66, 320, 140)
  p(820, 74, 314, 132)
  p(270, 250, 178, 198)
  p(270, 454, 178, 244)
  p(1160, 516, 226, 156)
  p(1166, 686, 214, 112)
  p(1394, 690, 200, 108)
  add('.pn{fill:var(--hp);stroke:var(--hpe);stroke-width:1px}.pn>rect{rx:3px}')
  return g('pn', b.html())
}

// ------------------------------------------------------------------ build
export function cybertechSvg(): string {
  css = []
  for (const G of [G4, G3]) G.roles = {}
  BEACONS.length = 0

  const room = buildRoom()
  buildCity()
  const far = emit(G4, 'f4')
  const mid = emit(G3, 'fa')
  const near = emit(G3, 'ne')
  const lit = emit(G3, 'nl', (r) => (r % 6 === 3 ? `animation:win ${f1(5 + (r % 3))}s ease-in-out -${r % 5}s infinite alternate` : ''))
  add('@keyframes win{from{opacity:1}to{opacity:.55}}')
  add('.l-f4{fill:url(#win-far)}.l-fa{fill:url(#win-mid)}.l-ne{fill:var(--ne)}.l-nl{fill:var(--nl)}')
  add(`@keyframes mga{0%{${mv(-180, 584)}}60%,100%{${mv(1640, 584)}}}@keyframes mgb{0%{${mv(1640, 494)}}50%,100%{${mv(-90, 494)}}}`)

  const defs =
    room.defs +
    '<linearGradient id="scan-grad"><stop/><stop offset=".3"/><stop offset=".7"/><stop offset="1"/></linearGradient>' +
    winPattern('win-far', 40, 3.8, 3.2, 'f4', 'w4a', 'w4b', 3) +
    winPattern('win-mid', 60, 7.5, 4.6, 'f3', 'w3a', 'w3b', 4) +
    ringDef() +
    gaugeDef()

  const hudDials = `<g id="hud-dials">${buildGauges()}${buildSpectrum()}${buildStatus()}</g>`
  const hud = [
    buildPanels(),
    buildWindows(),
    buildTitle(),
    buildHex(),
    hudDials,
    buildTicker(),
    buildGlobe(),
    buildTerrain(),
    buildData(),
    buildSchematic(),
    buildRadial(),
    buildBars(1180, 732, 'bm2', '┌─ THRUST ─────────────┐', ['FWD', 'AFT', 'LAT', 'AUX']),
    buildBio(),
    buildMicro(),
  ].join('')
  // the reflection on the glass is a still one: at this strength its motion cannot be seen
  add('#hud-dials *{animation-play-state:var(--ps,running)}.rfx{--ps:paused;transform:translate(0,472px) scale(1,-1);opacity:var(--rfx);filter:blur(.6px)}')

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}.hud{filter:drop-shadow(0 0 3px var(--gw))}.l-nl,.bc{filter:drop-shadow(0 0 2px var(--nl))}.tf{filter:drop-shadow(0 0 2px var(--hl))}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}' +
    `.bg{x:0;y:0;width:${W}px;height:${H}px;fill:var(--bg)}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const body = [
    `<defs>${defs}</defs>`,
    '<rect class="bg"/>',
    `<g id="bk-0">${room.back}${far}</g>`,
    buildTraffic(0),
    buildVeil(0),
    `<g id="bk-1">${room.haze}${mid}</g>`,
    buildTether(),
    buildTraffic(1),
    buildVeil(1),
    `<g id="bk-2">${room.haze2}${near}</g>`,
    lit,
    buildBeacons(),
    buildAds(),
    buildTraffic(2),
    buildVeil(2),
    room.glass,
    room.floor,
    room.console,
    '<use class="rfx" href="#hud-dials"/>',
    buildDrones(),
    g('hud', hud),
    buildScan(),
  ]
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${head}${css.join('')}${reduce}</style>${body.join('')}</svg>`
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/ ').replace(/\*\//g, ' /')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
