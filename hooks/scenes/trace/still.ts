// trace.ts - a circuit board drawn in box-drawing glyphs, as one CSS-animated
// SVG. Dependency-free, deterministic: traceSvg() returns the same string on
// every call.
//
// Layout: the board lives on a character grid (COLS x ROWS). Copper is drawn
// by arm weights per cell (n/e/s/w, 0 none, 1 light, 2 heavy) and the glyph
// is picked from a box-drawing table, so junctions come out right on their
// own. Parts, pads, ink and silkscreen sit on overlay grids of the same size.
//
// Markup budget (same host rules as forest.ts): every glyph row is one
// attribute-less <text>; its position and animation come from a
// `parent>:nth-child(i)` rule. Horizontal positions are in `ch` so every
// layer stays on the same grid whatever monospace font the host resolves.
// No bracket characters and no "/*" after </style>.
// @ts-nocheck

const W = 1600
const H = 900
const COLS = 200
const ROWS = 55
const FS = 14
const LH = 16.4
const BASE = 0.79 // baseline inside a row, as a fraction of LH

// ------------------------------------------------------------------ utils
const f1 = (v: number) => {
  const s = String(Math.round(v * 10) / 10)
  return s === '-0' ? '0' : s
}
const f2 = (v: number) => {
  const s = String(Math.round(v * 100) / 100)
  return s === '-0' ? '0' : s
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const rowY = (r: number) => r * LH + LH * BASE

// box-drawing glyph by arm weights, key = n e s w
const BOX: Record<string, string> = {'0001':'╴','0002':'╸','0010':'╷','0011':'┐','0012':'┑','0020':'╻','0021':'┒','0022':'┓','0100':'╶','0101':'─','0110':'┌','0111':'┬','0112':'┭','0120':'┎','0121':'┰','0122':'┱','0200':'╺','0202':'━','0210':'┍','0211':'┮','0212':'┯','0220':'┏','0221':'┲','0222':'┳','1000':'╵','1001':'┘','1002':'┙','1010':'│','1011':'┤','1012':'┥','1021':'┧','1022':'┪','1100':'└','1101':'┴','1102':'┵','1110':'├','1111':'┼','1112':'┽','1120':'┟','1121':'╁','1122':'╅','1200':'┕','1201':'┶','1202':'┷','1210':'┝','1211':'┾','1212':'┿','1220':'┢','1221':'╆','1222':'╈','2000':'╹','2001':'┚','2002':'┛','2011':'┦','2012':'┩','2020':'┃','2021':'┨','2022':'┫','2100':'┖','2101':'┸','2102':'┹','2110':'┞','2111':'╀','2112':'╃','2120':'┠','2121':'╂','2122':'╉','2200':'┗','2201':'┺','2202':'┻','2210':'┡','2211':'╄','2212':'╇','2220':'┣','2221':'╊','2222':'╋','0102':'━','0201':'━','1020':'┃','2010':'┃'}

// ------------------------------------------------------------------ grids
const NC = COLS * ROWS
const AN = new Uint8Array(NC)
const AE = new Uint8Array(NC)
const AS = new Uint8Array(NC)
const AW = new Uint8Array(NC)
const ix = (c: number, r: number) => r * COLS + c
const inb = (c: number, r: number) => c >= 0 && r >= 0 && c < COLS && r < ROWS

// overlay layers, drawn in this order above the copper
const LAYERS = ['pour', 'stitch', 'metal', 'under', 'body', 'smd', 'ink', 'silk'] as const
const L: Record<string, string[]> = {}
for (const k of LAYERS) L[k] = Array(NC).fill(' ')
const put = (k: string, c: number, r: number, ch: string) => {
  if (inb(c, r)) L[k][ix(c, r)] = ch
}
const text = (k: string, c: number, r: number, s: string) => [...s].forEach((ch, i) => ch !== ' ' && put(k, c + i, r, ch))
// cells where copper is hidden under a part
const blocked = (i: number) => L.metal[i] !== ' ' || L.body[i] !== ' ' || L.smd[i] !== ' '

// one straight copper run
function seg(c0: number, r0: number, c1: number, r1: number, wt: number) {
  if (r0 === r1) {
    const a = Math.min(c0, c1)
    const b = Math.max(c0, c1)
    for (let c = a; c <= b; c++) {
      if (!inb(c, r0)) continue
      const i = ix(c, r0)
      if (c > a) AW[i] = Math.max(AW[i], wt)
      if (c < b) AE[i] = Math.max(AE[i], wt)
    }
  } else {
    const a = Math.min(r0, r1)
    const b = Math.max(r0, r1)
    for (let r = a; r <= b; r++) {
      if (!inb(c0, r)) continue
      const i = ix(c0, r)
      if (r > a) AN[i] = Math.max(AN[i], wt)
      if (r < b) AS[i] = Math.max(AS[i], wt)
    }
  }
}
type Pt = [number, number]
// an orthogonal polyline; returns its points (packets ride on them)
function P(pts: Pt[], wt = 1): Pt[] {
  for (let i = 1; i < pts.length; i++) seg(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], wt)
  return pts
}
const via = (c: number, r: number, ch = 'o') => put('metal', c, r, ch)

// a serpentine (length-matching meander) running right from (c0,r):
// bumps of height h every 2 cells, n bumps; returns the end column
function meander(c0: number, r: number, n: number, h: number, wt = 1): { pts: Pt[]; end: number } {
  const pts: Pt[] = [[c0, r]]
  let c = c0 + 2
  pts.push([c, r])
  for (let k = 0; k < n; k++) {
    pts.push([c, r - h], [c + 2, r - h], [c + 2, r])
    c += 4
    pts.push([c, r])
  }
  P(pts, wt)
  return { pts, end: c }
}

// an IC: top pins on row r, body rows r+1..r+h, bottom pins on row r+h+1,
// optional side pins. Body is solid at the rim and dithered inside.
type Chip = { c: number; r: number; w: number; h: number; top: number[]; bot: number[]; lx: number; rx: number }
function chip(c: number, r: number, w: number, h: number, label: string, sides = true, pitch = 2): Chip {
  const top: number[] = []
  for (let x = c + 2; x <= c + w - 3; x += pitch) top.push(x)
  for (const x of top) {
    put('metal', x, r, '╥')
    put('metal', x, r + h + 1, '╨')
  }
  for (let y = r + 1; y <= r + h; y++) {
    for (let x = c; x < c + w; x++) {
      const rim = x === c || x === c + w - 1 || y === r + 1 || y === r + h
      put('under', x, y, '█')
      put('body', x, y, rim ? '█' : '▓')
    }
    if (sides) {
      put('metal', c - 1, y, '═')
      put('metal', c + w, y, '═')
    }
  }
  const lines = label.split('|')
  const y0 = r + 1 + Math.floor((h - lines.length) / 2) + (h > 3 ? 0 : 0)
  lines.forEach((s, k) => text('ink', c + Math.floor((w - s.length) / 2), y0 + k + (h >= 4 ? 0 : 0) + (lines.length === 1 ? 0 : 0), s))
  put('ink', c + 1, r + 1, '◦') // pin-1 mark
  return { c, r, w, h, top, bot: top.slice(), lx: c - 1, rx: c + w }
}

// ------------------------------------------------------------------ board
const PACKETS: { pts: Pt[]; dur: number; delay: number; tone: string }[] = []
const LEDS: { c: number; r: number; tone: string; anim: string }[] = []
const SHIMMER: { c: number; r: number; w: number; dur: number; delay: number }[] = []

function board() {
  // power: 3V3 across the top and down the right; GND down the left and
  // along the bottom. The two free corners hold mounting holes.
  P([[7, 1], [188, 1], [188, 46]], 2)
  P([[2, 7], [2, 53], [181, 53]], 2)
  put('metal', 3, 2, '◎')
  put('metal', 187, 52, '◎')
  text('silk', 9, 0, '+3V3')
  text('silk', 3, 4, 'GND')

  // Layout rule: the chat column (cols 56-134, x 470-1130) holds no
  // dark-filled part and no bright glyph - only thin copper, vias, tiny SMD
  // parts and silkscreen. Chips live in the margins.

  // ---- U1, the processor, a tall part on the right margin
  const u1 = chip(150, 13, 18, 18, 'K7-2026|SHADOW|SoC')
  text('silk', 169, 33, 'U1')
  // ---- U4 (regulator) in the sidebar and U2 (flash) on the left margin
  const u4 = chip(10, 5, 12, 4, 'LDO|3V3')
  text('silk', 10, 11, 'U4')
  const u2 = chip(38, 5, 14, 4, 'W25Q|128')
  text('silk', 35, 11, 'U2')
  for (let y = 6; y <= 9; y++) P([[u4.rx, y], [u2.lx, y]])
  put('smd', 30, 7, '▬')
  put('smd', 30, 9, '▬')
  text('silk', 29, 10, 'R7')
  // regulator caps to GND
  for (const [x, y, t] of [[6, 13, 'C1'], [12, 13, 'C2']] as [number, number, string][]) {
    P([[x, 11], [x, 15], [2, 15]])
    put('smd', x, 13, '▮')
    text('silk', x + 1, 13, t)
  }
  P([[u4.bot[0], 10], [u4.bot[0], 11], [6, 11]])
  P([[u4.bot[2], 10], [u4.bot[2], 11], [12, 11]])
  // power LED
  P([[u4.bot[3], 10], [u4.bot[3], 18], [2, 18]])
  put('smd', 18, 14, '▬')
  LEDS.push({ c: 18, r: 17, tone: 'lg', anim: 'pwr 6s ease-in-out infinite' })
  text('silk', 20, 17, 'PWR')
  // crystal
  P([[u4.bot[4], 10], [u4.bot[4], 12], [26, 12], [26, 15]])
  text('body', 24, 16, '▐██▌')
  text('silk', 24, 15, 'Y1')
  P([[25, 17], [25, 19], [2, 19]])

  // ---- U5 (radio) top right, at the edge of the chat column
  const u5 = chip(137, 5, 14, 4, 'RF|2.4G')
  text('silk', 137, 12, 'U5')
  for (const x of u5.bot) if (x < 143) P([[x, 10], [x, 12]]), via(x, 12, '◦')

  // ---- top band: U1's top pins climb a corridor between U5 and U8, then
  // run left along rows 2-4 across the top to U2's top pins
  const t4 = P([[152, 13], [152, 4], [48, 4], [48, 5]])
  const t3 = P([[154, 13], [154, 3], [46, 3], [46, 5]])
  const t2 = P([[156, 13], [156, 2], [44, 2], [44, 5]])
  P([[158, 13], [158, 1]])
  via(40, 3, '◦')
  via(42, 3, '◦')
  // U2 <-> U5 cross bus over the top of the chat column, with inline parts
  for (let y = 6; y <= 9; y++) P([[u2.rx, y], [u5.lx, y]])
  for (const [x, y] of [[62, 6], [62, 8], [127, 7], [127, 9]] as Pt[]) put('smd', x, y, '▬')
  text('silk', 61, 10, 'R12')
  text('silk', 126, 10, 'R13')
  // decoupling caps hanging off the bus, each to its own via
  ;[68, 80, 92, 108, 120].forEach((x, k) => {
    P([[x, 9], [x, 12]])
    put('smd', x, 11, '▮')
    via(x, 12, '◦')
    text('silk', x + 1, 11, 'C' + (11 + k))
  })
  // stitching vias under the rail
  for (let x = 58; x <= 132; x += 6) if (x !== 98) via(x, 5, '◦')
  text('silk', 86, 12, 'K7 SHADOW DEVKIT')
  // test points dropping into the quiet middle
  P([[74, 9], [74, 22], [86, 22], [86, 34]])
  via(86, 34, '◎')
  text('silk', 88, 34, 'TP1')
  P([[114, 9], [114, 26], [104, 26], [104, 38]])
  via(104, 38, '◎')
  text('silk', 106, 38, 'TP2')

  // ---- data bus left: U2's bottom pins fan out to U3
  const busL: Pt[][] = []
  for (let k = 0; k < 4; k++) {
    const px = u2.bot[3 - k]
    busL.push(P([[px, 10], [px, 12 + k], [50 - 2 * k, 12 + k], [50 - 2 * k, 24]]))
  }
  P([[u2.bot[4], 10], [u2.bot[4], 12]]), via(u2.bot[4], 12, '◦')
  text('silk', 33, 17, 'D0-D3')
  // ---- U3 on the left margin
  const u3 = chip(42, 24, 12, 4, 'ADC|12b')
  text('silk', 38, 23, 'U3')
  // U3 out: two matched serpentines, then a long run to U1
  for (let k = 0; k < 2; k++) {
    const x = u3.bot[k + 1]
    P([[x, 29], [x, 33 + k * 4], [34, 33 + k * 4]])
  }
  for (let k = 0; k < 2; k++) {
    const x = u3.bot[k * 3]
    P([[x, 29], [x, 31]])
    via(x, 31)
  }
  const m1 = meander(30, 42, 5, 2)
  const m2 = meander(30, 46, 5, 2)
  P([[34, 33], [34, 36], [26, 36], [26, 42], [30, 42]])
  P([[34, 37], [28, 37], [28, 46], [30, 46]])
  P([[m1.end, 42], [m1.end + 4, 42], [m1.end + 4, 49], [62, 49]])
  P([[m2.end, 46], [m2.end + 2, 46], [m2.end + 2, 48], [62, 48]])
  text('silk', 31, 38, 'MATCHED')
  P([[62, 48], [142, 48], [142, 29], [u1.lx, 29]])
  P([[62, 49], [144, 49], [144, 30], [u1.lx, 30]])
  // edge fingers bottom left
  for (let k = 0; k < 8; k++) put('metal', 8 + k * 2, 51, '▮')
  text('silk', 4, 49, 'J1')
  // U10 (eeprom) above the fingers
  const u10 = chip(6, 37, 12, 3, '24C02')
  text('silk', 4, 36, 'U10')
  for (let k = 0; k < 8; k++) {
    const x = 8 + k * 2
    if (k < 4) P([[x, 51], [x, 41]])
    else P([[x, 51], [x, 52 - k]]), via(x, 52 - k, '◦')
  }
  for (const x of u10.top) P([[x, 37], [x, 35]]), via(x, 35, '◦')
  for (let k = 0; k < 8; k++) if (k % 3 === 0) P([[8 + k * 2, 51], [8 + k * 2, 53]])
  // USB receptacle and its PHY (U9) on the left, into U3's left pins
  for (let y = 24; y <= 29; y++)
    for (let x = 4; x <= 8; x++) put('under', x, y, '█'), put('body', x, y, x === 4 || x === 8 || y === 24 || y === 29 ? '█' : '▓')
  for (let y = 25; y <= 28; y++) put('metal', 9, y, '═')
  text('silk', 4, 22, 'USB')
  const u9 = chip(16, 24, 10, 4, 'PHY')
  text('silk', 16, 30, 'U9')
  for (let y = 25; y <= 28; y++) P([[9, y], [u9.lx, y]]), P([[u9.rx, y], [u3.lx, y]])
  put('smd', 33, 26, '▬')
  put('smd', 33, 27, '▬')
  text('silk', 32, 29, 'R3')
  for (let y = 25; y <= 28; y++) P([[u3.rx, y], [u3.rx + 3, y]]), via(u3.rx + 3, y, '◦')
  // reset switch, left margin, straight to GND
  text('silk', 5, 31, '┌──────┐')
  text('silk', 5, 34, '└──────┘')
  for (const y of [32, 33]) {
    put('silk', 5, y, '│'), put('silk', 12, y, '│')
    text('under', 7, y, '▐██▌'), text('body', 7, y, '▐██▌')
    via(4, y), via(13, y)
  }
  text('silk', 15, 33, 'SW1')
  P([[4, 32], [2, 32]])
  P([[13, 32], [16, 32]]), via(16, 32, '◦')

  // ---- U5 -> U1 left pins
  const r5: Pt[][] = []
  for (let k = 0; k < 3; k++) {
    const px = u5.bot[4 - k]
    r5.push(P([[px, 10], [px, 14 + k], [u1.lx, 14 + k]]))
  }
  // U1 left pins: a resistor network to vias
  for (const y of [18, 20, 22, 24, 26]) {
    P([[u1.lx, y], [141, y]])
    via(141, y, '◦')
    if (y % 4 === 2) put('smd', 145, y, '▬')
  }
  text('silk', 140, 17, 'RN1')
  // ---- U8 (sensor) top right, fed by U1's top pins
  const u8 = chip(160, 6, 10, 3, 'IMU')
  text('silk', 171, 11, 'U8')
  for (let y = 7; y <= 9; y++) P([[u8.rx, y], [188, y]])
  put('smd', 178, 8, '▮')
  text('silk', 177, 10, 'C9')
  P([[162, 13], [162, 10]])
  P([[164, 13], [164, 10]])
  P([[160, 13], [160, 11]]), via(160, 11, '◦')
  P([[166, 10], [166, 11]]), via(166, 11, '◦')
  LEDS.push({ c: 183, r: 5, tone: 'lb', anim: 'fl2 2.2s steps(1,end) infinite' })
  P([[183, 1], [183, 5]])
  text('silk', 180, 5, 'D5')

  // ---- memory: two SRAMs right of U1, side pins wired straight across
  const u6 = chip(174, 14, 12, 4, 'SRAM|64K')
  const u7 = chip(174, 24, 12, 4, 'SRAM|64K')
  text('silk', 171, 13, 'U6')
  text('silk', 171, 23, 'U7')
  for (const y of [15, 16, 17, 18, 25, 26, 27, 28]) P([[u1.rx, y], [u6.lx, y]])
  for (const x of u6.bot) P([[x, 19], [x, 24]])
  for (const y of [16, 26]) P([[u6.rx, y], [188, y]])
  for (const y of [20, 22]) P([[u1.rx, y], [171, y]]), via(171, y, '◦')
  for (const x of u6.top) {
    if (x === 176 || x === 182) P([[x, 14], [x, 11]]), put('smd', x, 12, '▮'), via(x, 11, '◦')
    else P([[x, 14], [x, 13]]), via(x, 13, '◦')
  }
  text('silk', 173, 12, 'C3')
  text('silk', 183, 12, 'C4')
  for (const x of u7.bot) P([[x, 29], [x, 30]]), via(x, 30, '◦')
  // ---- header J2 under the memory
  for (let y = 32; y <= 36; y += 2) via(181, y, 'o'), via(184, y, 'o')
  text('silk', 179, 31, '┌──────┐')
  for (let y = 32; y <= 36; y++) put('silk', 179, y, '│'), put('silk', 186, y, '│')
  text('silk', 179, 37, '└──────┘')
  text('silk', 176, 34, 'J2')
  for (const y of [32, 36]) P([[184, y], [188, y]])

  // ---- LEDs D1-D4 from U1's bottom pins, through resistors, to the rail
  const tones = ['lg', 'la', 'lr', 'lb']
  const anims = ['hb 2.4s linear infinite', 'act 3.1s steps(1,end) infinite', 'slow 4.6s ease-in-out infinite', 'fl 1.3s steps(1,end) infinite']
  const ledp: Pt[][] = []
  for (let k = 0; k < 4; k++) {
    const x = u1.bot[3 - k]
    const y = 39 + k * 2
    ledp.push(P([[x, 32], [x, y], [188, y]]))
    put('smd', 172, y, '▬')
    LEDS.push({ c: 178, r: y, tone: tones[k], anim: anims[k] })
    text('silk', 180, y, 'D' + (k + 1))
  }
  text('silk', 170, 38, 'R1-4')
  u1.bot.slice(4).forEach((x, k) => {
    P([[x, 32], [x, 34 + (k % 2)]])
    via(x, 34 + (k % 2), '◦')
  })
  // decoupling at U1's corners
  for (const [x, y, t] of [[147, 12, 'C5']] as [number, number, string][]) put('smd', x, y, '▮'), text('silk', x - 3, y, t)

  // ---- stitching vias on a sparse lattice in the quiet middle
  for (let r = 18; r < 52; r += 6)
    for (let c = 60; c < 136; c += 12) {
      const cc = c + ((r / 6) % 2 ? 6 : 0)
      const i = ix(cc, r)
      if (AN[i] || AE[i] || AS[i] || AW[i] || L.silk[i] !== ' ' || L.metal[i] !== ' ') continue
      put('stitch', cc, r, '◦')
    }

  // ---- board marking and 2D code, bottom right
  text('silk', 152, 50, 'KAGE TRACE  REV C')
  text('silk', 152, 51, '2026-11  FR4 1.6')
  let seed = 7
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  for (let y = 49; y <= 51; y++) for (let x = 172; x <= 179; x++) put('silk', x, y, '▀▄█▌▐ '[Math.floor(rnd() * 6)])
  text('silk', 172, 49, '█▀')
  text('silk', 178, 51, '▄█')

  // packets: bright ones only ride copper outside the chat column
  PACKETS.push({ pts: busL[0], dur: 7, delay: 0, tone: 'p1' })
  PACKETS.push({ pts: busL[2], dur: 7, delay: 3.2, tone: 'p1' })
  PACKETS.push({ pts: [[152, 13], [152, 4], [136, 4]], dur: 6, delay: 0.8, tone: 'p1' })
  PACKETS.push({ pts: [[138, 2], [156, 2], [156, 13]], dur: 7.5, delay: 4.1, tone: 'p1' })
  PACKETS.push({ pts: r5[0], dur: 5.5, delay: 2.2, tone: 'p1' })
  PACKETS.push({ pts: r5[2], dur: 5.5, delay: 4.9, tone: 'p1' })
  PACKETS.push({ pts: ledp[0], dur: 6.5, delay: 1.4, tone: 'p1' })
  PACKETS.push({ pts: ledp[2], dur: 6.5, delay: 4.4, tone: 'p1' })
  PACKETS.push({ pts: [[u6.bot[1], 19], [u6.bot[1], 24]], dur: 2.6, delay: 0.5, tone: 'p1' })
  PACKETS.push({ pts: [[u4.rx, 7], [u2.lx, 7]], dur: 3.4, delay: 0.3, tone: 'p1' })
  PACKETS.push({ pts: m1.pts, dur: 9, delay: 2.5, tone: 'p1' })
  PACKETS.push({ pts: [[136, 48], [142, 48], [142, 29], [u1.lx, 29]], dur: 7, delay: 5.5, tone: 'p1' })

  // chip "thinking": pin rows of U1 and U6 shimmer now and then
  SHIMMER.push({ c: u1.c, r: u1.r, w: u1.w, dur: 9, delay: 0 })
  SHIMMER.push({ c: u1.c, r: u1.r + u1.h + 1, w: u1.w, dur: 9, delay: 0.35 })
  SHIMMER.push({ c: u6.c, r: u6.r, w: u6.w, dur: 13, delay: 4 })
  SHIMMER.push({ c: u6.c, r: u6.r + u6.h + 1, w: u6.w, dur: 13, delay: 4.3 })
}
function finish() {
  for (let i = 0; i < NC; i++) {
    const m = L.metal[i]
    if (m === '╥' && AN[i]) L.metal[i] = '╫'
    if (m === '╨' && AS[i]) L.metal[i] = '╫'
  }
  // ground pour outside the calm oval, kept clear of everything else
  const busy = (c: number, r: number) => {
    if (!inb(c, r)) return false
    const i = ix(c, r)
    if (AN[i] || AE[i] || AS[i] || AW[i]) return true
    for (const k of LAYERS) if (k !== 'pour' && L[k][i] !== ' ') return true
    return false
  }
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const x = (c + 0.5) * FS * 0.6
      const y = (r + 0.5) * LH
      // calm zone: the chat column below the top band, corners chamfered
      const dx = Math.abs(x - 800) - 380
      const dy = 215 - y
      if (dx < 0 && dy < 0 && dx + dy * 0.5 < -40) continue
      let near = false
      for (let dx = -1; dx <= 1 && !near; dx++) near = busy(c + dx, r)
      near = near || busy(c, r - 1) || busy(c, r + 1)
      if (!near) put('pour', c, r, '·')
    }
}
const rowOf = (k: string, r: number, a: number, b: number) => L[k].slice(ix(a, r), ix(b, r)).join('')

// ------------------------------------------------------------------ CSS sink
const css: string[] = []
const add = (s: string) => css.push(s)
function box(sel: string, tail = '') {
  const kids: string[] = []
  const raw = (s: string, decl = '') => {
    kids.push(s)
    if (decl) add(`${sel}>:nth-child(${kids.length}){${decl}}`)
  }
  // a glyph row starting at grid column c, baseline of row r
  const at = (c: number, r: number, s: string, decl = '') =>
    raw(`<text>${esc(s)}</text>`, `transform:translate(${c}ch,${f1(rowY(r))}px)${tail}${decl ? ';' + decl : ''}`)
  return { sel, kids, raw, at, html: () => kids.join('') }
}

// emit a char grid as trimmed rows
function rows(b: any, g: (i: number) => string) {
  for (let r = 0; r < ROWS; r++) {
    let a = -1
    let z = -1
    for (let c = 0; c < COLS; c++) {
      if (g(ix(c, r)) === ' ') continue
      if (a < 0) a = c
      z = c
    }
    if (a < 0) continue
    let s = ''
    for (let c = a; c <= z; c++) s += g(ix(c, r))
    b.at(a, r, s)
  }
}

// ------------------------------------------------------------------ palette
const LIGHT: Record<string, string> = {
  bg: '#b7cbb2', bg2: '#c6d6c0', pour: '#97b192', under: '#3a4640',
  sig: '#9a7a34', pwr: '#a35f2f', metal: '#d8b25a', body: '#27302b', smd: '#3a3329', ink: '#8d978f', silk: '#f7f8f1', stitch: '#8fa98a',
  lg: '#1f9d55', la: '#d98a12', lr: '#d23b2b', lb: '#1f7fc4',
  p1: '#fff1b8', p2: '#f6e3a2', sh: '#fff6d0',
  glow: '1.5px', pko: '.9', veil: '.72', cu: 'none',
}
const DARK: Record<string, string> = {
  bg: '#080c0c', bg2: '#0b1112', pour: '#132625', under: '#0f1415',
  sig: '#27736d', pwr: '#7a5232', metal: '#8a7342', body: '#1c2425', smd: '#3a352c', ink: '#506060', silk: '#7d8b88', stitch: '#1b3a39',
  lg: '#5dffa6', la: '#ffc04d', lr: '#ff5c4d', lb: '#5cd6ff',
  p1: '#b8fff1', p2: '#7de8d6', sh: '#d9fff6',
  glow: '5px', pko: '1', veil: '.8', cu: 'drop-shadow(0 0 2.5px #2aa39a66)',
}

// ------------------------------------------------------------------ build
export function traceSvg(): string {
  for (const k of LAYERS) L[k].fill(' ')
  AN.fill(0), AE.fill(0), AS.fill(0), AW.fill(0)
  css.length = 0
  PACKETS.length = 0
  LEDS.length = 0
  SHIMMER.length = 0
  board()
  finish()

  // copper, split into signal and power by weight
  const glyph = (i: number) => {
    const k = `${AN[i]}${AE[i]}${AS[i]}${AW[i]}`
    return k === '0000' || blocked(i) ? ' ' : BOX[k] || BOX[k.replace(/2/g, '1')] || ' '
  }
  const heavy = (i: number) => AN[i] === 2 || AE[i] === 2 || AS[i] === 2 || AW[i] === 2
  const sig = box('.sig')
  rows(sig, i => (heavy(i) ? ' ' : glyph(i)))
  const pwr = box('.pwr')
  rows(pwr, i => (heavy(i) ? glyph(i) : ' '))
  const lay: Record<string, any> = {}
  for (const k of LAYERS) {
    lay[k] = box('.' + k, k === 'body' || k === 'under' ? ' translateY(-3.6px) scaleY(1.26) translateY(3.6px)' : '')
    rows(lay[k], i => L[k][i])
  }

  // LEDs
  const led = box('.led')
  for (const d of LEDS) led.at(d.c, d.r, '●', `fill:var(--${d.tone});filter:drop-shadow(0 0 var(--glow) var(--${d.tone}));animation:${d.anim}`)
  add('@keyframes pwr{0%,100%{opacity:.8}50%{opacity:1}}')
  add('@keyframes hb{0%,6%{opacity:1}7%,13%{opacity:.18}14%,20%{opacity:1}21%,100%{opacity:.18}}')
  add('@keyframes act{0%{opacity:1}9%{opacity:.2}14%{opacity:1}22%{opacity:.2}41%{opacity:1}46%{opacity:.2}52%{opacity:1}71%{opacity:.2}88%{opacity:1}}')
  add('@keyframes slow{0%,100%{opacity:.15}50%{opacity:1}}')
  add('@keyframes fl{0%{opacity:1}18%{opacity:.25}31%{opacity:1}36%{opacity:.25}64%{opacity:1}80%{opacity:.25}}')
  add('@keyframes fl2{0%{opacity:.25}70%{opacity:1}76%{opacity:.25}82%{opacity:1}88%{opacity:.25}}')

  // packets: a head and two fading tail glyphs riding the same keyframes
  const pk = box('.pk')
  PACKETS.forEach((p, n) => {
    const cw = 1
    const ch = LH / (FS * 0.6) // a row step costs about two column steps
    const d: number[] = [0]
    for (let i = 1; i < p.pts.length; i++) {
      const [a, b] = p.pts[i - 1]
      const [c, e] = p.pts[i]
      d.push(d[i - 1] + Math.abs(c - a) * cw + Math.abs(e - b) * ch)
    }
    const total = d[d.length - 1] || 1
    const run = 0.62 // share of the loop spent travelling
    const kf: string[] = []
    p.pts.forEach(([c, r], i) => {
      const t = (d[i] / total) * run * 100
      const op = i === 0 ? 0 : 1
      kf.push(`${f2(t)}%{translate:${c}ch ${f1(rowY(r))}px${i === 0 ? ';opacity:0' : i === p.pts.length - 1 ? ';opacity:1' : ''}}`)
    })
    const [lc, lr] = p.pts[p.pts.length - 1]
    kf.splice(1, 0, `${f2(run * 3)}%{opacity:1}`)
    kf.push(`${f2(run * 100 + 2)}%,100%{translate:${lc}ch ${f1(rowY(lr))}px;opacity:0}`)
    add(`@keyframes k${n}{${kf.join('')}}`)
    const tails = ['●', '•', '·']
    tails.forEach((g, t) =>
      pk.raw(
        `<text>${g}</text>`,
        `fill:var(--${p.tone});fill-opacity:${f2([1, 0.7, 0.45][t] * (p.tone === 'p2' ? 0.45 : 1))};animation:k${n} ${p.dur}s linear infinite;animation-delay:${f2(-p.delay + t * 0.09 * (p.dur / 7))}s`,
      ),
    )
  })

  // shimmer overlays on chip pin rows: even and odd pins wink in turn
  const sh = box('.shm')
  SHIMMER.forEach((s, n) => {
    for (let par = 0; par < 2; par++) {
      let cnt = 0
      const str = [...rowOf('metal', s.r, s.c, s.c + s.w)].map(ch => (ch === ' ' ? ' ' : cnt++ % 2 === par ? ch : ' ')).join('')
      const a = str.search(/\S/)
      sh.at(s.c + a, s.r, str.slice(a).trimEnd(), `animation:th ${s.dur}s linear infinite;animation-delay:${f2(-s.delay - par * 0.18)}s`)
    }
  })
  add('@keyframes th{0%,78%{opacity:0}80%{opacity:1}82%{opacity:.15}84%{opacity:1}86%{opacity:.2}88%{opacity:.9}92%,100%{opacity:0}}')

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}}` +
    `text{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:${FS}px;white-space:pre}` +
    `.bg{fill:var(--bg)}` +
    `.sig{fill:var(--sig);filter:var(--cu)}.pwr{fill:var(--pwr)}.stitch{fill:var(--stitch)}.metal{fill:var(--metal)}.body{fill:var(--body)}.under{fill:var(--under)}.pour{fill:var(--pour)}.smd{fill:var(--smd)}.ink{fill:var(--ink)}.silk{fill:var(--silk)}` +
    `.pk{opacity:var(--pko)}.pk>text{opacity:0;filter:drop-shadow(0 0 var(--glow) var(--p1))}` +
    `.shm{fill:var(--sh);filter:drop-shadow(0 0 var(--glow) var(--sh))}` +
    `.veil{fill:url(#veil-v);mask:url(#veil-m);opacity:var(--veil)}.vh{fill:url(#veil-h)}.m0{stop-color:#000}.m1{stop-color:#fff}.vt{stop-color:var(--bg2);stop-opacity:.45}.v1{stop-color:var(--bg2)}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const defs =
    `<defs><linearGradient id="veil-h"><stop class="m0" offset=".285"/><stop class="m1" offset=".345"/><stop class="m1" offset=".655"/><stop class="m0" offset=".715"/></linearGradient>` +
    `<linearGradient id="veil-v" x2="0" y2="1"><stop class="vt" offset=".05"/><stop class="v1" offset=".3"/></linearGradient>` +
    `<mask id="veil-m"><rect class="vh" width="${W}" height="${H}"/></mask></defs>`

  const body = [
    defs,
    `<rect class="bg" width="${W}" height="${H}"/>`,
    `<g class="pour">${lay.pour.html()}</g>`,
    `<g class="stitch">${lay.stitch.html()}</g>`,
    `<g class="sig">${sig.html()}</g>`,
    `<g class="pwr">${pwr.html()}</g>`,
    `<g class="metal">${lay.metal.html()}</g>`,
    `<g class="under">${lay.under.html()}</g>`,
    `<g class="body">${lay.body.html()}</g>`,
    `<g class="smd">${lay.smd.html()}</g>`,
    `<g class="ink">${lay.ink.html()}</g>`,
    `<g class="silk">${lay.silk.html()}</g>`,
    `<rect class="veil" width="${W}" height="${H}"/>`,
    `<g class="shm">${sh.html()}</g>`,
    `<g class="led">${led.html()}</g>`,
    `<g class="pk">${pk.html()}</g>`,
  ]
  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" xml:space="preserve">` +
    `<style>${head}${css.join('')}${reduce}</style>${body.join('')}</svg>`
  const cut = svg.indexOf('</style>')
  let art = svg.slice(cut)
  while (/\/\*|\*\//.test(art)) art = art.replace(/\/\*/g, '/+').replace(/\*\//g, '+/')
  art = art.replace(/[()[\]{}]/g, '|')
  return svg.slice(0, cut) + art
}
