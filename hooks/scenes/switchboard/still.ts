// switchboard.ts - a 1940s telephone exchange seen from inside the operating
// room, drawn in block, box-drawing and line glyphs on a monospace grid, as one
// CSS-animated SVG. Dependency-free, deterministic: switchboardSvg() returns
// the same string on every call.
//
// Composition (1600x900, vanishing point 800,440, eye 440 units up):
//  - the room is ray-cast per grid cell: two side walls, a keyshelf and the
//    cabinet under it along each wall, floor, coffered ceiling, back wall.
//    Each hit becomes walnut, board panel, jack, lamp, designation strip,
//    cornice letter, key, floor board or window pane. Near cells are dense;
//    the far end thins out under a warm haze, so the chat column is calm.
//  - left board: four jack strips under a tall lamp field (the hero), a
//    bracket clock hanging in front of it; one panel column lights in a wave
//    every 12 s and a cord swings up into a jack.
//  - right board: lower, with tall windows above it, a green desk lamp, a
//    ticket clock on the shelf and a pneumatic tube at the edge.
//  - patch cords are segmented heavy-line glyphs on bezier curves.
// Light: day, walnut and cream bakelite, sun shafts from the right windows.
// Dark: the room is dark, lamps glow amber, red and white, the desk lamp
// throws a cone. Grid metrics follow Menlo: advance .602em, full block from
// .77em above the baseline to .25em below.
// @ts-nocheck

const W = 1600
const H = 900
const FS = 16
const CW = FS * 0.602
const LH = FS
const BL = FS * 0.77
const COLS = Math.ceil(W / CW)
const ROWS = Math.ceil(H / LH)
const VX = 800
const VY = 440
const XW = 380 // side wall offset
const XF = 290 // cabinet front / shelf front edge offset
const HE = 440 // eye height
const HS = 290 // shelf height
const HC = 920 // ceiling
const ZB = 2.2 // back wall depth
const DU = 380 // depth units per z
const BAYD = 110 // panel position width, depth units
const JP = 6 // jack and lamp pitch, depth units
const SP = 40 // jack strip height
const J0 = 320
const J1 = 480
const LT = 720 // left board top: lamp field J1..LT, cornice LT..LT+40
const RT = 520 // right board top: lamp band J1..RT, cornice RT..RT+40
const WIN0 = 610
const WIN1 = 870
const WBAY = 200
const CASC_BAY = 1

// ------------------------------------------------------------------ utils
function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}
function vnoise(x: number, y: number, s = 0): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi, s)
  const b = hash(xi + 1, yi, s)
  const c = hash(xi, yi + 1, s)
  const d = hash(xi + 1, yi + 1, s)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
const f1 = (v: number) => {
  const s = String(Math.round(v * 10) / 10)
  return s === '-0' ? '0' : s
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const DEG = 180 / Math.PI
const proj = (X: number, h: number, D: number) => {
  const z = D / DU
  return [VX + X / z, VY - (h - HE) / z]
}

// ------------------------------------------------------------------ CSS sink
let css: string[] = []
const add = (s: string) => css.push(s)

function box(sel: string) {
  const kids: string[] = []
  const raw = (s: string, decl = '') => {
    kids.push(s)
    if (decl) add(`${sel}>:nth-child(${kids.length}){${decl}}`)
  }
  const at = (x: number, y: number, s: string, decl = '', rot?: number) =>
    rot === 'T' ? raw(`<text>${esc(s)}</text>`, `translate:${Math.round(x)}px ${Math.round(y)}px${decl ? ';' + decl : ''}`) : raw(
      `<text>${esc(s)}</text>`,
      `transform:translate(${f1(x)}px,${f1(y)}px)${rot === undefined ? '' : ` rotate(${f1(rot)}deg)`}${decl ? ';' + decl : ''}`,
    )
  return { sel, kids, raw, at, html: () => kids.join('') }
}

// ------------------------------------------------------------------ char layers
type Layer = { ch: string[] }
const layers: Record<string, Layer> = {}
const L = (name: string): Layer => (layers[name] ||= { ch: Array(COLS * ROWS).fill(' ') })
function put(name: string, c: number, r: number, ch: string) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return
  L(name).ch[r * COLS + c] = ch
}
// one <text> per run of glyphs; runs split where the gap is wider than `gap`
function emitLayer(name: string, decl: (r: number, i: number, c: number) => string = () => '', gap = 80): string {
  const g = L(name)
  const b = box(`.l-${name}`)
  let i = 0
  for (let r = 0; r < ROWS; r++) {
    let a = -1
    let e = -1
    const flush = () => {
      if (a < 0) return
      b.at(a * CW, r * LH + BL, g.ch.slice(r * COLS + a, r * COLS + e + 1).join(''), decl(r, i++, a), 'T')
      a = -1
    }
    for (let c = 0; c < COLS; c++) {
      if (g.ch[r * COLS + c] === ' ') continue
      if (a >= 0 && c - e > gap) flush()
      if (a < 0) a = c
      e = c
    }
    flush()
  }
  add(`.l-${name}{fill:var(--${name})}`)
  return `<g class="l-${name}">${b.html()}</g>`
}

// ------------------------------------------------------------------ palette
const LIGHT: Record<string, string> = {
  b0: '#e8dbc0', b1: '#e2d1b1', b2: '#d6bf9a',
  hz: '#efe4cf', hzo: '.9',
  pl: '#dcc8a5', cl: '#e4d6ba', cb: '#b79a73', kn: '#3c2515', pdc: '#3d6b4c', bw: '#ddc9a6', fl: '#b88a58', fs: '#8f6339',
  pn: '#6a4529', wd: '#80542f', wk: '#4a2e1a', sh: '#5b3a22',
  br: '#b88d3e', jk: '#1d140d', ds: '#e6d4ad', dn: '#5a3d22', nm: '#f0dfb0', ky: '#efe5cc',
  lu: '#efebdc', la: '#e7962a', lr: '#c9432e', lw: '#f3c464', kc: '#f6b43e',
  gl: '#fdf8ea', wm: '#8e6a46', gw: 'drop-shadow(0 0 10px #fff3d0)',
  cr: '#7c2219', ck: '#1d1610', cc: '#e9dcbd', ct: '#a77b45',
  fa: '#f4ead2', fr: '#b88d3e', fn: '#2a1d12', fh: '#1d140d', fsec: '#9c2b1f',
  sun: '.6', spt: '.55', mo: '.8', s1: '#fffaea', s2: '#fff4d8', spc: '#fff6e0', mp: '0', glo: '0', cone: '0', lgl: 'none', lsh: '#3d6b4c', lsl: '#5f8f6c',
  ga: 'none', gr: 'none', gwh: 'none', gk: 'none',
}
const DARK: Record<string, string> = {
  b0: '#0b0807', b1: '#0f0a08', b2: '#150e0a',
  hz: '#100b08', hzo: '.82',
  pl: '#110c0a', cl: '#0d0908', fl: '#1a120c', cb: '#080605', kn: '#060403', pdc: '#141a15', bw: '#130d0a', fs: '#0b0705',
  pn: '#1c120c', wd: '#22160d', wk: '#0c0705', sh: '#1a110b',
  br: '#4a3820', jk: '#4a3626', ds: '#2a2018', dn: '#6e5539', nm: '#b48c4e', ky: '#5a4834',
  lu: '#33261c', la: '#ffad3d', lr: '#ff4a36', lw: '#fff0cf', kc: '#ffd27a',
  gl: '#1a2742', wm: '#1d1611', gw: 'drop-shadow(0 0 8px #5f7fc088)',
  cr: '#5e1913', ck: '#090605', cc: '#5d4f3c', ct: '#4b3720',
  fa: '#2c2217', fr: '#7a5c2c', fn: '#c9a466', fh: '#e8cf9a', fsec: '#ff5a3e',
  sun: '.11', spt: '.16', mo: '0', s1: '#c4d6ff', s2: '#9db8f0', spc: '#a9c2f5', mp: '1', glo: '1', cone: '1', lgl: 'drop-shadow(0 0 5px #5fe08a88)', lsh: '#2f7d4f', lsl: '#58c27e',
  ga: 'drop-shadow(0 0 3px #ffa62a) drop-shadow(0 0 10px #ff9a2a88)',
  gr: 'drop-shadow(0 0 3px #ff3a2a) drop-shadow(0 0 10px #ff3a2a88)',
  gwh: 'drop-shadow(0 0 3px #fff0c8) drop-shadow(0 0 12px #ffd89a99)',
  gk: 'drop-shadow(0 0 4px #ffc45a) drop-shadow(0 0 14px #ffb03acc)',
}

// ------------------------------------------------------------------ room shader
const NAMES_L = ['LINDEN 4', 'KESTREL 2', 'ORCHARD 7', 'ASHVALE 9', 'MERROW 5', 'TALLIS 3', 'FENBY 6', 'QUARRY 8']
const NAMES_R = ['TOLL 1', 'WESTLEA 6', 'BRAMBLE 2', 'CALDER 5', 'HARROWAY', 'DUNMERE 3', 'OSIER 7']
const startCol: Record<string, number> = {}

const wallD = (x: number) => (DU * XW) / Math.max(0.5, Math.abs(x - VX))

function texGlyph(t: number) {
  return t < 0.42 ? '█' : t < 0.74 ? '▓' : t < 1.02 ? '▒' : '░'
}

// lamp in a cell: unlit glass underneath, maybe lit or animated on top
function lamp(c: number, r: number, z: number, side: number, bay: number, hero: boolean) {
  const g = z < 1.05 ? '▪' : z < 1.6 ? '•' : '·'
  put('lu', c, r, g)
  if (side < 0 && bay === CASC_BAY) put('kc', c, r, g)
  const h = hash(c, r, 7)
  const anim = (hero ? 0.3 : 0.12) + (side > 0 ? 0.12 : 0)
  const lit = (hero ? 0.1 : 0.04) + (side > 0 ? 0.05 : 0)
  if (h < anim) {
    const k = Math.floor(hash(c, r, 8) * 4)
    put('k' + k, c, r, g)
  } else if (h < anim + lit) {
    put(hash(c, r, 9) < 0.7 ? 'la' : 'lr', c, r, g)
  }
}

function wallCell(c: number, r: number, side: number, z: number) {
  const x0 = c * CW
  const x1 = x0 + CW
  const y0 = r * LH
  const y1 = y0 + LH
  const hT = HE - (y0 - VY) * z
  const hB = HE - (y1 - VY) * z
  const hM = (hT + hB) / 2
  const Da = wallD(x0)
  const Db = wallD(x1)
  const Dlo = Math.min(Da, Db)
  const Dhi = Math.max(Da, Db)
  const D = z * DU
  const bay = Math.floor(D / BAYD)
  const top = side < 0 ? LT : RT
  const inC = (h: number) => h >= hB && h < hT
  const far = clamp((z - 0.6) / (ZB - 0.6), 0, 1)
  const wood = vnoise(c * 0.05, r * 0.6, side < 0 ? 3 : 4) * 0.7 + hash(c, r, 5) * 0.3
  // the cornice band claims only cells wholly inside it; straddling cells
  // fall to plaster or board and the smooth band overlay hides the overlap
  const corn = hB >= top && hT <= top + 40
  if (!corn && hM >= top + 20) {
    // plaster above the board; picture rail; windows on the right wall
    const nz = vnoise(c * 0.08, r * 0.12, 6) * 0.6 + far * 0.8
    put('pl', c, r, texGlyph(nz * 0.9))
    if (side > 0 && hM > WIN0 && hM < WIN1) {
      const wb = D / WBAY
      const k = Math.floor(wb)
      const u = (wb - k) * WBAY
      if (k >= 1 && k <= 3 && u > 60 && u < 150) {
        const mullV = Math.floor((Dlo - k * WBAY - 105) / 100) !== Math.floor((Dhi - k * WBAY - 105) / 100) || (Dhi - Dlo > 30 && Math.abs(D - k * WBAY - 105) < 15)
        const hRow = [WIN0 + 87, WIN0 + 174].some(inC)
        const edge = u < 66 || u > 144 || inC(WIN0 + 4) || inC(WIN1 - 4)
        if (edge) put('wm', c, r, '█')
        else if (mullV && hRow) put('wm', c, r, '┼')
        else if (mullV) put('wm', c, r, '│')
        else if (hRow) put('wm', c, r, '─')
        else put('gl', c, r, hash(c, r, 12) < 0.18 ? '▓' : '█')
      }
    }
    return
  }
  if (corn) {
    // cornice with the exchange name
    put('wd', c, r, texGlyph(wood * 0.6 + far * 0.4))
    if (inC(top + 38)) put('br', c, r, '▀')
    else if (inC(top + 3)) put('br', c, r, '▄')
    else if (inC(top + 21) && z > 1.9) put('nm', c, r, '-')
    return
  }
  if (hM < J0) {
    // bottom rail and shelf lip
    put('wd', c, r, texGlyph(wood * 0.6 + far * 0.4))
    if (inC(J0 - 6)) put('br', c, r, '▄')
    return
  }
  // board face
  const pn = vnoise(c * 0.13, r * 0.21, 2) * 0.5 + far * 0.75
  put('pn', c, r, texGlyph(pn))
  const stile = Math.floor(Dlo / BAYD) !== Math.floor(Dhi / BAYD)
  if (stile) {
    put('wk', c, r, z < 0.85 ? '▐' : z < 1.5 ? '▕' : '│')
    return
  }
  // near cells: a jack or lamp in every other column of the panel, counted
  // from its stile; far cells: wherever a pitch position falls in the cell
  const s0 = startCol[`${side},${bay}`]
  const jackHere = z < 0.95 ? (c - s0) % 2 === 1 : Math.floor(Dlo / JP) !== Math.floor(Dhi / JP) || Dhi - Dlo >= JP
  if (hM >= J1) {
    // lamp field (left: the tall hero field; right: one narrow band)
    const S = 14
    for (let k = 0; J1 + k * S < top; k++) {
      if (inC(J1 + k * S + 7) && jackHere) lamp(c, r, z, side, bay, true)
    }
    if (side > 0 && inC(J1 + 2)) put('br', c, r, '▁')
    return
  }
  // jack strips: designation strip, jacks, lamps
  for (let k = 0; J0 + (k + 1) * SP <= J1; k++) {
    const b = J0 + k * SP
    if (inC(b + 21)) {
      if (jackHere) put('jk', c, r, z < 0.72 ? '◉' : z < 1.15 ? '●' : z < 1.6 ? '•' : '·')
      return
    }
    if (inC(b + 34)) {
      if (jackHere) lamp(c, r, z, side, bay, false)
      return
    }
    if (inC(b + 7)) {
      if (hT - hB < 22) {
        put('ds', c, r, hT - hB < 12 ? '█' : '▆')
        const n = z < 0.95 ? (c - s0 + 1) >> 1 : Math.floor((Dlo + Dhi) / 2 / JP) - Math.floor((bay * BAYD) / JP)
        if (hT - hB < 12 && jackHere) put('dn', c, r, String(n % 10))
      } else put('ds', c, r, '▁')
      return
    }
  }
}

function cabCell(c: number, r: number, z: number) {
  const y0 = r * LH
  const y1 = y0 + LH
  const hT = HE - (y0 - VY) * z
  const hB = HE - (y1 - VY) * z
  const inC = (h: number) => h >= hB && h < hT
  const x0 = c * CW
  const Da = (DU * XF) / Math.max(0.5, Math.abs(x0 - VX))
  const Db = (DU * XF) / Math.max(0.5, Math.abs(x0 + CW - VX))
  const far = clamp((z - 0.6) / (ZB - 0.6), 0, 1)
  const wood = vnoise(c * 0.04, r * 0.7, 13) * 0.7 + hash(c, r, 14) * 0.3
  const hM = (hT + hB) / 2
  const u = ((Da + Db) / 2 / BAYD) % 1
  if (inC(HS - 5)) {
    put('wd', c, r, '█')
    put('br', c, r, '▀')
    return
  }
  // kneehole under each position: a dark recess between walnut legs
  const knee = u > 0.16 && u < 0.84 && hM < HS - 40
  if (knee) {
    put('kn', c, r, inC(HS - 40) ? '▀' : far > 0.5 ? '▓' : '█')
    if (inC(62)) put('br', c, r, '━')
    return
  }
  put('wd', c, r, texGlyph(wood * 0.55 + far * 0.5))
  if (inC(HS - 22)) put('wk', c, r, '▔')
  else if (Math.floor(Da / BAYD) !== Math.floor(Db / BAYD)) put('wk', c, r, '▌')
  else if (hM < 20) put('wk', c, r, '█')
}

function shelfCell(c: number, r: number, z: number, X: number) {
  const far = clamp((z - 0.6) / (ZB - 0.6), 0, 1)
  put('sh', c, r, texGlyph(vnoise(c * 0.3, r * 0.5, 15) * 0.25 + far * 0.6))
}

function floorCell(c: number, r: number, z: number) {
  const x0 = c * CW
  const Xa = (x0 - VX) * z
  const Xb = (x0 + CW - VX) * z
  put('fl', c, r, texGlyph(vnoise(c * 0.2, r * 0.6, 17) * 0.5 + 0.2))
  const ka = Math.floor(Xa / 36)
  const kb = Math.floor(Xb / 36)
  if (ka !== kb) {
    const X = kb * 36
    put('fs', c, r, Math.abs(X) < 70 ? '│' : X < 0 ? '╱' : '╲')
    return
  }
  const D = z * DU
  if (hash(ka, Math.floor(D / 140), 18) < 0.22 && Math.abs(((D % 140) + 140) % 140 - 70) < 3 * z * z + 2) put('fs', c, r, '▁')
}

function ceilCell(c: number, r: number, z: number) {
  const y0 = r * LH
  const za = (HC - HE) / Math.max(0.5, VY - y0)
  const zb = (HC - HE) / Math.max(0.5, VY - y0 - LH)
  put('cl', c, r, texGlyph(vnoise(c * 0.1, r * 0.2, 19) * 0.4 + 0.1 + clamp(z - 1.3, 0, 1) * 0.5))
  const x0 = c * CW
  const Xa = (x0 - VX) * z
  const Xb = (x0 + CW - VX) * z
  if (Math.floor((za * DU) / 150) !== Math.floor((zb * DU) / 150)) put('cb', c, r, z < 1.5 ? '▆' : '▄')
}

function backCell(c: number, r: number) {
  const x = (c + 0.5) * CW
  const X = (x - VX) * ZB
  const y0 = r * LH
  const hT = HE - (y0 - VY) * ZB
  const hB = HE - (y0 + LH - VY) * ZB
  const hM = (hT + hB) / 2
  const inC = (h: number) => h >= hB && h < hT
  const ax = Math.abs(X)
  if (hM < 0 || hM > HC) return
  put('bw', c, r, texGlyph(0.5 + hash(c, r, 20) * 0.3))
  if (inC(HC - 70)) put('wk', c, r, '▀')
  // door with frosted glass, transom
  if (ax < 70 && hM < 300) {
    if (ax > 58) put('wk', c, r, '█')
    else if (hM > 160 && hM < 280 && ax < 46) put('gl', c, r, '▓')
    else put('wd', c, r, '▓')
    return
  }
  if (ax < 70 && hM > 312 && hM < 352) {
    put('gl', c, r, '▒')
    return
  }
  // tall far windows either side of the door
  if (ax > 160 && ax < 300 && hM > 380 && hM < 820) {
    put(Math.abs(ax - 230) < 8 || inC(600) ? 'wm' : 'gl', c, r, Math.abs(ax - 230) < 8 ? '│' : inC(600) ? '─' : '█')
    return
  }
  if (hM < 120) put('wd', c, r, inC(116) ? '▀' : '▓')
}

function buildRoom() {
  for (let c = 0; c < COLS; c++) {
    const x = (c + 0.5) * CW
    const dx = x - VX
    if (Math.abs(dx) < 1) continue
    const side = dx < 0 ? -1 : 1
    const bay = Math.floor(wallD(x) / BAYD)
    const k = `${side},${bay}`
    if (startCol[k] === undefined || c < startCol[k]) startCol[k] = c
    if (startCol[k + ',e'] === undefined || c > startCol[k + ',e']) startCol[k + ',e'] = c
  }
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = (c + 0.5) * CW
      const y = (r + 0.5) * LH
      const dx = x - VX
      const dy = y - VY
      const ax = Math.abs(dx)
      const side = dx < 0 ? -1 : 1
      let t = 'back'
      let z = ZB
      let X = 0
      const zw = ax > 0 ? XW / ax : Infinity
      const hw = HE - dy * zw
      if (zw < z && hw >= HS && hw <= HC) {
        t = 'wall'
        z = zw
      }
      const zc = ax > 0 ? XF / ax : Infinity
      const hc = HE - dy * zc
      if (zc < z && hc >= 0 && hc < HS) {
        t = 'cab'
        z = zc
      }
      if (dy > 0) {
        const zs = (HE - HS) / dy
        const Xs = ax * zs
        if (zs < z && Xs >= XF && Xs <= XW) {
          t = 'shelf'
          z = zs
          X = Xs
        }
        const zf = HE / dy
        if (zf < z && ax * zf < XF) {
          t = 'floor'
          z = zf
        }
      }
      if (dy < 0) {
        const zk = (HC - HE) / -dy
        if (zk < z && ax * zk <= XW) {
          t = 'ceil'
          z = zk
          // the outer bottom corner of the cell may already be on the wall
          const axo = ax + CW / 2
          const zo = XW / axo
          if (HE - (y + LH / 2 - VY) * zo <= HC && zo < ZB) {
            t = 'wall'
            z = XW / ax
          }
        }
      }
      if (t === 'wall') wallCell(c, r, side, z)
      else if (t === 'cab') cabCell(c, r, z)
      else if (t === 'shelf') shelfCell(c, r, z, X)
      else if (t === 'floor') floorCell(c, r, z)
      else backCell(c, r)
    }
  }
}

// exchange names on the cornice: one line per panel, skewed along the wall
// and squeezed with depth so the letters keep their verticals
function buildNames(): string {
  const b = box('.nw')
  for (const side of [-1, 1]) {
    const top = side < 0 ? LT : RT
    const names = side < 0 ? NAMES_L : NAMES_R
    for (let bay = 1; (bay + 0.5) * BAYD < ZB * DU - 30; bay++) {
      const Dc = (bay + 0.5) * BAYD
      const z = Dc / DU
      const [x, y] = proj(side * XW, top + 20, Dc)
      if (x < 40 || x > W - 40 || y < 44) continue
      const fs = Math.min(19, 12.5 / z)
      if (fs < 6) continue
      const sk = Math.atan((y - VY) / (x - VX)) * DEG
      const sx = clamp(1.05 / z, 0.4, 1.2)
      b.raw(`<text>${esc(names[bay % names.length])}</text>`, `font-size:${f1(fs)}px;transform:translate(${f1(x)}px,${f1(y + fs * 0.36)}px) skewY(${f1(sk)}deg) scale(${f1(sx)},1)`)
    }
  }
  add('.nw{fill:var(--nm);font-weight:700;text-anchor:middle;letter-spacing:.06em}')
  return `<g class="nw">${b.html()}</g>`
}

// smooth perspective edges over the cell grid: each band is a quad on a
// room plane, all bands of one color in one path
function quadX(X: number, h0: number, h1: number, D0: number, D1: number) {
  const p = [proj(X, h0, D0), proj(X, h0, D1), proj(X, h1, D1), proj(X, h1, D0)]
  return 'M' + p.map(q => f1(q[0]) + ' ' + f1(q[1])).join('L') + 'Z'
}
function quadH(X0: number, X1: number, h: number, D0: number, D1: number) {
  const p = [proj(X0, h, D0), proj(X1, h, D0), proj(X1, h, D1), proj(X0, h, D1)]
  return 'M' + p.map(q => f1(q[0]) + ' ' + f1(q[1])).join('L') + 'Z'
}
function buildEdges(keys): string {
  const DB = ZB * DU
  const DN = 130
  let ceil = quadH(-XW, XW, HC, DN, DB)
  let beam = ''
  for (let D = 450; D < DB; D += 150) beam += quadH(-XW, XW, HC - 1, D, D + 14)
  let wd = ''
  let wk = ''
  let br = ''
  for (const sd of [-1, 1]) {
    const top = sd < 0 ? LT : RT
    wk += quadX(sd * XW, HC - 26, HC, DN, DB) + quadX(sd * XW, HC - 74, HC - 66, DN, DB)
    wd += quadX(sd * XW, top, top + 40, DN, DB)
    br += quadX(sd * XW, top + 36, top + 40, DN, DB) + quadX(sd * XW, top, top + 3, DN, DB)
    wk += quadX(sd * XW, HS, HS + 12, DN, DB) + quadX(sd * XF, 0, 18, DN, DB)
    br += quadX(sd * XF, HS - 15, HS, DN, DB)
    wd += quadX(sd * XF, HS - 46, HS - 19, DN, DB)
    wk += quadX(sd * XF, HS - 19, HS - 15, DN, DB) + quadX(sd * XF, HS - 48, HS - 45, DN, DB) + quadX(sd * XW, top + 50, top + 54, DN, DB)
  }
  br += keys.rail
  add('.e-cl{fill:var(--cl)}.e-cb{fill:var(--cb)}.e-wd{fill:var(--wd)}.e-wk{fill:var(--wk)}.e-br{fill:var(--br)}')
  return `<path class="e-cl" d="${ceil}"/><path class="e-cb" d="${beam}"/><path class="e-wd" d="${wd}"/><path class="e-wk" d="${wk}"/><path class="e-br" d="${br}"/>`
}

// keyshelf: a row of lever keys on a brass rail and a row of cord plugs
// standing in their holes, one glyph each, two-tone by gradient
function buildKeys(): { defs: string; body: string; rail: string } {
  const b = box('.ky')
  let rail = ''
  for (const sd of [-1, 1]) {
    rail += quadH(sd * 326, sd * 346, HS + 0.5, 150, 700)
    for (let D = 165; D < 640; D += 15) {
      const z = D / DU
      for (const [X, k] of [[336, 1.0], [308, 0.62]]) {
        const fs = clamp((19 * k) / z, 5, 38)
        const [x, y] = proj(sd * X, HS, D + (k < 1 ? 7 : 0))
        b.at(x - fs * 0.301, y + fs * 0.05, '▮', `font-size:${f1(fs)}px`)
      }
    }
  }
  add('.ky>:nth-child(4n+1){fill:url(#k-a)}.ky>:nth-child(4n+3){fill:url(#k-b)}.ky>:nth-child(2n){fill:url(#k-p)}')
  let defs = ''
  for (const [id, top, bot, at] of [['k-a', 'cc', 'ck', '.5'], ['k-b', 'cr', 'ck', '.5'], ['k-p', 'br', 'ck', '.45']]) {
    defs += `<linearGradient id="${id}" x2="0" y2="1"><stop offset="${at}"/><stop offset="${at}"/></linearGradient>`
    add(`#${id}>:nth-child(1){stop-color:var(--${top})}#${id}>:nth-child(2){stop-color:var(--${bot})}`)
  }
  return { defs, body: `<g class="ky">${b.html()}</g>`, rail }
}

// ------------------------------------------------------------------ light
// sun shafts from the right windows: hull of the window and its floor patch
function hull(pts: number[][]): number[][] {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lo: number[][] = []
  for (const q of p) {
    while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop()
    lo.push(q)
  }
  const up: number[][] = []
  for (const q of p.slice().reverse()) {
    while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop()
    up.push(q)
  }
  return lo.slice(0, -1).concat(up.slice(0, -1))
}
const SUN = [-1, -1.05, 0.3]
function buildSun(): { defs: string; body: string; motes: string } {
  let defs = ''
  let body = ''
  const mb = box('.mo')
  // one window, its three pane rows: three shafts with mullion gaps
  const PANES = [[WIN0 + 6, WIN0 + 80], [WIN0 + 94, WIN0 + 167], [WIN0 + 181, WIN1 - 6]]
  for (let k = 1; k <= 3; k++) {
    const Da = WBAY + 66
    const Db = WBAY + 144
    const win: number[][] = []
    const flr: number[][] = []
    for (const D of [Da, Db]) {
      for (const h of PANES[k - 1]) {
        win.push(proj(XW, h, D))
        // to the floor, or to the far cabinet front if that comes first
        const t = Math.min(h / -SUN[1], (XW + XF) / -SUN[0])
        flr.push(proj(XW + SUN[0] * t, h + SUN[1] * t, Math.min(ZB * DU, D + SUN[2] * t)))
      }
    }
    const pts = hull(win.concat(flr))
    const cx = (win[0][0] + win[3][0]) / 2
    const cy = (win[0][1] + win[3][1]) / 2
    const fx = (flr[0][0] + flr[3][0]) / 2
    const fy = (flr[0][1] + flr[3][1]) / 2
    defs += `<linearGradient id="sun-${k}" gradientUnits="userSpaceOnUse" x1="${f1(cx)}" y1="${f1(cy)}" x2="${f1(fx)}" y2="${f1(fy)}"><stop/><stop offset="1"/></linearGradient>`
    add(`#sun-${k}>:nth-child(1){stop-color:var(--s1);stop-opacity:.95}#sun-${k}>:nth-child(2){stop-color:var(--s2);stop-opacity:.3}`)
    body += `<polygon class="sh-${k}" points="${pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ')}"/>`
    add(`.sh-${k}{fill:url(#sun-${k})}`)
    body += `<polygon class="sp" points="${hull(flr).map(p => f1(p[0]) + ',' + f1(p[1])).join(' ')}"/>`
    for (let m = 0; m < 4; m++) {
      const t = 0.15 + hash(k, m, 30) * 0.7
      const x = cx + (fx - cx) * t + (hash(k, m, 31) - 0.5) * 60
      const y = cy + (fy - cy) * t + (hash(k, m, 32) - 0.5) * 30
      mb.at(x, y, '·', `animation-delay:-${f1(hash(k, m, 33) * 14)}s`)
    }
  }
  // moonlight through the far windows: faint shafts and window-shaped patches
  // down the middle of the floor, dark mode only
  for (const sx of [-1, 1]) {
    for (const [a, b2] of [[160, 226], [234, 300]]) {
      const win: number[][] = []
      const flr: number[][] = []
      for (const X of [a, b2]) {
        for (const h of [400, 800]) {
          win.push(proj(sx * X, h, ZB * DU))
          flr.push(proj(sx * (X - 40), 0, ZB * DU - 0.42 * h))
        }
      }
      body += `<polygon class="mn" points="${hull(win.concat(flr)).map(p => f1(p[0]) + ',' + f1(p[1])).join(' ')}"/><polygon class="mp" points="${hull(flr).map(p => f1(p[0]) + ',' + f1(p[1])).join(' ')}"/>`
    }
  }
  add('.sun{opacity:var(--sun)}.sp{fill:var(--spc);opacity:var(--spt)}.mn{fill:var(--spc);opacity:calc(var(--mp)*.07)}.mp{fill:var(--spc);opacity:calc(var(--mp)*.3)}')
  add('.mo{font-size:14px;fill:#fff8e2;opacity:var(--mo)}.mo>text{animation:mote 14s ease-in-out infinite alternate}@keyframes mote{from{translate:-14px -10px}to{translate:12px 16px}}')
  return { defs, body: `<g class="sun">${body}</g>`, motes: `<g class="mo">${mb.html()}</g>` }
}

// ------------------------------------------------------------------ cords
// heavy-line glyph runs along a quadratic curve from a jack down to the shelf;
// the cord leaves the jack level, droops, and drops into its shelf hole
function cordRuns(b, p1: number[], p0: number[], fs: number, role: string, n = 8, droop = 0.22) {
  const len = Math.hypot(p0[0] - p1[0], p0[1] - p1[1])
  const C = [p0[0] * 0.55 + p1[0] * 0.45, Math.max(p0[1], p1[1]) - 4 + len * droop]
  const pt = (t: number) => [
    (1 - t) * (1 - t) * p1[0] + 2 * (1 - t) * t * C[0] + t * t * p0[0],
    (1 - t) * (1 - t) * p1[1] + 2 * (1 - t) * t * C[1] + t * t * p0[1],
  ]
  for (let i = 0; i < n; i++) {
    const a = pt(i / n)
    const e = pt((i + 1) / n)
    const th = Math.atan2(e[1] - a[1], e[0] - a[0])
    const m = Math.max(1, Math.round(Math.hypot(e[0] - a[0], e[1] - a[1]) / (fs * 0.602)) + 1)
    b.at(a[0] + fs * 0.26 * Math.sin(th), a[1] + fs * 0.26 * Math.cos(th), '━'.repeat(m), '', th * DEG)
  }
  // brass plug sleeve at the jack
  const e = pt(0.1)
  const th = Math.atan2(e[1] - p1[1], e[0] - p1[0])
  b.at(p1[0] + fs * 0.3 * Math.sin(th), p1[1] + fs * 0.3 * Math.cos(th), '▬', 'fill:var(--br)', th * DEG)
  add(`${b.sel}{font-size:${f1(fs)}px;fill:var(--${role})}`)
}

type Cord = { side: number; dS: number; dJ: number; k: number; role: string }
const CORDS: Cord[] = [
  { side: -1, dS: 235, dJ: 205, k: 1, role: 'cr' },
  { side: -1, dS: 250, dJ: 320, k: 3, role: 'cc' },
  { side: -1, dS: 275, dJ: 260, k: 0, role: 'ck' },
  { side: -1, dS: 300, dJ: 420, k: 2, role: 'cr' },
  { side: -1, dS: 215, dJ: 290, k: 2, role: 'ct' },
  { side: -1, dS: 340, dJ: 530, k: 1, role: 'cc' },
  { side: -1, dS: 196, dJ: 240, k: 3, role: 'cr' },
  { side: 1, dS: 230, dJ: 215, k: 2, role: 'cr' },
  { side: 1, dS: 262, dJ: 345, k: 0, role: 'ck' },
  { side: 1, dS: 300, dJ: 270, k: 3, role: 'cc' },
  { side: 1, dS: 335, dJ: 470, k: 1, role: 'cr' },
  { side: 1, dS: 205, dJ: 300, k: 1, role: 'ct' },
]
const jackPt = (side: number, D: number, k: number) => proj(side * XW, J0 + k * SP + 21, D)
const plugPt = (side: number, D: number) => proj(side * 306, HS, D)
const cordFs = (dS: number) => clamp((17 * 240) / dS, 9, 19)

function buildCords(): string {
  let out = ''
  CORDS.forEach((cd, i) => {
    const b = box(`.cd${i}`)
    const p1 = jackPt(cd.side, cd.dJ, cd.k)
    const p0 = plugPt(cd.side, cd.dS)
    cordRuns(b, p1, p0, cordFs(cd.dS), cd.role, 6, 0.12 + hash(i, 3, 40) * 0.16)
    add(`.cd${i}{transform-origin:${f1(p1[0])}px ${f1(p1[1])}px;animation:sway ${f1(5 + hash(i, 1, 40) * 3)}s ease-in-out -${f1(hash(i, 2, 40) * 6)}s infinite alternate}`)
    out += `<g class="cd${i}">${b.html()}</g>`
  })
  add('@keyframes sway{from{rotate:-.8deg}to{rotate:.8deg}}')
  return out
}

// the big event: a whole panel column lights in a wave, then a cord swings
// up off the shelf into one of its jacks
const EV = 12
function buildSweep(): string {
  const p1 = jackPt(-1, CASC_BAY * BAYD + 84, 2)
  const p0 = plugPt(-1, 228)
  const b = box('.cs')
  cordRuns(b, p1, p0, cordFs(228), 'cr', 7, 0.2)
  add(`.cs{opacity:0;transform-origin:${f1(p0[0])}px ${f1(p0[1])}px;animation:csw ${EV}s ease-out infinite}`)
  add('@keyframes csw{0%,17%{opacity:0;rotate:-80deg}19%{opacity:1;rotate:-80deg}25%{rotate:6deg}28%{rotate:-2.5deg}31%,90%{opacity:1;rotate:0deg}96%,100%{opacity:0;rotate:0deg}}')
  return `<g class="cs">${b.html()}</g>`
}

// ------------------------------------------------------------------ clock
const CX = 300
const CY = 132
const CR = 64
function ring(id: string, r: number, n: number, ch: string, fs: number, cls: string): { def: string; use: string } {
  const adv = fs * 0.602
  const a0 = -Math.PI / 2 - adv / 2 / r
  const p = (a: number) => `${f1(CX + r * Math.cos(a))} ${f1(CY + r * Math.sin(a))}`
  const def = `<path id="${id}" d="M${p(a0)}A${r} ${r} 0 1 1 ${p(a0 + Math.PI)}A${r} ${r} 0 1 1 ${p(a0)}"/>`
  const use = `<text class="${cls}"><textPath href="#${id}" textLength="${f1(2 * Math.PI * r)}" lengthAdjust="spacing">${ch.repeat(n)}</textPath></text>`
  return { def, use }
}
function buildClock(): { defs: string; body: string } {
  const rim = ring('ck-rim', CR + 1, Math.round((2 * Math.PI * (CR + 1)) / (10 * 0.602)), '▀', 10, 'ck-a')
  const rim2 = ring('ck-rim2', CR + 7, Math.round((2 * Math.PI * (CR + 7)) / (8 * 0.602)), '▔', 8, 'ck-b')
  const mins = ring('ck-min', CR - 6, 60, '╹', 7, 'ck-c')
  const hrs = ring('ck-hr', CR - 6, 12, '█', 7, 'ck-c')
  const b = box('.ck-n')
  for (let k = 1; k <= 12; k++) {
    const a = (k * 30 * Math.PI) / 180
    const rr = CR - 21
    b.at(CX + rr * Math.sin(a), CY - rr * Math.cos(a) + 4.3, String(k), '')
  }
  b.at(CX, CY + 24, 'EXCHANGE', 'font-size:6.5px;letter-spacing:.08em')
  const hb = box('.ck-h')
  // hands point to 3 o'clock at rest; the animation turns them
  hb.at(CX - 12, CY + 16 * 0.26, '━━━━━', 'font-size:16px;fill:var(--fh);animation:ck-hh 43200s linear -36600s infinite')
  hb.at(CX - 12, CY + 14 * 0.26, '━━━━━━━━', 'font-size:14px;fill:var(--fh);animation:ck-hh 3600s linear -600s infinite')
  hb.at(CX - 16, CY + 12 * 0.26, '─────────', 'font-size:12px;fill:var(--fsec);animation:ck-hh 60s steps(60,end) -23s infinite')
  hb.at(CX - 4.2, CY + 5, '●', 'font-size:14px;fill:var(--fr)')
  add(`.ck-h>text{transform-origin:${CX}px ${CY}px}@keyframes ck-hh{from{rotate:-90deg}to{rotate:270deg}}`)
  add('.ck-f{fill:var(--fa)}.ck-a{font-size:10px;fill:var(--fr)}.ck-b{font-size:8px;fill:var(--wk)}.ck-c{font-size:7px;fill:var(--fn)}')
  add('.ck-n{font-size:11px;font-weight:700;fill:var(--fn);text-anchor:middle}')
  // bracket from the wall, and a drop rod from above
  const br = box('.ck-k')
  br.at(CX - CR - 92, CY + 14 * 0.26, '━━━━━━━━━', 'font-size:14px')
  br.at(CX - CR - 100, CY + 7, '▐█▌', 'font-size:18px')
  br.at(CX - 2 - 0.3 * 12, CY - CR - 12, '▄▀▄', 'font-size:12px')
  add('.ck-k{fill:var(--fr)}')
  const defs = rim.def + rim2.def + mins.def + hrs.def
  const body =
    `<g class="ck-k">${br.html()}</g>` +
    `<circle class="ck-f" cx="${CX}" cy="${CY}" r="${CR + 4}"/>` +
    rim2.use + rim.use + mins.use + hrs.use +
    `<g class="ck-n">${b.html()}</g><g class="ck-h">${hb.html()}</g>`
  return { defs, body }
}

// ------------------------------------------------------------------ right shelf props
function buildDesk(): { defs: string; body: string } {
  let defs = ''
  let body = ''
  // green-shaded desk lamp standing on the right shelf
  const [lx, ly] = proj(338, HS, 300)
  const lf = 17
  const lc = lf * 0.602
  const lb = box('.dl')
  lb.at(lx - 4 * lc, ly - 112, '▗▄▄▄▄▄▄▄▖', `fill:var(--lsl)`)
  lb.at(lx - 5.5 * lc, ly - 96, '▟██████████▙', `fill:var(--lsh);filter:var(--lgl)`)
  lb.at(lx - 5.5 * lc, ly - 80, '▔▔▔▔▔▔▔▔▔▔▔▔', `fill:var(--br)`)
  lb.at(lx + 0.5 * lc - lf * 0.26, ly - 84, '━━━━━━━', `fill:var(--br)`, 90)
  lb.at(lx - 1.5 * lc, ly - 8, '▄▆█▆▄', `fill:var(--br)`)
  add(`.dl{font-size:${lf}px}`)
  defs += '<radialGradient id="cone-g" cx=".5" cy="0" r="1"><stop/><stop offset=".6"/><stop offset="1"/></radialGradient>'
  add('#cone-g>:nth-child(1){stop-color:#ffe3a6;stop-opacity:.5}#cone-g>:nth-child(2){stop-color:#ffcf7a;stop-opacity:.12}#cone-g>:nth-child(3){stop-color:#ffcf7a;stop-opacity:0}')
  body += `<polygon class="cone" points="${f1(lx - 55)},${f1(ly - 82)} ${f1(lx + 70)},${f1(ly - 82)} ${f1(lx + 230)},${f1(ly + 60)} ${f1(lx - 230)},${f1(ly + 60)}"/>`
  add('.cone{fill:url(#cone-g);opacity:var(--cone)}')
  defs += '<radialGradient id="pool-g"><stop/><stop offset="1"/></radialGradient>'
  add('#pool-g>:nth-child(1){stop-color:#ffc870;stop-opacity:.34}#pool-g>:nth-child(2){stop-color:#ffc870;stop-opacity:0}')
  add(`.pool{x:${Math.round(lx - 340)}px;y:${Math.round(ly - 470)}px;width:680px;height:640px;fill:url(#pool-g);opacity:var(--glo)}`)
  body = '<rect class="pool"/>' + body + `<g class="dl">${lb.html()}</g>`
  // ticket clock: a small walnut cabinet with a dial and a stamp slot
  const [tx, ty] = proj(350, HS, 228)
  const tf = 15
  const tc = tf * 0.602
  const tb = box('.tk')
  ;['▗▄▄▄▄▄▄▄▖', '█████████', '█████████', '█████████', '▐▀▀▀▀▀▀▀▌', '▐ ▬▬▬▬▬ ▌', '▐▄▄▄▄▄▄▄▌'].forEach((s, i) => tb.at(tx - 4.5 * tc, ty - 92 + i * tf * 0.98, s, ''))
  add(`.tk{font-size:${tf}px;fill:var(--wd)}.tk>:nth-child(6){fill:var(--br)}`)
  body += `<g class="tk">${tb.html()}</g>`
  const dx = tx
  const dy = ty - 62
  body += `<circle class="tk-f" cx="${f1(dx)}" cy="${f1(dy)}" r="17"/>`
  add('.tk-f{fill:var(--fa);stroke:var(--br);stroke-width:3px}')
  const th = box('.tk-h')
  th.at(dx - 2, dy + 10 * 0.26, '━━━━━━', 'font-size:10px;animation-duration:90s')
  th.at(dx - 2, dy + 10 * 0.26, '━━━━', 'font-size:10px;animation-duration:2400s;animation-delay:-700s')
  add(`.tk-h{fill:var(--fn)}.tk-h>text{transform-origin:${f1(dx)}px ${f1(dy)}px;animation:ck-hh 60s linear infinite}`)
  body += `<g class="tk-h">${th.html()}</g>`
  return { defs, body }
}

// pneumatic tube down the right edge, a carrier dropping into its basket
function buildTube(): string {
  const x = 1562
  const [, yb] = proj(330, HS, (DU * 330) / (x - VX))
  const b = box('.tb')
  const fs = 15
  b.at(x - fs * 0.26, -10, '█'.repeat(Math.ceil((yb + 10) / (fs * 0.602))), `font-size:${fs}px;fill:var(--br)`, 90)
  b.at(x + 4 - 10 * 0.26, -10, '─'.repeat(Math.ceil((yb + 10) / 6)), 'font-size:10px;fill:var(--fr)', 90)
  for (let y = 46; y < yb - 30; y += 104) b.at(x - 15, y, '▬▬▬', 'font-size:14px;fill:var(--wk)')
  b.at(x - 28, yb + 4, '▜████▛', 'font-size:14px;fill:var(--br)')
  b.at(x - 24, yb + 16, '▝▀▀▀▘', 'font-size:14px;fill:var(--wk)')
  const cap = box('.tc')
  cap.at(x - 4, 0, '▮', 'font-size:16px')
  add(`.tc{fill:var(--cc);animation:tcar 17s ease-in infinite}@keyframes tcar{0%,62%{translate:0 -40px;opacity:0}64%{opacity:1}74%{translate:0 ${f1(yb - 8)}px;opacity:1}80%,100%{translate:0 ${f1(yb - 8)}px;opacity:0}}`)
  return `<g class="tb">${b.html()}</g><g class="tc">${cap.html()}</g>`
}

// pendant lamps hanging from the ceiling on rods
function buildPendants(): string {
  const b = box('.pd')
  for (const [X, D] of [[-200, 470], [200, 470], [-200, 660], [200, 660]]) {
    const top = proj(X, HC, D)
    const sh = proj(X, 700, D)
    const fs = 22 / (D / DU)
    b.at(top[0] - 7 * 0.26, top[1], '─'.repeat(Math.ceil((sh[1] - top[1]) / (7 * 0.602))), 'font-size:7px;fill:var(--wk)', 90)
    b.at(sh[0] - fs * 0.602, sh[1] + fs * 0.25, '▟▙', `font-size:${f1(fs)}px;fill:var(--pdc)`)
  }
  return `<g class="pd">${b.html()}</g>`
}

// ------------------------------------------------------------------ build
export function switchboardSvg(): string {
  css = []
  for (const k of Object.keys(layers)) delete layers[k]
  for (const k of Object.keys(startCol)) delete startCol[k]

  buildRoom()
  const base = ['bw', 'pl', 'fl', 'pn', 'wd', 'sh'].map(n => emitLayer(n)).join('')
  const detail = ['kn', 'fs', 'wk', 'gl', 'wm', 'ds', 'dn', 'nm', 'br', 'jk', 'lu'].map(n => emitLayer(n)).join('')
  const lit = emitLayer('la') + emitLayer('lr')
  add('.l-la{filter:var(--ga)}.l-lr{filter:var(--gr)}.l-gl{filter:var(--gw)}')
  const durs = [7.3, 9.1, 11.7, 13.9]
  const cols = ['la', 'la', 'lr', 'lw']
  const glows = ['ga', 'ga', 'gr', 'gwh']
  let anim = ''
  for (let k = 0; k < 4; k++) {
    anim += emitLayer('k' + k, () => '', 8)
    add(`.l-k${k}{fill:var(--${cols[k]});filter:var(--${glows[k]})}.l-k${k}>text{opacity:0;animation:kon ${durs[k]}s ease-in-out infinite}`)
    for (let m = 0; m < 7; m++) add(`.l-k${k}>:nth-child(7n+${m + 1}){animation-delay:-${f1(((m * 3 + k) % 7) / 7 * durs[k])}s}`)
  }
  add('@keyframes kon{0%,100%{opacity:0}7%,46%{opacity:1}53%{opacity:0}}')
  const casc = emitLayer('kc', r => `animation-delay:${f1((ROWS - r) * 0.055)}s`)
  add(`.l-kc{filter:var(--gk)}.l-kc>text{opacity:0;animation:kcas ${EV}s linear infinite}@keyframes kcas{0%{opacity:0}2%,32%{opacity:1}38%,100%{opacity:0}}`)

  const sun = buildSun()
  const keys = buildKeys()
  const clock = buildClock()
  const desk = buildDesk()

  const defs =
    '<linearGradient id="bg-grad" x2="0" y2="1"><stop/><stop offset=".5"/><stop offset="1"/></linearGradient>' +
    '<radialGradient id="haze-grad" cx=".5" cy=".46" r=".3"><stop/><stop offset=".55"/><stop offset="1"/></radialGradient>' +
    '<radialGradient id="glow-grad"><stop/><stop offset="1"/></radialGradient>' +
    sun.defs + clock.defs + desk.defs + keys.defs
  add('#bg-grad>:nth-child(1){stop-color:var(--b0)}#bg-grad>:nth-child(2){stop-color:var(--b1)}#bg-grad>:nth-child(3){stop-color:var(--b2)}')
  add('.bg{x:-100px;y:-100px;width:1800px;height:1100px;fill:url(#bg-grad)}')
  add('#haze-grad>:nth-child(1){stop-color:var(--hz);stop-opacity:var(--hzo)}#haze-grad>:nth-child(2){stop-color:var(--hz);stop-opacity:calc(var(--hzo)*.55)}#haze-grad>:nth-child(3){stop-color:var(--hz);stop-opacity:0}')
  add('.hz{x:0;y:0;width:1600px;height:900px;fill:url(#haze-grad)}')
  add('#glow-grad>:nth-child(1){stop-color:#ff9d2e;stop-opacity:.2}#glow-grad>:nth-child(2){stop-color:#ff9d2e;stop-opacity:0}')
  add('.gl1{x:-260px;y:-200px;width:820px;height:860px;fill:url(#glow-grad);opacity:var(--glo)}')

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    'text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}' +
    `[class^=l-]{font-size:${FS}px}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const body = [
    `<defs>${defs}</defs>`,
    '<rect class="bg"/>',
    base,
    detail,
    lit,
    anim,
    casc,
    buildEdges(keys),
    keys.body,
    buildNames(),
    '<rect class="hz"/>',
    '<rect class="gl1"/>',
    sun.body,
    buildPendants(),
    buildCords(),
    buildSweep(),
    desk.body,
    buildTube(),
    clock.body,
    sun.motes,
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
