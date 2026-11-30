// Generates the data tables of hooks/scenes/kage-sumi/scene.ts (glyph strokes, ninja poses, route, palette)
// from template.ts. Run: node gen.mjs <build folder>
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = join(process.argv[2], 'hooks', 'scenes', 'kage-sumi', 'scene.ts')

// ---------------------------------------------------------------- font
// em units: x 0..0.6 across the cell, y 0..1 down, baseline 0.8.
// A row is a stroke x0,y0,x1,y1; or a ring: -rx, cx, cy, ry.
const GLYPHS = [
  [' ', 1, []],
  ['~', 1, [[0.04, 0.55, 0.19, 0.46], [0.19, 0.46, 0.41, 0.56], [0.41, 0.56, 0.56, 0.47]]],
  ['=', 1, [[0.03, 0.43, 0.57, 0.43], [0.03, 0.61, 0.57, 0.61]]],
  ['.', 1.7, [[0.3, 0.76, 0.3, 0.76]]],
  ['|', 1, [[0.3, 0.08, 0.3, 0.98]]],
  ['-', 1, [[0.08, 0.52, 0.52, 0.52]]],
  ['o', 1, [[-0.19, 0.3, 0.6, 0.19]]],
  ['#', 1, [[0.23, 0.2, 0.17, 0.84], [0.44, 0.2, 0.38, 0.84], [0.06, 0.42, 0.56, 0.42], [0.04, 0.63, 0.54, 0.63]]],
  ['/', 1, [[0.53, 0.1, 0.07, 0.94]]],
  ['\\', 1, [[0.07, 0.1, 0.53, 0.94]]],
  ['_', 1, [[0.0, 0.95, 0.6, 0.95]]],
  ['+', 1, [[0.3, 0.32, 0.3, 0.76], [0.08, 0.54, 0.52, 0.54]]],
  ["'", 1.1, [[0.3, 0.1, 0.3, 0.34]]],
  ['x', 1, [[0.1, 0.38, 0.5, 0.8], [0.5, 0.38, 0.1, 0.8]]],
  ['*', 1, [[0.3, 0.14, 0.3, 0.5], [0.13, 0.23, 0.47, 0.41], [0.47, 0.23, 0.13, 0.41]]],
  [',', 1.2, [[0.34, 0.75, 0.25, 0.95]]],
  ['`', 1.1, [[0.22, 0.1, 0.36, 0.27]]],
  ['@', 1, [[-0.25, 0.3, 0.56, 0.3], [-0.09, 0.31, 0.58, 0.12], [0.41, 0.46, 0.41, 0.72]]],
  ['O', 1, [[-0.23, 0.3, 0.5, 0.36]]],
  ['%', 1, [[0.52, 0.16, 0.08, 0.86], [-0.08, 0.16, 0.28, 0.1], [-0.08, 0.44, 0.72, 0.1]]],
  ['&', 1, [[-0.11, 0.26, 0.31, 0.13], [-0.14, 0.25, 0.67, 0.15], [0.2, 0.43, 0.54, 0.88], [0.4, 0.62, 0.56, 0.52]]],
  ['°', 1, [[-0.1, 0.3, 0.24, 0.1]]],
  [':', 1.6, [[0.3, 0.42, 0.3, 0.42], [0.3, 0.76, 0.3, 0.76]]],
  ['·', 1.7, [[0.3, 0.53, 0.3, 0.53]]],
  ['^', 1, [[0.07, 0.46, 0.3, 0.13], [0.3, 0.13, 0.53, 0.46]]],
]
const G = Object.fromEntries(GLYPHS.map(([c], i) => [c, i]))
const meta = []
const segs = []
for (const [, w, ss] of GLYPHS) {
  meta.push([segs.length, ss.length, w, 0])
  segs.push(...ss)
}
segs.push([0, 0, 0, 0]) // keeps the last glyph's spare reads inside the table

// ---------------------------------------------------------------- poses
// The ninja families of forest.ts, row for row.
const UP = ['idle', 'throwW', 'throw', 'draw', 'slash']
const FAMS = [
  { h: 5, rows: [
    ['H', 0, '~~==.==.', UP], ['n', 1, '    |-o|', UP],
    ['n', 2, '   /|##|\\ ', ['idle']], ['n', 2, '  _/|##|/', ['throwW', 'draw']],
    ['n', 2, '   /|##|---', ['throw']], ['n', 2, '   /|##|=+', ['slash']],
    ['B', 2, '          =======-', ['slash']], ['W', 3, '    |==|', UP], ['n', 4, '   _/  \\_', UP],
  ] },
  { h: 4, rows: [
    ['H', 0, '~~==.==.', ['crouch']], ['n', 1, '  _/|-o|\\_', ['crouch']],
    ['n', 2, ' / /\\==/\\ \\ ', ['crouch']], ['n', 3, "'_/      \\_'", ['crouch']],
  ] },
  { h: 5, rows: [
    ['H', 0, '~~~~==.==.', ['leap']], ['n', 1, '  \\_  |-o|', ['leap']], ['n', 2, '    \\_/##/', ['leap']],
    ['n', 3, '     /==/', ['leap']], ['n', 4, '  __/  \\__', ['leap']],
  ] },
  { h: 5, rows: [
    ['H', 0, '~~ ~~==.==.', ['fall']], ['n', 1, ' \\_    |-o|   _/', ['fall']], ['n', 2, '    \\__|##|__/', ['fall']],
    ['n', 3, '       /==\\ ', ['fall']], ['n', 4, '      /    \\ ', ['fall']],
  ] },
  { h: 4, rows: [
    ['H', 0, '~~.==.', ['tuck']], ['n', 1, ' /|-o|\\ ', ['tuck']], ['n', 2, '|  \\/  |', ['tuck']], ['n', 3, ' \\.__./', ['tuck']],
  ] },
  { h: 5, rows: [
    ['H', 0, '~~~~~~==.==.', ['runA', 'runB']], ['n', 1, '        |-o|', ['runA', 'runB']],
    ['n', 2, '     __/##/\\_', ['runA', 'runB']], ['n', 3, '      /==/', ['runA', 'runB']],
    ['n', 4, '   _/   \\_', ['runA']], ['n', 4, '     /\\ ', ['runB']],
  ] },
]
const POSES = ['idle', 'crouch', 'leap', 'fall', 'tuck', 'runA', 'runB', 'throwW', 'throw', 'draw', 'slash']
const ROLE = { n: 0, H: 1, W: 2, B: 3 }
const COLS = 20
const poseRows = []
const anchors = []
for (const p of POSES) {
  const f = FAMS.find(f => f.rows.some(r => r[3].includes(p)))
  const bottom = f.rows.find(r => r[1] === f.h - 1 && r[3].includes(p))[2].replace(/\s+$/, '')
  anchors.push((bottom.search(/\S/) + bottom.length - 1) / 2)
  const grid = Array.from({ length: 5 }, () => Array(COLS).fill(0))
  for (const [role, r, s, poses] of f.rows) {
    if (!poses.includes(p)) continue
    ;[...s].forEach((ch, c) => {
      if (ch === ' ') return
      const g = G[ch]
      if (g === undefined || g > 15) throw new Error(`pose glyph ${ch}`)
      if (c >= COLS) throw new Error('pose too wide')
      grid[r + (5 - f.h)][c] = g | (ROLE[role] << 4)
    })
  }
  for (const row of grid) {
    const words = []
    for (let w = 0; w < 4; w++) {
      let v = 0
      for (let k = 0; k < 5; k++) v += row[w * 5 + k] * 2 ** (6 * k)
      words.push(v | 0)
    }
    poseRows.push(words)
  }
}
const P = Object.fromEntries(POSES.map((p, i) => [p, i]))

// ---------------------------------------------------------------- route
// Perches read from the still (forest.ts PERCHES): x0..x1 on y.
const PER = {
  pineTop: [232.8, 339.8, 251.6], pineL: [154.8, 254, 387.6], pineR: [373.2, 488, 336.6],
  tip: [645, 645, 188.6], mapleTop: [1057.4, 1086.4, 261.6], cherryTop: [1283.8, 1398.6, 250.6],
  cherryLow: [1424.2, 1468.8, 403.6],
}
const K = { idle: 0, run: 1, hop: 2, throw: 3, slash: 4, vanish: 5, climb: 6, kick: 7 }
const seg = []
const dust = []
const smoke = []
const slashes = []
const shur = []
let t = 0
let x = 645
let y = 188.6
let face = 1
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const r2 = v => Math.round(v * 10) / 10
const r3 = v => Math.round(v * 100) / 100
const push = (kind, x1, y1, a, f, apex = 0, fa = 0, before = face) =>
  seg.push({ t: r2(t), kind, x0: r2(x), y0: r2(y), x1: r2(x1), y1: r2(y1), a: r2(a), face: f, apex: r2(apex), fa, before })
const idle = (d, f = face) => {
  face = f
  push(K.idle, x, y, 0, f)
  t += d
}
const run = tx => {
  const d = Math.max(0.3, Math.abs(tx - x) / 170)
  face = Math.sign(tx - x) || face
  push(K.run, tx, y, d, face)
  t += d
  x = tx
  idle(0.25)
}
const arcOf = (ax, ay, bx, by) => {
  const dist = Math.hypot(bx - ax, by - ay)
  const apex = clamp(Math.min(ay, by) - 46 - dist * 0.2, 150, Math.min(ay, by) - 30)
  const ka = Math.sqrt(ay - apex)
  const kb = Math.sqrt(by - apex)
  return { dist, apex, fa: ka / (ka + kb) }
}
const hop = (bx, by, style, kick = false) => {
  const crouch = kick ? 0 : 0.3
  const ay = kick ? y : y + 3
  const { dist, apex, fa } = arcOf(x, ay, bx, by)
  const fl = clamp(0.55 + dist / 900, 0.65, 1.45) + (kick ? 0.15 : 0)
  face = Math.sign(bx - x) || face
  push(kick ? K.kick : K.hop, bx, by, fl, face, apex, r3(fa), style)
  dust.push([r2(t + crouch + fl), r2(bx), r2(by)])
  t += crouch + fl + 0.6
  x = bx
  y = by
}
const throwAt = (tx, ty, f) => {
  face = f
  const hx = x + f * 26
  const hy = y - 38
  const fl = Math.max(0.35, Math.hypot(tx - hx, ty - hy) / 620)
  push(K.throw, tx, ty, fl, f)
  shur.push([r2(t + 0.38), r2(fl), r2(hx), r2(hy), r2(tx - f * 4), r2(ty), f])
  t += 0.85 + fl
}
const slash = f => {
  face = f
  push(K.slash, x, y, 0, f)
  slashes.push([r2(t + 0.38), r2(x), r2(y), f])
  t += 1.5
}
const vanish = (bx, by, f) => {
  const before = face
  push(K.vanish, bx, by, 0, f, 0, 0, before)
  smoke.push([r2(t + 0.3), r2(x), r2(y)], [r2(t + 1), r2(bx), r2(by)])
  face = f
  t += 1.45
  x = bx
  y = by
}
const climb = topY => {
  const d = (y - topY) / 250
  face = 1
  push(K.climb, x, topY, d, 1)
  t += d
  y = topY
}

// ---- the loop: left side, then the right side, then home to the cedar tip
idle(3.2, 1)
hop(474, PER.pineR[2], 1)
idle(1, -1)
run(392)
idle(0.5, 1)
throwAt(641, 400, 1)
idle(1.4, 1)
hop(240, PER.pineL[2], 0)
idle(1, -1)
slash(-1)
idle(0.9, -1)
run(283)
climb(296)
hop(252, PER.pineTop[2], 1, true)
idle(1.2, -1)
run(326)
idle(0.9, 1)
vanish(1300, PER.cherryTop[2], -1)
idle(1.4, -1)
run(1388)
idle(0.5, 1)
throwAt(1061, 440, -1)
idle(1.3, -1)
hop(1440, PER.cherryLow[2], 1)
idle(1, 1)
slash(-1)
idle(1, -1)
hop(1078, PER.mapleTop[2], 1)
idle(1.2, -1)
idle(1.1, 1)
idle(0.8, -1)
vanish(645, 188.6, 1)
idle(2.4, 1)
const LOOP = Math.ceil(t)
if (seg.length > 63) throw new Error('route too long: ' + seg.length)

const pad = (rows, n, fill) => {
  while (rows.length < n) rows.push(fill)
  return rows
}
// Past its last row a table reads its last row again, so a table needs no padding: the route ends on a row
// at LOOP that no time reaches, and the event tables hold their events alone.
const SA = [...seg.map(s => [s.t, s.kind, s.x0, s.y0]), [LOOP, 0, 645, 188.6]]
const SB = [...seg.map(s => [s.x1, s.y1, s.a, s.face]), [645, 188.6, 0, 1]]
const SC = [...seg.map(s => [s.apex, s.fa, s.before]), [0, 0, 1]]
const DUST = dust.map(d => [d[0], d[1], d[2]])
const SMOKE = smoke.map(d => [d[0], d[1], d[2]])
const SLASH = slashes.map(d => [d[0], d[1], d[2], d[3]])
const SHURA = shur.map(d => [d[0], d[1], d[2], d[3]])
const SHURB = shur.map(d => [d[4], d[5], d[6]])
for (const [name, rows, n] of [['DUST', dust, 8], ['SMOKE', smoke, 6], ['SLASH', slashes, 4], ['SHUR', shur, 4]])
  if (rows.length > n) throw new Error(name + ' overflow')

// ---------------------------------------------------------------- palette
// forest.ts LIGHT / DARK, the roles the shader draws in.
const ROLES = [
  ['n', '#1c1a17', '#efeae0'], ['nh', '#d0522f', '#ff6a3d'], ['nw', '#8a6a45', '#cbb38a'], ['nb', '#4f7598', '#d6edff'],
  ['ko', '#ece6da', '#0b1022'], ['sm', '#7d778a', '#9a96ac'], ['sl', '#2f78b8', '#cfe8ff'], ['sp', '#d08a10', '#ffd36a'],
  ['lf', '#c8502e', '#e8673a'], ['pt', '#df8fab', '#f0a6c2'], ['mo1', '#d9532f', '#f7efd8'], ['ff', '#c98a2e', '#e7f78a'],
  ['mi', '#ffffff', '#93a6c8'], ['lg', '#f0a640', '#ffd27a'],
]
const rgb = h => [1, 3, 5].map(i => Math.round((parseInt(h.slice(i, i + 2), 16) / 255) * 100) / 100)
const PAL = Array.from({ length: 32 }, (_, i) => (i < 16 ? (ROLES[i] ? rgb(ROLES[i][1]) : [0, 0, 0]) : ROLES[i - 16] ? rgb(ROLES[i - 16][2]) : [0, 0, 0]))

// ---------------------------------------------------------------- emit
const fmt = rows => rows.map(r => (Array.isArray(r) ? `[${r.join(', ')}]` : String(r)))
const block = (rows, per = 4) => {
  const f = fmt(rows)
  const lines = []
  for (let i = 0; i < f.length; i += per) lines.push('  ' + f.slice(i, i + per).join(', ') + ',')
  return lines.join('\n')
}
const data = `// ---- data, written by gen.mjs from forest.ts's numbers (do not edit by hand)
// The route loops every LOOP seconds.
const LOOP = ${LOOP}
// Glyph strokes in em (x 0 to 0.6 across a cell, y 0 to 1 down, baseline at 0.8). A row is a stroke
// x0, y0, x1, y1, or a ring written as -rx, cx, cy, ry. GLYPH rows: first stroke, strokes, weight.
// Glyphs: ${GLYPHS.map(([c], i) => `${i} ${c === ' ' ? 'blank' : c}`).join(', ')}
const GLYPH = table([
${block(meta)}
])
const STROKE = table([
${block(segs)}
])
// Ninja poses (${POSES.join(', ')}): 5 rows each, 20 cells a row, 5 cells of 6 bits in
// each word: the glyph in the low 4 bits, the color role (body, headband, belt, blade) above it.
const POSE = table([
${block(poseRows, 1)}
], 'int')
// The cell column under the feet, per pose.
const ANCHOR = table([${anchors.join(', ')}])
// Route segments: start, kind (0 idle, 1 run, 2 hop, 3 throw, 4 slash, 5 vanish, 6 climb, 7 kick), x0, y0
const SA = table([
${block(SA, 2)}
])
// x1, y1, duration (run, climb) or flight (hop, kick, shuriken), face
const SB = table([
${block(SB, 2)}
])
// apex y and the share of the flight spent rising (hop, kick); flip style (hop, kick) or the face before (vanish)
const SC = table([
${block(SC, 2)}
])
// Effect events: time, x, y (and the slash's face). SMOKE_N counts the puffs.
const SMOKE_N = ${smoke.length}
const DUST = table([
${block(DUST, 3)}
])
const SMOKE = table([
${block(SMOKE, 4)}
])
const SLASH = table([
${block(SLASH, 4)}
])
// Shuriken: release time, flight, hand x, hand y; then where it sticks and which way it flew
const SHUR_A = table([
${block(SHURA, 4)}
])
const SHUR_B = table([
${block(SHURB, 4)}
])
// Colors: n, nh, nw, nb, ko, sm, sl, sp, lf, pt, mo1, ff, mi, lg; light rows from 0, dark rows from 16
const PAL = table([
${block(PAL, 4)}
])
// ---- end of data`

const tpl = readFileSync(join(here, 'template.ts'), 'utf8')
if (!tpl.includes('// @@DATA@@')) throw new Error('no marker')
writeFileSync(out, tpl.replace('// @@DATA@@', data))
console.log('wrote', out, 'LOOP', LOOP, 'segments', seg.length, 'dust', dust.length, 'smoke', smoke.length, 'shur', shur.length)
console.log('glyph index', JSON.stringify(G))
