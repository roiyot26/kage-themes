// @ts-nocheck
// glasshouse.ts - inside a Victorian iron-and-glass palm house, in a
// hand-painted look. Dependency-free, deterministic: glasshouseSvg() returns
// the same string on every call.
//
// Composition (1600x900, vanishing point 800,420): we stand at the near end
// of the nave. White-painted iron ribs arch overhead and come down the
// margins, purlins and glazing bars run back to the glazed end wall, so the
// pane grid is the skeleton of the frame. Through and under the glass a
// jungle is layered far / mid / near with mist and value falloff: hazy palms
// around the end wall in the chat column, mid palms at the column edges, and
// at the margins the hero - a tall palm with a cast-iron spiral stair up to
// a gallery on the right - and a banana clump, a tree fern, hanging vines and
// an orchid basket on the left. A lily pond with giant pads fills the bottom.
// Light: rainy daylight, silvery sky through the roof, shafts in the mist,
// saturated greens. Dark: rain at night, oil lanterns on chains throwing
// golden pools and rim light into a green-black jungle.
// Motion (unfiltered): rain outside, beads and streaks on the glass, drips
// and rings on the pond, swaying fronds, vines and lanterns, drifting mist.
// Every 12 s a gust: a sheet of rain sweeps the glass, the crowns lurch, and
// a patch of condensation clears to show the garden sharp, then fogs again.
// Budget: every shape is an attribute-less element with one class, its
// geometry (d:path, cx/r, x/width) and paint in the stylesheet; shared
// gradients, filters and patterns in one <defs>; brush displacement only on
// static groups.
//
// Speed: only transform and opacity move, always through the transform
// property (the separate translate, rotate and scale properties are not handed
// to the compositor on SVG). Every still part drawn over a moving one is a
// layer of its own, up to 23 MB at 2x, and past about 512 MB in all the browser
// leaves areas unpainted. So the still parts are gathered into four big layers
// (sky, far, mid to near, front), the moving parts sit between them, and each
// moving part is only as large as what it draws. No blend modes: the paper and
// canvas grain are plain washes in the front layer.

const W = 1600
const H = 900
const VX = 800
const VY = 420
const DEG = 180 / Math.PI

// ------------------------------------------------------------------ utils
function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}
let seed = 1
const rnd = () => hash(seed++, 7, 91)
const f1 = (v: number) => {
  const s = String(Math.round(v * 10) / 10)
  return s === '-0' ? '0' : s
}
const f2 = (v: number) => String(Math.round(v * 100) / 100).replace(/^0\./, '.')
const ri = (v: number) => {
  const s = String(Math.round(v))
  return s === '-0' ? '0' : s
}
const xy = (p) => `${ri(p[0])} ${ri(p[1])}`
const xy1 = (p) => `${f1(p[0])} ${f1(p[1])}`
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

// ------------------------------------------------------------------ sinks
let css: string[] = []
let defs: string[] = []
let uid = 0
const add = (s: string) => css.push(s)
const cls = () => 'q' + (uid++).toString(36)
// compact path data: every command rewritten relative, coordinates rounded in
// absolute space first so nothing drifts
const NARG = { m: 2, l: 2, q: 4, h: 1, v: 1, a: 7, z: 0 }
function rel(d: string, prec = 0): string {
  const k = Math.pow(10, prec)
  const rd = (v) => Math.round(v * k) / k
  const num = (v) => { let s = String(rd(v)); if (s === '-0') s = '0'; return s.replace(/^(-?)0\./, '$1.') }
  const tok = d.match(/[MmLlQqHhVvZzAa]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || []
  let i = 0, cx = 0, cy = 0, sx = 0, sy = 0, cmd = '', first = true
  const out = []
  let last = ''
  const emit = (c, args) => {
    let s = c === last && c !== 'm' ? '' : c
    for (const a of args) { const n = num(a); s += (s && !/[a-zA-Z]$/.test(s) && n[0] !== '-' ? ' ' : '') + n }
    if (c === last && c !== 'm' && s[0] !== '-') s = ' ' + s
    out.push(s); last = c
  }
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++]
    const lc = cmd.toLowerCase(), abs = cmd !== lc
    if (lc === 'z') { out.push('z'); last = 'z'; cx = sx; cy = sy; if (cmd === 'Z' || cmd === 'z') { cmd = '' } continue }
    const n = NARG[lc]
    const a = tok.slice(i, i + n).map(Number)
    i += n
    if (lc === 'm' || lc === 'l') {
      let x = abs ? a[0] : cx + a[0], y = abs ? a[1] : cy + a[1]
      x = rd(x); y = rd(y)
      if (first) { out.push('M' + num(x) + (num(y)[0] === '-' ? '' : ' ') + num(y)); last = 'M'; first = false }
      else emit(lc, [x - cx, y - cy])
      cx = x; cy = y
      if (lc === 'm') { sx = x; sy = y; cmd = abs ? 'L' : 'l' }
    } else if (lc === 'q') {
      const x1 = rd(abs ? a[0] : cx + a[0]), y1 = rd(abs ? a[1] : cy + a[1]), x = rd(abs ? a[2] : cx + a[2]), y = rd(abs ? a[3] : cy + a[3])
      emit('q', [x1 - cx, y1 - cy, x - cx, y - cy]); cx = x; cy = y
    } else if (lc === 'h') { const x = rd(abs ? a[0] : cx + a[0]); emit('h', [x - cx]); cx = x }
    else if (lc === 'v') { const y = rd(abs ? a[0] : cy + a[0]); emit('v', [y - cy]); cy = y }
    else if (lc === 'a') {
      const x = rd(abs ? a[5] : cx + a[5]), y = rd(abs ? a[6] : cy + a[6])
      const s0 = `a${num(a[0])} ${num(a[1])} ${a[2]} ${a[3]} ${a[4]}`
      out.push(s0 + ' ' + num(x - cx) + ((num(y - cy)[0] === '-') ? '' : ' ') + num(y - cy)); last = 'a'; cx = x; cy = y
    }
  }
  return out.join('')
}
// geometry goes in a per-class rule; paint that repeats is grouped into one
// shared rule (.a,.b,.c{...}) at the end, so each element keeps one class
let styles = new Map()
const sty = (c, st) => { if (!st) return; if (!styles.has(st)) styles.set(st, []); styles.get(st).push(c) }
const P = (d: string, st: string, prec = 0) => { if (!d) return ''; const c = cls(); add(`.${c}{d:path('${rel(d, prec)}')}`); sty(c, st); return `<path class="${c}"/>` }
// one outline, painted once per style: the geometry is written only once
const PS = (d: string, sts: string[], prec = 0) => { if (!d) return sts.map(() => ''); const cs = sts.map(cls); add(`.${cs.join(',.')}{d:path('${rel(d, prec)}')}`); return sts.map((st, i) => { sty(cs[i], st); return `<path class="${cs[i]}"/>` }) }
const C = (cx: number, cy: number, r: number, st: string) => { const c = cls(); add(`.${c}{cx:${ri(cx)}px;cy:${ri(cy)}px;r:${ri(r)}px}`); sty(c, st); return `<circle class="${c}"/>` }
const E = (cx: number, cy: number, rx: number, ry: number, st: string) => { const c = cls(); add(`.${c}{cx:${ri(cx)}px;cy:${ri(cy)}px;rx:${ri(rx)}px;ry:${ri(ry)}px}`); sty(c, st); return `<ellipse class="${c}"/>` }
const R = (x: number, y: number, w: number, h: number, st: string) => { const c = cls(); add(`.${c}{x:${ri(x)}px;y:${ri(y)}px;width:${ri(w)}px;height:${ri(h)}px}`); sty(c, st); return `<rect class="${c}"/>` }
const G = (inner: string | string[], st: string) => { const c = cls(); sty(c, st); return `<g class="${c}">${Array.isArray(inner) ? inner.join('') : inner}</g>` }
const styleRules = () => [...styles].map(([st, cs]) => `.${cs.join(',.')}{${st}}`).join('')
// gradients: stops carry offsets as attributes, colours come from the palette
// variables through #id>:nth-child(n) rules
const grad = (tag: string, id: string, attrs: string, S: (string | number)[][]) => {
  defs.push(`<${tag} id="${id}"${attrs}>${S.map(([o]) => `<stop${o ? ` offset="${o}"` : ''}/>`).join('')}</${tag}>`)
  S.forEach(([, c, a], i) => add(`#${id}>:nth-child(${i + 1}){stop-color:${c}${a !== undefined ? `;stop-opacity:${a}` : ''}}`))
}
const LG = (id, S, attrs = ' x2="0" y2="1"') => grad('linearGradient', id, attrs, S)
const RG = (id, S, attrs = '') => grad('radialGradient', id, attrs, S)

// ------------------------------------------------------------------ geometry
const area = (pts) => { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1] } return a }
const orient = (pts) => (area(pts) < 0 ? pts.slice().reverse() : pts)
// closed polygon, consistently wound so merged subpaths never punch holes
const pl = (pts, fmt = xy) => 'M' + orient(pts).map(fmt).join('L') + 'Z'
// closed smooth outline through midpoints; points flagged [x,y,1] stay sharp
function sp(pts, fmt = xy) {
  pts = orient(pts)
  const n = pts.length
  let d = pts[0][2] ? 'M' + fmt(pts[0]) : 'M' + fmt(mid(pts[n - 1], pts[0]))
  for (let i = pts[0][2] ? 1 : 0; i < n; i++) {
    const p = pts[i]
    d += p[2] ? 'L' + fmt(p) : 'Q' + fmt(p) + ' ' + fmt(mid(p, pts[(i + 1) % n]))
  }
  return d + 'Z'
}
// open smooth line
function op(pts, fmt = xy) {
  let d = 'M' + fmt(pts[0])
  for (let i = 1; i < pts.length - 1; i++) d += 'Q' + fmt(pts[i]) + ' ' + fmt(mid(pts[i], pts[i + 1]))
  return d + 'L' + fmt(pts[pts.length - 1])
}
const cp = (cx, cy, r) => `M${f1(cx - r)} ${f1(cy)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0Z`
const dots = (pts) => pts.map((p) => `M${xy1(p)}h0`).join('')
// a quadratic axis from (x,y) heading `ang` degrees, bending by `bend`
function qax(x, y, ang, len, bend) {
  const a = ang / DEG, b = (ang + bend) / DEG
  const p0 = [x, y]
  const p1 = [x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.5]
  const p2 = [p1[0] + Math.cos(b) * len * 0.5, p1[1] + Math.sin(b) * len * 0.5]
  const f = (t) => {
    const u = 1 - t
    const p = [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]
    const dx = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]), dy = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1])
    const l = Math.hypot(dx, dy) || 1
    return { p, tx: dx / l, ty: dy / l, nx: -dy / l, ny: dx / l }
  }
  f.d = `M${xy(p0)}Q${xy(p1)} ${xy(p2)}`
  f.end = p2
  return f
}
// projection into the nave: (x,y) are z=1 screen units
const pr = (x, y, z) => [VX + (x - VX) / z, VY + (y - VY) / z]

// ------------------------------------------------------------------ palette
const LIGHT = {
  s0: '#9DABB4', s1: '#D2DADC', s2: '#C9D5CD', s3: '#B4C6B7',
  gl: '#FFFFFF', glo: '.34', rc: '#F4F8FA', ro: '.45',
  irf: '#A9B9AF', fa: '#A3BFAB', ir: '#F5F3EA', ir2: '#7E8A84', irh: '#FFFFFF', rv: '#6C7772', ew: '#EEF2EC',
  f0: '#729A80', f1: '#93B79C', fl: '#C9D3C4',
  m0: '#2D6A3F', m1: '#4F9152', m2: '#93C66C',
  n0: '#123A1E', n1: '#256E31', n2: '#4FA23A', n3: '#A5D85E',
  rim: '#F6FFEA', rimo: '.55', riml: '#F6FFEA',
  hz: '#D3E2D1', hzo: '.46', gw: '#EAF3DE', gwo: '.26',
  wa0: '#DCE6DE', wa1: '#88A898', wa2: '#3E5E4D',
  pd0: '#2F6A2C', pd1: '#5E9A3E', pd2: '#A6D068', pdr: '#B9584E',
  o1: '#EE6E9E', o2: '#FFFFFF', o3: '#F9C9DC',
  lg: '0', ld: 'none', g1: '#FFF8DC', g2: '#FFF6D4', g3: '#FFF4CC', lb: '#E9E4CC', lm: '#4A524D',
  sh: '.55', shc: '#FFFDF2',
  bd: '#F4FAF7', bdo: '.85', bdh: '#FFFFFF', bdk: '#3E5446',
  vg: '#2E3A30', vgo: '.24', pp: '.6', cv: '.24',
  tr: '#8F8068', tr2: '#5A5040', trh: '#D7CBB0',
  fog: '#F7FAF5', fogo: '.72', fgd: '#FFFFFF', fgo: '.55', wx: '#FFFFFF', sc: '#FFFFFF',
}
const DARK = {
  s0: '#04070C', s1: '#0A1119', s2: '#0E171C', s3: '#0A1411',
  gl: '#8FB2CC', glo: '.07', rc: '#8FA9BE', ro: '.55',
  irf: '#323D39', fa: '#13231C', ir: '#434E49', ir2: '#121816', irh: '#E6B565', rv: '#0A0F0D', ew: '#142320',
  f0: '#0F1E18', f1: '#152821', fl: '#18241E',
  m0: '#06110A', m1: '#0D2115', m2: '#1D3D24',
  n0: '#020604', n1: '#08160C', n2: '#153419', n3: '#3D6A28',
  rim: '#7FA897', rimo: '.22', riml: '#FFC66C',
  hz: '#12241A', hzo: '.55', gw: '#24402C', gwo: '.7',
  wa0: '#1A2B25', wa1: '#0C1915', wa2: '#040B08',
  pd0: '#081A0B', pd1: '#133018', pd2: '#2C5626', pdr: '#5E2620',
  o1: '#C24E7C', o2: '#D9D0C0', o3: '#8C4862',
  lg: '1', ld: 'inline', g1: '#FFE6AD', g2: '#FFD787', g3: '#FFCB70', lb: '#FFD47C', lm: '#151816',
  sh: '0', shc: '#FFFFFF',
  bd: '#7E97A8', bdo: '.6', bdh: '#FFE4B4', bdk: '#000000',
  vg: '#000000', vgo: '.55', pp: '.45', cv: '.08',
  tr: '#2A2721', tr2: '#0E0D0A', trh: '#C8924A',
  fog: '#8A8058', fogo: '.7', fgd: '#D9B57A', fgo: '.3', wx: '#FFE2A8', sc: '#CFE0EE',
}
const V = (k) => `var(--${k})`

// lanterns (screen x, y of the lamp body, scale); dark mode lights them
const LAMPS = [
  { x: 405, y: 318, s: 1, top: -10 },
  { x: 1128, y: 300, s: 0.92, top: -10 },
  { x: 655, y: 372, s: 0.5, top: 236 },
  { x: 958, y: 366, s: 0.5, top: 232 },
]
const nearLamp = (x, y) => LAMPS.some((l) => Math.hypot(l.x - x, (l.y - y) * 0.8) < 300 * l.s)

// ------------------------------------------------------------------ plant kit
// buckets: a = lit half, b = shaded half, v = veins/ribs, r = rim, rl = rim near a lamp
const bk = () => ({ a: [], b: [], v: [], r: [], rl: [], c: [], e: [] })
// a blade leaf along a curved axis, two-toned halves, optional banana tears
function blade(o, x, y, ang, len, wid, bend, opt: any = {}) {
  const ax = qax(x, y, ang, len, bend)
  const N = opt.n || 9
  const prof = opt.prof || ((t) => Math.pow(Math.sin(Math.PI * Math.min(t, 0.999)), 0.75))
  const tipq = ax(1).p
  const midq = ax(0.5)
  for (const s of [1, -1]) {
    const edge = []
    for (let i = 1; i < N; i++) {
      const t = i / N
      const q = ax(t)
      const w = wid * prof(t)
      if (opt.tear && hash(i, s * 31 + Math.round(x), Math.round(y)) < opt.tear && i > 1 && i < N - 1) {
        const qi = ax(t - 0.025)
        edge.push([q.p[0] + q.nx * s * w, q.p[1] + q.ny * s * w, 1])
        edge.push([qi.p[0] + qi.nx * s * w * 0.18, qi.p[1] + qi.ny * s * w * 0.18, 1])
        const q2 = ax(t + 0.03)
        edge.push([q2.p[0] + q2.nx * s * w, q2.p[1] + q2.ny * s * w, 1])
      } else edge.push([q.p[0] + q.nx * s * w, q.p[1] + q.ny * s * w])
    }
    const back = []
    for (let i = N - 1; i >= 1; i--) back.push(ax(i / N).p)
    const pts = [[x, y, 1], ...edge, [tipq[0], tipq[1], 1], ...back]
    const lit = midq.ny * s < 0
    ;(lit ? o.a : o.b).push(sp(pts))
    if (opt.core) {
      // core shadow: a narrower band hugging the midrib on the shaded half,
      // a lit band along the outer edge of the lit half
      if (!lit) {
        const cpts = []
        for (let i = 1; i < N; i++) { const q = ax(i / N), w = wid * prof(i / N) * 0.48; cpts.push([q.p[0] + q.nx * s * w, q.p[1] + q.ny * s * w]) }
        o.c.push(sp([[x, y, 1], ...cpts, [tipq[0], tipq[1], 1], ...back]))
      } else o.e.push(op([[x, y], ...edge.filter((p) => !p[2]), tipq]))
    }
    if (lit && opt.rim !== false) (nearLamp(midq.p[0], midq.p[1]) ? o.rl : o.r).push(op([[x, y], ...edge.filter((p) => !p[2]), tipq]))
  }
  o.v.push(ax.d)
  if (opt.veins) {
    for (let i = 2; i < N - 1; i += 2) {
      const t = i / N, q = ax(t), w = wid * prof(t) * 0.9
      for (const s of [1, -1]) {
        const qe = ax(Math.min(0.98, t + 0.05))
        o.v.push(`M${xy(q.p)}L${xy([qe.p[0] + qe.nx * s * w, qe.p[1] + qe.ny * s * w])}`)
      }
    }
  }
}
// palm frond as separate kite leaflets (near, unfiltered)
function frondK(o, x, y, ang, len, bend, lf, n, droop = 0.35) {
  const ax = qax(x, y, ang, len, bend)
  for (const s of [1, -1]) {
    for (let i = 1; i <= n; i++) {
      const t = 0.1 + (0.88 * i) / (n + 1)
      const q = ax(t)
      const l = lf * (0.35 + 0.65 * Math.sin(Math.PI * (0.18 + 0.72 * t))) * (1 - 0.25 * t)
      const fa = Math.atan2(q.ty, q.tx) + (s * 58) / DEG
      let dx = Math.cos(fa) * (1 - droop), dy = Math.sin(fa) * (1 - droop) + droop
      const dl = Math.hypot(dx, dy)
      dx /= dl; dy /= dl
      const w = l * 0.07
      const b = q.p, tip = [b[0] + dx * l, b[1] + dy * l]
      const m1 = [b[0] + dx * l * 0.3 - dy * w, b[1] + dy * l * 0.3 + dx * w]
      const m2 = [b[0] + dx * l * 0.3 + dy * w, b[1] + dy * l * 0.3 - dx * w]
      const up = dy < 0.25
      ;(up ? o.a : o.b).push(pl([b, m1, tip, m2]))
      if (up) (nearLamp(tip[0], tip[1]) ? o.rl : o.r).push(`M${xy(m1)}L${xy(tip)}`)
    }
  }
  o.v.push(ax.d)
}
// palm frond as one comb polygon (mid/far, under the brush filter)
function frondC(arr, x, y, ang, len, bend, lf, n, droop = 0.4) {
  const ax = qax(x, y, ang, len, bend)
  const sides = []
  for (const s of [1, -1]) {
    const pts = []
    for (let i = 1; i <= n; i++) {
      const t = (0.92 * i) / (n + 0.5)
      const q = ax(t), qi = ax(t - 0.45 / n)
      const l = lf * (0.4 + 0.6 * Math.sin(Math.PI * (0.15 + 0.75 * t)))
      const fa = Math.atan2(q.ty, q.tx) + (s * 55) / DEG
      let dx = Math.cos(fa) * (1 - droop), dy = Math.sin(fa) * (1 - droop) + droop
      const dl = Math.hypot(dx, dy)
      pts.push([qi.p[0] + qi.nx * s * 2, qi.p[1] + qi.ny * s * 2], [q.p[0] + (dx / dl) * l, q.p[1] + (dy / dl) * l])
    }
    sides.push(pts)
  }
  arr.push(pl([[x, y], ...sides[0], ax(1).p, ...sides[1].reverse()]))
}
// fan palm: radial teeth
function fan(arr, x, y, r, a0, a1, n) {
  const pts = [[x, y]]
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) / DEG
    const rr = r * (0.85 + 0.15 * Math.sin((i / n) * Math.PI))
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr + rr * 0.08])
    if (i < n) {
      const b = (a0 + ((a1 - a0) * (i + 0.5)) / n) / DEG
      pts.push([x + Math.cos(b) * rr * 0.62, y + Math.sin(b) * rr * 0.62])
    }
  }
  arr.push(pl(pts))
}
// fern frond: stroked pinnae
function fern(arr, x, y, ang, len, bend, pl0, n) {
  const ax = qax(x, y, ang, len, bend)
  let d = ax.d
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1), q = ax(t)
    const l = pl0 * Math.pow(Math.sin(Math.PI * (0.1 + 0.9 * t)), 0.7) * (1 - 0.3 * t)
    for (const s of [1, -1]) {
      const fa = Math.atan2(q.ty, q.tx) + (s * 62) / DEG
      d += `M${xy(q.p)}l${ri(Math.cos(fa) * l)} ${ri(Math.sin(fa) * l + l * 0.25)}`
    }
  }
  arr.push(d)
}
// foliage mass: lobed blob
function blob(arr, cx, cy, rx, ry, k = 11, sd = 1) {
  const pts = []
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2
    const r = 0.78 + 0.32 * hash(i, sd, Math.round(cx))
    pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r])
  }
  arr.push(sp(pts))
}
// palm trunk: tapered band with ring bands
function trunk(o, pts, w0, w1) {
  const L = [], Rr = []
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1
    const w = w0 + ((w1 - w0) * i) / (pts.length - 1)
    L.push([pts[i][0] - (dy / l) * w, pts[i][1] + (dx / l) * w])
    Rr.push([pts[i][0] + (dy / l) * w, pts[i][1] - (dx / l) * w])
  }
  o.body.push(sp([[...L[0], 1], ...L.slice(1, -1), [...L[L.length - 1], 1], [...Rr[Rr.length - 1], 1], ...Rr.slice(1, -1).reverse(), [...Rr[0], 1]]))
  o.lit.push(op(Rr.map((p, i) => [p[0] * 0.8 + pts[i][0] * 0.2, p[1] * 0.8 + pts[i][1] * 0.2])))
  // rings: short sagging arcs across the trunk every `step` px
  const step = o.step || 13
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1])
    for (let d = 0; d < l; d += step) {
      const t = d / l
      const la = [L[i][0] + (L[i + 1][0] - L[i][0]) * t, L[i][1] + (L[i + 1][1] - L[i][1]) * t]
      const ra = [Rr[i][0] + (Rr[i + 1][0] - Rr[i][0]) * t, Rr[i][1] + (Rr[i + 1][1] - Rr[i][1]) * t]
      const c = [(la[0] + ra[0]) / 2, (la[1] + ra[1]) / 2 + 5]
      o.ring.push(`M${xy(la)}Q${xy(c)} ${xy(ra)}`)
    }
  }
}

// ------------------------------------------------------------------ defs
function sharedDefs() {
  defs.push(
    '<filter id="k-brush" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter>',
    '<filter id="k-brush2" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="9"/><feDisplacementMap in="SourceGraphic" scale="10" xChannelSelector="R" yChannelSelector="G"/></filter>',
    '<filter id="k-paint" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".45" numOctaves="1" seed="2" result="m"/><feDisplacementMap in="d" in2="m" scale="4" xChannelSelector="R" yChannelSelector="G"/></filter>',
    '<filter id="k-paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 .03 0 0 0 0 .02 0 0 0 0 0 0 0 0 -.37 .208"/></filter>',
    '<filter id="k-canvas" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .2" numOctaves="2" seed="5"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 -.9 .5"/></filter>',
  )
  LG('k-sky', [[0, V('s0')], [0.32, V('s1')], [0.62, V('s2')], [1, V('s3')]])
  RG('k-glow', [[0, V('gw'), V('gwo')], [0.55, V('gw'), 'calc(var(--gwo)*.45)'], [1, V('gw'), 0]])
  RG('k-mist', [[0, V('hz'), 0.85], [0.6, V('hz'), 0.4], [1, V('hz'), 0]])
  LG('k-haze', [[0, V('hz'), 0], [0.35, V('hz'), V('hzo')], [0.8, V('hz'), V('hzo')], [1, V('hz'), 0]])
  RG('k-lamp', [[0, V('g1'), 0.62], [0.3, V('g2'), 0.28], [1, V('g3'), 0]])
  RG('k-lampc', [[0, '#FFFBEA'], [0.5, '#FFD27A'], [1, '#E89A30']])
  LG('k-lfa', [[0, V('n3')], [0.45, V('n2')], [1, V('n1')]])
  LG('k-lfb', [[0, V('n2')], [0.5, V('n1')], [1, V('n0')]])
  RG('k-cra', [[0, V('n1')], [0.45, V('n2')], [1, V('n3')]], ' gradientUnits="userSpaceOnUse" cx="1212" cy="146" r="380"')
  RG('k-crb', [[0, V('n0')], [0.5, V('n1')], [1, V('n2')]], ' gradientUnits="userSpaceOnUse" cx="1212" cy="146" r="380"')
  LG('k-water', [[0, V('wa0')], [0.35, V('wa1')], [1, V('wa2')]])
  LG('k-shaft', [[0, V('shc'), 0.8], [0.55, V('shc'), 0.4], [1, V('shc'), 0]])
  LG('k-trunk', [[0, V('tr2')], [0.45, V('tr')], [0.8, V('trh')], [1, V('tr')]], ' x2="1" y2="0"')
  LG('k-col', [[0, V('ir2')], [0.55, V('ir')], [0.8, V('irh')], [1, V('ir')]], ' x2="1" y2="0"')
  RG('k-pad', [[0, V('pd2')], [0.7, V('pd1')], [1, V('pd0')]], ' cx=".42" cy=".38" r=".7"')
  RG('k-vig', [[0.55, V('vg'), 0], [1, V('vg'), V('vgo')]], ' r=".78"')
  defs.push('<clipPath id="k-top"><rect width="1600" height="718"/></clipPath><clipPath id="k-all"><rect width="1600" height="900"/></clipPath>')
  defs.push('<pattern id="k-rain" width="70" height="120" patternUnits="userSpaceOnUse"><path class="kpr"/></pattern>')
  add(`.kpr{d:path('M12 0l-6 26M48 44l-6 26M30 86l-5 22M62 100l-3 14');fill:none;stroke:${V('rc')};stroke-width:1.1px}`)
  defs.push('<pattern id="k-sheet" width="90" height="160" patternUnits="userSpaceOnUse"><path class="kps"/></pattern>')
  add(`.kps{d:path('M20 0l-22 70M64 40l-26 84M84 110l-12 40M44 120l-10 32');fill:none;stroke:${V('sc')};stroke-width:1.8px;stroke-linecap:round}`)
}

// ------------------------------------------------------------------ iron
const ZS = [1, 1.32, 1.74, 2.28, 3.0, 3.95]
const ZE = 4.9
const XL = 40, XR = 1560, SY = 360, ARX = 760, ARY = 560, FY = 1010
const ap = (a) => [VX + ARX * Math.cos(a / DEG), SY - ARY * Math.sin(a / DEG)]
function profile(step = 4) {
  const pts = [[XL, FY], [XL, SY]]
  for (let a = 180 - step; a > 0; a -= step) pts.push(ap(a))
  pts.push([XR, SY], [XR, FY])
  return pts
}
const PROF = profile(4)
// polygon band around an open polyline
function band(pts, w0, w1 = w0) {
  const L = [], Rr = []
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1
    const w = (w0 + ((w1 - w0) * i) / Math.max(1, pts.length - 1)) / 2
    L.push([pts[i][0] - (dy / l) * w, pts[i][1] + (dx / l) * w])
    Rr.push([pts[i][0] + (dy / l) * w, pts[i][1] - (dx / l) * w])
  }
  return pl([...L, ...Rr.reverse()])
}
const PROF6 = profile(6)
const projP = (z, pf = PROF6) => pf.map((p) => pr(p[0], p[1], z))
const line = (pts) => 'M' + pts.map(xy).join('L')
// one rib: shaded outer flange, white body, lit inner edge, two rivet rows,
// cast stays at the springing
function rib(z) {
  const w = 30 / z
  const o = []
  if (z > 2) {
    // far ribs: one muted body and a faint lit edge, readable through mist
    o.push(P(line(projP(z)), `fill:none;stroke:${V('irf')};stroke-width:${f1(w)}px`))
    o.push(P(line(projP(z * 1.011)), `fill:none;stroke:${V('irh')};stroke-width:${f1(w * 0.3)}px;opacity:.45`))
    return o.join('')
  }
  const stays = []
  if (z < 2.5) {
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? XL : XR
      const st = []
      for (let k = 0; k <= 6; k++) { const t = k / 6; st.push(pr(x0 - side * (8 + 160 * t * t), SY + 180 - 270 * t + 60 * t * t, z)) }
      stays.push(band(st, 10 / z, 4 / z))
    }
    o.push(P(stays.join(''), `fill:${V('ir')};stroke:${V('ir2')};stroke-width:${f1(1.6 / z)}px`))
  }
  o.push(P(line(projP(z / 1.012)), `fill:none;stroke:${V('ir2')};stroke-width:${f1(w * 0.5)}px`))
  o.push(P(line(projP(z)), `fill:none;stroke:${V('ir')};stroke-width:${f1(w)}px`))
  o.push(P(line(projP(z * 1.011)), `fill:none;stroke:${V('irh')};stroke-width:${f1(w * 0.24)}px;opacity:.9`))
  if (z < 2) {
    const rv = line(projP(z / 1.006, PROF)) + line(projP(z * 1.0055, PROF))
    o.push(P(rv, `fill:none;stroke:${V('rv')};stroke-width:${f1(3.4 / z)}px;stroke-linecap:round;stroke-dasharray:0 ${f1(19 / z)}`))
  }
  // collar at the springing
  o.push(P([XL, XR].map((x) => { const a = pr(x, SY + 6, z), b = pr(x, SY + 26, z); return `M${xy(a)}L${xy(b)}` }).join(''), `fill:none;stroke:${V('irh')};stroke-width:${f1(w * 1.5)}px`))
  return o.join('')
}
// purlins, glazing bars, pane sheen, end wall
function glazing() {
  const out = []
  const ang = [], wallY = [480, 620, 780, 930]
  for (let a = 168; a >= 12; a -= 13) ang.push(a)
  const pur = [], purS = [], minor = [], minorF = [], sheen = [], sheenB = []
  const ends = []
  for (const a of ang) ends.push(ap(a))
  for (const y of wallY) ends.push([XL, y], [XR, y])
  for (const p of ends) {
    const A = pr(p[0], p[1], 1), B = pr(p[0], p[1], ZE)
    pur.push(band([A, B], 12, 12 / ZE))
    const A2 = pr(p[0], p[1], 1.02), B2 = pr(p[0], p[1], ZE * 1.004)
    purS.push(band([A2, B2], 4, 4 / ZE))
  }
  // minor longitudinal bars
  for (let a = 174; a > 6; a -= 13 / 3) {
    if (ang.some((b) => Math.abs(b - a) < 1)) continue
    const p = ap(a)
    minor.push(`M${xy(pr(p[0], p[1], 1))}L${xy(pr(p[0], p[1], ZE))}`)
  }
  for (const y of [550, 700, 855]) for (const x of [XL, XR]) minor.push(`M${xy(pr(x, y, 1))}L${xy(pr(x, y, ZE))}`)
  // minor transverse bars between ribs
  const zl = []
  for (let k = 0; k < ZS.length; k++) {
    const z0 = ZS[k], z1 = k + 1 < ZS.length ? ZS[k + 1] : ZE
    for (let j = 1; j < 4; j++) zl.push(z0 + ((z1 - z0) * j) / 4)
  }
  const arcPts = (z) => PROF.filter((p, i) => i % 2 === 0 || i === PROF.length - 1).map((p) => pr(p[0], p[1], z))
  for (const z of zl) (z < 2 ? minor : minorF).push('M' + arcPts(z).map(xy).join('L'))
  // pane sheen: random cells between transverse lines and longitudinal bars
  const zz = [1, ...zl, ...ZS.slice(1)].sort((a, b) => a - b)
  const aa = []
  for (let a = 174; a > 2; a -= 13 / 3) aa.push(a)
  for (let i = 0; i < zz.length - 1; i++) {
    for (let j = 0; j < aa.length - 1; j++) {
      const hsh = hash(i, j, 5)
      if (hsh > 0.15) continue
      const p0 = ap(aa[j]), p1 = ap(aa[j + 1])
      const c = [pr(p0[0], p0[1], zz[i]), pr(p1[0], p1[1], zz[i]), pr(p1[0], p1[1], zz[i + 1]), pr(p0[0], p0[1], zz[i + 1])]
      if (c.every((p) => p[1] < -5)) continue
      ;(hsh < 0.08 ? sheenB : sheen).push(pl(c))
    }
  }
  // end wall
  const ew = PROF.map((p) => pr(p[0], Math.min(p[1], 1000), ZE))
  const mull = []
  for (let k = -7; k <= 7; k++) {
    const x = VX + k * 100
    const yA = SY - ARY * Math.sqrt(Math.max(0, 1 - ((x - VX) / ARX) ** 2))
    mull.push(`M${xy(pr(x, 1000, ZE))}L${xy(pr(x, yA, ZE))}`)
  }
  for (const y of [560, 760]) mull.push(`M${xy(pr(XL, y, ZE))}L${xy(pr(XR, y, ZE))}`)
  for (let a = 15; a < 180; a += 15) { const p = ap(a); mull.push(`M${xy(pr(VX, SY, ZE))}L${xy(pr(p[0], p[1], ZE))}`) }
  const rc = pr(VX, SY - 250, ZE)
  mull.push(cp(rc[0], rc[1], 120 / ZE))
  out.push(P(pl(ew), `fill:${V('ew')}`))
  out.push(P(sheen.join(''), `fill:${V('gl')};opacity:${V('glo')}`))
  out.push(P(sheenB.join(''), `fill:${V('gl')};opacity:calc(var(--glo)*1.7)`))
  out.push(P(mull.join(''), `fill:none;stroke:${V('irf')};stroke-width:1.6px`))
  out.push(P(minorF.join(''), `fill:none;stroke:${V('irf')};stroke-width:1.3px`))
  out.push(P(minor.join(''), `fill:none;stroke:${V('ir')};stroke-width:2px;opacity:.85`))
  out.push(P(purS.join(''), `fill:${V('ir2')}`))
  out.push(P(pur.join(''), `fill:${V('ir')}`))
  return out.join('')
}

// ------------------------------------------------------------------ rain on glass
function beads() {
  const sz = [[], [], []], hi = []
  let n = 0
  for (let i = 0; i < 900 && n < 90; i++) {
    const x = hash(i, 1, 41) * W, y = hash(i, 2, 41) * 640
    const dc = Math.hypot((x - 800) / 800, (y - 470) / 470)
    if (hash(i, 3, 41) > dc * dc * 1.1) continue
    const k = hash(i, 4, 41) < 0.15 ? 0 : hash(i, 4, 41) < 0.5 ? 1 : 2
    sz[k].push([x, y])
    if (k < 2) hi.push([x - (k ? 0.7 : 1.1), y - (k ? 0.7 : 1.2)])
    n++
  }
  const o = []
  o.push(P(dots(sz[0].map((p) => [p[0] + 0.8, p[1] + 1.2])), `fill:none;stroke:${V('bdk')};stroke-width:6px;stroke-linecap:round;opacity:.25`))
  o.push(P(dots(sz[0]), `fill:none;stroke:${V('bd')};stroke-width:5.4px;stroke-linecap:round;opacity:${V('bdo')}`))
  o.push(P(dots(sz[1]), `fill:none;stroke:${V('bd')};stroke-width:3.4px;stroke-linecap:round;opacity:${V('bdo')}`))
  o.push(P(dots(sz[2]), `fill:none;stroke:${V('bd')};stroke-width:2px;stroke-linecap:round;opacity:calc(var(--bdo)*.8)`))
  o.push(P(dots(hi), `fill:none;stroke:${V('bdh')};stroke-width:1.5px;stroke-linecap:round;opacity:.9`))
  return o.join('')
}
function streaks() {
  const o = []
  add('@keyframes k-run{0%{transform:translate(0,0);opacity:0}6%{opacity:.9}80%{opacity:.8}100%{transform:translate(0,110px);opacity:0}}')
  for (let g = 0; g < 7; g++) {
    const d = []
    for (let i = 0; i < 6; i++) {
      const x = hash(g, i, 51) * W
      let y = 20 + hash(i, g, 52) * 480
      const dc = Math.abs(x - 800) / 800 + (y < 200 ? 0.5 : 0)
      if (dc < 0.45) continue
      // these run in front of the near plants, so they keep to the open glass
      if (x > 90 && x < 545) y = 16 + y * 0.15
      else if (x > 1340 && y > 350) y -= 180
      d.push(P(`M${ri(x)} ${ri(y)}v-${ri(8 + hash(g, i, 53) * 16)}`, ''))
    }
    const c = cls()
    add(`.${c}>*{opacity:0;animation:k-run ${f1(4.5 + g * 0.9)}s ease-in ${f1(-g * 1.7)}s infinite}`)
    o.push(`<g class="${c}">${d.join('')}</g>`)
  }
  return G(o, `fill:none;stroke:${V('bd')};stroke-width:2.6px;stroke-linecap:round`)
}

// beads on the nearest glass (still), and drops running down it: each drop is
// one small layer, drawn at 0,0 and set in place by its outer group
function nearBeads() {
  const big = [], mid = [], sm = []
  for (let i = 0; i < 1400 && big.length + mid.length + sm.length < 160; i++) {
    const x = hash(i, 1, 91) * W, y = 6 + hash(i, 2, 91) * 560
    const top = y < 125, marg = (x < 300 || x > 1310) && y < 560
    if (!top && !marg) continue
    if (top && x > 470 && x < 1130 && hash(i, 5, 91) < 0.6) continue
    const k = hash(i, 4, 91)
    ;(k < 0.18 ? big : k < 0.55 ? mid : sm).push([x, y])
  }
  const [shade, shine] = PS(dots([...big, ...mid]), [
    `fill:none;stroke:${V('bdk')};stroke-width:5.6px;stroke-linecap:round;opacity:.3;transform:translate(.9px,1.6px)`,
    `fill:none;stroke:${V('bdh')};stroke-width:1.6px;stroke-linecap:round;transform:translate(-1px,-1.2px)`,
  ])
  const o = [
    shade,
    P(dots(big), `fill:none;stroke:${V('bd')};stroke-width:6.4px;stroke-linecap:round;opacity:${V('bdo')}`),
    P(dots(mid), `fill:none;stroke:${V('bd')};stroke-width:4px;stroke-linecap:round;opacity:${V('bdo')}`),
    P(dots(sm), `fill:none;stroke:${V('bd')};stroke-width:2.4px;stroke-linecap:round;opacity:${V('bdo')}`),
    shine,
  ]
  return o.join('')
}
function nearDrops() {
  const o = []
  add('@keyframes k-run2{0%{transform:translate(0,0);opacity:0}5%{opacity:1}85%{opacity:.9}100%{transform:translate(0,150px);opacity:0}}')
  add(`.k-dr path{fill:none;stroke:${V('bd')};stroke-width:4.8px;stroke-linecap:round;d:path('M0 0h0')}.k-dr path:nth-child(1){stroke-width:1.6px;opacity:.55}.k-dr path:nth-child(2){stroke:${V('bdk')};stroke-width:5.4px;opacity:.3;d:path('M.8 1.4h0')}.k-dr path:nth-child(4){stroke:${V('bdh')};stroke-width:1.6px;d:path('M-1-1h0')}`)
  for (let g = 0; g < 7; g++) {
    const c = cls(), l = 34 + hash(g, 2, 98) * 40
    add(`.${c}>g>g{opacity:0;animation:k-run2 ${f1(3.6 + g * 0.7)}s ease-in ${f1(-g * 1.3)}s infinite}.${c} path:nth-child(1){d:path('M0 0q2 ${ri(-l / 2)} 0 ${ri(-l)}')}`)
    const d = []
    for (let i = 0; i < 5; i++) {
      const left = hash(g, i, 95) < 0.5
      const x = left ? 20 + hash(g, i, 96) * 270 : 1320 + hash(g, i, 96) * 270
      d.push(G('<g><path/><path/><path/><path/></g>', `transform:translate(${ri(x)}px,${ri(40 + hash(i, g, 97) * 380)}px)`))
    }
    o.push(`<g class="${c}">${d.join('')}</g>`)
  }
  return `<g class="k-dr">${o.join('')}</g>`
}

// ------------------------------------------------------------------ jungle layers
// tree fern silhouette: thin trunk, drooping comb fronds
function treeFern(o, x, by, s) {
  const top = by - 520 * s
  o.trunk.push(band([[x, by], [x + 6 * s, (by + top) / 2], [x, top]], 18 * s, 14 * s))
  for (let k = 0; k < 7; k++) { const a = -200 + k * 35; frondC(o.palm, x, top, a, 260 * s, a < -90 ? -70 : 70, 40 * s, 6, 0.25) }
}
function palmSil(o, x, s, lean, h, n = 7) {
  const by = VY + 580 * s, top = by - h * s, cx = x + lean * 3
  o.trunk.push(band([[x, by], [x + lean, (by + top) / 2], [cx, top]], 16 * s, 10 * s))
  for (let k = 0; k < n; k++) { const a = -178 + (k * 176) / (n - 1) + hash(k, x, 3) * 8; frondC(o.palm, cx, top, a, 330 * s, a < -90 ? -30 : 30, 120 * s, 4, 0.45) }
}
function farLayer(deep) {
  const o = { palm: [], mass: [], trunk: [], fan: [] }
  if (deep) {
    const s = 0.22, by = VY + 580 * s
    for (const [x, l, h] of [[598, -6, 1500], [682, 4, 1380], [930, -4, 1460], [1012, 6, 1540]]) palmSil(o, x, s, l, h, 6)
    treeFern(o, 640, by, s); treeFern(o, 975, by, s * 0.9)
    fan(o.fan, 728, by - 28, 48, -170, -10, 12); fan(o.fan, 880, by - 30, 52, -170, -10, 12)
    for (let i = 0; i < 9; i++) { const x = 580 + i * 55; if (Math.abs(x - 800) < 40) continue; blob(o.mass, x, by - 6 - hash(i, 2, 9) * 14, 24 + hash(i, 3, 9) * 14, 14 + hash(i, 4, 9) * 14, 9, i) }
    return G([P(o.trunk.join(''), `fill:${V('fa')}`), P(o.palm.join(''), `fill:${V('fa')}`), P(o.fan.join(''), `fill:${V('fa')}`), P(o.mass.join(''), `fill:${V('fa')}`)], 'filter:url(#k-brush) blur(1.6px)')
  }
  const s = 0.3, by = VY + 580 * s
  for (const [x, l, h] of [[560, -8, 1450], [1058, 8, 1500], [628, 5, 1250]]) palmSil(o, x, s, l, h, 7)
  treeFern(o, 700, by, s); treeFern(o, 1000, by, s * 1.1); treeFern(o, 905, by, s * 0.8)
  fan(o.fan, 760, by - 40, 70, -172, -8, 14); fan(o.fan, 590, by - 50, 80, -172, -8, 14); fan(o.fan, 1100, by - 60, 84, -172, -8, 14)
  for (let i = 0; i < 9; i++) { const x = 545 + i * 62; if (Math.abs(x - 800) < 40) continue; blob(i % 2 ? o.mass : o.fan, x, by - 8 - hash(i, 2, 19) * 20, 30 + hash(i, 3, 19) * 20, 18 + hash(i, 4, 19) * 20, 9, i + 30) }
  return G([P(o.trunk.join(''), `fill:${V('f0')}`), P(o.palm.join(''), `fill:${V('f0')}`), P(o.fan.join(''), `fill:${V('f0')}`), P(o.mass.join(''), `fill:${V('f1')}`)], 'filter:url(#k-brush) blur(.8px)')
}
function midLayer() {
  const o = { palmA: [], palmB: [], trunk: [], massA: [], massB: [], leafA: [], leafB: [], fan: [] }
  const palms = [[455, 0.47, -10, 1460], [560, 0.42, 8, 1500], [1050, 0.43, -7, 1520], [1150, 0.47, 12, 1440]]
  for (const [x, s, lean, h] of palms) {
    const by = VY + 580 * s, top = by - h * s
    const cx = x + lean * 4
    o.trunk.push(band([[x, by], [x + lean * 2.6, (by + top) / 2], [cx, top]], 20 * s, 12 * s))
    for (let k = 0; k < 9; k++) {
      const a = -180 + k * 22.5 + hash(k, x, 4) * 8
      frondC(hash(k, x, 6) < 0.55 ? o.palmA : o.palmB, cx, top, a, 360 * s, a < -90 ? -34 : 34, 120 * s, 6, 0.42)
    }
  }
  // bed masses and banana leaves at mid depth
  for (let i = 0; i < 12; i++) {
    const left = i < 6
    const x = left ? 380 + i * 50 : 920 + (i - 6) * 52
    const y = 690 - hash(i, 2, 8) * 40
    blob(hash(i, 5, 8) < 0.5 ? o.massA : o.massB, x, y, 60 + hash(i, 3, 8) * 30, 44 + hash(i, 4, 8) * 20, 11, i + 20)
  }
  const mb = bk()
  for (let i = 0; i < 8; i++) {
    const left = i < 4
    const x = left ? 410 + i * 48 : 1000 + (i - 4) * 56
    const a = left ? -150 + i * 28 : -140 + (i - 4) * 30
    blade(mb, x, 700, a, 170 + hash(i, 1, 7) * 60, 34, a < -90 ? -40 : 40, { tear: 0.25, n: 7, core: true })
  }
  fan(o.fan, 1200, 560, 110, -175, -5, 18)
  const g = [
    P(o.trunk.join(''), `fill:${V('m0')}`),
    P(o.palmB.join(''), `fill:${V('m0')}`),
    P(o.palmA.join(''), `fill:${V('m1')}`),
    P(o.fan.join(''), `fill:${V('m1')}`),
    P(o.massB.join(''), `fill:${V('m0')}`),
    P(o.massA.join(''), `fill:${V('m1')}`),
    P(mb.b.join(''), `fill:${V('m1')}`),
    P(mb.c.join(''), `fill:${V('m0')};opacity:.5`),
    P(mb.a.join(''), `fill:${V('m2')}`),
    ...PS(mb.e.join(''), [`fill:none;stroke:${V('rim')};stroke-width:5px;opacity:calc(var(--rimo)*.5)`, `fill:none;stroke:${V('rim')};stroke-width:1.5px;opacity:calc(var(--rimo)*.6)`]),
  ]
  return G(g, 'filter:url(#k-brush)')
}

// near left: banana clump, tree fern, undergrowth (static, brushed)
function nearLeftStatic() {
  const tf = { body: [], lit: [], ring: [], step: 9 }
  trunk(tf, [[330, 800], [322, 650], [318, 520], [322, 400]], 20, 15)
  const fr = [], fr2 = []
  for (let k = 0; k < 12; k++) {
    const a = -195 + k * 19 + hash(k, 2, 11) * 8
    frondC(k % 3 ? fr : fr2, 322, 396, a, 220 + hash(k, 3, 11) * 60, a < -90 ? -60 : 60, 34, 16, 0.3)
  }
  const ug = [], ug2 = []
  for (let k = 0; k < 9; k++) {
    const x = 20 + k * 46, a = -150 + hash(k, 1, 12) * 120
    fern(k % 2 ? ug : ug2, x, 900, a, 160 + hash(k, 2, 12) * 80, a < -90 ? -60 : 60, 18, 10)
  }
  for (let k = 0; k < 7; k++) {
    const x = 1180 + k * 42, a = -150 + hash(k, 1, 13) * 120
    fern(k % 2 ? ug : ug2, x, 905, a, 140 + hash(k, 2, 13) * 70, a < -90 ? -60 : 60, 16, 10)
  }
  const ban = bk()
  const B = [[150, 900, -120, 430, 96, -30], [190, 900, -78, 470, 104, 28], [110, 900, -150, 380, 92, -40], [240, 900, -55, 340, 84, 40], [60, 880, -100, 420, 90, -36]]
  for (const [x, y, a, l, w, b] of B) blade(ban, x, y, a, l, w, b, { tear: 0.3, n: 10, veins: true, core: true, prof: (t) => Math.pow(1 - Math.pow(2 * t - 1, 4), 0.6) * (t < 0.08 ? t / 0.08 : 1) })
  const [edge, rim] = PS(ban.e.join(''), [`fill:none;stroke:${V('n3')};stroke-width:9px;stroke-linejoin:round;opacity:.45`, `fill:none;stroke:${V('rim')};stroke-width:2px;opacity:${V('rimo')}`])
  const g = [
    P(tf.body.join(''), 'fill:url(#k-trunk)'),
    P(tf.ring.join(''), `fill:none;stroke:${V('tr2')};stroke-width:2.5px;opacity:.7`),
    P(fr2.join(''), `fill:${V('n1')}`),
    P(fr.join(''), 'fill:url(#k-lfa)'),
    P(ban.b.join(''), 'fill:url(#k-lfb)'),
    P(ban.c.join(''), `fill:${V('n0')};opacity:.45`),
    P(ban.a.join(''), 'fill:url(#k-lfa)'),
    edge,
    P(ban.v.join(''), `fill:none;stroke:${V('n3')};stroke-width:1.6px;opacity:.55`),
    rim,
    P(ban.rl.join(''), `fill:none;stroke:${V('riml')};stroke-width:2.4px;opacity:calc(var(--rimo)*1.6)`),
    P(ug2.join(''), `fill:none;stroke:${V('n1')};stroke-width:4px;stroke-linecap:round`),
    P(ug.join(''), `fill:none;stroke:${V('n2')};stroke-width:3px;stroke-linecap:round`),
  ]
  return G(g, 'filter:url(#k-paint)')
}

// right margin behind the stair: dark broad leaves and masses so the white
// iron reads against green
function nearRightStatic() {
  const o = bk(), m = [], m2 = []
  const L = [[1600, 900, -110, 460, 70, -30], [1560, 900, -80, 420, 64, 26], [1420, 905, -100, 380, 60, -24], [1640, 760, -150, 300, 56, -30], [1380, 905, -60, 300, 50, 30], [1660, 560, -160, 260, 48, -20], [1520, 905, -128, 330, 56, -20]]
  for (const [x, y, a, l, w, b] of L) blade(o, x, y, a, l, w, b, { n: 8, core: true })
  for (let i = 0; i < 7; i++) blob(i % 2 ? m : m2, 1380 + i * 36, 560 + hash(i, 1, 71) * 300, 70, 90, 10, i + 50)
  const [edge, rim] = PS(o.e.join(''), [`fill:none;stroke:${V('n3')};stroke-width:8px;stroke-linejoin:round;opacity:.4`, `fill:none;stroke:${V('rim')};stroke-width:2px;opacity:${V('rimo')}`])
  return G([
    P(m2.join(''), `fill:${V('m0')}`),
    P(m.join(''), `fill:${V('n1')}`),
    P(o.b.join(''), 'fill:url(#k-lfb)'),
    P(o.c.join(''), `fill:${V('n0')};opacity:.45`),
    P(o.a.join(''), 'fill:url(#k-lfa)'),
    edge,
    P(o.v.join(''), `fill:none;stroke:${V('n0')};stroke-width:2px;opacity:.6`),
    rim,
  ], 'filter:url(#k-paint)')
}

// hero palm on the right: trunk static, crown sways and lurches in the gust
function heroPalm() {
  const tk = { body: [], lit: [], ring: [] }
  const tp = [[1305, 905], [1300, 760], [1284, 600], [1258, 440], [1232, 290], [1212, 150]]
  trunk(tk, tp, 24, 15)
  const cx = 1212, cy = 146
  const groups = []
  const FR = [[-200, 330, -40], [-170, 365, -50], [-140, 375, -44], [-112, 320, -24], [-84, 310, 20], [-56, 360, 40], [-28, 380, 48], [4, 340, 46], [-155, 250, -70], [-35, 260, 70], [-95, 210, 0]]
  add('@keyframes k-sway{from{transform:rotate(-1.6deg)}to{transform:rotate(1.8deg)}}')
  FR.forEach(([a, l, b], i) => {
    const o = bk()
    frondK(o, cx, cy, a, l, b, 118 * (l / 360), 11, 0.38)
    const [shade, lit] = PS(o.a.join(''), [`fill:${V('n0')};opacity:.5;transform:translate(3px,5px)`, `fill:url(#k-cra);stroke:${V('n1')};stroke-width:1.6px;paint-order:stroke`])
    groups.push(G([
      shade,
      P(o.b.join(''), `fill:url(#k-crb);stroke:${V('n0')};stroke-width:2.5px;paint-order:stroke`),
      lit,
      P(o.v.join(''), `fill:none;stroke:${V('n0')};stroke-width:3px`),
      P(o.r.join(''), `fill:none;stroke:${V('rim')};stroke-width:1.6px;opacity:${V('rimo')}`),
      P(o.rl.join(''), `fill:none;stroke:${V('riml')};stroke-width:1.8px;opacity:calc(var(--rimo)*1.6)`),
    ], `transform-origin:${cx}px ${cy}px;animation:k-sway ${f1(3.4 + (i % 4) * 0.7)}s ease-in-out ${f1(-i * 0.9)}s infinite alternate`))
  })
  add('@keyframes k-gust{0%,40%,100%{transform:rotate(0deg)}46%{transform:rotate(3.4deg)}52%{transform:rotate(-1.4deg)}58%{transform:rotate(1.2deg)}66%{transform:rotate(0deg)}}')
  const nuts = P(`${cp(cx - 14, cy + 16, 11)}${cp(cx + 6, cy + 20, 12)}${cp(cx - 2, cy + 30, 10)}`, `fill:${V('tr')}`)
  const crown = G([...groups, nuts], `transform-origin:${cx}px ${cy + 40}px;animation:k-gust 12s ease-in-out infinite`)
  const t = G([
    P(tk.body.join(''), 'fill:url(#k-trunk)'),
    P(tk.ring.join(''), `fill:none;stroke:${V('tr2')};stroke-width:2.2px;opacity:.6`),
    P(tk.lit.join(''), `fill:none;stroke:${V('trh')};stroke-width:3px;opacity:.5`),
  ], 'filter:url(#k-brush)')
  return t + crown
}

// hanging vines (sway) and the orchid basket on the left
function vines() {
  const out = []
  add('@keyframes k-vine{from{transform:rotate(-1.4deg)}to{transform:rotate(1.4deg)}}')
  const V0 = [[70, -5, 420], [130, -5, 300], [190, -5, 470], [250, 20, 250], [1340, 10, 260], [1395, -5, 360], [1545, 230, 330], [515, 120, 170], [1085, 110, 160], [300, -5, 180], [40, 200, 380]]
  V0.forEach(([x, y, l], i) => {
    const pts = []
    for (let k = 0; k <= 8; k++) pts.push([x + Math.sin(k * 1.3 + i) * 7, y + (l * k) / 8])
    const la = [], lb = []
    const n = Math.round(l / 22)
    for (let k = 1; k <= n; k++) {
      const t = k / (n + 0.5), yy = y + l * t, xx = x + Math.sin(t * 8 * 1.3 + i) * 7
      const sd = k % 2 ? 1 : -1, a = (90 - sd * (48 + hash(i, k, 21) * 25)) / DEG, ln = 7 + hash(k, i, 22) * 6
      ;(hash(i, k, 23) < 0.6 ? la : lb).push(`M${xy([xx + sd * 3, yy])}l${ri(Math.cos(a) * ln)} ${ri(Math.sin(a) * ln)}`)
    }
    out.push(G([
      P(op(pts), `fill:none;stroke:${V('n1')};stroke-width:2px`),
      P(lb.join(''), `fill:none;stroke:${V('n1')};stroke-width:8px;stroke-linecap:round`),
      P(la.join(''), `fill:none;stroke:${V('n2')};stroke-width:7px;stroke-linecap:round`),
    ], `transform-origin:${x}px ${y}px;animation:k-vine ${f1(5 + (i % 3) * 1.3)}s ease-in-out ${f1(-i * 1.1)}s infinite alternate`))
  })
  return out.join('')
}
function orchids() {
  // a wire basket on a chain, sprays arching out and hanging; more on the
  // palm trunk and by the stair foot. A bloom is two round petals, a top
  // sepal, a coloured lip and a gold eye.
  const bx = 150, by = 470
  let sprays = [], petW = [], petP = [], sep = [], lip = [], eye = [], leaves = bk()
  const bloomAt = (ax, k0, k1, pink) => {
    for (let k = k0; k <= k1; k++) {
      const q = ax(k / k1), [x, y] = q.p
      ;(pink ? petP : petW).push([x - 4, y], [x + 4, y])
      sep.push([x, y - 5]); lip.push([x, y + 4]); eye.push([x, y])
    }
  }
  ;[[-160, 150, -80, 0], [-25, 150, 90, 1], [-115, 120, -60, 0], [-60, 130, 70, 1]].forEach(([a, l, b, pk], i) => {
    const ax = qax(bx + (i - 1.5) * 16, by - 12, a, l, b)
    sprays.push(ax.d)
    bloomAt(ax, 5, 9, pk)
  })
  ;[[-20, 70, 30], [-160, 70, -30], [-80, 50, 0]].forEach(([a, l, b]) => blade(leaves, bx, by - 14, a, l, 16, b, { n: 6, rim: false }))
  add('@keyframes k-orc{from{transform:rotate(-2deg)}to{transform:rotate(2deg)}}')
  const dot = (pts, c, w) => P(dots(pts), `fill:none;stroke:${c};stroke-width:${w}px;stroke-linecap:round`, 1)
  // two groups with one swing, so neither layer spans the picture
  const bunch = (basket) => G([
    ...basket.slice(0, 1),
    P(leaves.b.join(''), `fill:${V('n1')}`),
    P(leaves.a.join(''), `fill:${V('n3')}`),
    ...basket.slice(1),
    P(sprays.join(''), `fill:none;stroke:${V('n1')};stroke-width:1.6px`),
    dot(sep, V('o3'), 6),
    dot(petW, V('o2'), 9.5),
    dot(petP, V('o3'), 9.5),
    dot(lip, V('o1'), 4.5),
    dot(eye, '#F2C445', 2),
  ], `transform-origin:${bx}px 0px;animation:k-orc 7s ease-in-out infinite alternate`)
  const hung = bunch([
    P(`M${bx} 0V${by - 30}`, `fill:none;stroke:${V('lm')};stroke-width:2px;stroke-dasharray:5 3`),
    P(`M${bx - 46} ${by - 14}Q${bx} ${by + 50} ${bx + 46} ${by - 14}Z`, `fill:${V('tr')};stroke:${V('tr2')};stroke-width:2px`),
    P(`M${bx - 40} ${by - 6}Q${bx} ${by + 34} ${bx + 40} ${by - 6}M${bx - 30} ${by + 6}Q${bx} ${by + 26} ${bx + 30} ${by + 6}`, `fill:none;stroke:${V('tr2')};stroke-width:1.5px`),
  ])
  sprays = []; petW = []; petP = []; sep = []; lip = []; eye = []; leaves = bk()
  const st = [[1270, 560, -165, 150, -80, 1], [1290, 520, -150, 120, -80, 0], [1350, 760, -35, 130, 70, 0]]
  st.forEach(([x, y, a, l, b, pk]) => {
    const ax = qax(x, y, a, l, b)
    sprays.push(ax.d)
    bloomAt(ax, 5, 9, pk)
    blade(leaves, x, y + 6, a + 30, 54, 13, 20, { n: 6, rim: false })
  })
  return hung + bunch([])
}

// ------------------------------------------------------------------ spiral stair + gallery
function stair() {
  const cx = 1470, RR = 80, base = 905, top = 168, pitch = 220, e = 16
  const turns = (base - top) / pitch
  const N = Math.round(turns * 16)
  const back = { tread: [], bal: [], rail: [] }, front = { tread: [], bal: [], rail: [] }
  const yAt = (th) => base - (pitch * th) / (Math.PI * 2)
  const P2 = (th, r, dy = 0) => [cx + r * Math.sin(th), yAt(th) + e * (r / RR) * Math.cos(th) + dy]
  for (let i = 0; i < N; i++) {
    const th = (i / 16) * Math.PI * 2, th2 = ((i + 0.9) / 16) * Math.PI * 2
    const o = Math.cos(th + 0.2) > 0 ? front : back
    o.tread.push(pl([P2(th, 10), P2(th, RR), P2(th2, RR), P2(th2, 10), P2(th2, 10, 5), P2(th2, RR, 5), P2(th, RR, 5)]))
    o.bal.push(`M${xy(P2(th, RR - 4))}v-44M${xy(P2(th + 0.2, RR - 4))}v-44`)
  }
  let cur = null, curF = null
  const runs = []
  for (let i = 0; i <= N * 2; i++) {
    const th = (i / 32) * Math.PI * 2, f = Math.cos(th) > 0, p = P2(th, RR - 4, -44)
    if (f !== curF) { if (cur) { cur.pts.push(p); runs.push(cur) } cur = { f, pts: cur ? [cur.pts[cur.pts.length - 1], p] : [p] }; curF = f } else cur.pts.push(p)
  }
  runs.push(cur)
  for (const r of runs) (r.f ? front : back).rail.push(op(r.pts))
  const draw = (o, dim) => [
    P(o.bal.join(''), `fill:none;stroke:${dim ? V('ir2') : V('ir')};stroke-width:2px`),
    P(o.tread.join(''), `fill:${dim ? V('ir2') : V('ir')};stroke:${dim ? V('rv') : V('ir2')};stroke-width:1.2px`),
    P(o.rail.join(''), `fill:none;stroke:${dim ? V('ir2') : V('irh')};stroke-width:4.5px;stroke-linecap:round`),
  ]
  const col = R(cx - 9, top - 44, 18, base - top + 44, 'fill:url(#k-col)')
  const knobs = P(Array.from({ length: Math.ceil(turns * 2) + 1 }, (_, k) => `M${cx - 12} ${ri(base - (k * pitch) / 2)}h24v6h-24Z`).join(''), `fill:${V('ir')};stroke:${V('ir2')};stroke-width:1px`)
  // gallery along the right wall, receding toward the end wall, on brackets
  const z0 = 1.0, z1 = 1.8
  const deck = pl([pr(1500, 204, z0), pr(1500, 204, z1), pr(1600, 214, z1), pr(1600, 214, z0)])
  const bal = [], loops = [], brk = []
  for (let z = z0; z <= z1; z += 0.04) bal.push(`M${xy(pr(1500, 146, z))}L${xy(pr(1500, 200, z))}`)
  for (let z = z0 + 0.02; z < z1; z += 0.08) { const c = pr(1500, 173, z); loops.push(cp(c[0], c[1], 17 / z)) }
  for (const z of [1.08, 1.35, 1.65]) brk.push(`M${xy(pr(1500, 210, z))}Q${xy(pr(1540, 214, z))} ${xy(pr(1560, 300, z))}`)
  const gal = [
    P(brk.join(''), `fill:none;stroke:${V('ir')};stroke-width:5px`),
    P(deck, `fill:${V('ir2')};stroke:${V('ir')};stroke-width:2px`),
    P(bal.join(''), `fill:none;stroke:${V('ir')};stroke-width:2px`),
    P(loops.join(''), `fill:none;stroke:${V('ir')};stroke-width:1.6px`),
    P(`M${xy(pr(1500, 140, z0))}L${xy(pr(1500, 140, z1))}M${xy(pr(1500, 200, z0))}L${xy(pr(1500, 200, z1))}`, `fill:none;stroke:${V('irh')};stroke-width:5px`),
  ]
  const land = P(pl([[cx - 84, top + 6], [cx + 90, top - 6], [cx + 90, top + 4], [cx - 84, top + 16]]), `fill:${V('ir')};stroke:${V('ir2')};stroke-width:1.5px`)
  return [...gal, ...draw(back, true), col, knobs, ...draw(front, false), land].join('')
}

// ------------------------------------------------------------------ lanterns
function lamps() {
  const out = []
  add('@keyframes k-lamp{from{transform:rotate(-1.8deg)}to{transform:rotate(1.8deg)}}@keyframes k-flick{0%,100%{opacity:1}40%{opacity:.86}55%{opacity:.97}70%{opacity:.9}}')
  LAMPS.forEach((l, i) => {
    const { x, y, s } = l
    const k = (v) => v * s
    const body = `M${x - k(13)} ${y - k(18)}L${x + k(13)} ${y - k(18)}L${x + k(10)} ${y + k(16)}L${x - k(10)} ${y + k(16)}Z`
    const cap = `M${x - k(18)} ${y - k(18)}L${x} ${y - k(34)}L${x + k(18)} ${y - k(18)}ZM${x - k(11)} ${y + k(16)}h${k(22)}l${-k(6)} ${k(8)}h${-k(10)}Z`
    const frame = `M${x - k(4)} ${y - k(18)}L${x - k(3)} ${y + k(16)}M${x + k(4)} ${y - k(18)}L${x + k(3)} ${y + k(16)}`
    const inner = [
      P(`M${x} ${l.top}V${ri(y - k(34))}`, `fill:none;stroke:${V('lm')};stroke-width:${f1(2.6 * s)}px;stroke-dasharray:${f1(6 * s)} ${f1(3 * s)}`),
      C(x, y, 260 * s, `fill:url(#k-lamp);opacity:${V('lg')};animation:k-flick ${f1(3.3 + i * 0.6)}s ease-in-out infinite`),
      P(body, `fill:${V('lb')};stroke:${V('lm')};stroke-width:1.5px`),
      C(x, y, 9 * s, `fill:url(#k-lampc);opacity:${V('lg')}`),
      P(frame, `fill:none;stroke:${V('lm')};stroke-width:1.5px`),
      P(cap, `fill:${V('lm')}`),
    ]
    out.push(G(inner, `transform-origin:${x}px ${Math.max(0, l.top)}px;animation:k-lamp ${f1(6 + i)}s ease-in-out ${f1(-i * 2)}s infinite alternate`))
  })
  return out.join('')
}

// ------------------------------------------------------------------ pond
function pond() {
  const o = []
  const rim = 'M-20 708Q800 690 1620 708V920H-20Z'
  o.push(P(rim, 'fill:url(#k-water)'))
  o.push(P('M-20 704Q800 686 1620 704V716Q800 698 -20 716Z', `fill:${V('fl')};opacity:.9`))
  // static reflections, blurred
  const refl = []
  refl.push(`M640 716H960L920 900H680Z`)
  o.push(P(refl.join(''), `fill:${V('gw')};opacity:.35;filter:blur(14px)`))
  o.push(P('M440 716h40l-8 190h-24ZM1150 716h44l-10 190h-24Z', `fill:${V('n0')};opacity:.45;filter:blur(10px)`))
  // lamp pools on the water
  o.push(P('M380 716h50l14 190h-78ZM1104 716h48l12 190h-72ZM646 716h18l5 60h-28ZM950 716h18l5 60h-28Z', `fill:#FFC864;opacity:calc(var(--lg)*.45);filter:blur(12px)`))
  // sheen lines
  o.push(P('M520 742h140M700 752h220M980 744h120M600 770h120M860 782h200M560 812h90M760 826h160', `fill:none;stroke:${V('wx')};stroke-width:1.6px;opacity:.35;stroke-linecap:round`))
  return o.join('')
}
// lamp light on the water, drawn over the pads and leaves, so only the
// glints on open water are here
function shimmer() {
  add('@keyframes k-shim{from{opacity:.3}to{opacity:1}}')
  return G(P('M1120 730h14M1108 750h26M1130 770h20M1100 794h22M1130 796h20M650 728h10M654 744h8M954 728h10M958 744h8', `fill:none;stroke:#FFD488;stroke-width:2px;stroke-linecap:round;animation:k-shim 1.9s ease-in-out infinite alternate`), `opacity:calc(var(--lg)*.8);display:var(--ld)`)
}
function pads() {
  // giant pads with upturned rims, plain notched pads, flowers
  const giant = [[260, 852, 190, 0.3], [1120, 866, 150, 0.3], [575, 772, 70, 0.28], [1000, 760, 58, 0.27], [790, 744, 30, 0.26]]
  const fill = [], rimp = [], vein = [], shadow = []
  for (const [x, y, r, k] of giant) {
    const ry = r * k
    shadow.push(`M${ri(x - r)} ${ri(y + 4)}a${ri(r)} ${ri(ry)} 0 1 0 ${ri(2 * r)} 0a${ri(r)} ${ri(ry)} 0 1 0 ${ri(-2 * r)} 0Z`)
    fill.push(`M${ri(x - r)} ${ri(y)}a${ri(r)} ${ri(ry)} 0 1 0 ${ri(2 * r)} 0a${ri(r)} ${ri(ry)} 0 1 0 ${ri(-2 * r)} 0Z`)
    rimp.push(`M${ri(x - r)} ${ri(y)}a${ri(r)} ${ri(ry)} 0 1 0 ${ri(2 * r)} 0`)
    for (let a = 0; a < 360; a += 30) { const t = a / DEG; vein.push(`M${ri(x)} ${ri(y)}L${ri(x + Math.cos(t) * r * 0.9)} ${ri(y + Math.sin(t) * ry * 0.9)}`) }
  }
  const small = []
  for (let i = 0; i < 16; i++) {
    const x = 340 + hash(i, 1, 61) * 920, y = 724 + hash(i, 2, 61) * 150
    if (Math.abs(x - 800) < 150 && y > 760) continue
    const r = 10 + (y - 700) * 0.18, ry = r * 0.3, a = hash(i, 3, 61) * 6.28
    const pts = [[x, y]]
    for (let k = 0; k <= 10; k++) { const t = a + 0.35 + (k / 10) * (Math.PI * 2 - 0.7); pts.push([x + Math.cos(t) * r, y + Math.sin(t) * ry]) }
    small.push(pl(pts))
  }
  const flw = []
  for (const [x, y, s] of [[340, 836, 1], [520, 790, 0.6], [1050, 812, 0.8], [1210, 846, 0.9]]) {
    for (let k = -2; k <= 2; k++) flw.push(pl([[x, y], [x + (k * 7 - 5) * s, y - (16 - Math.abs(k) * 3) * s], [x + (k * 7 + 5) * s, y - (16 - Math.abs(k) * 3) * s]]))
  }
  return [
    P(shadow.join(''), `fill:${V('wa2')};opacity:.5`),
    P(fill.join(''), 'fill:url(#k-pad)'),
    P(vein.join(''), `fill:none;stroke:${V('pd0')};stroke-width:1.4px;opacity:.6`),
    ...PS(rimp.join(''), [`fill:none;stroke:${V('pdr')};stroke-width:7px;opacity:.9`, `fill:none;stroke:${V('pd2')};stroke-width:2px;opacity:.8`]),
    P(small.join(''), `fill:${V('pd1')};stroke:${V('pd2')};stroke-width:1px`),
    P(flw.join(''), `fill:${V('o3')};stroke:${V('o2')};stroke-width:1px`),
  ].join('')
}
// drips from the roof / vines and their rings
function drips() {
  const out = []
  add('@keyframes k-drop{0%{transform:translate(0,0);opacity:0}3%{opacity:.9}24%{transform:translate(0,440px);opacity:.9}25%,100%{transform:translate(0,440px);opacity:0}}')
  add('@keyframes k-ring{0%,24%{transform:scale(.1);opacity:0}26%{opacity:.85}70%,100%{transform:scale(1);opacity:0}}')
  const D = [[560, 820, 420, 3.6], [935, 790, 470, 4.4], [700, 860, 520, 5.2], [1050, 840, 430, 3.9], [470, 870, 500, 4.8]]
  D.forEach(([x, y, fall, dur], i) => {
    const del = f1(-i * 1.37)
    out.push(P(`M${x} ${y - 440}v-7`, `animation:k-drop ${dur}s ease-in ${del}s infinite`))
    out.push(E(x, y, 40, 11, `animation:k-ring ${dur}s ease-out ${del}s infinite`))
    out.push(E(x, y, 24, 6.5, `animation:k-ring ${dur}s ease-out ${f1(-i * 1.37 - 0.35)}s infinite`))
  })
  add(`.k-dp>*{fill:none;stroke:${V('wx')};stroke-width:1.4px;transform-box:fill-box;transform-origin:center;opacity:0}.k-dp>path{stroke:${V('bd')};stroke-width:2.4px;stroke-linecap:round}`)
  return `<g class="k-dp">${out.join('')}</g>`
}

// ------------------------------------------------------------------ atmosphere
function shafts() {
  const d = 'M330 -10L470 -10L900 760L640 760ZM620 -10L700 -10L1010 760L870 760ZM900 -10L1000 -10L1240 760L1100 760ZM180 -10L260 -10L640 760L500 760Z'
  return P(d, `fill:url(#k-shaft);opacity:${V('sh')};filter:blur(20px)`)
}
function mistDrift(y0) {
  add('@keyframes k-drift{from{transform:translate(-90px,0)}to{transform:translate(110px,0)}}')
  return [
    E(640, y0, 300, 60, `fill:url(#k-mist);opacity:.5;animation:k-drift 34s ease-in-out infinite alternate`),
    E(1000, y0 + 50, 280, 50, `fill:url(#k-mist);opacity:.45;animation:k-drift 41s ease-in-out -20s infinite alternate-reverse`),
  ].join('')
}
// gust: a sheet of rain sweeps across the glass, condensation clears and
// returns. The sheet is cut in squares that travel together; each fades by
// where it is, so the middle of the picture stays clear without a mask
function gust() {
  const TW = 360, TH = 320, o = []
  add('@keyframes k-sheet{0%,38%{transform:translate(-700px,-200px)}60%,100%{transform:translate(500px,160px)}}')
  add(`.k-gu{animation:k-sheet 12s linear infinite}.k-gu>*{width:${TW}px;height:${TH}px;fill:url(#k-sheet);opacity:0}`)
  const T = [[42, 0.8], [47, 0.7], [53, 0.55]]
  for (let x = -180; x < 1800; x += TW) for (let y = -320; y < 1100; y += TH) {
    const op = T.map(([t, a]) => {
      const u = (t - 38) / 22, X = x - 700 + 1200 * u, Y = y - 200 + 360 * u
      if (X > W || Y > H || X + TW < 0 || Y + TH < 0) return 0
      const cx = Math.min(W - 40, Math.max(40, X + TW / 2)), cy = Math.min(H - 40, Math.max(40, Y + TH / 2))
      const r = Math.hypot((cx - 800) / 992, (cy - 558) / 558)
      return a * (r < 0.45 ? r * 0.15 : Math.min(1, 0.067 + ((r - 0.45) / 0.55) * 0.933))
    })
    if (Math.max(...op) < 0.1) continue
    const c = cls()
    add(`@keyframes ${c}{0%,38%,60%,100%{opacity:0}${op.map((v, i) => `${T[i][0]}%{opacity:${f2(v)}}`).join('')}}.${c}{x:${x}px;y:${y}px;animation:${c} 12s linear infinite}`)
    o.push(`<rect class="${c}"/>`)
  }
  return `<g class="k-gu">${o.join('')}</g>`
}
function condensation() {
  add('@keyframes k-fog{0%,40%{opacity:1}50%,66%{opacity:0}92%,100%{opacity:1}}')
  const blobs = [E(450, 250, 170, 130, `fill:${V('fog')}`), E(610, 170, 180, 110, `fill:${V('fog')}`), E(640, 340, 130, 100, `fill:${V('fog')}`)]
  const dr = []
  for (let i = 0; i < 400 && dr.length < 100; i++) {
    const x = 290 + hash(i, 1, 81) * 520, y = 70 + hash(i, 2, 81) * 360
    if (Math.hypot((x - 540) / 260, (y - 250) / 170) > 1) continue
    dr.push([x, y])
  }
  return G([
    G(blobs, `filter:blur(28px);opacity:${V('fogo')}`),
    G([P(dots(dr), `fill:none;stroke:${V('fgd')};stroke-width:3px;stroke-linecap:round`), P(dots(dr.filter((_, i) => i % 3 === 0).map((p) => [p[0] + 9, p[1] + 5])), `fill:none;stroke:${V('fgd')};stroke-width:5px;stroke-linecap:round`)], `opacity:${V('fgo')}`),
  ], 'animation:k-fog 12s ease-in-out infinite')
}

// ------------------------------------------------------------------ build
export function glasshouseSvg(): string {
  css = []
  defs = []
  styles = new Map()
  uid = 0
  seed = 1
  sharedDefs()
  add('@keyframes k-rainf{from{transform:translate(30px,-120px)}to{transform:translate(0,0)}}')
  const body = [
    R(0, 0, W, H, 'fill:url(#k-sky)'),
    R(-30, 0, 1630, 830, `fill:url(#k-rain);opacity:${V('ro')};animation:k-rainf .7s linear infinite`),
    // still: the far house, down to the pond
    G([
      glazing(),
      rib(4.45),
      rib(3.95),
      rib(3.45),
      farLayer(true),
      R(0, 0, W, H, 'fill:url(#k-haze);opacity:.75'),
      rib(3.0),
      rib(2.62),
      rib(2.28),
      farLayer(false),
      R(0, 0, W, H, 'fill:url(#k-haze);opacity:.8'),
    ], 'clip-path:url(#k-top)'),
    mistDrift(470),
    // still: mid plants, pond, near plants
    G([
      midLayer(),
      R(0, 0, W, H, 'fill:url(#k-haze);opacity:.4'),
      shafts(),
      rib(1.74),
      rib(1.32),
      beads(),
      E(800, 470, 470, 330, 'fill:url(#k-glow)'),
      pond(),
      pads(),
      nearLeftStatic(),
      nearRightStatic(),
    ], 'clip-path:url(#k-all)'),
    streaks(),
    shimmer(),
    vines(),
    // still, right side only
    stair(),
    heroPalm(),
    orchids(),
    condensation(),
    lamps(),
    // still: the nearest glass and rib, grain and vignette
    G([
      nearBeads(),
      rib(1),
      R(0, 0, W, H, `filter:url(#k-canvas);opacity:${V('cv')}`),
      R(0, 0, W, H, `filter:url(#k-paper);opacity:${V('pp')}`),
      R(0, 0, W, H, 'fill:url(#k-vig)'),
    ], 'clip-path:url(#k-all)'),
    nearDrops(),
    mistDrift(640),
    drips(),
    gust(),
  ].join('')
  const vars = (o) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head = `svg{${vars(LIGHT)}}@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice">` +
    `<style>${head}${css.join('')}${styleRules()}${reduce}</style>` +
    `<defs>${defs.join('')}</defs>${body}</svg>`
  )
}
