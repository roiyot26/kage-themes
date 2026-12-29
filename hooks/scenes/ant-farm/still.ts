// ant-farm.ts - "Ant Farm": a leafcutter colony in cross-section, as one
// CSS-animated SVG. Dependency-free, deterministic: antFarmSvg() returns the
// same string on every call.
//
// Composition (1600x900): a strip of sky, hills and grass on top, five coloured
// soil bands below. Two entrances lead to rooms in the margins (brood, seeds,
// leaves, fungus gardens, and the queen with her court on the right); two long
// tunnels cross the middle, which stays quiet for the chat column.
//  - day: backlit sand, pale tunnels, dark ants. Night: indigo and violet soil,
//    dark tunnels, copper ants, and each room with a light of its own.
//  - soil grains, clouds, stars and garden fuzz are text characters. Tunnels,
//    ants, plants and heaps are drawn: curves stair-step on a character grid.
//  - motion: 27 ants on six routes sharing one 30 s clock, a team with one big
//    leaf every 26 s, a butterfly that is a pale moth at night, fireflies.
//
// Host rules met here: no brackets in the markup, so toClasses() turns every
// transform attribute into a class; shapes used many times live once in the
// stylesheet as d:path(); every & in glyph text must be escaped (none is used).
//
// Speed: only transform and opacity move, each ant is its own small layer, and
// nothing moving sits in a mask, filter or clip.
// @ts-nocheck

const W = 1600, H = 900, CW = 7.224, LH = 12
type P = [number, number]
function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}
const f1 = (v: number) => { const s = String(Math.round(v * 10) / 10); return s === '-0' ? '0' : s }
const f0 = (v: number) => String(Math.round(v) || 0)
const groundY = (x: number) => 186 + 7 * Math.sin(x / 130) + 4 * Math.sin(x / 47 + 1) - 20 * Math.exp(-(((x - 262) / 62) ** 2)) - 20 * Math.exp(-(((x - 1350) / 62) ** 2))

const LIGHT = {
  s1: '#4fb9e8', s2: '#ffeccb', h1: '#b5dfc4', h2: '#84c79b', e1: '#5a3526', e2: '#dc8f50', e3: '#f3c980', e4: '#d9775c', e5: '#7d4b63',
  g1: '#4a2418', g2: '#ffe9bd', rm: '#6a3223', rl: '#ffe2a6', ts: '#e2ae78', tn: '#fff3d6', cr: '#a8643f', bt: '#8a3f2c', vl: '#f3cf9a', vg: '#4a1f2a',
  an: '#30100f', ah: '#e0714a', as: '#8e2f22', lf: '#46b03c', lv: '#1c6b34', l2: '#86cc3e', p1: '#ff5f96', p2: '#ffc62e', gr: '#4fb53f', gd: '#1d7d49',
  fu: '#ff4f8b', fd: '#a6e3b0', fb: '#5fbf92', fc: '#23785f', ga: '#b9f0c0', gb: '#ffd0dc', gc: '#ffd98a', ml: '#ffffff',
  eg: '#fffaf2', ed: '#d8a58f', s3: '#c4541f', s4: '#8c5a2b', s5: '#f0a732', cl: '#ffffff', ns: '0', or: '#fff8d0', oh: '#ffe07a', cz: '#fff8d0',
  pb: '#a98f86', pl: '#e2cdbf', j1: '#3fc1c9', j2: '#e86fa8', jw: '#ffffff', fo: '#fbe3bd', wm: '#e88f8a', st: '#ffffff', wg: '#ff8a3c', sm: '#ffffff', cap: '#e5383b',
}
const DARK = {
  s1: '#040822', s2: '#4a4a9e', h1: '#262c6b', h2: '#141a49', e1: '#1b1433', e2: '#242a5e', e3: '#1a3c66', e4: '#38255f', e5: '#170e36',
  g1: '#0a0722', g2: '#8f8fe0', rm: '#6a62bd', rl: '#2a2560', ts: '#05030f', tn: '#0e0b28', cr: '#514a9c', bt: '#0d0a26', vl: '#17163a', vg: '#030214',
  an: '#f58b3c', ah: '#ffe2a8', as: '#b04a1c', lf: '#5fd35a', lv: '#1d6b4c', l2: '#b2e34f', p1: '#ff74b4', p2: '#ffd95c', gr: '#23907a', gd: '#0f4a5c',
  fu: '#d9fff6', fd: '#3be0c6', fb: '#1a8f94', fc: '#10566e', ga: '#2ff0d2', gb: '#e58cff', gc: '#ffa63d', ml: '#8fa6ff',
  eg: '#fbe6ff', ed: '#b98bdc', s3: '#ff8a3a', s4: '#b8683c', s5: '#ffce5a', cl: '#56599f', ns: '1', or: '#fff6d8', oh: '#8ea2ff', cz: '#e2d9b8',
  pb: '#3d3d74', pl: '#7f82c8', j1: '#4ff0ff', j2: '#ff7ad1', jw: '#ffffff', fo: '#7a78c4', wm: '#c4668f', st: '#ffffff', wg: '#b9c4ff', sm: '#c9d2ff', cap: '#d8447c',
}

let css: string[] = []
const add = (s: string) => css.push(s)

// ---------------------------------------------------------------- tunnels
// Catmull-Rom through the points, sampled at about 5 px.
function spline(p: P[]): P[] {
  const out: P[] = []
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]
    const n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 5))
    for (let k = 0; k < n; k++) {
      const t = k / n, q = (m: number) => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t * t * t)
      out.push([q(0), q(1)])
    }
  }
  out.push(p[p.length - 1])
  return out
}
// equal steps along a line
function even(line: P[], step: number): P[] {
  let len = 0
  for (let i = 1; i < line.length; i++) len += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])
  const n = Math.round(len / step), out: P[] = [line[0]]
  let acc = 0, k = 1
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    while (k < n && acc + l >= (k * len) / n) { const t = ((k * len) / n - acc) / l; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); k++ }
    acc += l
  }
  out.push(line[line.length - 1])
  return out
}
const dOf = (l: P[], every = 4) => l.filter((_, i) => i % every === 0 || i === l.length - 1).map((p, i) => (i ? 'L' : 'M') + f0(p[0]) + ' ' + f0(p[1])).join('')

const T: Record<string, P[]> = {
  L: [[266, 110], [258, 205], [205, 290], [250, 372], [335, 440], [318, 530], [222, 585], [180, 668], [225, 745], [330, 800], [350, 870], [330, 950]],
  Lnest: [[214, 318], [165, 372], [112, 392]],
  Lseed: [[318, 530], [350, 580], [352, 628]],
  Lfung: [[180, 668], [140, 720], [106, 778]],
  Lend: [[222, 585], [150, 560], [70, 566], [-30, 540]],
  R: [[1346, 110], [1348, 212], [1408, 296], [1376, 380], [1275, 425], [1240, 505], [1300, 580], [1330, 610]],
  Rleaf: [[1408, 296], [1470, 330], [1528, 338]],
  Rdeep: [[1240, 505], [1212, 610], [1236, 710], [1300, 780]],
  Rbrood: [[1470, 660], [1530, 722], [1524, 790]],
  Rend: [[1376, 380], [1450, 440], [1540, 452], [1640, 430]],
  M1: [[335, 440], [480, 492], [650, 462], [820, 505], [1000, 470], [1140, 505], [1240, 505]],
  M2: [[330, 800], [500, 838], [700, 800], [900, 846], [1090, 806], [1300, 780]],
}
type Ch = { x: number; y: number; rx: number; ry: number; k: string }
const CH: Ch[] = [
  { x: 104, y: 398, rx: 92, ry: 50, k: 'egg' }, { x: 352, y: 652, rx: 74, ry: 42, k: 'seed' }, { x: 104, y: 800, rx: 98, ry: 62, k: 'fung' },
  { x: 1410, y: 610, rx: 152, ry: 88, k: 'queen' }, { x: 1530, y: 338, rx: 66, ry: 40, k: 'leaf' }, { x: 1290, y: 806, rx: 92, ry: 56, k: 'fung' }, { x: 1524, y: 812, rx: 70, ry: 44, k: 'egg' },
]
const BACK: P[][] = [
  [[20, 250], [90, 300], [60, 480], [130, 640], [30, 700]], [[420, 260], [400, 360], [440, 560], [420, 720], [470, 900]],
  [[1580, 240], [1500, 270], [1570, 540], [1470, 520]], [[1160, 260], [1190, 390], [1150, 600], [1160, 900]], [[600, 260], [680, 330], [640, 640], [760, 690]], [[1010, 300], [930, 380], [960, 680], [880, 740]],
]
const wob = (c: Ch) => { let d = ''; for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, r = 1 + 0.05 * Math.sin(3 * a + c.x) + 0.035 * Math.sin(5 * a + c.y); d += (i ? 'L' : 'M') + f0(c.x + c.rx * r * Math.cos(a)) + ' ' + f0(c.y + c.ry * r * Math.sin(a)) } return d + 'Z' }

const dot = (x: number, y: number) => `M${f0(x)} ${f0(y)}h0`
const LINES = Object.values(T).map((t) => even(spline(t), 12))
const inCh = (x: number, y: number, k = 1) => CH.some((c) => ((x - c.x) / (c.rx * k)) ** 2 + ((y - c.y) / (c.ry * k)) ** 2 < 1)
const open = (x: number, y: number, m = 27) => inCh(x, y, 1.08) || LINES.some((l) => l.some((p) => Math.abs(p[0] - x) < m && Math.hypot(p[0] - x, p[1] - y) < m))
function crumbs(): string {
  // grains on the tunnel floor and packed grains just outside the walls
  let a = '', b = '', w = ''
  LINES.forEach((l, q) => l.forEach((p, i) => {
    if (i === 0 || i === l.length - 1) return
    const h = Math.atan2(l[i + 1][1] - l[i - 1][1], l[i + 1][0] - l[i - 1][0]), nx = -Math.sin(h), ny = Math.cos(h)
    for (const sd of [-1, 1]) {
      const o = 29 + hash(i, q, 110 + sd) * 8, x = p[0] + nx * o * sd, y = p[1] + ny * o * sd
      if (hash(i, q, 120 + sd) < 0.8 && !open(x, y) && y > groundY(x) + 6) hash(i, q, 130 + sd) < 0.5 ? (a += dot(x, y)) : (b += dot(x, y))
    }
    if (hash(i, q, 140) < 0.55) w += dot(p[0] + nx * (hash(i, q, 141) - 0.5) * 24, p[1] + 4 + ny * (hash(i, q, 142) - 0.5) * 24)
  }))
  for (const c of CH) for (let i = 0; i < 26; i++) { const t = (i / 26) * Math.PI * 2, k = 1.12 + hash(i, c.x, 150) * 0.05, x = c.x + c.rx * k * Math.cos(t), y = c.y + (c.ry + 5) * k * Math.sin(t); if (!open(x, y)) i % 2 ? (a += dot(x, y)) : (b += dot(x, y)) }
  add('.k1,.k2,.k3{fill:none;stroke-linecap:round}.k1{stroke:var(--rm);stroke-width:6px}.k2{stroke:var(--rl);stroke-width:4.5px;opacity:.75}.k3{stroke:var(--cr);stroke-width:2.4px;opacity:.55}')
  return `<path class="k1" d="${a}"/><path class="k2" d="${b}"/><path class="k3" d="${w}"/>`
}
function tunnels(): string {
  const td = Object.values(T).map((t) => dOf(spline(t))).join(''), cd = CH.map(wob).join('')
  add(`.td{d:path("${td}")}.cd{d:path("${cd}")}`)
  add('.td,.bk{stroke-linecap:round;stroke-linejoin:round;fill:none}.bk{stroke:var(--bt);stroke-width:20px;opacity:.3}')
  add('.th{stroke:var(--rl);stroke-width:54px;transform:translateY(3px);opacity:.8}.ch{fill:var(--rl);stroke:var(--rl);stroke-width:11px;transform:translateY(3px);opacity:.8}.t0{stroke:var(--rm);stroke-width:50px}.t1{stroke:var(--ts);stroke-width:44px}.t2{stroke:var(--tn);stroke-width:36px;transform:translateY(4px)}')
  add('.c0{fill:var(--rm);stroke:var(--rm);stroke-width:7px}.c1{fill:var(--ts)}.c2{fill:var(--tn);transform:translateY(7px)}')
  add('.gd{clip-path:url(#g-clip)}')
  let gd = `M0 ${H}`
  for (let x = 0; x <= W; x += 16) gd += `L${x} ${f0(groundY(x))}`
  return `<clipPath id="g-clip"><path d="${gd}L${W} ${H}Z"/></clipPath><g class="gd"><path class="bk" d="${BACK.map((t) => dOf(spline(t))).join('')}"/>` +
    `<path class="td th"/><path class="cd ch"/><path class="td t0"/><path class="cd c0"/><path class="td t1"/><path class="cd c1"/><path class="td t2"/><path class="c2" d="${CH.map((c) => wob({ ...c, rx: c.rx - 5, ry: c.ry - 7 })).join('')}"/>${crumbs()}</g>`
}

// ---------------------------------------------------------------- characters
// rows of characters on a 7.2 x 12 px grid, one text per row and color
function rows(cls: string, color: string, at: (x: number, y: number, c: number, r: number) => string, r0: number, r1: number): string {
  let s = ''
  for (let r = r0; r < r1; r++) {
    let line = ''
    for (let c = 0; c < 222; c++) line += at(c * CW + CW / 2, r * LH + LH / 2, c, r) || ' '
    const t = line.trimEnd(); if (!t) continue
    const lead = t.length - t.trimStart().length
    s += `<text x="${f1(lead * CW)}" y="${r * LH + 10}">${t.trimStart()}</text>`
  }
  const rule = `.${cls}{fill:var(--${color})}`
  if (!css.includes(rule)) add(rule)
  return `<g class="${cls}">${s}</g>`
}
const pick = (s: string, h: number) => [...s][Math.floor(h * [...s].length)]
const BAND = [0, 262, 402, 560, 730, 960]
const bandY = (b: number, x: number) => BAND[b] + 13 * Math.sin(x / 150 + b * 2) + 6 * Math.sin(x / 61 + b)
const bandOf = (x: number, y: number) => { let b = 0; while (b < 4 && y > bandY(b + 1, x)) b++; return b }
function soil(): string {
  let s = ''
  for (let b = 0; b < 5; b++) {
    let d = `M0 ${H}`
    for (let x = 0; x <= W; x += 32) d += `L${x} ${f0(b ? bandY(b, x) : groundY(x))}`
    s += `<path class="e${b + 1}" d="${d}L${W} ${H}Z"/>`
    add(`.e${b + 1}{fill:var(--e${b + 1})${b ? ';stroke:var(--g2);stroke-opacity:.35;stroke-width:2px' : ''}}`)
  }
  const SET = ['%$;:*', ':;,."', '.:,·', '-~=_.', 'o°:.*'], DEN = [0.56, 0.36, 0.33, 0.38, 0.36]
  const grain = (seed: number, m: number) => (x: number, y: number, c: number, r: number) => {
    if (y < groundY(x) + 8) return ''
    const b = bandOf(x, y), mid = Math.abs(x - 800) < 360 ? 0.4 : 1
    const vein = 0.8 + 0.6 * Math.sin(x / 90 + y / 17 + 2 * Math.sin(y / 60))
    return hash(c, r, seed) < DEN[b] * m * mid * vein ? pick(SET[b], hash(c, r, seed + 1)) : ''
  }
  const side = (lo: number, hi: number) => (x: number, y: number, c: number, r: number) => (x > lo && x < hi ? grain(1, 0.8)(x, y, c, r) : '')
  s += rows('g1', 'g1', side(0, 450), 14, 75) + rows('g1', 'g1', side(1150, W), 14, 75) + rows('g2', 'g2', grain(7, 0.62), 14, 75)
  add('.g1{opacity:.42}.g2{opacity:.55}')
  return s
}
function pebbles(): string {
  // stones with a lit top, cut gems, two ammonites, a bone, a worm: only where the soil is solid
  let s = '', hi = '', g = '', g2 = '', gl = ''
  const free = (x: number, y: number, m: number) => !open(x, y, 30 + m) && !inCh(x, y, 1 + (m + 10) / 60)
  for (let i = 0; i < 80; i++) {
    const x = hash(i, 1, 60) < 0.5 ? hash(i, 2, 60) * 460 : 1140 + hash(i, 2, 60) * 460, y = 268 + hash(i, 3, 60) * 620, q = 4 + hash(i, 4, 60) * 9
    if (!free(x, y, q * 1.4)) continue
    if (i % 4 === 0) { const z = q * 0.55 + 4, d = `M${f1(x)} ${f1(y - z * 1.5)}l${f1(z)} ${f1(z)}l${f1(-z)} ${f1(z * 1.7)}l${f1(-z)} ${f1(-z * 1.7)}Z`; i % 8 ? (g2 += d) : (g += d); gl += `M${f1(x)} ${f1(y - z * 1.5)}l${f1(-z)} ${f1(z)}l${f1(z)} 0Z` }
    else { s += ellAt(x, y, q * 1.35, q); hi += ellAt(x - q * 0.25, y - q * 0.35, q * 0.8, q * 0.4) }
  }
  const shell = (x: number, y: number, R: number) => { let d = ''; for (let i = 0; i <= 60; i++) { const a = i * 0.3, q = R * Math.exp(-a * 0.13); d += (i ? 'L' : 'M') + f1(x + q * Math.cos(a)) + ' ' + f1(y + q * Math.sin(a)) } for (let i = 0; i < 16; i++) { const a = i * 0.39, q = R * Math.exp(-a * 0.13); d += `M${f1(x + q * Math.cos(a))} ${f1(y + q * Math.sin(a))}L${f1(x + q * 0.62 * Math.cos(a + 0.12))} ${f1(y + q * 0.62 * Math.sin(a + 0.12))}` } return d }
  add('.pb{fill:var(--pb)}.ph{fill:var(--pl);opacity:.6}.j1{fill:var(--j1)}.j2{fill:var(--j2)}.jw{fill:var(--jw);opacity:.55}.fo{fill:none;stroke:var(--fo);stroke-width:2.6px;stroke-linecap:round;stroke-linejoin:round;opacity:.85}.wm{fill:none;stroke:var(--wm);stroke-width:8px;stroke-linecap:round}.wn{fill:none;stroke:var(--g2);stroke-width:8px;stroke-dasharray:1.4 5;opacity:.45}')
  const worm = 'M52 640q14 -16 28 -2t26 -2'
  return `<path class="pb" d="${s}"/><path class="ph" d="${hi}"/><path class="j1" d="${g}"/><path class="j2" d="${g2}"/><path class="jw" d="${gl}"/><path class="fo" d="${shell(446, 700, 25)}${shell(1160, 395, 22)}"/><path class="wm" d="${worm}"/><path class="wn" d="${worm}"/>`
}
const ellAt = (x: number, y: number, a: number, b: number) => `M${f1(x - a)} ${f1(y)}a${f1(a)} ${f1(b)} 0 1 0 ${f1(2 * a)} 0a${f1(a)} ${f1(b)} 0 1 0 ${f1(-2 * a)} 0Z`
function roots(): string {
  let d = ''
  for (const [x0, len] of [[60, 120], [395, 150], [470, 90], [640, 60], [980, 70], [1130, 110], [1215, 150], [1560, 100]]) {
    let x = x0, y = groundY(x0)
    d += `M${x} ${f1(y)}`
    for (let k = 1; k <= 8; k++) { x += (hash(x0, k, 70) - 0.5) * 24; y += len / 8; d += `L${f1(x)} ${f1(y)}`; if (k % 3 === 2) { const q = hash(x0, k, 71) < 0.5 ? -1 : 1; d += `l${q * 14} 12l${q * 5} 13M${f1(x)} ${f1(y)}` } }
  }
  add('.rt{fill:none;stroke:var(--g2);stroke-width:2px;opacity:.55;stroke-linecap:round}')
  return `<path class="rt" d="${d}"/>`
}
function fill(): string {
  const inside = (c: Ch, x: number, y: number) => ((x - c.x) / (c.rx - 10)) ** 2 + ((y - c.y - 3) / (c.ry - 9)) ** 2
  const by = (k: string) => CH.filter((c) => c.k === k)
  // a heap: things stacked in jittered rows on the curved floor, back row first
  const heap = (c: Ch, dx: number, dy: number, high: number, seed: number): P[] => {
    const o: P[] = []
    for (let r = Math.floor(high / dy); r >= 0; r--) for (let x = -c.rx; x < c.rx; x += dx) {
      const px = c.x + x + (r % 2) * dx * 0.5 + (hash(x, r, seed) - 0.5) * 4, u = (px - c.x) / (c.rx - 12)
      if (Math.abs(u) > 0.93) continue
      const floor = c.y + (c.ry - 10) * Math.sqrt(1 - u * u), y = floor - r * dy - 3
      if (y > c.y + c.ry * 0.95 - high * (1 - u * u * 0.8) && inside(c, px, y) < 1) o.push([px, y])
    }
    return o
  }
  let s = ''
  // brood: eggs, and larger cocoons on top
  let e = '', eh = ''
  by('egg').forEach((c, q) => heap(c, 14, 9, c.ry * 1.15, 24 + q).forEach((p, i) => { const b = hash(i, q, 25) < 0.3; e += ellAt(p[0], p[1], b ? 9 : 6.6, b ? 5.6 : 4.8); eh += dot(p[0] - 2, p[1] - 2) }))
  add('.eg{fill:var(--eg);stroke:var(--ed);stroke-width:1.4px}.eh{fill:none;stroke:var(--gb);stroke-width:4px;stroke-linecap:round;opacity:.6}')
  s += `<path class="eg" d="${e}"/><path class="eh" d="${eh}"/>`
  // seeds: three kinds
  const sd = ['', '', '']
  by('seed').forEach((c) => heap(c, 12, 8, c.ry * 1.2, 27).forEach((p, i) => { const k = Math.floor(hash(i, 3, 28) * 3); sd[k] += k === 1 ? `M${f1(p[0])} ${f1(p[1] - 6)}q7 5 0 11q-7 -6 0 -11Z` : ellAt(p[0], p[1], k ? 5 : 6.6, k ? 5 : 4) }))
  sd.forEach((d, k) => { add(`.s${k + 3}{fill:var(--s${k + 3});stroke:var(--as);stroke-width:1px}`); s += `<path class="s${k + 3}" d="${d}"/>` })
  // gardens: coral-like lumps, characters for the fuzz, small capped stalks on top
  const F: Ch[] = [...by('fung'), { x: 1502, y: 610, rx: 46, ry: 46, k: 'fung' }]
  let b0 = '', b1 = '', stalk = '', cap = ''
  F.forEach((c, q) => heap(c, 21, 15, c.ry * 1.25, 30 + q).forEach((p, i) => { const R = 11 + hash(i, q, 31) * 4; b0 += ellAt(p[0], p[1] - 2, R, R * 0.92); b1 += dot(p[0] - 2, p[1] - 5) }))
  F.forEach((c, q) => { for (let i = 0; i < (q === 2 ? 4 : 7); i++) { const u = -0.66 + (i * 1.32) / (q === 2 ? 3 : 6), x = c.x + u * c.rx, y = c.y - c.ry * (0.22 * (1 - u * u)) + 4, h = 10 + hash(i, q, 33) * 10; stalk += `M${f1(x)} ${f1(y + 26)}q${f1((hash(i, q, 34) - 0.5) * 12)} ${f1(-h / 2 - 13)} 0 ${f1(-h - 26)}`; cap += ellAt(x, y - h, 4.6, 3.8) } })
  add('.b2{fill:var(--fb);stroke:var(--fc);stroke-width:1.6px}.b3{fill:none;stroke:var(--fd);stroke-width:14px;stroke-linecap:round}.sk2{fill:none;stroke:var(--fb);stroke-width:2.4px;stroke-linecap:round}.cp{fill:var(--fu)}')
  s += `<path class="b2" d="${b0}"/><path class="b3" d="${b1}"/>`
  const lump = (c: Ch, x: number, y: number) => inside(c, x, y) < 0.9 && y > c.y - c.ry * 0.1
  s += rows('f2', 'fu', (x, y, c, r) => (F.some((q) => lump(q, x, y)) && hash(c, r, 21) < 0.42 ? pick('o°*•:', hash(c, r, 22)) : ''), 40, 74)
  s += `<path class="sk2" d="${stalk}"/><path class="cp" d="${cap}"/>`
  // cut leaves and petals in the drying room
  by('leaf').forEach((c) => { for (let i = 0; i < 12; i++) s += `<path class="lf${['', ' l2', ' p1', '', ' p2', ' l2'][i % 6]}" transform="translate(${f1(c.x - 40 + (i % 6) * 12 + (i > 5 ? 4 : 0))} ${f1(c.y + 25 - (i > 5 ? 13 : 0))}) rotate(${f1(-70 + hash(i, 1, 30) * 100)}) scale(.95)"/>` })
  return s
}
function surface(): string {
  // grass: leaning blades in two depths, then flowers, toadstools, dew
  const near = (x: number) => Math.abs(x - 262) < 34 || Math.abs(x - 1350) < 34
  const blades = (n: number, seed: number, h: number) => { let d = ''; for (let i = 0; i < n; i++) { const x = (i + hash(i, 0, seed)) * (W / n); if (near(x)) continue; const m = Math.abs(x - 800) < 400 ? 0.6 : 1, y = groundY(x) + 4, l = h * (0.45 + 0.75 * hash(i, 1, seed)) * m, k = (hash(i, 2, seed) - 0.5) * l * 0.9; d += `M${f0(x - 2)} ${f0(y)}q${f0(k * 0.2 + 2)} ${f0(-l * 0.6)} ${f0(k + 2)} ${f0(-l)}q${f0(-k * 0.6 + 2)} ${f0(l * 0.5)} ${f0(2.6 - k)} ${f0(l)}` } return d }
  add('.b0{fill:var(--gd)}.b1{fill:var(--gr)}.sm{fill:none;stroke:var(--gd);stroke-width:2.4px}.fp1{fill:var(--p1)}.fp2{fill:var(--p2)}.fp3{fill:var(--sm)}.tc{fill:var(--cap)}.dw{fill:none;stroke:var(--jw);stroke-width:3px;stroke-linecap:round;opacity:.8}')
  let stem = '', dw = '', tst = '', tcp = '', tdt = ''
  const pet = ['', '', ''], eye = ['', '']
  ;[[42, 62, 0], [112, 80, 2], [186, 56, 1], [338, 74, 0], [404, 52, 2], [470, 40, 1], [1128, 40, 2], [1196, 60, 0], [1262, 78, 1], [1424, 60, 2], [1500, 76, 0], [1572, 58, 1]].forEach(([x, h, k], i) => {
    const y0 = groundY(x), lean = (hash(i, 1, 160) - 0.5) * 16, cx = x + lean, cy = y0 - h, n = k === 1 ? 5 : 8, R = k === 1 ? 7 : 6.4
    stem += `M${x} ${f1(y0 + 2)}Q${x} ${f1(y0 - h * 0.6)} ${f1(cx)} ${f1(cy)}M${x} ${f1(y0 - h * 0.3)}q9 -9 14 -7`
    for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2; pet[k] += ellAt(cx + R * Math.cos(a), cy + R * Math.sin(a), k === 1 ? 4.6 : 3.6, k === 1 ? 4.6 : 3.6) }
    eye[k === 1 ? 1 : 0] += ellAt(cx, cy, 3.8, 3.8)
  })
  ;[[1088, 20], [1106, 13], [500, 17], [80, 15], [1546, 19]].forEach(([x, R]) => { const y = groundY(x) + 2; tst += `M${x - R * 0.28} ${f1(y)}L${x - R * 0.2} ${f1(y - R * 1.2)}h${f1(R * 0.4)}L${x + R * 0.28} ${f1(y)}Z`; tcp += `M${x - R} ${f1(y - R)}Q${x - R * 0.8} ${f1(y - R * 2)} ${x} ${f1(y - R * 2)}Q${x + R * 0.8} ${f1(y - R * 2)} ${x + R} ${f1(y - R)}Q${x} ${f1(y - R * 0.75)} ${x - R} ${f1(y - R)}Z`; tdt += dot(x - R * 0.4, y - R * 1.4) + dot(x + R * 0.1, y - R * 1.7) + dot(x + R * 0.5, y - R * 1.3) })
  for (let i = 0; i < 26; i++) { const x = hash(i, 1, 170) * W; if (!near(x)) dw += dot(x, groundY(x) - 8 - hash(i, 2, 170) * 26) }
  return `<path class="b0" d="${blades(150, 80, 74)}"/><path class="sm" d="${stem}"/><path class="fp1" d="${pet[0]}"/><path class="fp2" d="${pet[1]}"/><path class="fp3" d="${pet[2]}"/><path class="fp2" d="${eye[0]}"/><path class="tc" d="${eye[1]}"/><path class="fp3" d="${tst}"/><path class="tc" d="${tcp}"/><path class="b1" d="${blades(140, 81, 42)}"/><path class="dw" d="${tdt}${dw}"/>`
}
const hill = (y: number, a: number, w: number, p: number) => { let d = `M0 215`; for (let x = 0; x <= W; x += 32) d += `L${x} ${f0(y + a * Math.sin(x / w + p) + a * 0.5 * Math.sin(x / (w * 0.37) + p) - Math.abs(Math.sin(x / 9)) * 3)}`; return d + `L${W} 215Z` }
function sky(): string {
  let st = ''
  for (let i = 0; i < 8; i++) { let t = ''; for (let c = 0; c < 200; c++) t += hash(c, i, 90) < 0.03 ? pick('.·+*', hash(c, i, 91)) : ' '; st += `<text x="0" y="${12 + i * 17}">${t.trimEnd()}</text>` }
  const cl: string[] = []
  for (let r = 0; r < 9; r++) { let t = ''; for (let c = 0; c < 222; c++) { const x = c * CW, y = 22 + r * LH; const v = Math.max(...[[150, 60, 120, 26], [235, 78, 90, 18], [560, 46, 130, 20], [985, 66, 120, 20], [1130, 48, 80, 18], [1290, 86, 90, 14]].map((k) => 1 - ((x - k[0]) / k[2]) ** 2 - ((y - k[1]) / k[3]) ** 2)); t += v > hash(c, r, 97) * 0.35 ? pick(v > 0.55 ? '@%#' : v > 0.25 ? 'oc*' : '~.-', hash(c, r, 96)) : ' ' } if (t.trim()) cl.push(`<text x="${f1((t.length - t.trimStart().length) * CW)}" y="${22 + r * LH}">${t.trim()}</text>`) }
  add('.cl{fill:var(--cl);opacity:.8}.st{fill:var(--st);opacity:var(--ns)}.oh{fill:url(#o-halo)}.or{fill:var(--or)}.cz{fill:var(--cz);opacity:.7}.h1{fill:var(--h1)}.h2{fill:var(--h2)}#o-halo>*{stop-color:var(--oh)}')
  return `<g class="cl">${cl.join('')}</g><g class="st">${st}</g><circle class="oh" cx="1488" cy="66" r="170"/><circle class="or" cx="1488" cy="66" r="31"/><path class="cz" d="${ellAt(1478, 58, 7, 6)}${ellAt(1497, 72, 9, 8)}${ellAt(1494, 50, 4, 3.4)}${ellAt(1476, 78, 4.4, 4)}"/><path class="h1" d="${hill(136, 20, 210, 0)}"/><path class="h2" d="${hill(158, 13, 120, 2)}"/>`
}

// ---------------------------------------------------------------- ants
// An ant faces +x, about 40 px long; its shapes live in the stylesheet.
const legs = (o: number) => { let d = ''; for (const s of [1, -1]) [[1, -5, 9, -11, 13], [3, 3, 10, 2, 15], [5, 11, 8, 15, 12]].forEach((l, i) => { if ((i + (s > 0 ? 0 : 1)) % 2 === o) d += `M${l[0]} 0L${l[1]} ${l[2] * s}L${l[3]} ${l[4] * s}` }); return d }
const ell = (x: number, a: number, b: number) => `M${x - a} 0A${a} ${b} 0 1 1 ${x + a} 0A${a} ${b} 0 1 1 ${x - a} 0Z`
function antCss() {
  add(`.ab{fill:var(--an);d:path("${ell(-11.5, 9.5, 7)}${ell(-1.2, 2.4, 2.4)}${ell(4.4, 5.6, 3.7)}M9 0Q9 -5.4 13.5 -5.2Q18.5 -4.6 18.6 -1.6L17.4 0L18.6 1.6Q18.5 4.6 13.5 5.2Q9 5.4 9 0Z")}`)
  add('.as{fill:none;stroke:var(--as);stroke-width:1.5px;d:path("M-15 -6Q-13 0 -15 6M-10.5 -6.6Q-8.5 0 -10.5 6.6M-6 -5Q-4.4 0 -6 5")}')
  add('.ah{fill:none;stroke:var(--ah);stroke-width:1.9px;stroke-linecap:round;d:path("M-17 -3.2Q-13 -5.4 -8 -4M2 -1.8Q4.5 -2.6 7 -1.8M12 -3.2Q14 -3.8 15.6 -3")}')
  add(`.al,.am,.aa{fill:none;stroke:var(--an);stroke-width:1.8px;stroke-linecap:round;stroke-linejoin:round}.al{d:path("${legs(0)}")}.am{d:path("${legs(1)}")}`)
  add('.aa{d:path("M16 -3L20 -9L27 -9M16 3L20 9L27 9");stroke-width:1.3px}')
  add('.lf{fill:var(--lf);stroke:var(--lv);stroke-width:1.2px;d:path("M0 0Q3 -15 16 -15Q19 -11 24 -10Q25 -2 20 5Q10 10 0 0ZM1 0Q10 -4 22 -8M8 -3L10 -11M13 -5L18 3")}.l2{fill:var(--l2)}.p1{fill:var(--p1);stroke:var(--as)}.p2{fill:var(--p2);stroke:var(--s4)}.eb{fill:var(--eg);stroke:var(--ed);stroke-width:1px}')
  add('.wk .al{animation:lg .26s steps(2) infinite}.wk .am{animation:lg .26s steps(2) -.13s infinite}@keyframes lg{from{transform:translateX(-2px)}to{transform:translateX(3px)}}')
}
const ant = (load = '', k = 0) => `<path class="al"/><path class="am"/><path class="aa"/><path class="ab"/><path class="as"/><path class="ah"/>${load === 'leaf' ? `<path class="lf${['', ' p1', ' l2', ' p2'][k % 4]}" transform="translate(15 1) scale(1.12)"/>` : load === 'egg' ? '<ellipse class="eb" cx="23" cy="0" rx="6.4" ry="4.6"/>' : ''}`

type Route = { id: string; line: P[]; load: string; n: number }
const surf = (a: number, b: number): P[] => { const o: P[] = [], n = Math.ceil(Math.abs(b - a) / 40); for (let i = 0; i <= n; i++) { const x = a + ((b - a) * i) / n; o.push([x, groundY(x) - 4]) } return o }
const upto = (k: string, n: number) => [[T[k][0][0], groundY(T[k][0][0]) + 2] as P, ...T[k].slice(1, n)]
const PERIOD = 30, SCALE = 0.84, LANE = 9.5
const ROUTES: Route[] = [
  { id: 'ra', line: [...surf(-60, 225), ...upto('L', 8), ...T.Lfung.slice(1)], load: 'leaf', n: 6 },
  { id: 'rb', line: [...surf(1660, 1390), ...upto('R', 6), ...T.Rdeep.slice(1), [1290, 790]], load: 'leaf', n: 6 },
  { id: 'rc', line: [...T.Lfung.slice().reverse(), ...upto('L', 7).reverse(), ...surf(290, 700)], load: '', n: 4 },
  { id: 're', line: [[1300, 580], [1240, 505], [1140, 505], [1000, 470], [820, 505], [650, 462], [480, 492], [335, 440], [250, 372], [214, 318], [165, 372], [112, 392]], load: 'egg', n: 4 },
  { id: 'rf', line: [[1524, 784], [1530, 722], [1470, 678], [1400, 684], [1320, 660], [1286, 580], [1240, 505], [1275, 425], [1376, 380], [1408, 296], [1470, 330], [1528, 338]], load: '', n: 4 },
  { id: 'rg', line: [[-40, 540], [70, 566], [150, 560], [222, 585], [318, 530], [350, 580], [352, 640]], load: 'egg', n: 3 },
]
// Start of each ant on its route, 0 to 1. Searched for once and written down, so that ants meet rarely.
const PHASE: Record<string, number[]> = { ra: [0, 0.183, 0.375, 0.492, 0.7, 0.817], rb: [0.033, 0.208, 0.317, 0.533, 0.708, 0.792], rc: [0.058, 0.183, 0.433, 0.742], re: [0.008, 0.217, 0.508, 0.758], rf: [0.017, 0.267, 0.517, 0.767], rg: [0.017, 0.317, 0.733] }
function pathOf(r: Route): number[][] {
  const pts = even(spline(r.line), 40), n = pts.length - 1
  let prev = 0
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)]
    let h = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
    if (i) h = prev + ((((h - prev) % 360) + 540) % 360) - 180
    prev = h
    const rad = (h * Math.PI) / 180
    return [p[0] - Math.sin(rad) * LANE, p[1] + Math.cos(rad) * LANE, h]
  })
}
function ants(): string {
  let s = ''
  ROUTES.forEach((r) => {
    const pts = pathOf(r), n = pts.length - 1
    const fr = pts.map((p, i) => `${f1((i / n) * 100)}%{transform:translate(${f1(p[0])}px,${f1(p[1])}px) rotate(${Math.round(p[2])}deg) scale(${SCALE})${i === 0 || i === n ? ';opacity:0' : i === 1 || i === n - 1 ? ';opacity:1' : ''}}`).join('')
    add(`@keyframes ${r.id}{${fr}}.${r.id}>g{animation:${r.id} ${PERIOD}s linear infinite;will-change:transform}`)
    let g = ''
    for (let k = 0; k < r.n; k++) {
      add(`.${r.id}>:nth-child(${k + 1}){animation-delay:${f1(-PERIOD * (PHASE[r.id]?.[k] ?? k / r.n))}s}`)
      g += `<g>${ant(r.load, k)}</g>`
    }
    s += `<g class="${r.id}">${g}</g>`
  })
  return `<g class="wk">${s}</g>`
}
function court(): string {
  // the queen, a big still ant with a banded, swollen abdomen, and workers that nod around her
  add('.qw{animation:nod 1.7s ease-in-out infinite alternate}@keyframes nod{from{transform:translateX(-2px)}to{transform:translateX(3px)}}')
  add(`.qb{fill:url(#q-een);d:path("${ell(-36, 40, 22)}${ell(8, 5, 5)}${ell(22, 14, 9.5)}M34 0Q34 -10 43 -9.6Q53 -8 53.6 -3L51 0L53.6 3Q53 8 43 9.6Q34 10 34 0Z")}#q-een>:nth-child(1){stop-color:var(--ah)}#q-een>:nth-child(2){stop-color:var(--an)}#q-een>:nth-child(3){stop-color:var(--as)}`)
  add('.qs{fill:none;stroke:var(--as);stroke-width:3px;d:path("M-60 -17Q-54 0 -60 17M-48 -20.6Q-41 0 -48 20.6M-35 -21.6Q-28 0 -35 21.6M-22 -20.4Q-15 0 -22 20.4M-10 -16Q-5 0 -10 16")}')
  add('.qh{fill:none;stroke:var(--eg);stroke-width:3px;stroke-linecap:round;opacity:.65;d:path("M-58 -10Q-40 -18 -18 -13M14 -5Q22 -7 30 -4M39 -5Q43 -7 48 -5")}')
  add('.ql{fill:none;stroke:var(--an);stroke-width:3.4px;stroke-linecap:round;stroke-linejoin:round;d:path("M14 4L4 24L-6 31M21 6L22 26L17 35M28 5L40 23L48 29M14 -4L4 -24L-6 -31M21 -6L22 -26L17 -35M28 -5L40 -23L48 -29M50 -5L57 -16L68 -17M50 5L57 16L68 17")}')
  let s = `<g transform="translate(1394 604) rotate(-5)"><path class="ql"/><path class="qb"/><path class="qs"/><path class="qh"/></g>`
  let lay = ''
  for (let i = 0; i < 7; i++) lay += ellAt(1296 + (i % 4) * 9 + (i > 3 ? 4 : 0), 618 + (i > 3 ? 8 : 0), 5.4, 4)
  s += `<path class="eg" d="${lay}"/>`
  ;[[1348, 558, 62], [1386, 550, 84], [1424, 552, 104], [1438, 652, -112], [1398, 656, -92], [1474, 580, 158]].forEach(([x, y, a], i) => {
    add(`.w${i}{animation-delay:-${f1(i * 0.6)}s}`)
    s += `<g transform="translate(${x} ${y}) rotate(${a}) scale(.66)"><g class="qw w${i}">${ant()}</g></g>`
  })
  return s
}
function event(): string {
  // every 26 s a team carries one big leaf along the grass
  const n = 24
  let fr = ''
  for (let i = 0; i <= n; i++) { const x = -140 + (1880 * i) / n; fr += `${f1((i / n) * 62)}%{transform:translate(${f1(x)}px,${f1(groundY(x) - 6)}px) rotate(${f1((Math.atan2(groundY(x + 20) - groundY(x - 20), 40) * 180) / Math.PI)}deg)}` }
  add(`@keyframes big{${fr}100%{transform:translate(1740px,180px)}}.bg{animation:big 26s linear -5s infinite;will-change:transform}`)
  add('.bl{fill:var(--lf);stroke:var(--lv);stroke-width:2px;d:path("M-66 -14Q-40 -58 12 -56Q56 -50 78 -22Q40 0 -4 -6Q-40 -4 -66 -14ZM-66 -14Q0 -34 78 -22M-30 -23L-18 -45M4 -28L16 -52M36 -27L48 -42M-12 -25L-8 -8M24 -27L30 -9")}')
  return `<g class="bg wk">${[-46, 2, 50].map((x) => `<g transform="translate(${x} -2) scale(.85)">${ant()}</g>`).join('')}<path class="bl"/></g>`
}
function glow(): string {
  // each room has its own light, painted, and it breathes; daylight and moonlight fall in at the mouths
  add('.gw{animation:br 5s ease-in-out infinite alternate}@keyframes br{from{opacity:.55}to{opacity:1}}')
  const G: [number, number, number, number, string][] = [[104, 806, 200, 140, 'a'], [1290, 812, 190, 135, 'a'], [1410, 612, 250, 150, 'c'], [104, 404, 175, 110, 'b'], [1524, 816, 145, 100, 'b'], [352, 656, 145, 95, 'c'], [1530, 340, 130, 85, 'a']]
  for (const k of 'abc') add(`.g${k}{fill:url(#g-${k})}#g-${k}>*{stop-color:var(--g${k})}`)
  add('.gm{fill:url(#g-m)}#g-m>*{stop-color:var(--ml)}')
  return G.map((g, i) => { add(`.y${i}{animation-delay:-${f1(i * 1.3)}s}`); return `<ellipse class="gw g${g[4]} y${i}" cx="${g[0]}" cy="${g[1]}" rx="${g[2]}" ry="${g[3]}"/>` }).join('') + '<g class="gd"><ellipse class="gm" cx="258" cy="190" rx="60" ry="95"/><ellipse class="gm" cx="1352" cy="190" rx="60" ry="95"/></g>'
}
function flutter(): string {
  // a butterfly by day, a pale moth by night
  add('.fl{animation:flp 24s ease-in-out infinite;will-change:transform}@keyframes flp{0%,100%{transform:translate(150px,86px) rotate(-8deg)}14%{transform:translate(250px,52px) rotate(12deg)}28%{transform:translate(396px,92px) rotate(-6deg)}42%{transform:translate(470px,120px) rotate(10deg)}58%{transform:translate(360px,64px) rotate(-14deg)}76%{transform:translate(230px,100px) rotate(6deg)}}')
  add('.wl,.wr{fill:var(--wg);stroke:var(--an);stroke-width:1.4px;transform-box:fill-box;animation:flw .34s ease-in-out infinite alternate}.wl{transform-origin:100% 50%;d:path("M0 0Q-16 -20 -21 -8Q-21 2 0 2Q-15 4 -13 12Q-6 16 0 4Z")}.wr{transform-origin:0 50%;d:path("M0 0Q16 -20 21 -8Q21 2 0 2Q15 4 13 12Q6 16 0 4Z")}@keyframes flw{from{transform:scaleX(1)}to{transform:scaleX(.35)}}.wb{fill:none;stroke:var(--an);stroke-width:2.6px;stroke-linecap:round;d:path("M0 -5L0 9M0 -5L-4 -12M0 -5L4 -12")}')
  return '<g class="fl"><path class="wl"/><path class="wr"/><path class="wb"/></g>'
}
function motes(): string {
  // fireflies by night, drifting seeds by day
  let s = ''
  for (let i = 0; i < 12; i++) {
    const x = i < 6 ? 30 + hash(i, 1, 95) * 420 : 1150 + hash(i, 1, 95) * 420, y = 60 + hash(i, 2, 95) * 100
    add(`.m${i}{animation:fly ${f1(5 + hash(i, 3, 95) * 5)}s ease-in-out -${i}s infinite alternate}`)
    s += `<circle class="mo m${i}" cx="${f1(x)}" cy="${f1(y)}" r="2.6"/>`
  }
  add('.mo{fill:var(--gc);stroke:var(--gc);stroke-opacity:.3;stroke-width:6px}@keyframes fly{0%{transform:translate(0,0);opacity:.1}40%{opacity:1}60%{opacity:.25}100%{transform:translate(46px,-34px);opacity:.95}}')
  return s
}
const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
// The app accepts no brackets in the markup, so every transform attribute becomes a class.
function toClasses(body: string): string {
  const ids = new Map<string, string>()
  return body.replace(/<(\w+)([^>]*?) transform="([^"]*)"([^>]*)>/g, (_m, tag, a, t, b) => {
    if (!ids.has(t)) {
      ids.set(t, 'p' + ids.size)
      const v = t.replace(/translate\(([-\d.]+) ([-\d.]+)\)/, 'translate($1px,$2px)').replace(/rotate\(([-\d.]+)\)/, 'rotate($1deg)')
      add(`.${ids.get(t)}{transform:${v}}`)
    }
    const at = a + b, c = ids.get(t)
    return `<${tag}${/ class="/.test(at) ? at.replace(/ class="([^"]*)"/, ` class="$1 ${c}"`) : ` class="${c}"${at}`}>`
  })
}
function wrap(raw: string): string {
  const body = toClasses(raw)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve"><style>svg{${vars(LIGHT)}}@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    `text{font:12px ui-monospace,Menlo,Consolas,monospace;white-space:pre}${css.join('')}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>${body}</svg>`
}
export function antFarmSvg(): string {
  css = []; antCss()
  const defs = `<defs><linearGradient id="s-ky" x2="0" y2="1"><stop offset="0"/><stop offset="1"/></linearGradient><radialGradient id="o-halo"><stop offset="0" stop-opacity=".75"/><stop offset="1" stop-opacity="0"/></radialGradient>${['a', 'b', 'c', 'm'].map((k) => `<radialGradient id="g-${k}"><stop offset="0" stop-opacity=".62"/><stop offset=".5" stop-opacity=".24"/><stop offset="1" stop-opacity="0"/></radialGradient>`).join('')}<radialGradient id="v-ig" cx=".5" cy=".35" r=".8"><stop offset=".55" stop-opacity="0"/><stop offset="1" stop-opacity=".5"/></radialGradient><linearGradient id="q-een" x2="0" y2="1"><stop offset="0"/><stop offset=".45"/><stop offset="1"/></linearGradient><linearGradient id="v-eil"><stop offset=".08" stop-opacity="0"/><stop offset=".42" stop-opacity=".34"/><stop offset=".58" stop-opacity=".34"/><stop offset=".92" stop-opacity="0"/></linearGradient></defs>`
  add('#s-ky>:nth-child(1){stop-color:var(--s1)}#s-ky>:nth-child(2){stop-color:var(--s2)}#v-eil>*{stop-color:var(--vl)}.sk{fill:url(#s-ky)}.vl{fill:url(#v-eil)}#v-ig>*{stop-color:var(--vg)}.vi{fill:url(#v-ig)}')
  let veil = `M100 ${H}`
  for (let x = 100; x <= 1500; x += 28) veil += `L${x} ${f0(bandY(1, x))}`
  return wrap(defs + `<rect class="sk" width="${W}" height="215"/>` + sky() + soil() + pebbles() + roots() + `<rect class="vi" y="215" width="${W}" height="${H - 215}"/>` + tunnels() + `<path class="vl" d="${veil}L1500 ${H}Z"/>` + glow() + fill() + surface() + court() + ants() + event() + flutter() + motes())
}
