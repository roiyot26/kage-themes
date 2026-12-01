// @ts-nocheck
// event-horizon.ts - "Event Horizon": a spinning supermassive black hole seen
// nearly edge-on, as one CSS-animated glyph SVG. Dependency-free and
// deterministic: eventHorizonSvg() always returns the same string.
//
// The scene: the hole sits high on the right. Its accretion disk is a stack of
// glyph rings, each one a circle of text on a single shared unit path, scaled
// to its radius and squashed flat so the circle reads as a disk seen from just
// above its plane. Lensing bends the far side of the disk up over the shadow
// and down under it: those are the same kind of rings, left round, with glyphs
// only over the top or under the bottom. Doppler beaming is one horizontal
// gradient per ring tier, laid across each ring's own box: the approaching left
// limb runs white-hot, the receding right limb deep red. A torn star trails a
// tidal stream up the right margin into the disk; the starfield near the hole
// is drawn as arcs on circles around it, with a faint Einstein ring and a
// doubled galaxy. Light mode is a printed astronomer's plate on warm paper with
// ink annotations; dark mode is the real thing, glowing.
//
// Cost (round 2): everything is drawn once. Only the inner three disk rings,
// the hot spots and the stream debris move; the outer disk and the lensed arcs
// are still. The disk is drawn after the shadow under one static clip that
// hides the far side inside the shadow, so no front copy is needed in dark
// mode; the plate adds one reverse-printed copy clipped to the lower shadow.
// One drop-shadow, on the static group only.
//
// Host budget (same as forest.ts): every glyph row is one attribute-less
// <text> whose position, color and motion come from a `parent>:nth-child(i)`
// rule; repeats are <use>; geometry of rects, circles and leader paths lives in
// the stylesheet; glows are CSS drop-shadow. No ( ) [ ] { } and no comment
// markers may reach the markup after </style>.

const W = 1600
const H = 900
const ADV = 0.602 // monospace advance, em

// the hole
const CX = 1136
const CY = 204
const RS = 96 // shadow radius
const TILT = 4 // degrees, the left wing of the disk rises
const SQ = 0.1 // disk squash: cos of the inclination
const UR = 100 // unit ring radius; every ring is this path, scaled
const UC = 2 * Math.PI * UR

// ------------------------------------------------------------------ utils
function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}
const fx = (v: number, d = 1) => {
  const p = 10 ** d
  const s = String(Math.round(v * p) / p)
  return s === '-0' ? '0' : s
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const pick = (arr: string, h: number) => [...arr][Math.floor(h * [...arr].length) % [...arr].length]
const rad = (d: number) => (d * Math.PI) / 180

// ------------------------------------------------------------------ palette
// sh shadow, pr photon ring, pg its glow, hs hot spots, gw/gw2 disk glow,
// st stars, ls lensed star arcs, er Einstein ring, gx galaxy, ds debris,
// dh hot debris, sb star body, pb probe, ink annotations, bg/bg2 sky, h0/h1 halo.
const LIGHT: Record<string, string> = {
  bg: '#f2eadb', bg2: '#ebe0cb', h0: '#e2c79c', h1: '#efe3cd',
  sh: '#15100d', pr: '#b8241a', pg: 'transparent', hs: '#b8241a',
  gw: 'transparent', gw2: 'transparent',
  st: '#4a3d33', ls: '#5b4a3e', er: '#8a6a4e', gx: '#3c3f6a',
  ds: '#6d3a22', dh: '#a8331a', sb: '#1b1210', pb: '#2a211b', ink: '#3a2e26',
}
// Doppler keys, left (approaching) to right (receding); each row is the
// inner-to-outer tier colors. Bands between keys are interpolated.
const KEY_L = [
  ['#140d0b', '#4e120c', '#8c2412', '#b85a28'],
  ['#2a140f', '#741c12', '#ab3c1a', '#cb8040'],
  ['#4e1a10', '#9a3418', '#c66a2c', '#d9a868'],
  ['#7e2a16', '#b8562a', '#d4924e', '#e4c594'],
]
// on the plate the near side crossing the inked shadow is printed in reverse
const KEY_LF = ['#fbf1da', '#efd29a', '#d6a05a', '#a8683a']
const KEY_D = [
  ['#ffffff', '#fff6dc', '#ffd486', '#f0903a'],
  ['#fff2d0', '#ffd27e', '#f59a3a', '#b84e18'],
  ['#ffd890', '#f5a040', '#cf5e1e', '#7a2810'],
  ['#ee9a48', '#c85a24', '#8e3010', '#4a1408'],
]
const DARK: Record<string, string> = {
  bg: '#020205', bg2: '#04040a', h0: '#3a1a08', h1: '#020205',
  sh: '#000000', pr: '#fffaf0', pg: 'rgba(255,214,150,.9)', hs: '#ffffff',
  gw: 'rgba(255,170,80,.7)', gw2: 'rgba(255,120,40,.4)',
  st: '#b9c0e0', ls: '#cdd5ff', er: '#9ea8d8', gx: '#b8c2ff',
  ds: '#e8b27a', dh: '#ffd9a0', sb: '#fff6e6', pb: '#6a7088', ink: 'transparent',
}

// ------------------------------------------------------------------ CSS sink
const css: string[] = []
const add = (s: string) => css.push(s)

function lerpHex(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16))
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16))
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
function keyAt(keys: string[][], t: number): string[] {
  const x = Math.min(0.9999, Math.max(0, t)) * (keys.length - 1)
  const i = Math.floor(x)
  return keys[i].map((c, j) => lerpHex(c, keys[i + 1][j], x - i))
}

// ------------------------------------------------------------------ rings
// A ring is one <text><textPath> on the shared unit circle (radius UR,
// clockwise from 3 o'clock, glyphs upright and outward). It is scaled to its
// radius and its font shrunk by the same factor, so it lands at `fs` px.
type Ring = { r: number; fs: number; s: string; fill: string; T?: number; d?: number; rot?: number; op?: number; fw?: number; full?: boolean; extra?: string }

function ringCount(r: number, fs: number, spread = 1) {
  return Math.max(8, Math.round((2 * Math.PI * r) / (ADV * fs * spread)))
}
function ringsGroup(sel: string, rings: Ring[], idAttr = ''): string {
  const kids: string[] = []
  rings.forEach((R, i) => {
    const k = R.r / UR
    const tl = R.full === false ? '' : ` textLength="${fx(UC, 1)}"`
    kids.push(`<text><textPath href="#eh-u"${tl}>${esc(R.s)}</textPath></text>`)
    const decl = [`scale:${fx(k, 4)}`, `font-size:${fx(R.fs / k, 3)}px`, `fill:${R.fill}`]
    if (R.fw) decl.push(`font-weight:${R.fw}`)
    if (R.op !== undefined) decl.push(`opacity:${R.op}`)
    if (R.T) decl.push(`animation:sp ${fx(R.T)}s linear ${fx(-(R.d || 0))}s infinite`)
    else if (R.rot !== undefined) decl.push(`rotate:${fx(R.rot)}deg`)
    if (R.extra) decl.push(R.extra)
    add(`${sel}>:nth-child(${i + 1}){${decl.join(';')}}`)
  })
  return `<g${idAttr}${idAttr ? '' : ` class="${sel.slice(1)}"`}>${kids.join('')}</g>`
}

// keep only the glyphs over the top (or under the bottom) of a ring: the path
// starts at 3 o'clock and runs clockwise, so glyph i sits at angle 2 pi i / n
const LY = -8
function halfText(s: string, r: number, top: boolean): string {
  const a = [...s]
  return a.map((ch, i) => {
    const y = r * Math.sin((2 * Math.PI * (i + 0.5)) / a.length)
    return (top ? y < LY : y > 4) ? ch : ' '
  }).join('')
}

// fill a ring with glyphs from a pattern, with gaps by a hash
function ringText(n: number, pat: string, gap: number, seed: number): string {
  let s = ''
  for (let i = 0; i < n; i++) {
    const h = hash(i, seed, 7)
    s += h < gap ? ' ' : pick(pat, hash(i, seed, 11))
  }
  return s
}

// ------------------------------------------------------------------ disk
const DISK_IN = 150
const DISK_OUT = 720
const N_ANIM = 3 // inner rings that turn; the rest of the disk holds still
function diskRings(): { stat: Ring[]; anim: Ring[] } {
  const N = 15
  const stat: Ring[] = []
  const anim: Ring[] = []
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1)
    const r = DISK_IN * Math.pow(DISK_OUT / DISK_IN, t)
    const tier = t < 0.2 ? 'a' : t < 0.45 ? 'b' : t < 0.72 ? 'c' : 'd'
    const fs = 30 + 0.065 * r
    const pat =
      tier === 'a' ? '━█▓━━▓█━═▓' : tier === 'b' ? '═▓━▒═━▒▓═─' : tier === 'c' ? '─░═─░▒─═░·' : '░─░∙░═░·─░'
    const gap = tier === 'a' ? 0.03 : tier === 'b' ? 0.08 : tier === 'c' ? 0.16 : 0.3
    const n = ringCount(r, fs, tier === 'd' ? 1.1 : 1)
    const ring: Ring = { r, fs, s: ringText(n, pat, gap, i + 3), fill: `var(--f${tier})`, op: tier === 'd' ? 0.6 : tier === 'c' ? 0.85 : 1 }
    if (i < N_ANIM) {
      // the turning rings carry the pulse: a gradient fixed to the ring, so
      // its bright side travels around the disk as the ring turns
      const T = 46 * Math.pow(r / DISK_IN, 1.5)
      anim.push({ ...ring, fill: 'var(--fp)', T, d: hash(i, 1, 5) * T })
    } else stat.push({ ...ring, rot: hash(i, 1, 5) * 360 })
  }
  // hot spots riding the inner edge
  const n = ringCount(DISK_IN + 6, 22)
  let s = ''
  for (let i = 0; i < n; i++) s += i === 3 ? '✶' : i === Math.round(n * 0.47) ? '✶' : i === Math.round(n * 0.75) ? '•' : ' '
  anim.push({ r: DISK_IN + 6, fs: 22, s, fill: 'var(--hs)', T: 19, d: 4 })
  return { stat, anim }
}

// the lensed image of the far side: round rings hugging the shadow
function lensRings(): Ring[] {
  const N = 11
  const spec = []
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1)
    const tier = t < 0.28 ? 'a' : t < 0.55 ? 'b' : t < 0.8 ? 'c' : 'd'
    const pat = tier === 'a' ? '━━█━━▓━━═' : tier === 'b' ? '═━▓═━▒═━▓' : tier === 'c' ? '─═▒─░═─·░' : '─ ░ · ─ ∙ ░'
    spec.push([RS * (1.1 + 1.02 * Math.pow(t, 1.15)), 11 + 6 * t, tier, pat])
  }
  return spec.map(([r, fs, tier, pat], i) => {
    const n = ringCount(r, fs)
    return { r, fs, s: halfText(ringText(n, pat, i < 3 ? 0.02 : i < 6 ? 0.08 : 0.25, i + 40), r, true), fill: `var(--f${tier})` }
  })
}
// the thin image under the shadow
function underRings(): Ring[] {
  return [
    [RS * 1.08, 7, 'a'],
    [RS * 1.15, 8, 'b'],
  ].map(([r, fs, tier], i) => {
    const n = ringCount(r, fs)
    return { r, fs, s: halfText(ringText(n, '━═━─━▒═', 0.12, i + 60), r, false), fill: `var(--f${tier})` }
  })
}

// ------------------------------------------------------------------ Doppler
// One horizontal gradient per tier, laid across each ring's own box, so every
// ring runs hot on its approaching (left) limb and red on its receding one.
// Ring fills go through --fa..--fd so the plate's reverse-printed copy can
// swap them. The turning inner rings use --fp, a gradient that turns with them.
function gradients(): string {
  let g = ''
  'abcd'.split('').forEach((tr, j) => {
    g += `<linearGradient id="eh-g${tr}"><stop offset="0"/><stop offset=".5"/><stop offset="1"/></linearGradient>`
    for (let k = 0; k < 3; k++) {
      add(`#eh-g${tr}>:nth-child(${k + 1}){stop-color:var(--g${tr}${k})}`)
      LIGHT[`g${tr}${k}`] = keyAt(KEY_L, k / 2)[j]
      DARK[`g${tr}${k}`] = keyAt(KEY_D, k / 2)[j]
    }
  })
  g += `<linearGradient id="eh-gp"><stop offset="0"/><stop offset=".55"/><stop offset="1"/></linearGradient>`
  const PL = ['#140d0b', '#5e160e', '#a84a22']
  const PD = ['#ffffff', '#ffd486', '#c8601e']
  for (let k = 0; k < 3; k++) {
    add(`#eh-gp>:nth-child(${k + 1}){stop-color:var(--gp${k})}`)
    LIGHT[`gp${k}`] = PL[k]
    DARK[`gp${k}`] = PD[k]
  }
  return g
}

// ------------------------------------------------------------------ starfield
// glyph rows: margin stars (bright mix) and center stars (faint dots), two
// texts per row. Stars are left out where the lensed arcs and the disk live.
const SFS = 12
const SCW = SFS * ADV
const SROWS = 36
function starfield(): string {
  const kids: string[] = []
  const cols = Math.ceil(W / SCW)
  for (let r = 0; r < SROWS; r++) {
    const y = 14 + r * 25
    let m = ''
    let c = ''
    for (let i = 0; i < cols; i++) {
      const x = i * SCW + (r % 2) * 3
      const dx = x - CX
      const dy = y - CY
      const rr = Math.hypot(dx, dy)
      // disk band in its own frame
      const lx = dx * Math.cos(rad(TILT)) + dy * Math.sin(rad(TILT))
      const ly = -dx * Math.sin(rad(TILT)) + dy * Math.cos(rad(TILT))
      const inDisk = Math.abs(lx) < DISK_OUT + 20 && Math.abs(ly) < SQ * Math.sqrt(Math.max(0, (DISK_OUT + 30) ** 2 - lx * lx)) + 14
      const h = hash(i, r, 21)
      let chM = ' '
      let chC = ''
      if (rr > RS * 4.8 && !inDisk) {
        const center = x > 440 && x < 1160 && y > 300
        if (center) {
          if (h < 0.022) chC = h < 0.006 ? '∙' : '·'
        } else if (h < 0.05) {
          const g = hash(i, r, 22)
          chM = g < 0.55 ? '·' : g < 0.82 ? '∙' : g < 0.94 ? '•' : '+'
        }
      }
      m += chM
      c += chC || ' '
    }
    kids.push(`<text>${esc(m.replace(/ +$/, ''))}</text>`)
    kids.push(`<text>${esc(c.replace(/ +$/, ''))}</text>`)
    const tw = ''
    add(`.sf>:nth-child(${2 * r + 1}){transform:translate(${fx((r % 2) * 3)}px,${y}px)${tw}}`)
    add(`.sf>:nth-child(${2 * r + 2}){transform:translate(${fx((r % 2) * 3)}px,${y}px);opacity:.4}`)
  }
  add(`.sf{fill:var(--st);font-size:${SFS}px}`)
  return `<g class="sf">${kids.join('')}</g>`
}

// lensed background: star arcs on circles around the hole, the Einstein ring,
// and two images of one distant galaxy
function lensedSky(): string {
  const rings: Ring[] = []
  const radii = [RS * 2.15, RS * 2.75, RS * 3.35, RS * 4.0, RS * 4.6]
  radii.forEach((r, j) => {
    const fs = 11
    const n = ringCount(r, fs)
    let s = ''
    let i = 0
    while (i < n) {
      const a = (i / n) * 2 * Math.PI
      const x = CX + r * Math.cos(a)
      const y = CY + r * Math.sin(a)
      const calm = x > 440 && x < 1160 && y > 300
      const lx = (x - CX) * Math.cos(rad(TILT)) + (y - CY) * Math.sin(rad(TILT))
      const ly = -(x - CX) * Math.sin(rad(TILT)) + (y - CY) * Math.cos(rad(TILT))
      const disk = Math.abs(ly) < SQ * DISK_OUT + 16 && Math.abs(lx) < DISK_OUT
      const h = disk ? 1 : hash(i, j, 31)
      if (h < (calm ? 0.025 : 0.07)) {
        const L = 2 + Math.floor(hash(i, j, 32) * (5 - j * 0.6))
        const arc = '·' + '─'.repeat(Math.max(1, L - 2)) + '·'
        s += arc
        i += arc.length
      } else {
        s += ' '
        i++
      }
    }
    s = s.slice(0, n)
    rings.push({ r, fs, s, fill: 'var(--ls)', op: j < 2 ? 0.7 : 0.5 })
  })
  // Einstein ring: a faint string of dots
  {
    const r = RS * 2.45
    const n = ringCount(r, 10)
    let s = ''
    for (let i = 0; i < n; i++) s += i % 2 ? ' ' : hash(i, 9, 33) < 0.8 ? '·' : '∙'
    rings.push({ r, fs: 10, s, fill: 'var(--er)', op: 0.7 })
  }
  // the galaxy: a stretched arc up-left, its small counter-image down-right
  // (rotation puts the start of each string at its angle; strings are short)
  rings.push({ r: RS * 3.3, fs: 15, s: '·∙░▒▓▓▒░∙·', fill: 'var(--gx)', full: false, rot: 196, op: 0.55 })
  rings.push({ r: RS * 3.3 + 3, fs: 11, s: '░▒▓█▓▒░', fill: 'var(--gx)', full: false, rot: 199.5 })
  rings.push({ r: RS * 2.02, fs: 9, s: '∙▒▓▒∙', fill: 'var(--gx)', full: false, rot: -42, op: 0.8 })
  add(`.lk{transform:translate(${CX}px,${CY}px)}`)
  return ringsGroup('.lk', rings)
}

// ------------------------------------------------------------------ tidal stream
// a star torn into a stream that climbs the right margin and curls into the
// disk with the flow
const STREAM = 'M1388 772C1520 770 1612 640 1590 480C1574 368 1532 300 1452 262C1400 238 1340 226 1290 224'
function stream(): string {
  const parts: string[] = []
  parts.push(`<path id="eh-st" d="${STREAM}"/>`)
  // main strand and a fainter twin
  let s1 = '░▒▓██▓▓▒▒░░══'
  let s2 = '  ░░·'
  for (let i = 0; i < 120; i++) {
    const h = hash(i, 3, 41)
    s1 += h < 0.4 ? '═' : h < 0.62 ? '─' : h < 0.75 ? '━' : h < 0.86 ? '∙' : h < 0.93 ? '·' : ' '
    s2 += h < 0.3 ? '·' : h < 0.42 ? '∙' : ' '
  }
  parts.push(`<text><textPath href="#eh-st">${esc(s1)}</textPath></text>`)
  parts.push(`<text><textPath href="#eh-st">${esc(s2)}</textPath></text>`)
  add(`.ts>:nth-child(1){fill:none}`)
  add(`.ts>:nth-child(2){fill:var(--ds);font-size:16px}`)
  add(`.ts>:nth-child(3){fill:var(--ds);font-size:13px;transform:translate(9px,11px);opacity:.6}`)
  // the star itself: a bright stretched body at the stream's foot
  parts.push(`<text>░▒▓█▓▒░</text>`)
  parts.push(`<text>✶</text>`)
  add(`.ts>:nth-child(4){fill:var(--sb);font-size:16px;transform:translate(1330px,779px) rotate(-2deg);opacity:.9}`)
  add(`.ts>:nth-child(5){fill:var(--sb);font-size:30px;transform:translate(1352px,786px)}`)
  // flowing debris: glyphs riding the stream path inward
  const NP = 10
  const T = 16
  for (let i = 0; i < NP; i++) {
    parts.push(`<text>${pick('•∙▪·•', hash(i, 4, 42))}</text>`)
    add(`.ts>:nth-child(${6 + i}){fill:var(--dh);font-size:${10 + (i % 3) * 2}px;offset-path:path("${STREAM}");offset-rotate:auto;animation:fl ${T}s linear ${fx(-(i / NP) * T - hash(i, 5, 43) * 0.8)}s infinite}`)
  }
  return `<g class="ts">${parts.join('')}</g>`
}

// ------------------------------------------------------------------ probe
function probe(): string {
  add(`.pb{transform:translate(690px,64px);fill:var(--pb);font-size:9px}`)
  add(`.pb>:nth-child(2){transform:translate(-2px,-8px);font-size:7px}`)
  return `<g class="pb"><text>═╪═◘═╪═</text><text>   ╷</text></g>`
}

// ------------------------------------------------------------------ plate (light)
function plate(): string {
  const kids: string[] = []
  const at = (ang: number, r: number) => [CX + r * Math.cos(rad(ang)), CY + r * Math.sin(rad(ang))]
  const leaders: [string, string, number, number][] = []
  // [path, label, label x, label y]
  const [pr1x, pr1y] = at(-58, RS * 1.04)
  leaders.push([`M${fx(pr1x)} ${fx(pr1y)}L1372 36H1578`, 'PHOTON SPHERE   r = 2.6 M', 1380, 30])
  const [l1x, l1y] = at(-122, RS * 1.55)
  leaders.push([`M${fx(l1x)} ${fx(l1y)}L1012 24H900`, 'LENSED FAR SIDE', 900, 18])
  // ISCO: inner edge, left limb (disk frame -> screen)
  const ix = CX - DISK_IN * Math.cos(rad(TILT))
  const iy = CY - DISK_IN * Math.sin(rad(TILT))
  leaders.push([`M${fx(ix)} ${fx(iy + 6)}L950 248H830`, 'ISCO   r = 1.2 M', 830, 242])
  const [ex, ey] = at(-18, RS * 2.45)
  leaders.push([`M${fx(ex)} ${fx(ey)}L1440 140H1560`, 'EINSTEIN RING', 1448, 134])
  leaders.push(['M1574 520H1520', 'TIDAL STREAM', 1418, 524])
  const lx = CX - (DISK_OUT - 30) * Math.cos(rad(TILT))
  const ly = CY - (DISK_OUT - 30) * Math.sin(rad(TILT))
  leaders.push([`M${fx(lx)} ${fx(ly + 6)}L${fx(lx - 10)} 228H340`, 'APPROACHING SIDE   BLUESHIFT', 340, 222])
  for (const [d, label, x, y] of leaders) {
    kids.push('<path/>')
    add(`.an>:nth-child(${kids.length}){d:path("${d}")}`)
    kids.push(`<text>${label}</text>`)
    add(`.an>:nth-child(${kids.length}){transform:translate(${x}px,${y}px)}`)
  }
  // caption, scale bar, frame
  kids.push('<text>PL. XII   A ROTATING COLLAPSAR, INCLINATION 81°</text>')
  add(`.an>:nth-child(${kids.length}){transform:translate(1100px,858px);font-size:11px;letter-spacing:.18em}`)
  kids.push('<text>fig. 3   the lensed disk, after plate exposure 4 h</text>')
  add(`.an>:nth-child(${kids.length}){transform:translate(1100px,876px);font-size:10px;font-style:italic;opacity:.8}`)
  kids.push('<text>├─────────┤ 10 M</text>')
  add(`.an>:nth-child(${kids.length}){transform:translate(1100px,836px);font-size:10px}`)
  kids.push('<rect/>')
  add(`.an>:nth-child(${kids.length}){x:12px;y:12px;width:${W - 24}px;height:${H - 24}px;fill:none;stroke:var(--ink);stroke-width:.8;opacity:.6}`)
  kids.push('<rect/>')
  add(`.an>:nth-child(${kids.length}){x:17px;y:17px;width:${W - 34}px;height:${H - 34}px;fill:none;stroke:var(--ink);stroke-width:.4;opacity:.5}`)
  add(`.an{fill:var(--ink);font-size:10px;letter-spacing:.12em}.an path{fill:none;stroke:var(--ink);stroke-width:.6}`)
  return `<g class="an">${kids.join('')}</g>`
}

// ------------------------------------------------------------------ build
export function eventHorizonSvg(): string {
  css.length = 0

  const grads = gradients()
  const dr = diskRings()
  const frame = `translate(${CX}px,${CY}px) rotate(${TILT}deg)`
  add(`#eh-ds,#eh-da,.dfa{transform:${frame} scale(1,${SQ})}`)
  add(`.lb{transform:${frame}}`)
  const diskS = ringsGroup('#eh-ds', dr.stat, ' id="eh-ds"')
  const diskA = ringsGroup('#eh-da', dr.anim, ' id="eh-da"')
  // the plate's copy of the turning rings is drawn again, not <use>d: Chrome
  // rebuilds a <use> tree every frame when its source animates
  const diskA2 = ringsGroup('.dfa', dr.anim)
  const lens = ringsGroup('.lb', [...lensRings(), ...underRings()])

  // the disk is drawn after the shadow; this clip hides it inside the upper
  // half of the shadow (the far side), so only the near side crosses in front
  const c = Math.cos(rad(TILT)) * RS
  const sn = Math.sin(rad(TILT)) * RS
  const xl = fx(CX - c)
  const yl = fx(CY - sn)
  const xr = fx(CX + c)
  const yr = fx(CY + sn)
  add(`#eh-cv>path{d:path("M0 0H${W}V${H}H0ZM${xl} ${yl}A${RS} ${RS} 0 0 1 ${xr} ${yr}Z");clip-rule:evenodd}`)
  add(`#eh-cf>path{d:path("M${xl} ${yl}A${RS} ${RS} 0 0 0 ${xr} ${yr}Z")}`)
  add(`.gs,.ga{clip-path:url(#eh-cv)}.df{clip-path:url(#eh-cf)}`)
  // the still group gets its own layer, so the turning rings above it do not
  // make Chrome repaint the whole gradient-filled disk every frame
  add(`.gs{will-change:transform}`)

  const defs =
    `<defs><path id="eh-u" d="M${UR} 0A${UR} ${UR} 0 1 1 -${UR} 0A${UR} ${UR} 0 1 1 ${UR} 0"/>` +
    `<radialGradient id="eh-halo"><stop offset="0"/><stop offset=".45"/><stop offset="1"/></radialGradient>` +
    grads +
    `<clipPath id="eh-cv"><path/></clipPath><clipPath id="eh-cf"><path/></clipPath>` +
    `</defs>`

  // shadow, photon ring
  add(`.hs{cx:${CX}px;cy:${CY}px;r:${RS}px;fill:var(--sh)}`)
  const prR = RS * 1.035
  const prN = ringCount(prR, 7, 0.95)
  const photon = ringsGroup('.pr', [{ r: prR, fs: 7, s: '━'.repeat(prN), fill: 'var(--pr)' }])
  add(`.pr{transform:translate(${CX}px,${CY}px)}`)

  // halo behind it all
  add(`.hl{cx:${CX}px;cy:${CY}px;r:620px;fill:url(#eh-halo)}`)
  add(`.hp{r:720px;fill:url(#eh-halo);transform:translate(${CX}px,${CY}px) rotate(${TILT}deg) scale(1,.16);opacity:.9}`)
  add(`#eh-halo>:nth-child(1){stop-color:var(--h0)}#eh-halo>:nth-child(2){stop-color:var(--h0);stop-opacity:.35}#eh-halo>:nth-child(3){stop-color:var(--h1);stop-opacity:0}`)

  const sky = starfield()
  const lsky = lensedSky()
  const tidal = stream()
  const pr = probe()
  const an = plate()

  const vars = (o: Record<string, string>) =>
    Object.entries(o)
      .map(([k, v]) => `--${k}:${v}`)
      .join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}` +
    `.gs{filter:drop-shadow(0 0 3px var(--gw)) drop-shadow(0 0 18px var(--gw2))}` +
    `.an,.df{display:none}}` +
    `svg{--fa:url(#eh-ga);--fb:url(#eh-gb);--fc:url(#eh-gc);--fd:url(#eh-gd);--fp:url(#eh-gp)}` +
    `.df{${'abcd'.split('').map((t, i) => `--f${t}:${KEY_LF[i]}`).join(';')};--fp:${KEY_LF[0]};--hs:${KEY_LF[0]}}` +
    `text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre}` +
    `.bg{width:${W}px;height:${H}px;fill:var(--bg)}` +
    `@keyframes sp{to{rotate:-360deg}}` +
    `@keyframes fl{0%{offset-distance:0%;opacity:0}8%{opacity:1}92%{opacity:1}100%{offset-distance:100%;opacity:0}}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
  const body = [
    `<rect class="bg"/>`, `<circle class="hl"/>`, `<circle class="hp"/>`, sky, lsky, pr, `<circle class="hs"/>`,
    `<g class="gs">${photon}${lens}${diskS}</g>`,
    `<g class="ga">${diskA}</g>`,
    `<g class="df"><use href="#eh-ds"/>${diskA2}</g>`,
    tidal, an,
  ]
  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${head}${css.join('')}${reduce}</style>${defs}${body.join('')}</svg>`
  // sanitize the art: no comment markers, no bracket characters after </style>
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/+').replace(/\*\//g, '+/')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
