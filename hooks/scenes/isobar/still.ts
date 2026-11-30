// isobar.ts - a living weather map as one CSS-animated SVG backdrop.
// Light mode is a printed surface-analysis chart, dark mode a radar plotter.
// Dependency-free, deterministic (fixed seed): isobarSvg() returns the SVG.
//
// How it is drawn:
//  - a pressure field (a deep low, a high, troughs along the fronts, a little
//    noise) is contoured with marching squares; each isobar is a <path> in
//    <defs> and one <text><textPath> whose glyph run is sized to the path, with
//    the pressure label typed inline into the run
//  - fronts, the lat/long graticule and the swirl are textPath runs as well
//  - rain echoes are glyph rows on a character grid, one color layer each
//  - every transform, gradient and mask reference lives in the <style>, so no
//    bracket characters reach the markup (the host counts them as nesting)
//  - one radial mask dims the chat column (x 450-1150, lower 2/3) so text
//    reads on top; the top band and the margins carry the detail
// @ts-nocheck

const W = 1600
const H = 900
const FONT = 'ui-monospace, Menlo, Consolas, monospace'

// ------------------------------------------------------------------ utils
function mulberry(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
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
const DEG = 180 / Math.PI
type Pt = [number, number]

// ------------------------------------------------------------------ geometry
function polyLen(p: Pt[]): number {
  let l = 0
  for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])
  return l
}
// point and unit tangent at arc length s
function along(p: Pt[], s: number): { x: number; y: number; tx: number; ty: number } {
  for (let i = 1; i < p.length; i++) {
    const dx = p[i][0] - p[i - 1][0]
    const dy = p[i][1] - p[i - 1][1]
    const l = Math.hypot(dx, dy)
    if (s <= l || i === p.length - 1) {
      const t = l ? Math.min(1, s / l) : 0
      return { x: p[i - 1][0] + dx * t, y: p[i - 1][1] + dy * t, tx: l ? dx / l : 1, ty: l ? dy / l : 0 }
    }
    s -= l
  }
  return { x: p[0][0], y: p[0][1], tx: 1, ty: 0 }
}
function distPoly(x: number, y: number, p: Pt[]): number {
  let best = 1e9
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1]
    const [bx, by] = p[i]
    const dx = bx - ax
    const dy = by - ay
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
    best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t))
  }
  return best
}
// Chaikin corner cutting; keeps the ends of open lines
function chaikin(p: Pt[], closed: boolean, n = 2): Pt[] {
  for (let k = 0; k < n; k++) {
    const q: Pt[] = []
    const m = closed ? p.length : p.length - 1
    if (!closed) q.push(p[0])
    for (let i = 0; i < m; i++) {
      const a = p[i]
      const b = p[(i + 1) % p.length]
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75])
    }
    if (!closed) q.push(p[p.length - 1])
    p = q
  }
  return p
}
// Catmull-Rom spline through control points, sampled every ~step px
function spline(c: Pt[], step = 6): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i < c.length - 1; i++) {
    const p0 = c[Math.max(0, i - 1)]
    const p1 = c[i]
    const p2 = c[i + 1]
    const p3 = c[Math.min(c.length - 1, i + 2)]
    const n = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step))
    for (let j = 0; j < n; j++) {
      const t = j / n
      const t2 = t * t
      const t3 = t2 * t
      const f = (a: number, b: number, cc: number, d: number) =>
        0.5 * (2 * b + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t2 + (-a + 3 * b - 3 * cc + d) * t3)
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  out.push(c[c.length - 1])
  return out
}
function pathD(p: Pt[], closed = false): string {
  let d = `M${f1(p[0][0])} ${f1(p[0][1])}`
  let last = p[0]
  for (let i = 1; i < p.length; i++) {
    // drop points that barely move the pen
    if (i < p.length - 1 && Math.hypot(p[i][0] - last[0], p[i][1] - last[1]) < 5) continue
    d += `L${f1(p[i][0])} ${f1(p[i][1])}`
    last = p[i]
  }
  return closed ? d + 'Z' : d
}

// ------------------------------------------------------------------ the weather
const LOW: Pt = [1335, 250]
const HIGH: Pt = [372, 168]
// fronts start at the triple point south-east of the low
const COLD_C: Pt[] = [[1352, 318], [1318, 410], [1286, 520], [1262, 640], [1246, 770], [1238, 940]]
const WARM_C: Pt[] = [[1352, 318], [1420, 340], [1492, 378], [1560, 428], [1650, 480]]
const OCCL_C: Pt[] = [[1336, 262], [1350, 290], [1352, 318]]
const COLD = spline(COLD_C)
const WARM = spline(WARM_C)
// a second, smaller low in the lower left with its own front pair; its warm
// front turns stationary and runs east under the chat column to meet the big
// low's cold front, so the map reads as one connected pattern
const LOW2: Pt = [365, 640]
const HIGH2: Pt = [820, 862]
const COLD2_C: Pt[] = [[420, 690], [406, 760], [386, 840], [374, 940]]
const WARM2_C: Pt[] = [[420, 690], [472, 700], [530, 720], [585, 746]]
const OCCL2_C: Pt[] = [[374, 652], [400, 668], [420, 690]]
const STAT_C: Pt[] = [[585, 746], [720, 708], [880, 700], [1040, 724], [1160, 760], [1246, 772]]
const COLD2 = spline(COLD2_C)
const WARM2 = spline(WARM2_C)
const STAT = spline(STAT_C)
const FRONTS = [COLD, WARM, COLD2, WARM2, STAT]
// thunderstorm cells: ahead of the small low's cold front, and one on the
// big low's cold front
const TS: Pt[] = [[430, 748], [446, 778], [420, 806], [400, 770], [1304, 452], [1326, 478]]

function pressure(x: number, y: number): number {
  const dl = (x - LOW[0]) ** 2 + ((y - LOW[1]) * 1.12) ** 2
  const dh = ((x - HIGH[0]) / 1.3) ** 2 + (y - HIGH[1]) ** 2
  let p = 1013
  p -= 17 * Math.exp(-dl / (190 * 190))
  p -= 8 * Math.exp(-dl / (520 * 520))
  p += 17 * Math.exp(-dh / (330 * 330))
  // V-shaped troughs: isobars kink where they cross a front
  const w = Math.exp(-Math.hypot(x - LOW[0], y - LOW[1]) / 900)
  p -= 5.5 * w * Math.exp(-distPoly(x, y, COLD) / 85)
  p -= 3.5 * w * Math.exp(-distPoly(x, y, WARM) / 75)
  const d2 = (x - LOW2[0]) ** 2 + ((y - LOW2[1]) * 1.1) ** 2
  p -= 15 * Math.exp(-d2 / (115 * 115))
  p -= 4 * Math.exp(-d2 / (300 * 300))
  const dh2 = ((x - HIGH2[0]) / 1.7) ** 2 + (y - HIGH2[1]) ** 2
  p += 6 * Math.exp(-dh2 / (240 * 240))
  const w2 = Math.exp(-Math.hypot(x - LOW2[0], y - LOW2[1]) / 420)
  p -= 3.5 * w2 * Math.exp(-distPoly(x, y, COLD2) / 55)
  p -= 2.5 * w2 * Math.exp(-distPoly(x, y, WARM2) / 55)
  p -= 1.5 * Math.exp(-distPoly(x, y, STAT) / 70)
  p += (vnoise(x / 280, y / 280, 7) - 0.5) * 3.2
  p += (y - 450) * 0.003 - (x - 800) * 0.0015
  return p
}

// ------------------------------------------------------------------ contours
const GX0 = -140
const GY0 = -140
const GS = 14
const GW = Math.ceil((W + 280) / GS) + 1
const GH = Math.ceil((H + 280) / GS) + 1
let FIELD: Float64Array

function sample() {
  FIELD = new Float64Array(GW * GH)
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) FIELD[j * GW + i] = pressure(GX0 + i * GS, GY0 + j * GS)
}
const fv = (i: number, j: number) => FIELD[j * GW + i]

// marching squares for one level: returns polylines and whether each is closed
function contour(level: number): { p: Pt[]; closed: boolean }[] {
  const pts = new Map<string, Pt>()
  const adj = new Map<string, string[]>()
  const ekey = (i: number, j: number, h: boolean) => `${h ? 'h' : 'v'}${i},${j}`
  const epos = (i: number, j: number, h: boolean): Pt => {
    const a = fv(i, j)
    const b = h ? fv(i + 1, j) : fv(i, j + 1)
    const t = (level - a) / (b - a)
    return h ? [GX0 + (i + t) * GS, GY0 + j * GS] : [GX0 + i * GS, GY0 + (j + t) * GS]
  }
  const link = (a: [number, number, boolean], b: [number, number, boolean]) => {
    const ka = ekey(...a)
    const kb = ekey(...b)
    if (!pts.has(ka)) pts.set(ka, epos(...a))
    if (!pts.has(kb)) pts.set(kb, epos(...b))
    adj.set(ka, [...(adj.get(ka) || []), kb])
    adj.set(kb, [...(adj.get(kb) || []), ka])
  }
  for (let j = 0; j < GH - 1; j++)
    for (let i = 0; i < GW - 1; i++) {
      const a = fv(i, j) > level ? 1 : 0
      const b = fv(i + 1, j) > level ? 1 : 0
      const c = fv(i + 1, j + 1) > level ? 1 : 0
      const d = fv(i, j + 1) > level ? 1 : 0
      const code = a | (b << 1) | (c << 2) | (d << 3)
      if (code === 0 || code === 15) continue
      const T: [number, number, boolean] = [i, j, true]
      const B: [number, number, boolean] = [i, j + 1, true]
      const Lf: [number, number, boolean] = [i, j, false]
      const R: [number, number, boolean] = [i + 1, j, false]
      const mid = (fv(i, j) + fv(i + 1, j) + fv(i + 1, j + 1) + fv(i, j + 1)) / 4 > level
      switch (code) {
        case 1: case 14: link(Lf, T); break
        case 2: case 13: link(T, R); break
        case 3: case 12: link(Lf, R); break
        case 4: case 11: link(R, B); break
        case 6: case 9: link(T, B); break
        case 7: case 8: link(Lf, B); break
        case 5: if (mid) { link(Lf, B); link(T, R) } else { link(Lf, T); link(R, B) } break
        case 10: if (mid) { link(Lf, T); link(R, B) } else { link(Lf, B); link(T, R) } break
      }
    }
  const used = new Set<string>()
  const out: { p: Pt[]; closed: boolean }[] = []
  const walk = (start: string) => {
    const chain = [start]
    used.add(start)
    let cur = start
    for (;;) {
      const nx = (adj.get(cur) || []).find(k => !used.has(k))
      if (!nx) break
      used.add(nx)
      chain.push(nx)
      cur = nx
    }
    const closed = chain.length > 2 && (adj.get(cur) || []).includes(start)
    out.push({ p: chain.map(k => pts.get(k)!), closed })
  }
  for (const [k, v] of adj) if (v.length === 1 && !used.has(k)) walk(k)
  for (const k of adj.keys()) if (!used.has(k)) walk(k)
  return out
}

// ------------------------------------------------------------------ CSS sink
const css: string[] = []
const add = (s: string) => css.push(s)
let uid = 0
const cls = (decl: string) => {
  const c = 'k' + (uid++).toString(36)
  add(`.${c}{${decl}}`)
  return c
}

// ------------------------------------------------------------------ palette
const LIGHT: Record<string, string> = {
  bg0: '#f6f2e7', bg1: '#e9e1cd', calm: '#555',
  iso: '#2c4f8c', isoM: '#1f3f78', isoC: '#3a5fa0', lab: '#1f3f78',
  grd: '#a59c86', grl: '#8d846e',
  cf: '#2a5fb8', wf: '#c2392c', oc: '#7d3f8f', lo: '#c2392c', hi: '#2a5fb8',
  r1: '#7fb58a', r2: '#4f9462', r3: '#2f7446', ro: '.7',
  ts: '#c2392c', sn: '#4f63a8', sh: '#3f8a58', fg: '#9b927c',
  sw: '#2c4f8c', swo: '.38', bb: '#2b2f3a', bn: '#5a5a5a', tk: '#c2392c',
  hd: '#2b2f3a', hd2: '#6b6656', ko: '#f3eee2', sweep: '#000', swpo: '0', dk: 'none', lt: 'inline',
  glowL: 'none', glowH: 'none', glow2: 'none', scan: '0',
}
const DARK: Record<string, string> = {
  bg0: '#0b1626', bg1: '#03070d', calm: '#444',
  iso: '#6fb8c8', isoM: '#9fe0ea', isoC: '#8fd3e0', lab: '#c4f2f7',
  grd: '#1f3a4c', grl: '#3b6378',
  cf: '#5f86c8', wf: '#c8645a', oc: '#a07ab8', lo: '#e8786a', hi: '#7ea6e6',
  r1: '#2f9a5a', r2: '#d8a43a', r3: '#e2603e', ro: '.85',
  ts: '#ffd25a', sn: '#d6e6ff', sh: '#5fd08a', fg: '#7f93a6',
  sw: '#8fd3e0', swo: '.42', bb: '#b8d8e0', bn: '#6f97a6', tk: '#e8786a',
  hd: '#9fe0ea', hd2: '#4f7d8c', ko: '#07101c', sweep: '#7ff0d8', swpo: '1', dk: 'inline', lt: 'none',
  glowL: 'drop-shadow(0 0 8px #e8786a77)', glowH: 'drop-shadow(0 0 8px #7ea6e677)', glow2: 'drop-shadow(0 0 3px #9fe0ea44)', scan: '.16',
}

// ------------------------------------------------------------------ text helpers
const ADV = 0.602 // monospace advance per em (Menlo / SF Mono); textLength pins it anyway
// A glyph run along a path. `fill(n)` builds the n-glyph string; textLength
// makes the spacing exact whatever monospace font the host falls back to.
function runOn(id: string, len: number, fs: number, c: string, make: (n: number) => string, extra = ''): string {
  const n = Math.max(1, Math.floor(len / (fs * ADV)))
  const s = make(n)
  const tl = Math.round(len * (s.length / n) * 0.995)
  return `<text class="${c}" textLength="${tl}" lengthAdjust="spacing"${extra}><textPath href="#${id}">${esc(s)}</textPath></text>`
}

// ------------------------------------------------------------------ layers
const DEFS: string[] = []
let pid = 0
const defPath = (d: string) => {
  const id = 'p-' + (pid++).toString(36)
  DEFS.push(`<path id="${id}" d="${d}"/>`)
  return id
}

// where readable chat text lives: labels and stations stay out of it
const inChat = (x: number, y: number) => x > 430 && x < 1170 && y > 230
const inView = (x: number, y: number, m = 0) => x > 270 + m && x < W - m && y > m && y < H - m

function buildIsobars(): string {
  sample()
  const out: string[] = []
  const labels: Pt[] = [LOW, HIGH, LOW2, HIGH2, ...SITES, ...SHOWERS]
  for (let level = 984; level <= 1036; level += 4) {
    const major = level % 8 === 4
    for (const cnt of contour(level)) {
      let p = chaikin(cnt.p, cnt.closed, 2)
      const len = polyLen(p)
      if (len < 90) continue
      // keep lines that are at least partly on screen
      let vis = 0
      for (let s = 0; s < len; s += 20) {
        const a = along(p, s)
        if (a.x > 0 && a.x < W && a.y > 0 && a.y < H) vis++
      }
      if (vis < 3) continue
      // pick a label spot: on screen, outside the chat, roughly horizontal,
      // away from other labels; the margins and the top band score best
      let best = -1
      let bestScore = -1e9
      for (let s = 40; s < len - 40; s += 12) {
        const a = along(p, s)
        if (!inView(a.x, a.y, 40) || inChat(a.x, a.y)) continue
        const flat = Math.abs(a.ty)
        if (flat > 0.55) continue
        let near = 1e9
        for (const q of labels) near = Math.min(near, Math.hypot(q[0] - a.x, q[1] - a.y))
        if (near < 120) continue
        if (a.x < 720 && a.y < 80) continue // title block
        if (a.x > 1240 && a.y < 100) continue // legend
        if (FRONTS.some(fr => distPoly(a.x, a.y, fr) < 40)) continue
        if (rainV(a.x, a.y) > 0.36) continue
        const score = -flat * 80 + Math.min(near, 400) * 0.2 - (a.y < 200 ? 0 : a.y * 0.02)
        if (score > bestScore) {
          bestScore = score
          best = s
        }
      }
      const fs = 13
      const adv = fs * ADV
      let lab = ''
      let at = -1
      if (best >= 0) {
        // run the path so the label reads left to right
        const a = along(p, best)
        if (a.tx < 0) {
          p = p.slice().reverse()
          best = len - best
        }
        const q = along(p, best)
        labels.push([q.x, q.y])
        lab = String(level)
        at = Math.round(best / adv) - 2
      }
      const id = defPath(pathD(p, cnt.closed))
      const deep = level < 1000
      const unit = deep ? '~ ' : major ? '-- ' : '· '
      const c = deep ? 'ic' : major ? 'im' : 'is'
      out.push(
        runOn(id, len, fs, c, n => {
          let s = ''
          for (let i = 0; i < n; i++) s += unit[i % unit.length]
          if (at >= 0) {
            const st = Math.max(1, Math.min(n - lab.length - 2, at))
            s = s.slice(0, st - 1) + ' ' + lab + ' ' + s.slice(st + lab.length + 1)
            s = s.slice(0, n)
          }
          return s
        }),
      )
    }
  }
  return `<g class="iso">${out.join('')}</g>`
}

function buildFronts(): string {
  const o: string[] = []
  const line = (pts: Pt[], c: string, keep?: (s: number) => boolean) => {
    const id = defPath(pathD(pts))
    const len = polyLen(pts)
    o.push(runOn(id, len, 14, c + ' fl', n => {
      let s = ''
      for (let i = 0; i < n; i++) s += !keep || keep(((i + 0.5) * len) / n) ? '─' : ' '
      return s
    }))
    return { id, len }
  }
  // cold front: triangles on the warm (east) side, which is the path's left
  const cold = (pts: Pt[], c = 'cf') => {
    const f = line(pts, c)
    o.push(runOn(f.id, f.len, 20, c + ' fs', n => {
      let s = ''
      for (let i = 0; i < n; i++) s += i % 4 === 2 ? '▲' : ' '
      return s
    }))
  }
  // warm front: half discs on the cold (north) side
  const warm = (pts: Pt[], c = 'wf') => {
    const f = line(pts, c)
    o.push(runOn(f.id, f.len, 26, c + ' fd', n => {
      let s = ''
      for (let i = 0; i < n; i++) s += i % 3 === 1 ? '◖' : ' '
      return s
    }, ' rotate="90"'))
  }
  // short occlusion from a low to its triple point
  const occl = (c: Pt[]) => {
    const oc = spline(c, 4)
    const f = line(oc, 'oc')
    o.push(runOn(f.id, f.len, 15, 'oc fs', n => (n > 3 ? ' ▲ ' : ' ▲').slice(0, n)))
    o.push(runOn(f.id, f.len, 20, 'oc fd', n => ' ◖ '.slice(0, n), ' rotate="90"'))
  }
  cold(COLD)
  warm(WARM)
  occl(OCCL_C)
  cold(COLD2)
  warm(WARM2)
  occl(OCCL2_C)
  // stationary front: alternating blue and red runs; blue triangles point
  // south into the warm air (drawn on the reversed path, so they flip side),
  // red half discs point north into the cold air
  const SEG = 58
  const blue = (s: number) => Math.floor(s / SEG) % 2 === 0
  const atMid = (s: number, adv: number) => Math.abs((s % SEG) - SEG / 2) < adv / 2
  line(STAT, 'cf', blue)
  const red = line(STAT, 'wf', s => !blue(s))
  const len = red.len
  const rid = defPath(pathD(STAT.slice().reverse()))
  o.push(runOn(rid, len, 20, 'cf fs', n => {
    let s = ''
    for (let j = 0; j < n; j++) {
      const sf = len - ((j + 0.5) * len) / n
      s += blue(sf) && atMid(sf, len / n) ? '▲' : ' '
    }
    return s
  }))
  o.push(runOn(red.id, len, 26, 'wf fd', n => {
    let s = ''
    for (let i = 0; i < n; i++) {
      const sf = ((i + 0.5) * len) / n
      s += !blue(sf) && atMid(sf, len / n) ? '◖' : ' '
    }
    return s
  }, ' rotate="90"'))
  return `<g class="fr">${o.join('')}</g>`
}

// conic-projection graticule: latitude arcs around a pole far above the
// sheet, meridians converging on it; '+' where they cross
function buildGrid(): string {
  const PX = 800
  const PY = -2500
  const o: string[] = []
  const lonStep = 3.3 / DEG
  const lat0 = 2620
  const latStep = 128
  const lons: number[] = []
  for (let k = -6; k <= 6; k++) lons.push(k * lonStep)
  const fs = 11
  for (let r = lat0, li = 0; r < 3500; r += latStep, li++) {
    const a0 = -0.33
    const a1 = 0.33
    const pts: Pt[] = []
    for (let a = a0; a <= a1 + 1e-9; a += 0.004) pts.push([PX + r * Math.sin(a), PY + r * Math.cos(a)])
    // pts run west to east, so s = r * (a - a0)
    const id = defPath(pathD(pts))
    const len = polyLen(pts)
    const adv = fs * ADV
    const latDeg = 62 - li * 4
    o.push(runOn(id, len, fs, 'gl', n => {
      const s: string[] = []
      for (let i = 0; i < n; i++) s.push(i % 3 === 0 ? '·' : ' ')
      // crossings with the meridians
      for (const lo of lons) {
        const i = Math.round((r * (-lo - a0)) / adv)
        if (i > 0 && i < n) s[i] = '+'
      }
      // latitude tag just right of the sidebar and at the right edge
      const tag = latDeg + 'N'
      const put = (x: number) => {
        const i = Math.round((r * (Math.asin((x - PX) / r) - a0)) / adv)
        for (let k = 0; k < tag.length; k++) if (i + k > 0 && i + k < n) s[i + k] = tag[k]
      }
      put(286)
      put(1556)
      return s.join('')
    }))
  }
  // meridians, drawn as dotted rays (rotated rows) from the top edge down
  for (const lo of lons.filter((_, i) => i % 2 === 0)) {
    const pts: Pt[] = []
    for (let r = lat0 - 140; r < 3500; r += 40) pts.push([PX + r * Math.sin(-lo), PY + r * Math.cos(-lo)])
    const id = defPath(pathD(pts))
    const len = polyLen(pts)
    const lonDeg = 30 - Math.round((lo * DEG) / 3.3) * 5
    const tag = Math.abs(lonDeg) + (lonDeg >= 0 ? 'W' : 'E')
    o.push(runOn(id, len, fs, 'gm', n => {
      let s = ''
      for (let i = 0; i < n; i++) s += i % 3 === 0 ? '·' : ' '
      return (s.slice(0, 7) + tag + s.slice(tag.length + 7)).slice(0, n)
    }))
  }
  return `<g class="grd">${o.join('')}</g>`
}

// slow comma-cloud spiral over the low; rotates as one group
function buildSwirl(): string {
  const o: string[] = []
  for (let arm = 0; arm < 3; arm++) {
    const pts: Pt[] = []
    for (let t = 0; t <= 3.4; t += 0.05) {
      const r = 26 * Math.exp(0.52 * t)
      const a = -t + (arm * 2 * Math.PI) / 3
      pts.push([LOW[0] + r * Math.cos(a), LOW[1] + r * Math.sin(a) * 0.9])
    }
    pts.reverse() // inflow: from the rim toward the eye
    const id = defPath(pathD(pts))
    const len = polyLen(pts)
    o.push(runOn(id, len, 12, 'sv', n => {
      let s = ''
      for (let i = 0; i < n; i++) s += i < n * 0.25 ? (i % 4 === 0 ? '.' : ' ') : i % 2 === 0 ? '~' : ' '
      return s
    }))
  }
  return `<g class="swl">${o.join('')}</g>`
}

// echo strength: for each low a band just ahead (east) of its cold front,
// a comma head wrapped north and west of it and a lighter shield north of
// its warm front; heavy cores at the thunderstorm cells; broken up by two
// octaves of noise
function rainV(x: number, y: number): number {
  const sys = (lo: Pt, cold: Pt[], warm: Pt[], k: number, bandW: number, south: number) => {
    const dCold = distPoly(x - 30 * k, y, cold)
    const band = Math.exp(-((dCold / (bandW * k)) ** 2)) * (1.05 - Math.max(0, y - south) / 900)
    const dx = x - lo[0]
    const dy = (y - lo[1]) * 1.15
    const rr = Math.hypot(dx, dy)
    const side = Math.max(0, -Math.sin(Math.atan2(dy, dx) + 0.5))
    const head = Math.exp(-(((rr - 155 * k) / (62 * k)) ** 2)) * side
    const dWarm = distPoly(x, y + 40 * k, warm)
    const shield = 0.6 * Math.exp(-((dWarm / (60 * k)) ** 2))
    return Math.max(band, head, shield)
  }
  let v = Math.max(sys(LOW, COLD, WARM, 1, 52, 380), sys(LOW2, COLD2, WARM2, 0.8, 62, 760))
  for (const [tx, ty] of TS) v = Math.max(v, 1.25 * Math.exp(-((Math.hypot(x - tx, y - ty) / 34) ** 2)))
  const n = vnoise(x / 46, y / 46, 3) * 0.75 + vnoise(x / 15, y / 15, 5) * 0.4
  return v * n
}
// snow north of the big low and the high, in the top band
function snowV(x: number, y: number): number {
  const e = Math.hypot((x - 870) / 290, (y - 112) / 72)
  return Math.max(0, 1 - e * e) * (0.4 + vnoise(x / 70, y / 50, 11) * 1.1)
}
// fog in the slack air of the bottom right
function fogV(x: number, y: number): number {
  const e = Math.hypot((x - 1445) / 200, (y - 842) / 72)
  return Math.max(0, 1 - e) * (0.5 + vnoise(x / 60, y / 30, 13))
}
const SITES: Pt[] = [
  [520, 88], [1085, 168], [1495, 150], [1555, 300], [1440, 560], [1530, 700],
  [330, 330], [300, 880],
]
const SHOWERS: Pt[] = [[1182, 470], [1196, 690], [300, 790], [430, 420], [1560, 610]]

// all small weather on one character grid, one color layer per kind and one
// row of glyphs per text; the chat column below the top band stays clear
function buildWeather(): string {
  const fs = 12
  const cw = fs * ADV
  const lh = 17
  const x0 = 270
  const y0 = 24
  const cols = Math.ceil((W - x0) / cw)
  const rows = Math.ceil((H - y0) / lh)
  const names = ['r1', 'r2', 'r3', 'ts', 'sn', 'sh', 'fg']
  const g: Record<string, string[][]> = {}
  for (const k of names) g[k] = Array.from({ length: rows }, () => Array(cols).fill(' '))
  const cell = (x: number, y: number): [number, number] => [Math.round((x - x0) / cw), Math.round((y - y0) / lh)]
  const put = (k: string, c: number, r: number, ch: string) => {
    if (c >= 0 && r >= 0 && c < cols && r < rows) g[k][r][c] = ch
  }
  const rain = [[':', '.', ':', '·'], ['*', '+', '*', ':'], ['#', '%', '@', '#']]
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const x = x0 + c * cw
      const y = y0 + r * lh
      if (x > 455 && x < 1145 && y > 175) continue
      const h = hash(c, r, 21)
      const v = rainV(x, y)
      if (v >= 0.42 && (x > 1000 || y > 380)) {
        const lvl = v > 0.8 ? 2 : v > 0.6 ? 1 : 0
        put(names[lvl], c, r, rain[lvl][(c + r * 3) % 4])
        continue
      }
      const sv = snowV(x, y)
      if (sv > 0.5 && h < 0.06 + sv * 0.08) put('sn', c, r, h < 0.03 ? '*' : h < 0.08 ? '✻' : '❄')
      const fv2 = fogV(x, y)
      if (fv2 > 0.42 && vnoise(c / 3, r * 1.7, 17) > 0.38 && h < 0.7) put('fg', c, r, '≡')
    }
  for (const [x, y] of TS) {
    const [c, r] = cell(x, y)
    put('ts', c, r, 'ϟ')
  }
  for (const [x, y] of SHOWERS) {
    const [c, r] = cell(x, y)
    put('sh', c, r, '•')
    put('sh', c, r + 1, '▽')
  }
  const layer = (k: string) => {
    const out: string[] = []
    g[k].forEach((row, r) => {
      const s = row.join('')
      const a = s.search(/\S/)
      if (a < 0) return
      const dx = k === 'sn' && r % 2 ? cw / 2 : 0
      out.push(`<text x="${f1(x0 + a * cw + dx)}" y="${y0 + r * lh}">${esc(s.trimEnd().slice(a))}</text>`)
    })
    return `<g class="${k}">${out.join('')}</g>`
  }
  return (
    `<g class="rain">${layer('r1')}${layer('r2')}${layer('r3')}${layer('ts')}</g>` +
    `<g class="snow">${layer('sn')}</g><g class="fog">${layer('fg')}</g><g class="shw">${layer('sh')}</g>`
  )
}

// station plots: a circle, a shaft pointing where the wind comes from,
// feathers by speed, temperature and pressure code in typewriter digits
function buildStations(): string {
  const rnd = mulberry(20261130)
  const o: string[] = []
  for (const [x, y] of SITES) {
    const e = 6
    const gx = (pressure(x + e, y) - pressure(x - e, y)) / (2 * e)
    const gy = (pressure(x, y + e) - pressure(x, y - e)) / (2 * e)
    const g = Math.hypot(gx, gy)
    // geostrophic wind keeps low pressure on its left; friction turns it
    // ~20 degrees toward the low
    let wx = gy / g
    let wy = -gx / g
    const t = 20 / DEG
    ;[wx, wy] = [wx * Math.cos(t) + (-gx / g) * Math.sin(t), wy * Math.cos(t) + (-gy / g) * Math.sin(t)]
    const from = Math.atan2(-wy, -wx) * DEG
    const kt = Math.min(3, Math.max(1, Math.round(g * 90)))
    const feathers = '╲'.repeat(kt)
    const k = cls(`transform:translate(${f1(x)}px,${f1(y)}px) rotate(${f1(from)}deg)`)
    o.push(
      `<g class="${k}"><text class="bs" x="-4">○──────</text><text class="bf" x="${f1(44 - kt * 7)}" y="-7">${feathers}</text></g>`,
    )
    const temp = String(Math.round(4 + (y / H) * 9 + rnd() * 3)).padStart(2, '0')
    const code = String(Math.round(pressure(x, y) * 10) % 1000).padStart(3, '0')
    // temperature and pressure code on the side away from the barb
    const fr = from / DEG
    const off = 16 + 18 * Math.abs(Math.cos(fr))
    o.push(`<text class="bn" x="${f1(x - off * Math.cos(fr))}" y="${f1(y - off * Math.sin(fr))}">${temp} ${code}</text>`)
  }
  return `<g class="stn">${o.join('')}</g>`
}

function buildMarks(): string {
  const pL = Math.round(pressure(LOW[0], LOW[1]))
  const pH = Math.round(pressure(HIGH[0], HIGH[1]))
  // the low's track: earlier fixes trailing west-south-west
  const track: Pt[] = [[1012, 214], [1118, 226], [1222, 236], [LOW[0] - 26, LOW[1] - 4]]
  const id = defPath(pathD(spline(track, 5)))
  const tl = polyLen(spline(track, 5))
  const fixes = [
    `<text class="tkx" x="${track[0][0]}" y="${track[0][1]}">×</text><text class="tkn" x="${track[0][0] - 14}" y="${track[0][1] + 20}">18Z</text>`,
    `<text class="tkx" x="${track[1][0]}" y="${track[1][1]}">×</text><text class="tkn" x="${track[1][0] - 14}" y="${track[1][1] + 20}">12Z</text>`,
    `<text class="tkx" x="${track[2][0]}" y="${track[2][1]}">×</text><text class="tkn" x="${track[2][0] - 14}" y="${track[2][1] + 20}">06Z</text>`,
  ].join('')
  const run = runOn(id, tl, 12, 'tk', n => {
    let s = ''
    for (let i = 0; i < n; i++) s += i % 3 === 2 ? ' ' : '-'
    return s.slice(0, n - 1) + '>'
  })
  return (
    `<g class="mk">` +
    `<text class="lo" x="${LOW[0]}" y="${LOW[1]}">L</text>` +
    `<text class="lon" x="${LOW[0] + 26}" y="${LOW[1] + 30}">${pL}</text>` +
    `<text class="hi" x="${HIGH[0]}" y="${HIGH[1]}">H</text>` +
    `<text class="hin" x="${HIGH[0] + 26}" y="${HIGH[1] + 30}">${pH}</text>` +
    `<text class="lo l2" x="${LOW2[0]}" y="${LOW2[1]}">L</text>` +
    `<text class="lon" x="${LOW2[0] + 20}" y="${LOW2[1] + 26}">${Math.round(pressure(LOW2[0], LOW2[1]))}</text>` +
    `<text class="hi h2x" x="${HIGH2[0]}" y="${HIGH2[1]}">H</text>` +
    run + fixes +
    `</g>`
  )
}

function buildChrome(): string {
  // title block top-left (just right of the sidebar), legend top-right
  return (
    `<g class="hd">` +
    `<text class="h1 lt" x="292" y="40">SURFACE ANALYSIS · 30 NOV · 00 UTC</text>` +
    `<text class="h2 lt" x="292" y="60">ISOBARS 4 hPa · FRONTS · STATION WINDS kt</text>` +
    `<text class="h1 dk" x="292" y="40">PLOTTER 03 · RADAR COMPOSITE · 00:00Z</text>` +
    `<text class="h2 dk" x="292" y="60">SWEEP 12s · ISOBARS 4 hPa · REFL dBZ</text>` +
    `<text class="h2" x="1300" y="40"><tspan class="cf">▲▲</tspan> COLD  <tspan class="wf">●●</tspan> WARM  <tspan class="oc">▲●</tspan> OCCL</text>` +
    `<text class="h2" x="1300" y="60"><tspan class="r1">::</tspan> 20  <tspan class="r2">**</tspan> 35  <tspan class="r3">##</tspan> 50 dBZ</text>` +
    `<text class="h2" x="1300" y="80"><tspan class="sn">✻</tspan> SNOW  <tspan class="ts">ϟ</tspan> TSTM  <tspan class="sh">▽</tspan> SHWR  <tspan class="fg">≡</tspan> FOG</text>` +
    `</g>`
  )
}

// dark mode: a faint sweep from a radar site west of the low, with range
// rings; the sweep is a fan of glyph rays, the leading one solid, the
// trailing ones dotted and fading
function buildRadar(): string {
  const R = 430
  const id = defPath(`M14 0L${R} 0`)
  const rays: string[] = []
  const N = 8
  for (let k = 0; k < N; k++) {
    const op = k === 0 ? 0.75 : 0.55 * (1 - k / N) ** 1.6
    const c = cls(`transform:rotate(${f1(-k * 5.5)}deg);opacity:${Math.round(op * 100) / 100}`)
    rays.push(runOn(id, R - 14, 11, 'sl ' + c, n => {
      if (k === 0) return '─'.repeat(n)
      let s = ''
      for (let i = 0; i < n; i++) s += (i + k) % 2 === 0 ? '·' : ' '
      return s
    }))
  }
  const rings: string[] = []
  for (const r of [140, 280, 420]) {
    const rid = defPath(`M${-r} 0A${r} ${r} 0 1 1 ${r} 0A${r} ${r} 0 1 1 ${-r} 0`)
    rings.push(runOn(rid, 2 * Math.PI * r, 10, 'rg', n => {
      let s = ''
      for (let i = 0; i < n; i++) s += i % 4 === 0 ? '·' : ' '
      return s
    }))
  }
  return `<g class="radar">${rings.join('')}<text class="rs">◇</text><g class="sweep">${rays.join('')}</g></g>`
}

// ------------------------------------------------------------------ assembly
export function isobarSvg(): string {
  css.length = 0
  DEFS.length = 0
  uid = 0
  pid = 0

  const grid = buildGrid()
  const iso = buildIsobars()
  const rain = buildWeather()
  const swirl = buildSwirl()
  const fronts = buildFronts()
  const stations = buildStations()
  const marks = buildMarks()
  const chrome = buildChrome()
  const radar = buildRadar()

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const RS: Pt = [1270, 300] // radar site
  const style =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    `text{font-family:${FONT};white-space:pre}` +
    `.bg{fill:var(--bg0)}` +
    `.vg{fill:url(#g-vig)}` +
    `#g-vig stop{stop-color:var(--bg1)}#g-vig stop:first-child{stop-opacity:0}#g-vig stop:last-child{stop-opacity:.9}` +
    `#m-calm .mw{fill:#fff}` +
    `#m-calm .mc{fill:var(--calm);filter:blur(48px)}` +
    `.art{mask:url(#m-calm)}` +
    // isobars
    `.iso text{dominant-baseline:central;font-size:13px}` +
    `.is{fill:var(--iso);opacity:.8}.im{fill:var(--isoM);font-weight:600}.ic{fill:var(--isoC);font-weight:600}` +
    // graticule
    `.grd text{dominant-baseline:central;font-size:11px}.gl{fill:var(--grl);opacity:.7}.gm{fill:var(--grd)}` +
    // fronts
    `.fr text{dominant-baseline:central}` +
    `.fl{font-size:14px;font-weight:700}.fs{font-size:20px;dominant-baseline:auto!important}.fd{font-size:26px}.oc.fd{font-size:20px}` +
    `.cf{fill:var(--cf)}.wf{fill:var(--wf)}.oc{fill:var(--oc)}` +
    // rain
    `.rain{font-size:12px;opacity:var(--ro);animation:drift 48s ease-in-out infinite alternate}` +
    `.r1{fill:var(--r1)}.r2{fill:var(--r2)}.r3{fill:var(--r3);font-weight:700}` +
    `.r3{animation:flick 7s ease-in-out infinite alternate}` +
    `.ts{fill:var(--ts);font-weight:700;font-size:19px;animation:flash 9s steps(1,end) infinite}` +
    `@keyframes flash{0%{opacity:.7}91%{opacity:1}92%{opacity:.35}94%{opacity:1}96%{opacity:.7}}` +
    `.snow{fill:var(--sn);font-size:15px;opacity:.85;animation:fall 26s ease-in-out infinite alternate}` +
    `@keyframes fall{from{translate:-6px -4px}to{translate:8px 6px}}` +
    `.fog{fill:var(--fg);font-size:13px;opacity:.7;animation:haze 34s ease-in-out infinite alternate}` +
    `@keyframes haze{from{translate:-14px 0;opacity:.45}to{translate:12px 0;opacity:.8}}` +
    `.shw{fill:var(--sh);font-size:12px}` +
    `.hd .sn{fill:var(--sn)}.hd .ts{animation:none;font-size:11px}.hd .sh{fill:var(--sh)}.hd .fg{fill:var(--fg)}` +
    `@keyframes drift{from{translate:-10px 6px}to{translate:16px -8px}}` +
    `@keyframes flick{from{opacity:1}to{opacity:.55}}` +
    // swirl
    `.swl{fill:var(--sw);opacity:var(--swo);font-size:12px;transform-origin:${LOW[0]}px ${LOW[1]}px;animation:turn 220s linear infinite}` +
    `.swl text{dominant-baseline:central}` +
    `@keyframes turn{to{rotate:-360deg}}` +
    // stations
    `.stn text{font-size:12px}.bs{fill:var(--bb);dominant-baseline:central;opacity:.85}.bf{fill:var(--bb);dominant-baseline:central;font-size:11px}` +
    `.stn .bn{fill:var(--bn);font-size:10px;text-anchor:middle;dominant-baseline:central}` +
    // marks
    `.lo,.hi{font-size:58px;font-weight:700;text-anchor:middle;dominant-baseline:central}` +
    `.lo{fill:var(--lo)}.hi{fill:var(--hi)}` +
    `.lo,.lon{filter:var(--glowL)}.hi,.hin{filter:var(--glowH)}.fr{filter:var(--glow2)}` +
    `.scan{fill:url(#s-scan);opacity:var(--scan);pointer-events:none}#s-scan rect{fill:#000}` +
    `.l2{font-size:46px}.h2x{font-size:46px;opacity:.8}` +
    `.lon,.hin{font-size:15px;font-weight:600}.lon{fill:var(--lo)}.hin{fill:var(--hi)}` +
    `.lo,.hi,.lon,.hin,.h1,.h2{paint-order:stroke;stroke:var(--ko);stroke-width:5px;stroke-linejoin:round}` +
    `.tk{fill:var(--tk);font-size:12px;dominant-baseline:central;opacity:.8}` +
    `.tkx{fill:var(--tk);font-size:16px;text-anchor:middle;dominant-baseline:central}.tkn{fill:var(--bn);font-size:10px}` +
    // chrome
    `.h1{fill:var(--hd);font-size:14px;letter-spacing:1.5px;font-weight:600}.h2{fill:var(--hd2);font-size:11px;letter-spacing:1px}` +
    `.dk{display:var(--dk)}.lt{display:var(--lt)}` +
    // radar
    `.radar{transform:translate(${RS[0]}px,${RS[1]}px);opacity:var(--swpo)}` +
    `.sweep{animation:turn2 12s linear infinite}` +
    `@keyframes turn2{to{rotate:360deg}}` +
    `.rs{fill:var(--sweep);font-size:12px;text-anchor:middle;dominant-baseline:central;opacity:.7}` +
    `.sl{fill:var(--sweep);font-size:11px;dominant-baseline:central}` +
    `.rg{fill:var(--grl);font-size:10px;dominant-baseline:central}` +
    css.join('') +
    `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`

  const defs =
    `<defs>` +
    `<radialGradient id="g-vig" cx=".5" cy=".42" r=".75"><stop offset=".55"/><stop offset="1"/></radialGradient>` +
        `<pattern id="s-scan" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1"/></pattern>` +
    `<mask id="m-calm" maskUnits="userSpaceOnUse" x="-100" y="-100" width="1800" height="1100">` +
    `<rect class="mw" x="-100" y="-100" width="1800" height="1100"/>` +
    // a soft-edged dimming over the chat column below the top band
    `<rect class="mc" x="470" y="170" width="660" height="1000" rx="60"/>` +
    `</mask>` +
    DEFS.join('') +
    `</defs>`

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${style}</style>` +
    defs +
    `<rect class="bg" x="-100" y="-100" width="1800" height="1100"/>` +
    `<rect class="vg" x="-100" y="-100" width="1800" height="1100"/>` +
    // static layers share one mask; the animated ones sit outside the chat
    // column (rain, swirl) or carry their own (the sweep), so the big masked
    // group never has to recomposite while they move
    `<g class="art">${grid}${iso}${fronts}${stations}${marks}</g>` +
    `<g class="art">${radar}</g>` +
    rain + swirl +
    `<rect class="scan" x="-100" y="-100" width="1800" height="1100"/>` +
    chrome +
    `</svg>`
  )
}
