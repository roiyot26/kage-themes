// forest-shader.ts - the motion over Kage's ASCII forest still (forest.ts, drawn with its CSS held still).
// The still is the whole picture: this file only moves it. Over it, a ninja of monospace glyphs runs, leaps,
// flips, climbs a trunk, throws a shuriken, slashes and vanishes in smoke from tree to tree on a fixed loop;
// cherry petals and maple leaves ride a gust that sways the canopies; fireflies wander the side margins;
// mist drifts in a low band, the lantern swings and glows, and now and then a star falls (night only).
// The still's own ninja stands on the cedar tip; the picture pass hides it by drawing the sky mirrored about the
// moon there (sky and halo are symmetric about the moon's x), and the drawn ninja starts the loop on that spot.
// Coordinates are the still's: 1600 by 900, y down, laid over the window as preserveAspectRatio
// "xMidYMin slice" lays it (one scale, centred across, pinned to the top).
// Flashing: every change here is slow (sway about 0.4 a second, glow and pulses 0.3 a second or slower,
// alphas fading smoothly) or small and moving (glyph sprites), so no spot swings more than 3 times a second.
import {
  PI, abs, buffer, clamp, cos, dot, exp, floor, int, length, max, min, mix, mod, picture,
  scene, shader, shapes, sin, size, smoothstep, step, table, time, unsigned, vec2, vec3, vec4,
} from 'claude-code/shader'
import type { Spot } from 'claude-code/shader'

// ---- data, written by gen.mjs from forest.ts's numbers (do not edit by hand)
// The route loops every LOOP seconds.
const LOOP = 41
// Glyph strokes in em (x 0 to 0.6 across a cell, y 0 to 1 down, baseline at 0.8). A row is a stroke
// x0, y0, x1, y1, or a ring written as -rx, cx, cy, ry. GLYPH rows: first stroke, strokes, weight.
// Glyphs: 0 blank, 1 ~, 2 =, 3 ., 4 |, 5 -, 6 o, 7 #, 8 /, 9 \, 10 _, 11 +, 12 ', 13 x, 14 *, 15 ,, 16 `, 17 @, 18 O, 19 %, 20 &, 21 °, 22 :, 23 ·, 24 ^
const GLYPH = table([
  [0, 0, 1, 0], [0, 3, 1, 0], [3, 2, 1, 0], [5, 1, 1.7, 0],
  [6, 1, 1, 0], [7, 1, 1, 0], [8, 1, 1, 0], [9, 4, 1, 0],
  [13, 1, 1, 0], [14, 1, 1, 0], [15, 1, 1, 0], [16, 2, 1, 0],
  [18, 1, 1.1, 0], [19, 2, 1, 0], [21, 3, 1, 0], [24, 1, 1.2, 0],
  [25, 1, 1.1, 0], [26, 3, 1, 0], [29, 1, 1, 0], [30, 3, 1, 0],
  [33, 4, 1, 0], [37, 1, 1, 0], [38, 2, 1.6, 0], [40, 1, 1.7, 0],
  [41, 2, 1, 0],
])
const STROKE = table([
  [0.04, 0.55, 0.19, 0.46], [0.19, 0.46, 0.41, 0.56], [0.41, 0.56, 0.56, 0.47], [0.03, 0.43, 0.57, 0.43],
  [0.03, 0.61, 0.57, 0.61], [0.3, 0.76, 0.3, 0.76], [0.3, 0.08, 0.3, 0.98], [0.08, 0.52, 0.52, 0.52],
  [-0.19, 0.3, 0.6, 0.19], [0.23, 0.2, 0.17, 0.84], [0.44, 0.2, 0.38, 0.84], [0.06, 0.42, 0.56, 0.42],
  [0.04, 0.63, 0.54, 0.63], [0.53, 0.1, 0.07, 0.94], [0.07, 0.1, 0.53, 0.94], [0, 0.95, 0.6, 0.95],
  [0.3, 0.32, 0.3, 0.76], [0.08, 0.54, 0.52, 0.54], [0.3, 0.1, 0.3, 0.34], [0.1, 0.38, 0.5, 0.8],
  [0.5, 0.38, 0.1, 0.8], [0.3, 0.14, 0.3, 0.5], [0.13, 0.23, 0.47, 0.41], [0.47, 0.23, 0.13, 0.41],
  [0.34, 0.75, 0.25, 0.95], [0.22, 0.1, 0.36, 0.27], [-0.25, 0.3, 0.56, 0.3], [-0.09, 0.31, 0.58, 0.12],
  [0.41, 0.46, 0.41, 0.72], [-0.23, 0.3, 0.5, 0.36], [0.52, 0.16, 0.08, 0.86], [-0.08, 0.16, 0.28, 0.1],
  [-0.08, 0.44, 0.72, 0.1], [-0.11, 0.26, 0.31, 0.13], [-0.14, 0.25, 0.67, 0.15], [0.2, 0.43, 0.54, 0.88],
  [0.4, 0.62, 0.56, 0.52], [-0.1, 0.3, 0.24, 0.1], [0.3, 0.42, 0.3, 0.42], [0.3, 0.76, 0.3, 0.76],
  [0.3, 0.53, 0.3, 0.53], [0.07, 0.46, 0.3, 0.13], [0.3, 0.13, 0.53, 0.46], [0, 0, 0, 0],
])
// Ninja poses (idle, crouch, leap, fall, tuck, runA, runB, throwW, throw, draw, slash): 5 rows each, 20 cells a row, 5 cells of 6 bits in
// each word: the glyph in the low 4 bits, the color role (body, headband, belt, blade) above it.
const POSE = table([
  [323560529, 78994, 0, 0],
  [67108864, 16773, 0, 0],
  [69206016, 2376135, 0, 0],
  [603979776, 149666, 0, 0],
  [136839168, 2658304, 0, 0],
  [0, 0, 0, 0],
  [323560529, 78994, 0, 0],
  [69246976, 170148229, 0, 0],
  [153092608, 2392194, 9, 0],
  [33420, 150994944, 778, 0],
  [306517073, 323560658, 0, 0],
  [2658304, 68702464, 0, 0],
  [150994944, 136081930, 0, 0],
  [0, 2105480, 0, 0],
  [136880128, 170430464, 0, 0],
  [289670225, 306787474, 19, 0],
  [41536, 101990400, 167772164, 8],
  [150994944, 119292554, 2138756, 0],
  [0, 34111488, 9, 0],
  [0, 512, 576, 0],
  [0, 0, 0, 0],
  [306787409, 19, 0, 0],
  [101990912, 580, 0, 0],
  [136577028, 16384, 0, 0],
  [170406464, 515, 0, 0],
  [289739857, 307045521, 1234, 0],
  [0, 84934656, 262, 0],
  [0, 119308938, 41544, 0],
  [0, 134750720, 0, 0],
  [136839168, 170131456, 0, 0],
  [289739857, 307045521, 1234, 0],
  [0, 84934656, 262, 0],
  [0, 119308938, 41544, 0],
  [0, 134750720, 0, 0],
  [0, 584, 0, 0],
  [323560529, 78994, 0, 0],
  [67108864, 16773, 0, 0],
  [69246976, 2113991, 0, 0],
  [603979776, 149666, 0, 0],
  [136839168, 2658304, 0, 0],
  [323560529, 78994, 0, 0],
  [67108864, 16773, 0, 0],
  [69206016, 85213639, 5, 0],
  [603979776, 149666, 0, 0],
  [136839168, 2658304, 0, 0],
  [323560529, 78994, 0, 0],
  [67108864, 16773, 0, 0],
  [69246976, 2113991, 0, 0],
  [603979776, 149666, 0, 0],
  [136839168, 2658304, 0, 0],
  [323560529, 78994, 0, 0],
  [67108864, 16773, 0, 0],
  [69206016, 185090503, 852176050, 220338],
  [603979776, 149666, 0, 0],
  [136839168, 2658304, 0, 0],
], 'int')
// The cell column under the feet, per pose.
const ANCHOR = table([5.5, 5.5, 5.5, 8.5, 3.5, 6, 5.5, 5.5, 5.5, 5.5, 5.5])
// Route segments: start, kind (0 idle, 1 run, 2 hop, 3 throw, 4 slash, 5 vanish, 6 climb, 7 kick), x0, y0
const SA = table([
  [0, 0, 645, 188.6], [3.2, 2, 645, 188.6],
  [4.9, 0, 474, 336.6], [5.9, 1, 474, 336.6],
  [6.4, 0, 392, 336.6], [6.6, 0, 392, 336.6],
  [7.1, 3, 392, 336.6], [8.4, 0, 392, 336.6],
  [9.8, 2, 392, 336.6], [11.4, 0, 240, 387.6],
  [12.4, 4, 240, 387.6], [13.9, 0, 240, 387.6],
  [14.8, 1, 240, 387.6], [15.1, 0, 283, 387.6],
  [15.4, 6, 283, 387.6], [15.7, 7, 283, 296],
  [17.1, 0, 252, 251.6], [18.3, 1, 252, 251.6],
  [18.8, 0, 326, 251.6], [19, 0, 326, 251.6],
  [19.9, 5, 326, 251.6], [21.4, 0, 1300, 250.6],
  [22.8, 1, 1300, 250.6], [23.3, 0, 1388, 250.6],
  [23.5, 0, 1388, 250.6], [24, 3, 1388, 250.6],
  [25.5, 0, 1388, 250.6], [26.8, 2, 1388, 250.6],
  [28.4, 0, 1440, 403.6], [29.4, 4, 1440, 403.6],
  [30.9, 0, 1440, 403.6], [31.9, 2, 1440, 403.6],
  [33.8, 0, 1078, 261.6], [35, 0, 1078, 261.6],
  [36.1, 0, 1078, 261.6], [36.9, 5, 1078, 261.6],
  [38.3, 0, 645, 188.6], [41, 0, 645, 188.6],
])
// x1, y1, duration (run, climb) or flight (hop, kick, shuriken), face
const SB = table([
  [645, 188.6, 0, 1], [474, 336.6, 0.8, -1],
  [474, 336.6, 0, -1], [392, 336.6, 0.5, -1],
  [392, 336.6, 0, -1], [392, 336.6, 0, 1],
  [641, 400, 0.4, 1], [392, 336.6, 0, 1],
  [240, 387.6, 0.7, -1], [240, 387.6, 0, -1],
  [240, 387.6, 0, -1], [240, 387.6, 0, -1],
  [283, 387.6, 0.3, 1], [283, 387.6, 0, 1],
  [283, 296, 0.4, 1], [252, 251.6, 0.8, -1],
  [252, 251.6, 0, -1], [326, 251.6, 0.4, 1],
  [326, 251.6, 0, 1], [326, 251.6, 0, 1],
  [1300, 250.6, 0, -1], [1300, 250.6, 0, -1],
  [1388, 250.6, 0.5, 1], [1388, 250.6, 0, 1],
  [1388, 250.6, 0, 1], [1061, 440, 0.6, -1],
  [1388, 250.6, 0, -1], [1440, 403.6, 0.7, 1],
  [1440, 403.6, 0, 1], [1440, 403.6, 0, -1],
  [1440, 403.6, 0, -1], [1078, 261.6, 1, -1],
  [1078, 261.6, 0, -1], [1078, 261.6, 0, 1],
  [1078, 261.6, 0, -1], [645, 188.6, 0, 1],
  [645, 188.6, 0, 1], [645, 188.6, 0, 1],
])
// apex y and the share of the flight spent rising (hop, kick); flip style (hop, kick) or the face before (vanish)
const SC = table([
  [0, 0, 1], [150, 0.32, 1],
  [0, 0, -1], [0, 0, -1],
  [0, 0, -1], [0, 0, 1],
  [0, 0, 1], [0, 0, 1],
  [261.7, 0.44, 0], [0, 0, -1],
  [0, 0, -1], [0, 0, -1],
  [0, 0, 1], [0, 0, 1],
  [0, 0, 1], [194.8, 0.57, 1],
  [0, 0, -1], [0, 0, 1],
  [0, 0, 1], [0, 0, 1],
  [0, 0, 1], [0, 0, -1],
  [0, 0, 1], [0, 0, 1],
  [0, 0, 1], [0, 0, -1],
  [0, 0, -1], [175.8, 0.37, 1],
  [0, 0, 1], [0, 0, -1],
  [0, 0, -1], [150, 0.6, 1],
  [0, 0, -1], [0, 0, 1],
  [0, 0, -1], [0, 0, -1],
  [0, 0, 1], [0, 0, 1],
])
// Effect events: time, x, y (and the slash's face). SMOKE_N counts the puffs.
const SMOKE_N = 4
const DUST = table([
  [4.3, 474, 336.6], [10.8, 240, 387.6], [16.5, 252, 251.6],
  [27.8, 1440, 403.6], [33.2, 1078, 261.6],
])
const SMOKE = table([
  [20.2, 326, 251.6], [20.9, 1300, 250.6], [37.2, 1078, 261.6], [37.9, 645, 188.6],
])
const SLASH = table([
  [12.8, 240, 387.6, -1], [29.8, 1440, 403.6, -1],
])
// Shuriken: release time, flight, hand x, hand y; then where it sticks and which way it flew
const SHUR_A = table([
  [7.5, 0.4, 418, 298.6], [24.4, 0.6, 1362, 212.6],
])
const SHUR_B = table([
  [637, 400, 1], [1065, 440, -1],
])
// Colors: n, nh, nw, nb, ko, sm, sl, sp, lf, pt, mo1, ff, mi, lg; light rows from 0, dark rows from 16
const PAL = table([
  [0.11, 0.1, 0.09], [0.82, 0.32, 0.18], [0.54, 0.42, 0.27], [0.31, 0.46, 0.6],
  [0.93, 0.9, 0.85], [0.49, 0.47, 0.54], [0.18, 0.47, 0.72], [0.82, 0.54, 0.06],
  [0.78, 0.31, 0.18], [0.87, 0.56, 0.67], [0.85, 0.33, 0.18], [0.79, 0.54, 0.18],
  [1, 1, 1], [0.94, 0.65, 0.25], [0, 0, 0], [0, 0, 0],
  [0.94, 0.92, 0.88], [1, 0.42, 0.24], [0.8, 0.7, 0.54], [0.84, 0.93, 1],
  [0.04, 0.06, 0.13], [0.6, 0.59, 0.67], [0.81, 0.91, 1], [1, 0.83, 0.42],
  [0.91, 0.4, 0.23], [0.94, 0.65, 0.76], [0.97, 0.94, 0.85], [0.91, 0.97, 0.54],
  [0.58, 0.65, 0.78], [1, 0.82, 0.48], [0, 0, 0], [0, 0, 0],
])
// ---- end of data

const W = 1600
const H = 900
const MOON_X = 812
const MOON_Y = 168
// The ninja's glyphs: 14 units a line, 8.4 a cell, as in the still.
const NFS = 14
const NCW = 8.4
// A stroke's half width, and the halo round the ninja's strokes (the still's 3.5 unit outline), in em.
const HW = 0.052
const HALO = 0.13
// The gust: one every GUST seconds, crossing the forest right to left in 2.6.
const GUST = 14

// ---------------------------------------------------------------- the still's frame
const zoom = () => max(size.x / W, size.y / H)
// A still point as a shape's vertex wants it, -1 to 1 across the window, y up.
const toClip = (sx: number, sy: number) =>
  vec2(((sx - W / 2) * zoom() * 2) / size.x, 1 - (sy * zoom() * 2) / size.y)

// ---------------------------------------------------------------- numbers
const stir = (a: number, b: number) => {
  let h = int(int(a) * 0x27d4eb2d + int(b) * 0x165667b1 + 0x3c6ef372)
  h = int(h ^ (h >>> 15))
  h = int(h * 0x2c1b3c6d)
  h = int(h ^ (h >>> 12))
  h = int(h * 0x297a2d39)
  return int(h ^ (h >>> 15))
}
const unit = (h: number) => unsigned(int(h >>> 8)) / 16777216
const rnd = (a: number, b: number) => unit(stir(a, b))
const vnoise = (x: number, y: number) => {
  const ix = floor(x)
  const iy = floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  return mix(mix(rnd(ix, iy), rnd(ix + 1, iy), ux), mix(rnd(ix, iy + 1), rnd(ix + 1, iy + 1), ux), uy)
}
// The gust at x: a push to the left, then a swing that dies away, about 0.4 swings a second.
const gustAt = (x: number) => {
  const tau = mod(time - ((W - x) / W) * 2.6, GUST)
  return -sin(tau * 2.5) * smoothstep(0, 0.5, tau) * (1 - smoothstep(1.4, 6.5, tau))
}

// ---------------------------------------------------------------- light or dark
// One texel: 1 when the still shows its night sky. Its top edge is sky in both modes; the darkest of three
// readings decides, so a star under one of them cannot turn the inks over.
const mode = buffer({ size: [1, 1], filter: 'nearest' }, () => {
  let lum = 1
  for (const x of [0.3, 0.5, 0.7]) {
    lum = min(lum, dot(scene.sample(vec2(x, 0.985)).rgb, vec3(0.3, 0.6, 0.1)))
  }
  return vec4(1 - step(0.45, lum), 0, 0, 1)
})
const darkness = () => mode.at(vec2(0, 0)).r
const ink = (c: number, dark: number) => vec3(mix(PAL.at(c), PAL.at(c + 16), dark))

// ---------------------------------------------------------------- glyphs
// How far q (em, in the cell) is from glyph g's nearest stroke, less its extra weight.
const glyphDist = (q: vec2, g: number) => {
  const m = GLYPH.at(g)
  let d = 9
  for (const k of [0, 1, 2, 3]) {
    const row = STROKE.at(m.x + k)
    const rx = max(abs(row.x), 0.01)
    const ry = max(abs(row.w), 0.01)
    const ring = abs(length(vec2((q.x - row.y) / rx, (q.y - row.z) / ry)) - 1) * min(rx, ry)
    const ab = vec2(row.z - row.x, row.w - row.y)
    const pa = vec2(q.x - row.x, q.y - row.y)
    const h = clamp(dot(pa, ab) / max(dot(ab, ab), 1e-6), 0, 1)
    const line = length(vec2(pa - ab * h))
    d = k < m.y ? min(d, row.x < 0 ? ring : line) : d
  }
  return d - HW * (m.z - 1)
}
// How much of this pixel a sprite's glyph inks: a.xy the place in the cell (em), a.z the glyph, b.y the
// glyph's size in points.
const glyphCover = (s: Spot, extra: number) =>
  clamp(((HW + extra - glyphDist(vec2(s.a.x, s.a.y), floor(s.a.z + 0.5))) * s.b.y) / s.px + 0.5, 0, 1)

// The two triangles of a quad: which corner each of the six vertices is.
const ENDS = [0, 1, 0, 1, 1, 0]
const SIDES = [0, 0, 1, 0, 1, 1]
// One glyph at (x, y) (its middle), fs units a line, turned by rot: a quad a little larger than its cell.
const sprite = (v: number, x: number, y: number, glyph: number, color: number, alpha: number, fs: number, rot: number) => {
  const lx = mix(-0.2, 0.8, ENDS[v]!)
  const ly = mix(-0.2, 1.2, SIDES[v]!)
  const ox = (lx - 0.3) * fs
  const oy = (ly - 0.55) * fs
  const c = cos(rot)
  const s = sin(rot)
  return {
    at: toClip(x + ox * c - oy * s, y + ox * s + oy * c),
    a: vec4(lx, ly, glyph, color),
    b: vec4(alpha, fs * zoom(), darkness(), 0),
    hide: alpha < 0.004 || glyph < 0.5,
  }
}
const spritePaint = (s: Spot) => {
  const cover = glyphCover(s, 0) * s.b.x
  return vec4(ink(floor(s.a.w + 0.5), s.b.z) * cover, cover)
}

// ---------------------------------------------------------------- the ninja's route
// Where the ninja is at time t of the loop, its pose (0 idle, 1 crouch, 2 leap, 3 fall, 4 tuck, 5 and 6 the run's
// two strides, 7 wind-up, 8 throw, 9 draw, 10 slash), the way it faces, its turn about a pivot and how much shows.
const ninja = (t: number) => {
  let i = 0
  for (const k of [32, 16, 8, 4, 2, 1]) {
    i = SA.at(i + k).x <= t ? i + k : i
  }
  const a = SA.at(i)
  const b = SB.at(i)
  const c = SC.at(i)
  const kind = floor(a.y + 0.5)
  const u = t - a.x
  let x = a.z
  let y = a.w
  let pose = 0
  let face = b.w
  let rot = 0
  let pivot = 0
  let alpha = 1
  if (kind == 1) {
    // run, then stand
    x = mix(a.z, b.x, clamp(u / b.z, 0, 1))
    pose = u < b.z ? 5 + mod(floor(u / 0.3), 2) : 0
  }
  if (kind == 2 || kind == 7) {
    // hop (crouch, flight, landing) or the kick off a trunk (flight, landing)
    const crouch = kind == 2 ? 0.3 : 0
    const tau = clamp((u - crouch) / b.z, 0, 1)
    const fa = max(c.y, 0.05)
    const ay = kind == 2 ? a.w + 3 : a.w
    const rise = (fa - tau) / fa
    const fall = (tau - fa) / max(1 - fa, 0.05)
    const flyY = tau < fa ? c.x + (ay - c.x) * rise * rise : c.x + (b.y - c.x) * fall * fall
    const landed = u - crouch - b.z
    const style = c.z
    const tucked = style != 0 && tau > 0.16 && tau < 0.8 ? 1 : 0
    x = u < crouch ? a.z : mix(a.z, b.x, tau)
    y = u < crouch ? a.w + 3 * (u / 0.3) : landed < 0 ? flyY : b.y + 4 * sin(PI * clamp(landed / 0.5, 0, 1))
    pose = u < crouch ? 1 : landed >= 0 ? (landed < 0.4 ? 1 : 0) : tucked > 0.5 ? 4 : tau < (style != 0 ? 0.16 : 0.55) ? 2 : 3
    rot = tucked * style * 2 * PI * ((tau - 0.16) / 0.64)
    pivot = tucked > 0.5 ? -28 : 0
    // off the trunk: the body swings back upright over the first moment of the flight
    rot = rot + (kind == 7 ? (-PI / 2) * (1 - clamp(u / 0.08, 0, 1)) : 0)
  }
  if (kind == 3) {
    pose = u < 0.3 ? 7 : u < 0.85 ? 8 : 0
  }
  if (kind == 4) {
    pose = u < 0.38 ? 9 : u < 1.13 ? 10 : u < 1.48 ? 9 : 0
  }
  if (kind == 5) {
    // smoke bomb: crouch, fade into the puff, appear at the far perch in a second puff
    const there = u >= 0.97 ? 1 : 0
    x = there > 0.5 ? b.x : a.z
    y = there > 0.5 ? b.y : a.w
    pose = u < 0.3 ? 1 : 0
    face = u < 0.95 ? c.z : b.w
    alpha = u < 1 ? 1 - clamp((u - 0.3) / 0.3, 0, 1) : clamp((u - 1) / 0.45, 0, 1)
  }
  if (kind == 6) {
    // up the bark, body out from the trunk
    y = mix(a.w, b.y, clamp(u / b.z, 0, 1))
    pose = 5 + mod(floor(u / 0.3), 2)
    rot = (-PI / 2) * clamp(u / 0.1, 0, 1)
  }
  return { x, y, pose, face, rot, pivot, alpha }
}

// One ninja cell n (5 rows of 20) at vertex v: its glyph quad, placed, turned, flipped to the way it faces.
const ninjaCell = (v: number, n: number) => {
  const st = ninja(mod(time, LOOP))
  const r = floor(n / 20)
  const col = n - r * 20
  const row = POSE.at(st.pose * 5 + r)
  const word = col < 5 ? row[0] : col < 10 ? row[1] : col < 15 ? row[2] : row[3]
  const code = int((word >>> int(6 * mod(col, 5))) & 63)
  const g = unsigned(int(code & 15))
  const role = unsigned(int(code >>> 4))
  const lx = mix(-0.2, 0.8, ENDS[v]!)
  const ly = mix(-0.2, 1.2, SIDES[v]!)
  const lxp = (col - ANCHOR.at(st.pose) - 0.5) * NCW + lx * NFS
  // the headband's tail flutters, a slow wave along it
  const lyp = (r - 5) * NFS + ly * NFS + (g == 1 ? 1.1 * sin(time * 5.5 + col * 1.3) : 0) - st.pivot
  const c = cos(st.rot)
  const s = sin(st.rot)
  const px0 = lxp * c - lyp * s
  const py0 = lxp * s + lyp * c + st.pivot
  return {
    at: toClip(st.x + px0 * st.face, st.y + py0),
    a: vec4(lx, ly, g, role),
    b: vec4(st.alpha, NFS * zoom(), darkness(), 0),
    hide: g < 0.5 || st.alpha < 0.01,
  }
}

// ---------------------------------------------------------------- the picture: the still, swayed
// A soft oval: 1 inside, 0 outside.
const oval = (s: vec2, cx: number, cy: number, rx: number, ry: number) =>
  1 - smoothstep(0.75, 1, length(vec2((s.x - cx) / rx, (s.y - cy) / ry)))

const view = picture(p => {
  const z = zoom()
  const dark = darkness()
  // the still's point under this pixel
  const s = vec2((p.point.x - size.x * 0.5) / z + W / 2, (size.y - p.point.y) / z)

  // The gust sways the near canopies, more toward their tops, and the overhanging twig most; never the moon.
  const crowns = max(
    max(oval(s, 300, 330, 235, 125), oval(s, 645, 285, 100, 115)),
    max(oval(s, 1060, 330, 175, 115), oval(s, 1345, 300, 175, 110)),
  )
  const top = smoothstep(560, 210, s.y)
  const twig = oval(s, 200, 14, 175, 45)
  const clearOfMoon = smoothstep(75, 105, length(vec2(s.x - MOON_X, s.y - MOON_Y)))
  const sway = gustAt(s.x) * (1.7 * crowns * top + 2.6 * twig) * clearOfMoon
  let src = vec2(s.x - sway, s.y)

  // The lantern swings about its hook, four degrees each way.
  const swing = 0.07 * sin((time * 2 * PI) / 11)
  const inLantern =
    smoothstep(1226, 1231, s.x) * (1 - smoothstep(1275, 1280, s.x)) * smoothstep(350, 354, s.y) * (1 - smoothstep(418, 423, s.y))
  const hx = s.x - 1250
  const hy = s.y - 356
  src = vec2(mix(src, vec2(1250 + hx * cos(swing) + hy * sin(swing), 356 - hx * sin(swing) + hy * cos(swing)), inLantern))

  // The still's own ninja, on the cedar tip, is covered by the sky mirrored about the moon (the tip itself kept).
  const onStillNinja = s.x > 588 && s.x < 677 && s.y > 112 && s.y < 193.5 && !(s.x > 640.5 && s.x < 650 && s.y > 177) ? 1 : 0
  src = vec2(onStillNinja > 0.5 ? vec2(2 * MOON_X - src.x, src.y) : src)

  let color = vec3(scene.sample(vec2((src.x - W / 2) * z / size.x + 0.5, 1 - (src.y * z) / size.y)).rgb)

  // Mist: a band of glyphs that stay in their cells while the mist itself drifts left through them,
  // so each glyph only fades in and out, slowly. Thinner over the middle, where the words sit.
  const band = abs(s.y - 612)
  if (band < 40) {
    const col = floor(s.x / 7.8)
    const line = floor(s.y / 14)
    const h = rnd(col, line + 77)
    const g = h < 0.35 ? 3 : h < 0.55 ? 23 : h < 0.7 ? 22 : h < 0.85 ? 1 : 0
    const drift = vnoise(col * 0.07 + time * 0.11, line * 0.6) * 0.75 + vnoise(col * 0.19 + time * 0.2, line * 0.9 + 5) * 0.25
    const env = 1 - (band / 40) * (band / 40)
    const middle = 0.3 + 0.7 * smoothstep(150, 450, abs(s.x - W / 2))
    const thick = clamp((drift * env * 1.7 - 0.5) * 2.2, 0, 1) * middle
    const q = vec2((s.x - col * 7.8) / 13, (s.y - line * 14) / 13)
    const cover = g > 0.5 ? clamp((HW * 0.9 - glyphDist(q, g)) * 13 * z / p.px + 0.5, 0, 1) : 0
    color = vec3(mix(color, ink(12, dark), cover * thick * mix(0.6, 0.45, dark)))
  }

  // The lantern's paper glows, breathing once every 3.2 seconds, and swings with it.
  const gx = 1252 - 1250
  const gy = 398 - 356
  const glowAt = vec2(1250 + gx * cos(swing) - gy * sin(swing), 356 + gx * sin(swing) + gy * cos(swing))
  const d = length(vec2(s - glowAt))
  const glow = exp(-(d * d) / 700) * (0.55 + 0.45 * sin((time * 2 * PI) / 3.2)) * mix(0.45, 0.7, dark)
  color = vec3(mix(color, max(color, ink(13, dark)), glow))
  return vec4(color, 1)
})

// ---------------------------------------------------------------- fireflies (dust motes by day)
const fireflies = shapes(
  { count: 6, instances: 10, cover: 0.04 },
  (v, n) => {
    const left = n < 5 ? 1 : 0
    const bx = left > 0.5 ? 120 + 380 * rnd(n, 1) : 1110 + 370 * rnd(n, 1)
    const by = 300 + 380 * rnd(n, 2)
    const ph = rnd(n, 3) * 40
    const x = bx + 55 * sin(time * (0.21 + 0.1 * rnd(n, 4)) + ph) + 22 * sin(time * 0.53 + ph * 1.7)
    const y = by + 38 * sin(time * (0.17 + 0.08 * rnd(n, 5)) + ph * 0.6) + 14 * sin(time * 0.61 + ph)
    const beat = (time * 2 * PI) / (3 + 2 * rnd(n, 6)) + ph
    const pulse = 0.15 + 0.85 * (0.5 + 0.5 * sin(beat)) * (0.5 + 0.5 * sin(beat))
    const dark = darkness()
    const R = 16
    const corner = vec2((ENDS[v]! * 2 - 1) * R, (SIDES[v]! * 2 - 1) * R)
    return { at: toClip(x + corner.x, y + corner.y), a: vec4(corner, pulse * mix(0.5, 1, dark), dark) }
  },
  s => {
    const r = length(vec2(s.a.x, s.a.y))
    const ipx = zoom() / s.px
    const core = clamp((1.7 - r) * ipx + 0.5, 0, 1)
    const halo = exp(-(r * r) / 30) * 0.55
    const cover = max(core, halo) * s.a.z * (1 - smoothstep(12, 16, r))
    return vec4(ink(11, s.a.w) * cover, cover)
  },
)

// ---------------------------------------------------------------- petals and leaves on the gust
// 8 cherry petals (right), 3 maple leaves (middle right), 4 leaves off the overhanging twig (top left). Most
// leave their tree when the gust reaches it; every third keeps a slower cycle of its own.
const PETAL_GLYPHS = [14, 21, 12, 16, 6]
const LEAF_GLYPHS = [14, 20, 12, 19]
const petals = shapes(
  { count: 6, instances: 15, cover: 0.03 },
  (v, n) => {
    const cherry = n < 8 ? 1 : 0
    const twig = n > 10.5 ? 1 : 0
    const x0 = cherry > 0.5 ? 1240 + 210 * rnd(n, 11) : twig > 0.5 ? 90 + 210 * rnd(n, 11) : 960 + 200 * rnd(n, 11)
    const y0 = cherry > 0.5 ? 230 + 130 * rnd(n, 12) : twig > 0.5 ? 12 + 26 * rnd(n, 12) : 270 + 130 * rnd(n, 12)
    const slow = mod(n, 3) == 2 ? 1 : 0
    const period = GUST * (1 + slow)
    const launch = slow > 0.5 ? rnd(n, 13) * period : ((W - x0) / W) * 2.6 + 1 + 2.5 * rnd(n, 13)
    const f = clamp(mod(time - launch, period) / (period * 0.7), 0, 1)
    const dx = twig > 0.5 ? -40 + 100 * rnd(n, 14) : -(120 + 160 * rnd(n, 14))
    const dy = 230 + 200 * rnd(n, 15)
    const ph = rnd(n, 16) * 6
    const push = 1 - (1 - f) * (1 - f)
    const x = x0 + dx * push + 12 * sin(f * 7 + ph)
    const y = y0 + dy * f + 6 * sin(f * 11 + ph)
    const alpha = smoothstep(0, 0.06, f) * (1 - smoothstep(0.7, 0.99, f)) * (1 - smoothstep(660, 740, y)) * 0.95
    const glyph = cherry > 0.5 ? PETAL_GLYPHS[mod(n, 5)]! : LEAF_GLYPHS[mod(n, 4)]!
    return sprite(v, x, y, glyph, cherry > 0.5 ? 9 : 8, alpha, 12, (rnd(n, 17) - 0.5) * 6 * PI * f)
  },
  spritePaint,
)

// ---------------------------------------------------------------- the ninja: halo, then glyphs
const ninjaHalo = shapes(
  { count: 6, instances: 100, cover: 0.04 },
  ninjaCell,
  s => {
    const cover = glyphCover(s, HALO) * s.b.x
    return vec4(ink(4, s.b.z) * cover, cover)
  },
)
const ninjaInk = shapes({ count: 6, instances: 100, cover: 0.04 }, ninjaCell, s => {
  const cover = glyphCover(s, 0) * s.b.x
  return vec4(ink(floor(s.a.w + 0.5), s.b.z) * cover, cover)
})

// ---------------------------------------------------------------- the ninja's effects and the falling star
// 0-9 landing dust and leaves, 10-17 smoke puffs, 18-32 the slash's arc, 33 the shuriken, 34-36 its sparks,
// 37-43 a falling star's trail.
const DUST_GLYPHS = [12, 15, 3, 16, 3, 15, 12]
const SMOKE_GLYPHS = [17, 18, 6, 19]
const SMOKE_AT = [-14, -50, 12, -46, -6, -30, 14, -24]
const ARC_GLYPHS = [3, 5, 1, 1, 5, 1, 2, 2, 2, 1, 1, 5, 5, 3, 0]
const SPARK_GLYPHS = [14, 12, 15]
const TRAIL_GLYPHS = [3, 0, 23, 5, 5, 2, 14]
const fx = shapes(
  { count: 6, instances: 44, cover: 0.05 },
  (v, n) => {
    const t = mod(time, LOOP)
    let x = 0
    let y = 0
    let glyph = 0
    let color = 5
    let alpha = 0
    let fs = 12
    let rot = 0
    if (n < 10) {
      // a landing kicks up dust, and three leaves
      let ev = vec4(-9, 0, 0, 0)
      for (const i of [0, 1, 2, 3, 4, 5, 6, 7]) {
        const e = vec4(DUST.at(i), 0)
        ev = vec4(e.x <= t ? e : ev)
      }
      const u = t - ev.x
      const e = 1 - (1 - clamp(u, 0, 1)) * (1 - clamp(u, 0, 1))
      const leaf = n > 6.5 ? 1 : 0
      x = leaf > 0.5 ? ev.y + (n - 8) * 14 * (0.4 + 1.3 * e) : ev.y + (n - 3) * 7.2 * (0.6 + 2.2 * e)
      y = leaf > 0.5 ? ev.z - 10 - 26 * sin(PI * 0.9 * clamp(u, 0, 1)) + 10 * u : ev.z - 4 - 12 * e
      glyph = leaf > 0.5 ? 14 : DUST_GLYPHS[min(n, 6)]!
      color = leaf > 0.5 ? 8 : 5
      alpha = u < 1 ? (1 - e) * clamp(u / 0.08, 0, 1) * 0.9 : 0
    } else if (n < 18) {
      // smoke: even glyphs puff at the latest event, odd ones finish the one before
      const k = n - 10
      let count = 0
      for (const i of [0, 1, 2, 3, 4, 5]) {
        count += i < SMOKE_N ? step(SMOKE.at(i).x, t) : 0
      }
      const which = count - 1 - mod(k, 2)
      const ev = SMOKE.at(max(which, 0))
      const u = t - ev.x
      const j = floor(k / 2)
      const grow = 0.4 + 1.8 * (1 - (1 - clamp(u, 0, 1)) * (1 - clamp(u, 0, 1)))
      x = ev.y + SMOKE_AT[j * 2]! * grow
      y = ev.z - 38 + (SMOKE_AT[j * 2 + 1]! + 38) * grow
      glyph = SMOKE_GLYPHS[j]!
      fs = 19 * grow
      alpha = which >= 0 && u >= 0 && u < 1 ? smoothstep(0, 0.1, u) * (1 - smoothstep(0.35, 1, u)) * 0.9 : 0
    } else if (n < 33) {
      // the slash: three chords of glyphs round the shoulder, each drawn a moment after the last, then fading
      const k = n - 18
      const chord = floor(k / 5)
      let ev = vec4(-9, 0, 0, 1)
      for (const i of [0, 1, 2, 3]) {
        const e = SLASH.at(i)
        ev = vec4(e.x <= t ? e : ev)
      }
      const u = t - ev.x
      const ang = ((-115 + 65 * (k + 0.5) / 5) * PI) / 180
      x = ev.y + ev.w * (12 + sin(ang) * 46)
      y = ev.z - 34 - cos(ang) * 46
      glyph = ARC_GLYPHS[k]!
      color = 6
      fs = 17
      rot = ang * ev.w
      const start = chord * 0.06
      alpha = u >= start && u < 1 ? 1 - smoothstep(start, start + 0.5 + chord * 0.1, u) : 0
    } else if (n < 37) {
      // the shuriken spins to its tree, sticks, glints and is gone
      let a = vec4(-99, 1, 0, 0)
      let b = vec4(0, 0, 1, 0)
      for (const i of [0, 1, 2, 3]) {
        const e = SHUR_A.at(i)
        b = vec4(e.x <= t ? vec4(SHUR_B.at(i), 0) : b)
        a = vec4(e.x <= t ? e : a)
      }
      const u = t - a.x
      const flying = u < a.y ? 1 : 0
      if (n < 33.5) {
        x = flying > 0.5 ? mix(a.z, b.x, clamp(u / a.y, 0, 1)) : b.x
        y = flying > 0.5 ? mix(a.w, b.y, clamp(u / a.y, 0, 1)) : b.y
        glyph = flying > 0.5 ? 11 : 13
        rot = flying > 0.5 ? u * 12 : 0
        fs = 17
        alpha = u >= 0 && u < a.y + 4 ? 1 - smoothstep(a.y + 3.4, a.y + 4, u) : 0
      } else {
        const j = n - 34
        const hit = clamp(u - a.y, 0, 1)
        const e = 1 - (1 - hit) * (1 - hit)
        x = b.x + (j - 1) * 10 * (0.4 + 2 * e) - 6 * e * b.z
        y = b.y + 18 * e
        glyph = SPARK_GLYPHS[j]!
        alpha = u >= a.y && u < a.y + 1 ? 1 - e : 0
      }
      color = n < 33.5 ? 3 : 7
    } else {
      // a falling star across the upper left sky every 23 seconds, by night
      const j = n - 37
      const cycle = floor((time + 8) / 23)
      const tau = time + 8 - cycle * 23
      const sx = 200 + 220 * rnd(cycle, 21)
      const sy = 30 + 50 * rnd(cycle, 22)
      const head = clamp(tau / 0.9, 0, 1)
      const dirX = 0.97
      const dirY = 0.243
      x = sx + 515 * dirX * head - (6 - j) * 7.8 * dirX
      y = sy + 515 * dirY * head - (6 - j) * 7.8 * dirY
      glyph = TRAIL_GLYPHS[j]!
      color = 10
      fs = 13
      rot = 0.245
      alpha = tau < 1 ? smoothstep(0, 0.08, tau) * (1 - smoothstep(0.65, 0.95, tau)) * ((j + 1) / 7) * darkness() : 0
    }
    return sprite(v, x, y, glyph, color, alpha, fs, rot)
  },
  spritePaint,
)

export default shader({ fps: 30, passes: [mode, view, fireflies, petals, ninjaHalo, ninjaInk, fx] })
