// fireplace.ts - "Fireplace": a log cabin in winter, as one CSS-animated SVG.
// Dependency-free, deterministic: fireplaceSvg() returns the same string on
// every call.
//
// Composition (1600x900): a stone hearth in the middle, behind the chat column.
// Window and armchair on the left; bookshelf, snowshoes, stacked wood, a table
// with a mug and a sleeping cat on the right. A string of bulbs along the beams.
//  - day: honey wood and low sun. Night: the fire lights the room, and the
//    window is left out of the dark layer, so the moonlit snow stays bright.
//  - wood grain, snow, stone specks, plaid and embers are text characters. The
//    furniture and the flames are drawn.
//  - motion: flames, candles, falling snow, steam, the clock, the cat's breath.
//    Every 13 s the front log settles and throws a burst of sparks.
//
// Host rules met here: no brackets in the markup, so toClasses() turns every
// transform attribute into a class. A palette name is also a class name, so no
// animated class may share one: it would move everything painted in that color.
//
// Speed: only transform and opacity move. The snow sits behind the wall, which
// has a real hole for the window, so it needs no clip. Its rotate(.001deg)
// keeps slowly sliding text from being redrawn on every frame.
// @ts-nocheck

const W = 1600, H = 900
type P = [number, number]
function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}
const f1 = (v: number) => { const s = String(Math.round(v * 10) / 10); return s === '-0' ? '0' : s }

const LIGHT = {
  s1: '#7cc4ee', s2: '#fdeed2', m1: '#b9d3e8', m2: '#dfeaf3', m3: '#ffffff', pn: '#3f7a63', ps: '#f4fbff', or: '#fffbe6', oh: '#fff0b0', sn: '#ffffff',
  w1: '#f0c68d', w2: '#dca566', w3: '#a96d38', wt: '#c98645', gr: '#8f5426', gl: '#ffe3b5', kn: '#a5662f',
  f1: '#c48449', f2: '#b5743c', f3: '#d29459', fl: '#7c4a24', bm: '#8a5029', bh: '#b87a45', bd: '#5b3018',
  t1: '#c3b5a8', t2: '#ab9c92', t3: '#d3c7ba', t4: '#988b86', t5: '#b7a08c', tm: '#77675f', tl: '#efe6da', bx: '#3a211c', bk: '#5c352a',
  c1: '#2f8077', c2: '#23645f', c3: '#4a9f93', c4: '#17484a', pr: '#c8402f', pd: '#8f2720', py: '#f7dfb0', cu: '#f2a93b',
  k1: '#e58a3c', k2: '#b95f22', k3: '#fff1dc', r1: '#b8443a', r2: '#e9cfa2', r3: '#2f6f70', r4: '#d98c3c',
  ir: '#33292a', ih: '#6d5b58', cp: '#d0733c', ch: '#ffc99a', wx: '#fff4dc', gn: '#4e8a4c', gk: '#2f6238',
  bu: '#ffd36b', gw: '#ff9a3c', go: '.42', sh: '#fff3c4', so: '.62', vg: '#5a2c14', vo: '.22', vl: '#f3d3a4', em: '#ff7b24', mo: '#fff6d6', st: '#ffffff', ink: '#4a2516', cd: '#5b3018',
}
const DARK = {
  s1: '#0a1440', s2: '#4b62a8', m1: '#26357a', m2: '#4a64ad', m3: '#8ea9e0', pn: '#132250', ps: '#7f9bdc', or: '#fff6dc', oh: '#9db4ff', sn: '#eaf1ff',
  w1: '#7a4226', w2: '#55291d', w3: '#241018', wt: '#3c1b1a', gr: '#2a1016', gl: '#a3592c', kn: '#2c1216',
  f1: '#4a241b', f2: '#3e1d19', f3: '#5a2d1e', fl: '#1e0c12', bm: '#38191a', bh: '#6b3621', bd: '#16080f',
  t1: '#5c4648', t2: '#4b3a42', t3: '#6d5250', t4: '#3f3039', t5: '#644a40', tm: '#1d1118', tl: '#a07258', bx: '#14060a', bk: '#54201a',
  c1: '#1d5458', c2: '#143c45', c3: '#2f7c78', c4: '#0a232d', pr: '#a8322b', pd: '#64191f', py: '#e2b377', cu: '#d98a2c',
  k1: '#e0812f', k2: '#9c471b', k3: '#ffe3bd', r1: '#8f2f2c', r2: '#c99a64', r3: '#1d4b55', r4: '#b5652a',
  ir: '#100a10', ih: '#7a4a35', cp: '#b2562a', ch: '#ffb271', wx: '#f6d6a4', gn: '#3d6b45', gk: '#1c3c30',
  bu: '#ffdc82', gw: '#ff7a22', go: '.8', sh: '#8fb0ff', so: '.2', vg: '#0b0410', vo: '.72', vl: '#1c0c12', em: '#ff8a2c', mo: '#ffb45c', st: '#ffffff', ink: '#12060c', cd: '#0c040a',
}

let css: string[] = []
const add = (s: string) => css.push(s)
const rect = (c: string, x: number, y: number, w: number, h: number, r = 0) => `<rect class="${c}" x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}"${r ? ` rx="${r}"` : ''}/>`
const path = (c: string, d: string) => `<path class="${c}" d="${d}"/>`
const circ = (c: string, x: number, y: number, r: number) => `<circle class="${c}" cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}"/>`
const ell = (c: string, x: number, y: number, a: number, b: number) => `<ellipse class="${c}" cx="${f1(x)}" cy="${f1(y)}" rx="${f1(a)}" ry="${f1(b)}"/>`
const text = (c: string, x: number, y: number, s: string) => `<text class="${c}" x="${f1(x)}" y="${f1(y)}">${s}</text>`

// Plain fills and outlines, one class per palette color.
function paints() {
  for (const k of Object.keys(LIGHT)) if (!['go', 'so', 'vo'].includes(k)) add(`.${k}{fill:var(--${k})}`)
  for (const k of ['ir', 'ih', 'tl', 'gl', 'kn', 'fl', 'bh', 'bd', 'c3', 'c4', 'pr', 'pd', 'py', 'k2', 'ink', 'ch', 'gk', 'gn', 'm3', 'cd', 'tm', 'st']) add(`.l-${k}{fill:none;stroke:var(--${k});stroke-width:2px;stroke-linecap:round;stroke-linejoin:round}`)
  add('.n1{stroke-width:1.2px}.n3{stroke-width:3.4px}.n5{stroke-width:5px}.n8{stroke-width:9px}.o3{opacity:.3}.o5{opacity:.5}.o7{opacity:.72}')
}

// ---------------------------------------------------------------- outside
const HX = 150, HY = 158, HW = 260, HH = 288
function pine(x: number, y: number, h: number): string {
  // boughs droop in five tiers, each with snow on it
  let g = '', s = ''
  for (let i = 0; i < 5; i++) {
    const t = y - h + (h * 0.8 * i) / 5, w = h * (0.1 + 0.055 * i), b = t + h * 0.3
    g += `M${f1(x)} ${f1(t)}Q${f1(x + w * 0.3)} ${f1(b - h * 0.08)} ${f1(x + w)} ${f1(b)}Q${f1(x + w * 0.5)} ${f1(b - 2)} ${f1(x)} ${f1(b + 2)}Q${f1(x - w * 0.5)} ${f1(b - 2)} ${f1(x - w)} ${f1(b)}Q${f1(x - w * 0.3)} ${f1(b - h * 0.08)} ${f1(x)} ${f1(t)}Z`
    s += `M${f1(x)} ${f1(t)}Q${f1(x + w * 0.3)} ${f1(b - h * 0.08)} ${f1(x + w * 0.9)} ${f1(b - 1)}Q${f1(x + w * 0.3)} ${f1(b - h * 0.05)} ${f1(x + 1)} ${f1(t + h * 0.1)}Q${f1(x - w * 0.2)} ${f1(b - h * 0.09)} ${f1(x - w * 0.6)} ${f1(b - h * 0.04)}Q${f1(x - w * 0.2)} ${f1(b - h * 0.12)} ${f1(x)} ${f1(t)}Z`
  }
  return path('pn', g) + path('ps', s)
}
function outside(): string {
  let s = rect('sky', HX, HY, HW, HH) + circ('halo', 350, 214, 74) + circ('or', 350, 214, 19)
  s += path('m1', `M150 330L186 276L206 296L246 238L282 290L304 268L346 316L374 292L410 326V446H150Z`)
  s += path('m3 o7', `M246 238L262 262L250 258L242 270L232 258ZM186 276L194 285L184 290L178 288ZM304 268L316 282L306 284L296 276Z`)
  s += path('m2', 'M150 346Q210 312 280 340T410 330V446H150Z')
  s += pine(178, 378, 74) + pine(205, 372, 50) + pine(386, 376, 82) + pine(362, 368, 48)
  // a neighbour's hut, far off
  s += path('pn', 'M270 352h34v-15h-34Z') + path('m3', 'M264 340L287 322L310 340L304 341L287 329L270 341Z') + rect('bu', 282, 341, 7, 7)
  s += path('m3', 'M150 384Q230 352 300 378T410 372V446H150Z') + pine(242, 432, 92) + pine(330, 440, 66)
  // snow: three depths, each a tile that repeats every 288 px
  add('.sf{animation:sn 22s linear infinite;will-change:transform}.s1 text{fill-opacity:.95}.s0{animation-duration:34s}.s0 text{fill-opacity:.55}.s2{animation-duration:15s}@keyframes sn{from{transform:translate(0,-288px) rotate(.001deg)}to{transform:translate(0,0) rotate(.001deg)}}')
  for (let L = 0; L < 3; L++) {
    let g = ''
    for (let r = 0; r < 18; r++) {
      let line = ''
      for (let c = 0; c < 35; c++) { const v = hash(c, r, 40 + L); line += v < 0.05 ? (L === 2 ? '*' : L === 1 ? '+' : '.') : ' ' }
      if (line.trim()) for (const k of [0, 288]) g += text('sn', HX + 4, HY + 12 + r * 16 + k, line.trimEnd())
    }
    s += `<g class="sf s${L}">${g}</g>`
  }
  return s
}

// ---------------------------------------------------------------- wall
const LOGH = 48, TOP = 14, ROWS = 14
function wall(): string {
  let s = '', grain = ''
  for (let r = 0; r < ROWS; r++) {
    const y = TOP + r * LOGH, holed = y >= HY - 2 && y < HY + HH - 2
    const parts: P[] = holed ? [[0, HX], [HX + HW, W - HX - HW]] : [[0, W]]
    for (const [x, w] of parts) s += rect('lg', x, y, w, LOGH)
    if (r % 3 === 1) for (const [x, w] of parts) s += rect('wt o3', x, y, w, LOGH)
    // grain: long broken strokes that follow the log
    for (let k = 0; k < 3; k++) {
      let line = ''
      for (let c = 0; c < 221; c++) {
        const px = c * 7.224, q = Math.floor((c + r * 5) / 9)
        const on = hash(q, r * 3 + k, 7) < 0.42 && hash(c, r * 3 + k, 8) < 0.86
        line += (holed && px > HX - 34 && px < HX + HW + 26) || (px > 618 && px < 982) || !on ? ' ' : '-~-=_~'[Math.floor(hash(q, k, r) * 6)]
      }
      grain += text(k === 0 ? 'gl o5' : 'gr o5', 0, y + 15 + k * 12, line.trimEnd())
    }
  }
  for (const [x, r] of [[56, 1], [506, 4], [92, 9], [700, 8], [1020, 6], [940, 11], [560, 11], [1062, 2], [1560, 3], [1548, 8], [470, 9]] as P[]) {
    const y = TOP + r * LOGH + 25
    s += ell('kn o5', x, y, 15, 9) + ell('l-gl n1 o5', x, y, 19, 12) + ell('ink o5', x, y, 6, 4)
  }
  return s + grain
}
function windowFrame(): string {
  let s = ''
  // frost in the corners, snow on the sill outside
  s += path('m3 o7', 'M150 446V404Q160 428 196 432Q250 424 288 434Q340 426 372 434Q402 428 410 410V446Z')
  s += path('l-bd n8', `M280 158V446M150 254H410M150 350H410`) + path('l-bh n3', `M278 158V446M150 252H410M150 348H410`)
  s += `<path class="bm" fill-rule="evenodd" d="M130 138H430V466H130ZM152 160V444H408V160Z"/>` + path('l-bh', 'M132 140H428M154 444H408M132 140V464') + path('l-bd', 'M152 444V160H408M430 140V466')
  s += rect('bm', 112, 462, 336, 18, 3) + rect('bh', 112, 462, 336, 5, 2)
  // curtains, red plaid
  const L = 'M106 126H196Q194 250 150 322Q146 396 160 470H100Q112 300 106 126Z', R = 'M454 126H364Q366 250 410 322Q414 396 400 470H460Q448 300 454 126Z'
  s += path('pr', L + R)
  s += path('l-pd n3 o7', 'M126 126Q128 300 118 470M150 126Q148 270 134 330Q130 400 138 470M174 126Q170 250 142 322M434 126Q432 300 442 470M410 126Q412 270 426 330Q430 400 422 470M386 126Q390 250 418 322')
  s += path('l-py n1 o7', 'M106 170H190M107 214H180M108 258H168M108 302H156M106 366H150M104 410H152M102 450H156M454 170H370M453 214H380M452 258H392M452 302H404M454 366H410M456 410H408M458 450H404')
  s += path('cu', 'M108 318Q130 334 152 316L153 328Q130 346 108 330ZM452 318Q430 334 408 316L407 328Q430 346 452 330Z')
  s += path('l-ir n5', 'M84 122H476') + circ('ir', 82, 122, 8) + circ('ir', 478, 122, 8)
  // on the sill: a plant, a candle
  s += path('gk', 'M206 440Q188 410 172 414Q190 420 200 442ZM210 440Q206 398 186 386Q200 412 206 440ZM212 440Q222 396 244 392Q226 412 216 440ZM214 442Q236 414 254 420Q232 424 218 444Z') + path('gn', 'M208 440Q200 402 206 380Q218 404 212 440ZM204 440Q186 424 170 430Q188 432 202 444ZM216 440Q234 428 250 436Q232 434 216 446Z')
  s += path('cp', 'M190 438H230L224 464H196Z') + rect('ch', 188, 436, 44, 6, 2)
  return s + candle(352, 462, 30, 0)
}
let candles = 0
function candle(x: number, y: number, h: number, i: number, w = 13): string {
  candles++
  add(`.q${i}{animation-delay:-${f1(i * 0.37)}s}`)
  return ell('cp', x, y - 1, w * 1.1, 4) + rect('wx', x - w / 2, y - h, w, h - 2, 2) + rect('cu o3', x + w / 6, y - h, w / 3, h - 2) + path('l-ink n1', `M${x} ${y - h}v-5`) +
    circ('cg', x, y - h - 10, 34) + `<g transform="translate(${x} ${y - h - 3})"><g class="cf q${i}"><path class="cw"/><path class="cx"/></g></g>`
}

// ---------------------------------------------------------------- roof, lights
function roof(): string {
  let s = rect('bm', 0, 0, W, 30) + rect('bd', 0, 26, W, 8) + path('l-bh', 'M0 3H1600')
  for (const x of [40, 330, 640, 960, 1270, 1560]) s += path('bm', `M${x - 24} 0H${x + 24}V44L${x + 16} 52H${x - 16}L${x - 24} 44Z`) + path('l-bh', `M${x - 23} 1V43L${x - 15} 51`) + path('l-bd', `M${x + 23} 1V43L${x + 15} 51H${x - 14}`) + ell('l-bh n1 o7', x, 24, 9, 7)
  return s
}
function lights(): string {
  // a string of bulbs from beam to beam, in four groups that fade in turn
  const X = [-40, 330, 640, 960, 1270, 1640]
  let wire = '', g = ['', '', '', ''], k = 0
  for (let i = 0; i < X.length - 1; i++) {
    const a = X[i], b = X[i + 1], sag = 46
    wire += `M${a} 50Q${(a + b) / 2} ${50 + sag * 2} ${b} 50`
    const n = 9
    for (let j = 1; j < n; j++) {
      const t = j / n, x = a + (b - a) * t, y = 50 + 4 * sag * t * (1 - t)
      g[k++ % 4] += circ('bh2', x, y + 9, 13) + circ('bb', x, y + 9, 4.4)
    }
  }
  add('.bh2{fill:var(--bu);opacity:.22}.bb{fill:var(--bu)}.bs{animation:tw 5s ease-in-out infinite alternate}@keyframes tw{from{opacity:.5}to{opacity:1}}')
  return path('l-ir', wire) + g.map((v, i) => { add(`.bs${i}{animation-delay:-${f1(i * 2.3)}s}`); return `<g class="bs bs${i}">${v}</g>` }).join('')
}
function hanging(): string {
  // copper pans and a bundle of herbs off the beams
  let s = ''
  const pan = (x: number, y: number, r: number) => path('l-ir n3', `M${x} 34V${y - r - 26}`) + path('l-cp', '') + rect('ih', x - 3, y - r - 28, 6, 32, 3) + circ('cp', x, y, r) + circ('l-ch n1 o7', x, y, r - 5) + path('l-ch n3 o7', `M${f1(x - r * 0.6)} ${f1(y - r * 0.2)}Q${f1(x - r * 0.5)} ${f1(y - r * 0.6)} ${x - 1} ${f1(y - r * 0.68)}`)
  s += pan(1004, 178, 28) + pan(1062, 158, 20)
  let stem = '', leaf = '', lf2 = ''
  for (const [ex, ey] of [[506, 176], [521, 194], [537, 200], [553, 192], [567, 174]]) {
    stem += `M536 96Q${f1((536 + ex) / 2)} 130 ${ex} ${ey}`
    for (let k = 2; k < 8; k++) for (const m of [-1, 1]) {
      const t = k / 7.4, x = 536 + (ex - 536) * t * (0.55 + 0.45 * t), y = 96 + (ey - 96) * t
      const d = `M${f1(x)} ${f1(y)}q${m * 9} -1 ${m * 10} 9q${m * -8} 0 ${m * -10} -9Z`
      if ((k + ex) % 2) leaf += d; else lf2 += d
    }
  }
  s += path('l-ir', 'M536 34V92') + path('l-gk n1', stem) + path('gk', leaf) + path('gn', lf2) + rect('pr', 529, 98, 14, 8, 2) + path('l-gk', 'M531 98L528 86M536 98V84M541 98L545 86')
  return s.replace(/<path class="l-cp" d=""\/>/g, '')
}
function shelf(): string {
  // the quiet middle: books and jars
  let s = rect('bd o5', 566, 352, 412, 10) + rect('bm', 556, 338, 432, 15, 2) + rect('bh', 556, 338, 432, 4, 2) + path('bm', 'M596 353H614L598 380H596ZM948 353H930L946 380H948Z')
  let x = 572, i = 0
  const C = ['pr', 'c1', 'cu', 'r3', 'pd', 'gk', 'r4', 'c2', 'py']
  while (x < 962) {
    if (x > 700 && x < 720) { // a framed view
      s += rect('bd', 716, 258, 104, 80, 2) + rect('bh', 720, 262, 96, 72, 2) + rect('m2', 728, 270, 80, 56) + circ('or', 788, 284, 6) + path('m1', 'M728 318L752 286L768 304L782 292L808 318V326H728Z') + path('pn', 'M728 326V314Q760 306 808 318V326Z')
      x = 832; continue
    }
    if (x > 880 && x < 896) { // two jars
      for (const [jx, c] of [[896, 'cu'], [928, 'pr']] as any) s += rect('tl o3', jx - 13, 300, 26, 38, 5) + rect(c + ' o7', jx - 11, 312, 22, 25, 4) + rect('bm', jx - 11, 294, 22, 8, 2)
      break
    }
    const w = 11 + hash(i, 1, 60) * 10, h = 44 + hash(i, 2, 60) * 26, c = C[Math.floor(hash(i, 3, 60) * C.length)]
    s += rect(c, x, 338 - h, w, h, 1.5) + path('l-py n1 o5', `M${f1(x + 3)} ${f1(338 - h + 9)}h${f1(w - 6)}M${f1(x + 3)} ${f1(338 - h + 13)}h${f1(w - 6)}`)
    x += w + 1.5; i++
  }
  return s
}

// ---------------------------------------------------------------- floor
const FY = 686
function floor(): string {
  let s = rect('f1', 0, FY, W, H - FY), seams = ''
  const vx = 860, vy = 250, at = (b: number, y: number) => vx + ((b - vx) * (y - vy)) / (H - vy)
  const st = 118
  for (let i = -8; i < 20; i++) {
    const a = i * st, c = hash(i, 1, 70)
    if (c < 0.62) s += path(c < 0.3 ? 'f2' : 'f3', `M${f1(at(a, FY))} ${FY}L${f1(at(a + st, FY))} ${FY}L${a + st} ${H}L${a} ${H}Z`)
    seams += `M${f1(at(a, FY))} ${FY}L${a} ${H}`
    for (const k of [0, 1]) { const y = FY + 18 + hash(i, 5 + k, 70) * 180; seams += `M${f1(at(a, y))} ${f1(y)}L${f1(at(a + st, y))} ${f1(y)}` }
  }
  s += path('l-fl', seams)
  for (let r = 0; r < 12; r++) {
    let line = ''
    for (let c = 0; c < 221; c++) line += hash(Math.floor(c / 6), r, 71) < 0.16 ? '-~_-'[Math.floor(hash(c, r, 72) * 4)] : ' '
    s += text('fl o5', 0, FY + 26 + r * 17, line.trimEnd())
  }
  return s + rect('bm', 0, FY - 14, W, 16) + rect('bh', 0, FY - 14, W, 3) + rect('ink o3', 0, FY + 2, W, 9)
}
function cushion(): string {
  let s = ell('ink o3', 1336, 842, 138, 17) + path('pd', 'M1208 822Q1204 846 1250 852Q1336 862 1422 852Q1468 846 1464 822Z') + ell('r1', 1336, 820, 129, 24) + ell('l-py n1 o7', 1336, 820, 119, 20) + ell('pd', 1336, 822, 104, 16)
  return s
}
function rug(): string {
  // braided oval: rings of dashes that lean the other way each time
  const cx = 800, cy = 836
  let s = ell('ink o3', cx, cy + 6, 352, 60)
  const C = ['r1', 'r2', 'r3', 'r2', 'r4', 'r1', 'r2', 'r3', 'r1']
  C.forEach((c, i) => {
    const a = 346 - i * 38, b = 56 - i * 6.1
    s += ell(c, cx, cy, a, b)
    add(`.rb${i}{fill:none;stroke:var(--ink);stroke-opacity:.34;stroke-width:${f1(5.2)}px;stroke-dasharray:2.4 ${7 + (i % 2)}}`)
    s += ell(`rb${i}`, cx, cy, a - 11, b - 2.6)
  })
  return s
}

// ---------------------------------------------------------------- hearth
const FX = 1310
function stones(x0: number, x1: number, y0: number, y1: number, seed: number, skip?: (x: number, y: number, w: number, h: number) => boolean): string {
  let s = '', hi = '', y = y0, r = 0
  while (y < y1 - 6) {
    const h = Math.min(y1 - y, 27 + hash(r, 1, seed) * 13)
    let x = x0, c = 0
    while (x < x1 - 4) {
      let w = 38 + hash(c, r, seed + 1) * 44
      if (x1 - x - w < 28) w = x1 - x
      if (!(skip && skip(x, y, w, h))) {
        const j = (k: number) => (hash(c * 9 + k, r, seed + 2) - 0.5) * 5, g = 2.2, a = x + g, b = x + w - g, t = y + g, d = y + h - g, q = 8
        s += path(`t${1 + Math.floor(hash(c, r, seed + 3) * 5)}`, `M${f1(a + q)} ${f1(t + j(1))}L${f1(b - q)} ${f1(t + j(2) * 0.5)}Q${f1(b)} ${f1(t)} ${f1(b + j(3) * 0.4)} ${f1(t + q)}L${f1(b)} ${f1(d - q)}Q${f1(b)} ${f1(d)} ${f1(b - q)} ${f1(d + j(4) * 0.4)}L${f1(a + q)} ${f1(d)}Q${f1(a)} ${f1(d)} ${f1(a)} ${f1(d - q)}L${f1(a + j(5) * 0.4)} ${f1(t + q)}Q${f1(a)} ${f1(t)} ${f1(a + q)} ${f1(t + j(1))}Z`)
        hi += `M${f1(a + q)} ${f1(t + 3 + j(1))}L${f1(b - q - 3)} ${f1(t + 3)}`
      }
      x += w; c++
    }
    y += h; r++
  }
  // specks
  let sp = ''
  for (let yy = y0 + 16; yy < y1 - 4; yy += 13) {
    let line = ''
    for (let c = 0; c < Math.floor((x1 - x0) / 7.224); c++) { const px = x0 + c * 7.224; line += (skip && skip(px, yy - 8, 8, 8)) || hash(c, yy | 0, seed + 5) > 0.16 ? ' ' : '.:,%'[Math.floor(hash(c, yy | 0, seed + 6) * 4)] }
    if (line.trim()) sp += text('tm o5', x0, yy, line.trimEnd())
  }
  return s + path('l-tl n1 o5', hi) + sp
}
const OX0 = 1190, OX1 = 1430, OY = 500, OB = 716
const arch = (g: number) => `M${OX0 - g} ${OB}V${OY + 74}Q${OX0 - g} ${OY - g} ${FX} ${OY - g}Q${OX1 + g} ${OY - g} ${OX1 + g} ${OY + 74}V${OB}Z`
function archPt(t: number, g: number): P {
  // along the arch, 0 left foot of the curve, 1 right
  const side = t < 0.5, u = side ? t * 2 : (t - 0.5) * 2
  const a: P = side ? [OX0 - g, OY + 74] : [FX, OY - g], b: P = side ? [OX0 - g, OY - g] : [OX1 + g, OY - g], c: P = side ? [FX, OY - g] : [OX1 + g, OY + 74]
  return [0, 1].map((i) => (1 - u) * (1 - u) * a[i] + 2 * u * (1 - u) * b[i] + u * u * c[i]) as P
}
function hearth(): string {
  let s = rect('ink o3', 1152, 150, 330, 264) + rect('ink o3', 1090, 440, 446, 280)
  s += rect('tm', 1168, 150, 284, 270) + stones(1168, 1452, 150, 416, 80)
  s += rect('tm', 1104, 440, 412, 278)
  s += stones(1104, 1516, 444, 716, 90, (x, y, w, h) => x > OX0 - 12 && x + w < OX1 + 12 && y > OY + 8)
  s += path('tm', arch(33)) + path('bx', arch(0))
  // jambs and arch stones
  for (const side of [0, 1]) for (let k = 0; k < 4; k++) s += rect(`t${1 + ((k * 2 + side) % 5)}`, side ? OX1 + 2 : OX0 - 30, 577 + k * 35, 28, 32, 6)
  const n = 11
  for (let i = 0; i < n; i++) {
    const e = 0.006, a = archPt(i / n + e, 3), b = archPt((i + 1) / n - e, 3), c = archPt((i + 1) / n - e, i === 5 ? 38 : 31), d = archPt(i / n + e, i === 5 ? 38 : 31)
    s += path(`t${[3, 1, 5, 2, 1, 3, 5, 1, 2, 3, 1][i]}`, `M${a.map(f1).join(' ')}L${b.map(f1).join(' ')}L${c.map(f1).join(' ')}L${d.map(f1).join(' ')}Z`) + path('l-tl n1 o5', `M${d.map(f1).join(' ')}L${c.map(f1).join(' ')}`)
  }
  // brick back of the firebox
  let br = ''
  for (let r = 0; r < 8; r++) { const y = 546 + r * 21; br += `M${OX0 + 8} ${y}H${OX1 - 8}`; for (let x = OX0 + 26 + (r % 2) * 20; x < OX1 - 10; x += 40) br += `M${x} ${y}v21` }
  s += path('l-bk n1', br)
  // slab
  s += path('t2', 'M1066 716H1554L1576 744H1044Z') + rect('t4', 1044, 744, 532, 20, 3) + path('l-tl o5', 'M1068 718H1552M1046 746H1574') + path('l-tm n1', 'M1180 716L1168 744V764M1312 716V764M1440 716L1452 744V764') + rect('ink o3', 1050, 764, 524, 8)
  return s
}
function mantel(): string {
  let s = rect('ink o3', 1094, 446, 436, 14) + path('bm', 'M1116 444H1150L1142 482Q1126 484 1122 470ZM1504 444H1470L1478 482Q1494 484 1498 470Z') + rect('bm', 1078, 410, 464, 36, 4) + rect('bh', 1078, 410, 464, 7, 3) + path('l-bd', 'M1080 445H1540')
  s += text('bh o7', 1090, 431, '~--=~~- -~==--~  ~--~=~-  ~--==~~-  -~--=~  ~~--=-~').replace('~~--=-~', '~~--') + text('bd', 1096, 441, '--~  ~-=--~~  --=~-  ~~--=-- ~   ~--=~-- ~~-=  ~-')
  // clock
  s += path('bd', 'M1270 410V356Q1270 316 1310 316Q1350 316 1350 356V410Z') + path('bh', 'M1276 408V356Q1276 322 1310 322Q1344 322 1344 356V408Z') + circ('bd', FX, 354, 25) + circ('wx', FX, 354, 22) + path('l-ink', `M${FX} 354V339M${FX} 354L1320 360`)
  s += path('l-ink n1', `M${FX} 335v4M${FX} 369v4M1291 354h4M1325 354h4`) + path('bd', 'M1294 384H1326V404H1294Z')
  add('.pdl{animation:pdl 1.6s ease-in-out infinite alternate;transform-origin:0 0;will-change:transform}@keyframes pdl{from{transform:rotate(-14deg)}to{transform:rotate(14deg)}}')
  s += `<g transform="translate(${FX} 380)"><g class="pdl">${path('l-cu n1', 'M0 0V15')}${circ('cu', 0, 17, 4.5)}</g></g>`
  s += candle(1112, 410, 52, 1, 15) + candle(1138, 410, 34, 2, 15) + candle(1500, 410, 44, 3, 15)
  // books and a jug with dry twigs
  s += rect('c1', 1384, 396, 64, 14, 2) + rect('pr', 1390, 383, 54, 13, 2) + rect('cu', 1386, 371, 50, 12, 2) + path('l-py n1 o7', 'M1392 403h48M1398 389h38M1394 377h34')
  s += path('l-kn', 'M1204 366Q1196 320 1176 296M1204 366Q1206 312 1200 276M1204 366Q1214 322 1236 300M1196 330Q1184 326 1174 330M1207 316Q1218 300 1216 286M1202 306Q1192 298 1188 284')
  for (const [x, y] of [[1176, 296], [1200, 276], [1236, 300], [1174, 330], [1216, 286], [1188, 284], [1190, 312], [1224, 310], [1206, 298]] as P[]) s += circ('pr', x, y, 5) + circ('ch', x - 1.5, y - 1.5, 1.5)
  s += path('c1', 'M1190 366H1218Q1230 384 1222 410H1186Q1178 384 1190 366Z') + rect('c3', 1187, 362, 34, 6, 3) + path('l-c3 n3 o7', 'M1190 380Q1188 392 1191 402')
  return s
}
function snowshoes(): string {
  let s = ''
  for (const a of [-27, 27]) {
    let l = ''
    for (let y = -62; y < 60; y += 13) { const w = 21 * Math.sqrt(Math.max(0, 1 - ((y + 8) / 74) ** 2)); l += `M${f1(-w)} ${y}L${f1(w)} ${y + 13}M${f1(w)} ${y}L${f1(-w)} ${y + 13}` }
    s += `<g transform="translate(${1490 + a * 1.5} 500) rotate(${a})">${path('l-py n1', l) + path('l-ink n8 o3', 'M3 88Q-6 60 -20 30Q-34 -30 -20 -66Q0 -92 24 -66Q38 -30 24 30Q10 60 5 88Z') + path('l-kn n5', 'M0 84Q-6 60 -20 30Q-32 -30 -20 -66Q0 -92 20 -66Q32 -30 20 30Q6 60 0 84Z') + path('l-ink n3', 'M-24 -20H24M-24 6H24') + path('pr', 'M-12 -18H12V4H-12Z')}</g>`
  }
  return s + circ('ir', 1490, 568, 4)
}
function wood(): string {
  let s = ell('ink o3', 1252, 722, 100, 9)
  // wood stack
  let k = 0
  for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) {
    const x = 1178 + c * 31 + (r % 2) * 15, y = 704 - r * 27
    if ((r === 5 && c !== 1 && c !== 2) || (r === 4 && c === 4)) continue
    const q = 14.5 + hash(k++, 1, 95) * 1.5
    s += circ('bd', x, y, q) + circ('w1', x, y, q - 2.6) + circ('l-kn n1', x, y, q - 6) + circ('l-kn n1', x, y, q - 10) + path('l-kn n1', `M${x} ${y}l${f1((hash(k, 2, 95) - 0.5) * 20)} ${f1(-8 + hash(k, 3, 95) * 4)}`)
  }
  return s
}
function tools(): string {
  // mittens drying, poker and brush, stacked wood, kettle
  let s = path('l-pd', 'M1086 452Q1140 476 1186 456')
  for (const [x, y, a] of [[1108, 464, 6], [1158, 466, -5]]) s += `<g transform="translate(${x} ${y}) rotate(${a})">${path('pr', 'M-12 0H12V22Q22 20 24 30Q22 38 12 38V46Q10 62 -1 62Q-13 62 -13 44Z') + path('py', 'M-14 -2H14V9H-14Z') + path('l-py', 'M-9 24L-4 30L1 24L6 30L10 25')}</g>`
  s += path('l-ir n5', 'M1548 470V712') // iron stand
  s = s.replace(path('l-ir n5', 'M1548 470V712'), '')
  s += path('l-ir n3', 'M1070 590V744M1052 744H1088M1056 604H1084M1060 604V716M1080 604V700') + circ('cu', 1070, 588, 6) + path('ir', 'M1074 700H1086L1090 726H1070Z') + path('l-ir n3', 'M1060 716L1052 722')
  // kettle on the slab
  s += path('l-ir n3', 'M1474 684Q1494 652 1514 684') + path('cp', 'M1462 734Q1456 692 1494 688Q1532 692 1526 734Q1494 742 1462 734Z') + path('cp', 'M1466 712Q1450 706 1444 692L1452 690Q1458 700 1470 702Z') + rect('ch', 1478, 685, 32, 5, 2) + circ('ir', 1494, 682, 4.5) + path('l-ch n3 o7', 'M1474 724Q1470 704 1484 698') + path('l-ink n1 o5', 'M1464 728Q1494 736 1524 728')
  return s
}

// ---------------------------------------------------------------- fire
const FB = 694
function logsBack(): string {
  return path('l-ir n5', 'M1222 712V668Q1222 656 1214 652M1398 712V668Q1398 656 1406 652M1212 700H1408') + circ('cu', 1214, 650, 6) + circ('cu', 1406, 650, 6)
}
function log(x: number, y: number, w: number, a: number, seed: number): string {
  let bark = ''
  for (let i = 0; i < Math.floor(w / 7.224) - 1; i++) bark += '#=%-*~'[Math.floor(hash(i, seed, 97) * 6)]
  return `<g transform="translate(${x} ${y}) rotate(${a})">${rect('k2', -w / 2, -13, w, 26, 11) + rect('bx', -w / 2, -11, w, 24, 10) + rect('bk', -w / 2 + 3, -9, w - 8, 9, 5) + text('em o7', -w / 2 + 6, 5, bark) + ell('r4', w / 2 - 4, 0, 7, 12) + ell('r2', w / 2 - 4, 0, 5, 9.5) + ell('l-kn n1', w / 2 - 4, 0, 2.6, 5)}</g>`
}
function fire(): string {
  // a tongue is three nested flames, each with its own beat
  add('.ta,.tb,.tc,.td{transform-origin:0 0;will-change:transform}.ta,.tb,.tc,.td{d:path("M0 2C-24 0 -33 -28 -19 -52C-11 -66 -14 -80 3 -104C3 -84 25 -70 27 -42C29 -18 20 1 0 2Z")}.ta{fill:url(#f-a)}.tb{fill:url(#f-b)}.tc{fill:url(#f-c)}')
  add('#f-a>:nth-child(1){stop-color:#ff7a1f}#f-a>:nth-child(2){stop-color:#e0341a}#f-b>:nth-child(1){stop-color:#ffc44a}#f-b>:nth-child(2){stop-color:#ff7d1c}#f-c>:nth-child(1){stop-color:#fffbe0}#f-c>:nth-child(2){stop-color:#ffd04f}')
  add('@keyframes f1{0%{transform:scale(1,.86) skewX(-5deg)}35%{transform:scale(.92,1.1) skewX(5deg)}70%{transform:scale(1.06,.93) skewX(-2deg)}100%{transform:scale(.95,1.05) skewX(7deg)}}@keyframes f2{0%{transform:scale(.74,.62) skewX(6deg)}50%{transform:scale(.66,.8) skewX(-7deg)}100%{transform:scale(.76,.66) skewX(3deg)}}@keyframes f3{0%{transform:scale(.44,.36) skewX(-6deg)}50%{transform:scale(.4,.5) skewX(5deg)}100%{transform:scale(.46,.4) skewX(-3deg)}}')
  add('.ta{animation:f1 1.5s ease-in-out infinite alternate}.tb{animation:f2 1.1s ease-in-out infinite alternate}.tc{animation:f3 .9s ease-in-out infinite alternate}')
  const T: [number, number, number, number][] = [[1240, 682, 0.66, 0.78], [1384, 676, 0.66, 0.9], [1268, 684, 0.95, 1.18], [1352, 680, 0.92, 1.24], [1308, 684, 1.2, 1.5], [1286, 688, 0.62, 0.66], [1332, 688, 0.66, 0.78]]
  let s = ''
  T.forEach(([x, y, a, b], i) => {
    add(`.u${i}>*{animation-delay:-${f1(i * 0.47 + 0.2)}s;animation-duration:${f1(1.2 + hash(i, 1, 99) * 0.8)}s}`)
    s += `<g transform="translate(${x} ${y}) scale(${i % 2 ? -a : a},${b})"><g class="u${i}"><path class="ta"/><path class="tb"/><path class="tc"/></g></g>`
  })
  return s
}
function emberBed(): string {
  let s = path('bk', 'M1206 716Q1220 694 1262 700Q1310 690 1360 700Q1402 694 1414 716Z')
  add('.eb{fill:var(--em)}.e0{animation:tw 1.9s ease-in-out infinite alternate}.e1{animation:tw 2.7s ease-in-out -1s infinite alternate}')
  for (let L = 0; L < 2; L++) {
    let g = ''
    for (let r = 0; r < 2; r++) { let line = ''; for (let c = 0; c < 27; c++) line += hash(c, r, 100) < 0.5 === (L === 0) ? '*#o%'[Math.floor(hash(c, r, 101) * 4)] : ' '; g += text('eb', 1212, 705 + r * 9, line.trimEnd()) }
    s += `<g class="e${L}">${g}</g>`
  }
  return s
}
function sparks(): string {
  // a few always, and a burst every 13 s when the front log settles
  let s = ''
  add('.sp{fill:#ffc65c;opacity:0;will-change:transform}')
  for (let i = 0; i < 9; i++) {
    const dx = (hash(i, 1, 110) - 0.5) * 70, up = 120 + hash(i, 2, 110) * 60
    add(`@keyframes z${i}{0%{transform:translate(0,0);opacity:0}8%{opacity:1}55%{transform:translate(${f1(dx)}px,${f1(-up * 0.6)}px);opacity:.9}100%{transform:translate(${f1(dx * 0.3)}px,${f1(-up)}px);opacity:0}}.z${i}{animation:z${i} ${f1(2.4 + hash(i, 3, 110) * 2.6)}s ease-out -${f1(i * 0.9)}s infinite}`)
    s += circ(`sp z${i}`, 1240 + hash(i, 4, 110) * 140, 672, 1.4 + hash(i, 5, 110) * 1.2)
  }
  for (let i = 0; i < 18; i++) {
    const a = -Math.PI / 2 + (i / 17 - 0.5) * 2.1, r = 70 + hash(i, 6, 110) * 80, x = Math.cos(a) * r, y = Math.sin(a) * r
    add(`@keyframes b${i}{0%,46%{transform:translate(0,0);opacity:0}47%{opacity:1}52%{transform:translate(${f1(x * 0.8)}px,${f1(y * 0.85)}px);opacity:1}58%,100%{transform:translate(${f1(x)}px,${f1(y * 0.8 + 14)}px);opacity:0}}.b${i}{animation:b${i} 13s ease-out infinite}`)
    s += circ(`sp b${i}`, 1296 + hash(i, 7, 110) * 34, 680, 1.8 + hash(i, 8, 110) * 1.4)
  }
  add('.se{will-change:transform;animation:se 13s ease-in infinite}@keyframes se{0%,45%{transform:translate(0,0)}47%,92%{transform:translate(2px,7px) rotate(.3deg)}100%{transform:translate(0,0)}}')
  return s
}

// ---------------------------------------------------------------- chair, table, cat
function chair(): string {
  let s = ell('ink o3', 266, 836, 206, 20)
  s += path('bd', 'M140 806H160L154 842H144ZM372 806H392L388 842H378Z')
  s += path('c4', 'M138 780L128 566Q124 478 206 466Q266 456 326 466Q408 478 404 566L394 780Z') + path('c1', 'M146 776L137 568Q134 488 208 475Q266 466 324 475Q398 488 395 568L386 776Z') + path('c2', 'M176 700L168 576Q166 512 214 502Q266 494 318 502Q366 512 364 576L356 700Z')
  let tuft = '', b = ''
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4 - (r % 2); c++) { const x = 206 + c * 40 + (r % 2) * 20, y = 530 + r * 36; b += circ('c3', x, y, 3.6); tuft += `M${x} ${y}L${x + 20} ${y + 36}M${x} ${y}L${x - 20} ${y + 36}` }
  s += path('l-c4 n1 o7', tuft) + b + path('l-c3 o7', 'M144 566Q142 494 210 481Q266 472 322 481Q390 494 388 566')
  s += path('c4', 'M160 706Q266 690 372 706V800H160Z') + path('c1', 'M168 690Q266 672 364 690Q374 712 364 728Q266 738 168 728Q158 712 168 690Z') + path('l-c3 o7', 'M172 693Q266 677 360 693') + path('c2', 'M164 736Q266 746 368 736V806H164Z')
  // cushion
  s += path('cu', 'M196 620Q240 632 286 612Q280 654 294 692Q246 684 204 700Q206 660 196 620Z') + path('l-pr', 'M206 640Q246 650 284 632M206 660Q246 668 284 652M206 680Q248 684 288 672') + path('l-py n1', 'M206 650Q246 660 284 642M206 670Q246 676 286 662')
  // arms
  for (const m of [0, 1]) {
    const X = (x: number) => (m ? 532 - x : x)
    s += path('c4', `M${X(108)} 816V654Q${X(106)} 616 ${X(140)} 616Q${X(176)} 616 ${X(174)} 654V816Z`) + path('c1', `M${X(114)} 812V654Q${X(113)} 622 ${X(140)} 622Q${X(169)} 622 ${X(168)} 654V812Z`) + `<ellipse class="c2" cx="${X(141)}" cy="650" rx="19" ry="20"/><ellipse class="l-c3 o7" cx="${X(141)}" cy="650" rx="13" ry="14"/>`
  }
  // plaid throw over the right arm
  s += path('pr', 'M346 618Q392 602 432 620Q440 700 434 768H350Q344 690 346 618Z')
  const rows = ['##==##==##=', '||  ||  || ', '##==##==##=', '||  ||  || ']
  for (let r = 0; r < 12; r++) s += text(r % 2 ? 'pd' : 'py o7', 351, 634 + r * 11.4, rows[r % 4])
  let fr = ''
  for (let x = 352; x < 434; x += 6) fr += `M${x} 768l${f1((hash(x, 1, 120) - 0.5) * 4)} 13`
  return s + path('l-py', fr) + path('l-pd', 'M347 620Q392 604 431 621')
}
function table(): string {
  let s = ell('ink o3', 496, 826, 58, 9) + path('l-bm', '') + path('bd', 'M490 700H502V806H490Z') + path('bd', 'M462 824Q474 800 496 800Q518 800 530 824L520 824Q512 810 496 810Q480 810 472 824Z') + ell('bd', 496, 700, 56, 12) + ell('bh', 496, 696, 56, 12) + ell('w2', 496, 695, 49, 9)
  // open book, mug
  s += path('py', 'M500 692Q514 684 524 690Q534 684 546 690L540 698Q530 693 522 698Q512 693 502 699Z') + path('l-ink n1', 'M524 690L522 698')
  s += path('wx', 'M462 660H492V688Q477 696 462 688Z') + ell('bd', 477, 660, 15, 4) + path('l-st n3', 'M462 667Q450 668 452 676Q454 684 463 682') + path('l-pr', 'M462 672Q477 678 492 672') + path('l-pr', 'M462 677Q477 683 492 677')
  return s.replace('<path class="l-bm" d=""/>', '')
}
function steam(x: number, y: number, k: number): string {
  let s = ''
  add('.sm{fill:none;stroke:var(--st);stroke-width:3px;stroke-linecap:round;opacity:0;will-change:transform;d:path("M0 0Q-9 -10 0 -20T0 -40");animation:sm 5s ease-in-out infinite}@keyframes sm{0%{transform:translate(0,6px);opacity:0}35%{opacity:.4}100%{transform:translate(5px,-34px);opacity:0}}')
  for (let i = 0; i < 3; i++) { add(`.v${k + i}{animation-delay:-${f1(i * 1.7 + k * 0.4)}s}`); s += `<g transform="translate(${x + (i - 1) * 8} ${y})"><path class="sm v${k + i}"/></g>` }
  return s
}
function cat(): string {
  // asleep, curled, nose to the tail
  add('.br{animation:br 3.6s ease-in-out infinite alternate;transform-origin:0 34px;will-change:transform}@keyframes br{from{transform:scale(1,1)}to{transform:scale(1.012,1.045)}}.ea{will-change:transform;animation:ea 9s ease-in-out infinite;transform-origin:-52px 0}@keyframes ea{0%,88%,94%,100%{transform:rotate(0)}91%,97%{transform:rotate(-14deg)}}')
  let s = ell('ink o5', 0, 38, 96, 11)
  s += `<g class="br">${path('k1', 'M-74 32Q-84 -8 -40 -26Q8 -48 56 -22Q96 2 84 28Q76 42 20 40H-50Q-70 40 -74 32Z') + path('l-k2 n5', 'M-4 -35Q-10 -20 -6 -8M18 -36Q14 -20 20 -6M40 -30Q38 -14 46 -2M60 -19Q60 -6 68 4M74 -4Q74 6 80 12') + path('l-k3 n3 o5', 'M-34 -27Q8 -44 50 -23')}</g>`
  // haunch, tail, paw
  s += path('k1', 'M24 40Q14 8 46 2Q80 0 84 26Q82 40 60 41Z') + path('l-k2 n1', 'M24 38Q16 10 46 3') + path('l-k1 n8', 'M78 32Q40 50 -14 40') + path('l-k2 n8', 'M6 43Q-4 43 -14 40')
  // head
  s += `<g class="ea">${path('k2', 'M-52 -8L-44 -30L-30 -12Z') + path('ch', 'M-47 -11L-43 -23L-36 -13Z')}</g>` + path('k2', 'M-82 -4L-84 -26L-64 -14Z') + path('ch', 'M-79 -8L-80 -19L-70 -12Z')
  s += path('k1', 'M-90 14Q-92 -14 -60 -16Q-28 -14 -28 12Q-30 34 -60 34Q-88 34 -90 14Z') + path('k3', 'M-76 22Q-74 12 -62 13Q-50 12 -47 22Q-50 34 -62 34Q-74 34 -76 22Z') + path('l-k2 n3', 'M-60 -15V-5M-68 -14L-67 -6M-52 -14L-53 -6M-89 8L-80 9M-29 8L-38 9')
  s += path('l-ink', 'M-80 8Q-75 13 -70 8M-54 8Q-49 13 -44 8M-62 20Q-66 25 -70 22M-62 20Q-58 25 -54 22') + path('pr', 'M-65 16H-59L-62 20Z') + path('l-k3 n1 o7', 'M-74 20L-94 17M-74 23L-94 25M-50 20L-30 17M-50 23L-30 25') + path('k3', 'M-46 40Q-50 30 -34 30Q-20 30 -20 40Z')
  return `<g transform="translate(1334 784) scale(1.08)">${s}</g>`
}

// ---------------------------------------------------------------- light
function dust(): string {
  let s = ''
  for (let i = 0; i < 12; i++) {
    const right = i > 6, x = right ? 1080 + hash(i, 1, 130) * 420 : 230 + hash(i, 1, 130) * 360, y = 380 + hash(i, 2, 130) * 360
    add(`.d${i}{animation:du ${f1(9 + hash(i, 3, 130) * 7)}s ease-in-out -${i}s infinite alternate}`)
    s += circ(`mo d${i}`, x, y, 1.4 + hash(i, 4, 130))
  }
  add('.mo{fill:var(--mo)}@keyframes du{0%{transform:translate(0,0);opacity:.05}50%{opacity:.75}100%{transform:translate(38px,-52px);opacity:.1}}')
  return s
}
const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
// The app accepts no brackets in the markup, so every transform attribute becomes a class.
function toClasses(body: string): string {
  const ids = new Map<string, string>()
  return body.replace(/<(\w+)([^>]*?) transform="([^"]*)"([^>]*)>/g, (_m, tag, a, t, b) => {
    if (!ids.has(t)) {
      ids.set(t, 'p' + ids.size)
      add(`.${ids.get(t)}{transform:${t.replace(/translate\(([-\d.]+) ([-\d.]+)\)/, 'translate($1px,$2px)').replace(/rotate\(([-\d.]+)\)/, 'rotate($1deg)')}}`)
    }
    const at = a + b, c = ids.get(t)
    return `<${tag}${/ class="/.test(at) ? at.replace(/ class="([^"]*)"/, ` class="$1 ${c}"`) : ` class="${c}"${at}`}>`
  })
}
// The hearth is drawn around x 1310 and set in the middle, a quarter larger.
const MID = 'translate(-837.5 -191) scale(1.25)'
export function fireplaceSvg(): string {
  css = []; paints()
  add('.l-cu{fill:none;stroke:var(--cu)}.l-k1{fill:none;stroke:var(--k1);stroke-linecap:round}.l-k3{fill:none;stroke:var(--k3);stroke-linecap:round}')
  const stop = (o: number, a?: number) => `<stop offset="${o}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`
  const defs = `<defs><linearGradient id="s-ky" x2="0" y2="1">${stop(0) + stop(0.75)}</linearGradient><linearGradient id="l-og" x2="0" y2="1">${stop(0) + stop(0.22) + stop(0.6) + stop(0.93) + stop(1)}</linearGradient>` +
    ['f-a', 'f-b', 'f-c'].map((i) => `<linearGradient id="${i}" x2="0" y2="1" gradientTransform="ROT">${stop(0.1) + stop(0.95)}</linearGradient>`).join('').replace(/ x2="0" y2="1" gradientTransform="ROT"/g, ' x1="0" x2="0" y1="1" y2="0"') +
    `<radialGradient id="h-alo">${stop(0, 0.8) + stop(1, 0)}</radialGradient><radialGradient id="g-low">${stop(0, 0.75) + stop(0.35, 0.34) + stop(0.7, 0.1) + stop(1, 0)}</radialGradient>` +
    `<radialGradient id="d-ark" gradientUnits="userSpaceOnUse" cx="800" cy="640" r="1020">${stop(0.18, 0) + stop(0.5, 0.45) + stop(1, 1)}</radialGradient>` +
    `<linearGradient id="s-haft" x2=".5" y2="1">${stop(0, 0.62) + stop(0.5, 0.3) + stop(1, 0.04)}</linearGradient><linearGradient id="v-eil">${stop(0.25, 0) + stop(0.4, 0.2) + stop(0.6, 0.2) + stop(0.75, 0)}</linearGradient></defs>`
  add('#s-ky>:nth-child(1){stop-color:var(--s1)}#s-ky>:nth-child(2){stop-color:var(--s2)}.sky{fill:url(#s-ky)}#h-alo>*{stop-color:var(--oh)}.halo{fill:url(#h-alo)}')
  add('#l-og>*{stop-color:var(--w2)}#l-og>:nth-child(2){stop-color:var(--w1)}#l-og>:nth-child(4),#l-og>:nth-child(5){stop-color:var(--w3)}.lg{fill:url(#l-og)}')
  add('#g-low>*{stop-color:var(--gw)}.fg{fill:url(#g-low);opacity:var(--go)}.fk{animation:fk 2.3s ease-in-out infinite}@keyframes fk{0%,100%{opacity:.86}18%{opacity:1}34%{opacity:.8}52%{opacity:.96}71%{opacity:.84}86%{opacity:1}}')
  add('#d-ark>*{stop-color:var(--vg)}.dk{fill:url(#d-ark);opacity:var(--vo)}#s-haft>*{stop-color:var(--sh)}.sf2{fill:url(#s-haft);opacity:var(--so)}#v-eil>*{stop-color:var(--vl)}.ve{fill:url(#v-eil)}')
  add('.pa{fill:var(--sh);opacity:var(--so)}.rim{fill:none;stroke:var(--gw);stroke-width:2.4px;stroke-linecap:round;stroke-opacity:.6;opacity:var(--go)}.cg{fill:url(#g-low);opacity:.8}.cw{fill:#ff9a2e;d:path("M0 2Q-6 0 -5 -6Q-3 -11 0 -18Q4 -11 5 -6Q6 0 0 2Z")}.cx{fill:#fff0b8;d:path("M0 1Q-3 0 -2.6 -4Q-1 -7 0 -11Q2 -7 2.6 -4Q3 0 0 1Z")}.cf{will-change:transform;animation:cf 1.7s ease-in-out infinite alternate}@keyframes cf{0%{transform:scale(1,.92) skewX(-4deg)}50%{transform:scale(.95,1.08) skewX(3deg)}100%{transform:scale(1.04,.96) skewX(-2deg)}}')
  const body = outside() + wall() + `<g transform="translate(590 0)">${shelf()}</g>` + hanging() + floor() + path('sf2', 'M152 160H408L1010 900H400Z') + windowFrame() + snowshoes() + wood() + `<g transform="${MID}">${hearth() + tools() + mantel()}</g>` + roof() + rug() + `<g transform="translate(1004 0)">${table()}</g>` + cushion() + chair() +
    `<path class="dk" fill-rule="evenodd" d="M0 0H${W}V${H}H0ZM196 160Q194 250 152 319V444H408V319Q366 250 364 160Z"/>` + `<rect class="ve" y="52" width="${W}" height="${H - 52}"/>` + lights() +
    `<g class="fk">${path('rim', 'M403 606L405 566Q406 502 356 478M433 626Q440 700 434 762')}</g>` + `<g transform="${MID}">` + logsBack() + `<g class="fk">${ell('fg', FX, 640, 190, 150)}</g>` + log(1318, 668, 186, -7, 1) + fire() + emberBed() + `<g class="se">${log(1300, 692, 178, 6, 2)}</g>` + sparks() + steam(1446, 684, 3) + '</g>' +
    `<g class="fk">${ell('fg', 800, 670, 860, 560) + ell('fg', 800, 815, 560, 110)}</g>` + cat() + steam(1482, 652, 0) + dust()
  const b = toClasses(defs + body)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve"><style>svg{${vars(LIGHT)}}@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    `text{font:12px ui-monospace,Menlo,Consolas,monospace;white-space:pre}${css.join('')}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>${b}</svg>`
}
