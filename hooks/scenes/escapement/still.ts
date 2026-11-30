// escapement.ts - "Escapement": the inside of a clock movement, as one
// CSS-animated glyph SVG. Dependency-free, deterministic: escapementSvg()
// always returns the same string.
//
// Light: a watchmaker's drawing in deep brass on warm parchment - perlage on
// the plate, Geneva-striped bridges, engraved scrolls and a fusee detail.
// Dark: a clock tower at night - brass lit by moonlight through the back of a
// huge dial, ruby jewels gleaming, a warm glint sweeping the brass now and then.
//
// Layers, back to front: plate (perlage), lower wheels (pale tone), main
// wheels, bridges (opaque, outlined, striped - wheels pass under them),
// top-level parts (ratchet, crown wheel, click, balance, anchor), jewels and
// screws.
//
// Every wheel is glyph rings on ONE unit circle path (r=100): a ring of radius
// r is that path's <text> scaled by r/100 with font-size and letter-spacing
// divided by the same factor, so the whole movement needs a handful of paths.
// Teeth rings use letter-spacing for an exact pitch. Meshing rings share one
// pitch, start tooth-into-gap, and turn at speeds inverse to their tooth
// counts in opposite directions, so the mesh holds for ever. Pinions ride the
// same arbor as their wheel. The escape wheel ticks once a second, the anchor
// and pendulum rock together, the balance swings with its hairspring.
//
// Host budget (same as forest.ts): no ( ) [ ] { } after </style>; leaf <text>
// rows are attribute-less and placed by `parent>:nth-child(i)` rules. Long
// glyph runs that need many rows (perlage, fusee grooves, scrolls) ride one
// multi-subpath <textPath> each.
// @ts-nocheck

const W = 1600
const H = 900
const ADV = 0.602 // glyph advance in em (SF Mono / Menlo, measured)
const PITCH = 22 // tooth pitch shared by every meshing ring, px
const U = 100 // unit circle radius
const FST = 15 // tooth glyph size: a 9px tooth in a 22px pitch leaves room to mesh

const f2 = (v: number) => {
  const s = String(Math.round(v * 100) / 100)
  return s === '-0' ? '0' : s
}
const f4 = (v: number) => {
  const s = String(Math.round(v * 10000) / 10000)
  return s === '-0' ? '0' : s
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const deg = (rad: number) => (rad * 180) / Math.PI
const rad = (d: number) => (d * Math.PI) / 180
const polar = (cx: number, cy: number, r: number, th: number) => ({ x: cx + r * Math.sin(rad(th)), y: cy - r * Math.cos(rad(th)) })

// ------------------------------------------------------------------ palette
// bg ground, pf perlage, b1 brass, b2 deep brass, b3 bright top brass,
// bl/bd lower-level brass and its deep tone, st/s2 steel, sf steel face,
// rb ruby, ik engraving ink, pl bridge plate, pe bridge edge, ph Geneva
// stripes, wd wheel web, dl/dn dial ring and numerals, mn* moon wash stops,
// gw brass glow, rg ruby glow, sh bridge shadow, hs hairspring.
const LIGHT: Record<string, string> = {
  bg: '#eedcb6', pf: '#e6d1a6', pc: '#ead6ae', b1: '#a3721c', b2: '#6f4c12', b3: '#b98426', bl: '#c09a55', bd: '#9d7a3c',
  st: '#56606c', s2: '#38404a', sf: '#c9c6bc', rb: '#ad1435', ik: '#7d6034', pl: '#e6c98c', pe: '#7c5718',
  ph: '#c8a35c', wd: '#e2cb98', dl: '#cdb487', dn: '#b39762', hs: '#5e440f', mn: '#2f3f66', sh: 'rgba(90,55,10,.28)',
  mn0: 'rgba(0,0,0,0)', mn1: 'rgba(0,0,0,0)', mn2: 'rgba(0,0,0,0)', mn3: 'rgba(0,0,0,0)',
  gw: 'rgba(0,0,0,0)', rg: 'rgba(173,20,53,.3)', gl: '0',
}
const DARK: Record<string, string> = {
  bg: '#09090c', pf: '#101116', pc: '#0c0d11', b1: '#a8823c', b2: '#6f5426', b3: '#cfa95e', bl: '#6c5531', bd: '#4b3b22',
  st: '#5d6772', s2: '#3d4550', sf: '#23272e', rb: '#ff4867', ik: '#62563f', pl: '#17150f', pe: '#5a4524',
  ph: '#272216', wd: '#121317', dl: '#3b4252', dn: '#5f6a80', hs: '#cdb27a', mn: '#18223d', sh: 'rgba(0,0,0,.7)',
  mn0: 'rgba(150,172,210,.03)', mn1: 'rgba(150,172,210,0)', mn2: 'rgba(150,172,210,.085)', mn3: 'rgba(160,182,220,.13)',
  gw: 'rgba(230,185,95,.35)', rg: 'rgba(255,60,95,.85)', gl: '1',
}

// ------------------------------------------------------------------ sinks
const css: string[] = []
const defs: string[] = []
const add = (s: string) => css.push(s)

// a group of attribute-less children, each styled by its nth-child rule
function group(cls: string, kids: [string, string][], extraClass = ''): string {
  kids.forEach(([, st], i) => st && add(`.${cls}>:nth-child(${i + 1}){${st}}`))
  return `<g class="${cls}${extraClass ? ' ' + extraClass : ''}">${kids.map(([h]) => h).join('')}</g>`
}
const row = (s: string) => `<text>${esc(s)}</text>`
const onPath = (id: string, s: string) => `<text><textPath href="#${id}">${esc(s)}</textPath></text>`

// a ring of radius r on the unit path: n glyphs, exact closure
function ring(r: number, ch: string, fs: number, n?: number): [string, string] {
  const c = 2 * Math.PI * r
  const cnt = n ?? Math.max(1, Math.round(c / (ADV * fs)))
  const ls = c / cnt - ADV * fs
  const k = r / U
  return [onPath('p-u', ch.repeat(cnt)), `transform:scale(${f4(k)});font-size:${f4(fs / k)}px;letter-spacing:${f4(ls / k)}px`]
}

// a glyph run between two points, centered, rotated along it
function bar(x1: number, y1: number, x2: number, y2: number, ch: string, fs: number, trim = 0): [string, string] {
  const L = Math.hypot(x2 - x1, y2 - y1) - trim
  const n = Math.max(1, Math.round(L / (ADV * fs)))
  const a = deg(Math.atan2(y2 - y1, x2 - x1))
  return [row(ch.repeat(n)), `font-size:${f2(fs)}px;transform:translate(${f2((x1 + x2) / 2)}px,${f2((y1 + y2) / 2)}px) rotate(${f2(a)}deg)`]
}
// a filled disc of radius r from one ● glyph (ink is .6em wide, centered .08em low)
function disc(x: number, y: number, r: number, color: string): [string, string] {
  const fs = (2 * r) / 0.6
  return ['<text>●</text>', `font-size:${f2(fs)}px;fill:var(--${color});transform:translate(${f2(x)}px,${f2(y - 0.082 * fs)}px)`]
}
const at = (ch: string, x: number, y: number, fs: number, color: string, extra = ''): [string, string] => [
  row(ch),
  `font-size:${f2(fs)}px;fill:var(--${color});transform:translate(${f2(x)}px,${f2(y)}px)${extra ? ' ' + extra : ''}`,
]

// ------------------------------------------------------------------ wheels
type Gear = {
  key: string
  cx?: number
  cy?: number
  n: number // wheel teeth
  np?: number // pinion leaves on the same arbor
  tooth?: string
  fsT?: number
  metal?: string
  deep?: string
  spokes?: number
  band?: boolean
  web?: string // opaque web color under the rim (hides what is behind)
  hub?: boolean
  omega?: number // deg per second, + clockwise; 0 = still
  phase?: number
  anim?: string
  extra?: [string, string][] // more children, drawn last
}
const R = (n: number) => (n * PITCH) / (2 * Math.PI)
const tooth0 = (n: number, fs = FST) => deg((ADV * fs) / 2 / R(n))

// place b so that ring br of b meshes ring ar of a, in direction theta
// (degrees clockwise from up); phase b tooth-into-gap and set its speed
function mesh(a: Gear, ar: 'w' | 'p', b: Gear, br: 'w' | 'p', theta: number) {
  const nA = ar === 'w' ? a.n : a.np!
  const nB = br === 'w' ? b.n : b.np!
  const p = polar(a.cx!, a.cy!, R(nA) + R(nB), theta)
  b.cx = p.x
  b.cy = p.y
  b.omega = (-(a.omega ?? 0) * nA) / nB
  const aGap = theta - tooth0(nA, ar === 'w' ? a.fsT : FST) + 180 / nA
  const delta = (a.phase ?? 0) - aGap
  b.phase = theta + 180 - tooth0(nB, br === 'w' ? b.fsT : FST) - (delta * R(nA)) / R(nB)
}

function buildGear(g: Gear): string {
  const r = R(g.n)
  const fsT = g.fsT ?? FST
  const metal = g.metal ?? 'b1'
  const deep = g.deep ?? (metal === 'st' ? 's2' : metal === 'bl' ? 'bd' : 'b2')
  const kids: [string, string][] = []
  const rOut = r - fsT * 0.52
  const rimFs = r > 80 ? 15 : 12
  const rBand = rOut - 11
  const rIn = g.band ? rBand - 10 : rOut - 9
  if (g.web) kids.push(disc(0, 0, rOut, g.web))
  const t = ring(r, g.tooth ?? '■', fsT, g.n)
  kids.push([t[0], `${t[1]};fill:var(--${metal})`])
  const o = ring(rOut, '━', rimFs)
  kids.push([o[0], `${o[1]};fill:var(--${metal})`])
  if (g.band) {
    const b = ring(rBand, '░', 14)
    kids.push([b[0], `${b[1]};fill:var(--${metal});opacity:.6`])
  }
  const i = ring(rIn, '─', 11)
  kids.push([i[0], `${i[1]};fill:var(--${deep})`])
  const sp = g.spokes ?? 0
  const spFs = Math.max(13, Math.min(26, r / 8))
  for (let k = 0; k < sp; k++) {
    const n = Math.floor((2 * (rIn - 2)) / (ADV * spFs))
    kids.push([row('━'.repeat(n)), `font-size:${f2(spFs)}px;fill:var(--${metal});transform:rotate(${f2((180 / sp) * k + 90 / sp)}deg)`])
  }
  if (g.np) {
    const pr = R(g.np)
    const pt = ring(pr, '■', FST, g.np)
    kids.push([pt[0], `${pt[1]};fill:var(--${deep})`])
    const pi = ring(pr - 10, '━', 12)
    kids.push([pi[0], `${pi[1]};fill:var(--${deep})`])
  }
  if (g.hub !== false) {
    const hf = Math.max(30, Math.min(70, r / 3.4))
    kids.push([row('◎'), `font-size:${f2(hf)}px;fill:var(--${deep})`])
    kids.push([row('◆'), `font-size:${f2(Math.max(11, hf * 0.3))}px;fill:var(--rb);filter:drop-shadow(0 0 3px var(--rg))`])
  }
  for (const e of g.extra ?? []) kids.push(e)
  const om = g.omega ?? 0
  let anim = g.anim ?? ''
  if (!anim && om) {
    anim = `animation:${g.key}-r ${f2(360 / Math.abs(om))}s linear infinite`
    add(`@keyframes ${g.key}-r{to{rotate:${f2((g.phase ?? 0) + 360 * Math.sign(om))}deg}}`)
  }
  add(`.${g.key}{translate:${f2(g.cx!)}px ${f2(g.cy!)}px;rotate:${f2(g.phase ?? 0)}deg${anim ? ';' + anim : ''}}`)
  return group(g.key, kids, 'mv')
}

// ------------------------------------------------------------------ bridges
// lobes (discs at arbors) joined by bars; opaque plate, outlined by a
// stacked drop-shadow, Geneva-striped bars. Wheels drawn earlier pass under.
type Lobe = { x: number; y: number; r: number }
function bridge(cls: string, lobes: Lobe[], bars: [Lobe, Lobe, number][]): string {
  const kids: [string, string][] = []
  lobes.forEach((l) => kids.push(disc(l.x, l.y, l.r, 'pl')))
  bars.forEach(([a, b, w]) => {
    const k = bar(a.x, a.y, b.x, b.y, '█', w / 1.02)
    kids.push([k[0], `${k[1]};fill:var(--pl)`])
  })
  // stripes: fine diagonal hatching along each bar, stopping short of lobes
  bars.forEach(([a, b, w]) => {
    const L = Math.hypot(b.x - a.x, b.y - a.y)
    const ux = (b.x - a.x) / L
    const uy = (b.y - a.y) / L
    const s = a.r * 0.9
    const e = b.r * 0.9
    const k = bar(a.x + ux * s, a.y + uy * s, b.x - ux * e, b.y - uy * e, '╱', (w * 0.86) / 1.28)
    kids.push([k[0], `${k[1]};fill:var(--ph)`])
  })
  // anglage: a polished bevel line just inside each sizable lobe
  lobes.forEach((l) => {
    if (l.r < 30) return
    const [h, st] = ring(l.r - 6, '─', 9)
    kids.push([h, `${st.replace('transform:', `transform:translate(${f2(l.x)}px,${f2(l.y)}px) `)};fill:var(--pe);opacity:.55`])
  })
  return group(cls, kids, 'bri')
}

// ------------------------------------------------------------------ spirals
function spiralPath(id: string, r0: number, r1: number, turns: number, th0 = 0, per = 36): number {
  const steps = Math.round(turns * per)
  const pts: string[] = []
  let len = 0
  let px = 0
  let py = 0
  for (let i = 0; i <= steps; i++) {
    const th = th0 + (i / per) * 2 * Math.PI
    const rr = r0 + ((r1 - r0) * i) / steps
    const x = rr * Math.sin(th)
    const y = -rr * Math.cos(th)
    if (i) len += Math.hypot(x - px, y - py)
    px = x
    py = y
    pts.push(`${f2(x)},${f2(y)}`)
  }
  defs.push(`<path id="${id}" d="M${pts.join('L')}"/>`)
  return len
}

// ------------------------------------------------------------------ plate: perlage
function perlage(): string {
  const step = 22
  const fs = 56
  // two finishes: margins and top band at full tone, the chat column fainter
  const subM: string[] = []
  const subC: string[] = []
  let lenM = 0
  let lenC = 0
  const X0 = 470
  const X1 = 1130
  const TOP = 196
  for (let y = 8, i = 0; y < H + 20; y += step, i++) {
    const off = i % 2 ? step / 2 : 0
    if (y < TOP) {
      subM.push(`M${-step + off},${y}H${W + step}`)
      lenM += W + 2 * step - off
    } else {
      const a = X0 - ((X0 - off) % step)
      subM.push(`M${-step + off},${y}H${a}`)
      lenM += a + step - off
      const b = a + Math.ceil((X1 - a) / step) * step
      subC.push(`M${a},${y}H${b}`)
      lenC += b - a
      subM.push(`M${b},${y}H${W + step}`)
      lenM += W + step - b
    }
  }
  defs.push(`<path id="p-pf" d="${subM.join('')}"/>`)
  defs.push(`<path id="p-pc" d="${subC.join('')}"/>`)
  add(`.pf{font-size:${fs}px;letter-spacing:${f2(step - ADV * fs)}px}.pf>:nth-child(1){fill:var(--pf)}.pf>:nth-child(2){fill:var(--pc)}`)
  return `<g class="pf">${onPath('p-pf', '◯'.repeat(Math.ceil(lenM / step)))}${onPath('p-pc', '◯'.repeat(Math.ceil(lenC / step)))}</g>`
}

// ------------------------------------------------------------------ dial
const DIAL = { x: 800, y: -380, r: 540 }
function dial(): string {
  const kids: [string, string][] = []
  let ticks = ''
  for (let i = 0; i < 60; i++) ticks += i % 5 === 0 ? '┃' : '│'
  const t = ring(DIAL.r, '│', 16, 60)
  kids.push([onPath('p-u', ticks), t[1]])
  kids.push(ring(DIAL.r - 22, '═', 14))
  kids.push(ring(DIAL.r + 20, '─', 12))
  // numerals ride the counter-clockwise unit path so their tops face the center
  const rN = DIAL.r - 66
  const k = rN / U
  const lenN = 2 * Math.PI * U
  ;([['V', 5], ['VI', 6], ['VII', 7]] as [string, number][]).forEach(([s, h]) => {
    const fs = 38 / k
    const pc = ADV * fs + 2 / k
    const pad = Math.max(0, Math.round(((lenN * h) / 12 - (s.length * pc) / 2) / pc))
    kids.push([onPath('p-uc', ' '.repeat(pad) + s), `transform:scale(${f4(k)});font-size:${f4(fs)}px;letter-spacing:${f4(2 / k)}px;fill:var(--dn)`])
  })
  add(`.dl{transform:translate(${DIAL.x}px,${DIAL.y}px);fill:var(--dl)}`)
  return group('dl', kids)
}

// ------------------------------------------------------------------ balance + cock
const BAL = { x: 392, y: 104, r: 62 }
function balance(): string {
  const kids: [string, string][] = []
  const a = ring(BAL.r, '━', 18)
  kids.push([a[0], `${a[1]};fill:var(--b3)`])
  const b = ring(BAL.r - 9, '─', 10)
  kids.push([b[0], `${b[1]};fill:var(--b2)`])
  const s = ring(BAL.r + 11, '⊕', 13, 14)
  kids.push([s[0], `${s[1]};fill:var(--st)`])
  const nArm = Math.floor((2 * (BAL.r - 8)) / (ADV * 16))
  kids.push([row('━'.repeat(nArm)), 'font-size:16px;fill:var(--b3)'])
  add(`.bl{translate:${BAL.x}px ${BAL.y}px;animation:bl 1s ease-in-out -.5s infinite alternate}`)
  add(`@keyframes bl{from{rotate:-110deg}to{rotate:110deg}}`)
  const wheel = group('bl', kids, 'mv')

  // hairspring: a clean Archimedean spiral, one continuous glyph line
  const len = spiralPath('p-hs', 7, 43, 3.6, 0.6)
  const fsH = 8
  const hs = `<g class="hs">${onPath('p-hs', '━'.repeat(Math.floor(len / (ADV * fsH)) - 1))}</g>`
  add(`.hs{translate:${BAL.x}px ${BAL.y}px;animation:hs 1s ease-in-out -.5s infinite alternate}`)
  add(`.hs text{font-size:${fsH}px;fill:var(--hs)}`)
  add(`@keyframes hs{from{rotate:-30deg;scale:.96}to{rotate:30deg;scale:1.04}}`)
  return wheel + hs
}

// ------------------------------------------------------------------ escapement
const ESC = { x: 1400, y: 604 }
const PIV = { x: 1400, y: 456 }
function pendulum(): string {
  const rod = 392
  const fsR = 14
  const kids: [string, string][] = [
    [row('═'.repeat(Math.round(rod / (ADV * fsR)))), `font-size:${fsR}px;fill:var(--st);transform:translate(0,${rod / 2}px) rotate(90deg)`],
    [row('◉'), `font-size:104px;fill:var(--b1);transform:translate(0,${rod}px)`],
    [row('◆'), `font-size:18px;fill:var(--rb);transform:translate(0,${rod}px);filter:drop-shadow(0 0 3px var(--rg))`],
  ]
  add(`.pd{translate:${PIV.x}px ${PIV.y}px;animation:pd 1s ease-in-out -.5s infinite alternate}`)
  add(`@keyframes pd{from{rotate:-3.5deg}to{rotate:3.5deg}}`)
  return group('pd', kids, 'mv')
}
function anchor(): string {
  const kids: [string, string][] = []
  const tipR = R(30) + 6
  for (const s of [-1, 1]) {
    const p = polar(ESC.x, ESC.y, tipR, s * 38)
    const px = p.x - PIV.x
    const py = p.y - PIV.y
    const ang = deg(Math.atan2(py, px))
    const b = bar(0, 0, px, py, '━', 18)
    kids.push([b[0], `${b[1]};fill:var(--s2)`])
    kids.push(at('◆', px, py, 20, 'rb', `rotate(${f2(ang)}deg);filter:drop-shadow(0 0 4px var(--rg))`))
  }
  kids.push([row('━'.repeat(5)), 'font-size:18px;fill:var(--s2);transform:rotate(-90deg) translate(26px,0)'])
  kids.push([row('◎'), 'font-size:44px;fill:var(--st)'])
  kids.push([row('◆'), 'font-size:13px;fill:var(--rb);filter:drop-shadow(0 0 3px var(--rg))'])
  add(`.an{translate:${PIV.x}px ${PIV.y}px;animation:pd 1s ease-in-out -.5s infinite alternate}`)
  return group('an', kids, 'mv')
}

// ------------------------------------------------------------------ fusee detail (side elevation)
function fusee(): string {
  const fx = 1196
  const bx = 1266
  const sub: string[] = []
  let len = 0
  const line = (x0: number, x1: number, y: number) => {
    sub.push(`M${f2(x0)},${f2(y)}H${f2(x1)}`)
    len += x1 - x0
  }
  // fusee: a cone of spiral grooves, narrow at the top
  for (let i = 0; i <= 10; i++) {
    const y = 72 + i * 8
    const hw = 7 + i * 2.4
    line(fx - hw, fx + hw, y)
  }
  // barrel: a drum, chain coiled on it
  for (let i = 0; i <= 8; i++) line(bx - 22, bx + 22, 86 + i * 8)
  defs.push(`<path id="p-fz" d="${sub.join('')}"/>`)
  const fs = 8
  // slack so every subpath fills: spaces would show gaps, so pad by count
  const n = Math.round(len / (ADV * fs)) + 6
  // arbors: vertical lines through both
  defs.push(`<path id="p-fa" d="M${fx},56V172M${bx},64V172"/>`)
  const nA = Math.round((116 + 108) / (ADV * 7))
  const kids: [string, string][] = [
    [onPath('p-fz', '━'.repeat(n)), `font-size:${fs}px`],
    [onPath('p-fa', '┄'.repeat(nA)), 'font-size:7px'],
    bar(fx + 20, 105, bx - 22, 130, '∞', 9),
    at('DÉTAIL A · FUSÉE', 1231, 188, 8.5, 'ik', ''),
  ]
  add('.fz{fill:var(--ik);letter-spacing:0}')
  add('.fz>:nth-child(4){letter-spacing:1.2px}')
  return group('fz', kids)
}

// ------------------------------------------------------------------ engraved scrolls
function scrolls(): string {
  const sub: string[] = []
  let len = 0
  // an S-scroll: two point-symmetric curls joined by a sweep
  const sScroll = (x: number, y: number, sz: number, rot: number, flip = 1) => {
    const d = sz * 1.25
    const half: [number, number][] = []
    const N = 64
    for (let i = 0; i <= N; i++) {
      const t = i / N
      const rr = sz * (0.12 + 0.88 * t)
      const th = Math.PI / 2 - flip * (1 - t) * 2 * Math.PI * 1.35
      half.push([-d + rr * Math.cos(th), rr * Math.sin(th)])
    }
    const all = [...half, ...half.slice().reverse().map(([a, b]) => [-a, -b] as [number, number])]
    const c = Math.cos(rad(rot))
    const sn = Math.sin(rad(rot))
    let dd = ''
    let px = 0
    let py = 0
    all.forEach(([a, b], i) => {
      const X = x + a * c - b * sn
      const Y = y + a * sn + b * c
      dd += (i ? 'L' : 'M') + f2(X) + ',' + f2(Y)
      if (i) len += Math.hypot(X - px, Y - py)
      px = X
      py = Y
    })
    sub.push(dd)
  }
  // flanking the maker's name
  sScroll(1150, 770, 8, 0, 1)
  sScroll(1322, 770, 8, 0, -1)
  // the top-left corner of the plate, and engraved on the barrel bridge
  sScroll(70, 46, 20, -18, 1)
  sScroll(196, 62, 11, 24, -1)
  defs.push(`<path id="p-sc" d="${sub.join('')}"/>`)
  const fs = 7
  add(`.sc{fill:var(--ik);font-size:${fs}px}`)
  return `<g class="sc">${onPath('p-sc', '━'.repeat(Math.round(len / (ADV * fs))))}</g>`
}

// ------------------------------------------------------------------ maker's plate
function engraving(): string {
  const lines: [string, number, number][] = [
    ['KAGE', 30, 10],
    ['No. 1126', 15, 4],
    ['17 JEWELS · ADJ. 5 POS.', 11, 1.2],
    ['ÉCHAPPEMENT À ANCRE', 10, 2.4],
  ]
  const kids: [string, string][] = []
  let y = 770
  lines.forEach(([s, fs, ls]) => {
    kids.push([row(s), `font-size:${fs}px;letter-spacing:${ls}px;transform:translate(1236px,${y}px)`])
    y += fs + 14
  })
  kids.push([row('─'.repeat(9) + ' ◆ ' + '─'.repeat(9)), 'font-size:10px;transform:translate(1236px,793px)'])
  add('.eg{fill:var(--ik)}')
  return group('eg', kids)
}

// ------------------------------------------------------------------ build
export function escapementSvg(): string {
  css.length = 0
  defs.length = 0
  defs.push('<path id="p-u" d="M0,-100A100,100 0 1 1 0,100A100,100 0 1 1 0,-100"/>')
  defs.push('<path id="p-uc" d="M0,-100A100,100 0 1 0 0,100A100,100 0 1 0 0,-100"/>')

  const RATE = 0.1 // teeth per second through the barrel mesh
  // ---- left: barrel A drives center wheel B; B's pinion drives third wheel G
  const A: Gear = { key: 'ga', cx: 110, cy: 700, n: 96, band: true, hub: false, omega: (360 * RATE) / 96, phase: 0 }
  const B: Gear = { key: 'gb', n: 30, np: 10, spokes: 2 }
  mesh(A, 'w', B, 'w', 22)
  const G: Gear = { key: 'gg', n: 30, spokes: 2, metal: 'bl' }
  mesh(B, 'p', G, 'w', 300)
  // ratchet K on the barrel arbor (held by the click) and the crown wheel Q
  const K: Gear = {
    key: 'gk', cx: A.cx, cy: A.cy, n: 30, tooth: '◣', metal: 'st', web: 'sf', hub: false, omega: 0, phase: 3,
  }
  const Q: Gear = { key: 'gq', n: 14, metal: 'st', web: 'sf', hub: false }
  mesh(K, 'w', Q, 'w', 62)
  Q.omega = 0
  // sunray finish and center screws on both
  K.extra = [
    [row('─'.repeat(22)), 'font-size:9px;fill:var(--s2);opacity:.5;transform:rotate(15deg)'],
    [row('─'.repeat(22)), 'font-size:9px;fill:var(--s2);opacity:.5;transform:rotate(75deg)'],
    [row('─'.repeat(22)), 'font-size:9px;fill:var(--s2);opacity:.5;transform:rotate(135deg)'],
    [row('⊕'), 'font-size:52px;fill:var(--s2)'],
  ]
  Q.extra = [[row('⊕'), 'font-size:30px;fill:var(--s2)']]
  // mainspring coiled inside the barrel, hooked to its wall: turns with it
  const msLen = spiralPath('p-ms', 70, 292, 7.5, 0, 96)
  A.extra = [[onPath('p-ms', '━'.repeat(Math.floor(msLen / (ADV * 11)) - 1)), 'font-size:11px;fill:var(--b2);opacity:.85']]

  // ---- right: wheel C drives F and the pinion of G4; G4's wheel drives E
  const C: Gear = { key: 'gc', cx: 1600, cy: 140, n: 84, spokes: 3, band: true, hub: false, omega: -(360 * 0.1) / 84, phase: 0 }
  const F: Gear = { key: 'gf', n: 24, spokes: 2, hub: false }
  mesh(C, 'w', F, 'w', 240)
  const G4: Gear = { key: 'g4', n: 24, np: 10, spokes: 2, metal: 'bl', hub: false }
  mesh(C, 'w', G4, 'p', 185)
  const E: Gear = { key: 'ge', n: 56, spokes: 3, band: true, metal: 'bl' }
  mesh(G4, 'w', E, 'w', 150)
  // escape wheel: 30 saw teeth, a web that hides the pendulum rod behind it
  const D: Gear = {
    key: 'gd', cx: ESC.x, cy: ESC.y, n: 30, spokes: 2, tooth: '◢', fsT: 22, metal: 'st', web: 'wd', hub: false, phase: 0,
    anim: 'animation:esc 60s steps(60) infinite',
  }
  add('@keyframes esc{to{rotate:360deg}}')

  // ---- bridges
  const P = (x: number, y: number, r = 0): Lobe => ({ x, y, r })
  const lA = P(A.cx!, A.cy!, 170)
  const lQ = P(Q.cx!, Q.cy!, 60)
  const barrelBridge = bridge('bb', [lA, lQ], [
    [lA, lQ, 78],
    [lA, P(-160, 1010), 120],
  ])
  const lF = P(F.cx!, F.cy!, 40)
  const lC = P(C.cx!, C.cy!, 58)
  const lG = P(G4.cx!, G4.cy!, 38)
  const lD = P(ESC.x, ESC.y, 36)
  const trainBridge = bridge('tb', [lF, lC, lG, lD], [
    [lF, lC, 46],
    [lC, lG, 46],
    [lG, lD, 40],
    [lG, P(1720, 560), 54],
  ])
  // ---- moon phase: a night disc with two moons turning behind an aperture
  const MP = P(1222, 520)
  const mr = 46
  const moon = group('mp', [
    disc(0, 0, mr, 'mn'),
    disc(0, -27, 14, 'b3'),
    disc(0, 27, 14, 'b3'),
    [row('·  ⋆   ·'), 'font-size:11px;fill:var(--b3);transform:translate(-4px,-6px) rotate(90deg)'],
    [row('⋆  ·  ·'), 'font-size:9px;fill:var(--b3);transform:translate(14px,8px) rotate(90deg)'],
  ])
  add(`.mp{translate:${MP.x}px ${MP.y}px;animation:mp 240s linear infinite}@keyframes mp{to{rotate:360deg}}`)
  const hump = mr * 0.5
  const moonCover = bridge('mc', [P(MP.x - hump, MP.y + 2, hump), P(MP.x + hump, MP.y + 2, hump)], [
    [P(MP.x - mr - 4, MP.y + 25, 0), P(MP.x + mr + 4, MP.y + 25, 0), 44],
  ])
  const moonRim = group('mq', [ring(mr + 2, '─', 10)])
  add(`.mq{translate:${MP.x}px ${MP.y}px;fill:var(--b2)}`)
  const lB = P(BAL.x, BAL.y, 24)
  const cock = bridge('ck', [lB], [[lB, P(250, -60), 40]])

  // ---- click: a steel pawl on the barrel bridge, its nose in the ratchet
  const tip = polar(A.cx!, A.cy!, R(30) + 2, 168)
  const piv = polar(A.cx!, A.cy!, 150, 140)
  const click = group('cq', [
    (() => {
      const b = bar(piv.x, piv.y, tip.x, tip.y, '━', 15)
      return [b[0], `${b[1]};fill:var(--st)`] as [string, string]
    })(),
    at('◣', tip.x, tip.y, 18, 'st', `rotate(${f2(deg(Math.atan2(tip.y - piv.y, tip.x - piv.x)))}deg)`),
    at('⊕', piv.x, piv.y, 22, 's2'),
    at('∫', piv.x + 16, piv.y - 22, 26, 'st', 'rotate(-30deg)'),
  ])

  // ---- jewels in gold chatons, and bridge screws
  const fu: [string, string][] = []
  const jewel = (x: number, y: number, s = 1) => {
    fu.push(at('◯', x, y, 30 * s, 'b2'))
    fu.push([row('◆'), `font-size:${f2(13 * s)}px;fill:var(--rb);transform:translate(${f2(x)}px,${f2(y)}px);filter:drop-shadow(0 0 3px var(--rg))`])
  }
  const screw = (x: number, y: number, s = 1) => fu.push(at('⊕', x, y, 22 * s, 'st', `rotate(${Math.round((x * 7 + y * 3) % 90)}deg)`))
  jewel(F.cx!, F.cy!)
  jewel(G4.cx!, G4.cy!)
  jewel(ESC.x, ESC.y, 1.1)
  jewel(BAL.x, BAL.y, 0.9)
  jewel(C.cx! - 4, C.cy!, 1.4)
  ;[polar(lA.x, lA.y, 146, 205), polar(lA.x, lA.y, 146, 285), P(30, 880)].forEach((p) => screw(p.x, p.y))
  ;[
    P((lF.x + lC.x) / 2, (lF.y + lC.y) / 2),
    P((lC.x + lG.x) / 2, (lC.y + lG.y) / 2),
    P(1660, 540),
    P(300, 10),
  ].forEach((p) => screw(p.x, p.y, 0.9))
  // set jewels and screws on the bare plate
  jewel(1180, 250, 0.8)
  jewel(420, 440, 0.8)
  screw(440, 520, 0.8)
  screw(1525, 600, 0.8)
  // regulator index on the cock: a fine arm and its A / R scale
  fu.push(bar(BAL.x, BAL.y, BAL.x + 56, BAL.y + 42, '─', 10))
  fu.push(at('A · · · R', BAL.x + 52, BAL.y + 64, 8, 'ik', 'rotate(-53deg)'))
  const furniture = group('fu', fu)
  add('.fu>:nth-last-child(2){fill:var(--s2)}')

  // ---- drafting labels (tooth counts)
  const labels: [string, number, number][] = [
    ['z 96', 14, 344],
    ['z 84', 1240, 26],
    ['z 30 · ESC.', ESC.x - R(30) - 128, ESC.y + 74],
  ]
  const lb = group('lb', labels.map(([t, x, y]) => [row(t), `transform:translate(${f2(x)}px,${f2(y)}px)`]))
  add('.lb{font-size:11px;letter-spacing:1px;fill:var(--ik)}.lb>text{text-anchor:start}')

  // ---- moonlight glint: a warm band that sweeps across now and then
  defs.push('<radialGradient id="g-glint"><stop class="q1" offset="0"/><stop class="q2" offset=".55"/><stop class="q0" offset="1"/></radialGradient>')
  defs.push(
    '<radialGradient id="g-moon"><stop class="s0" offset="0"/><stop class="s2" offset=".9"/><stop class="s3" offset=".955"/><stop class="s1" offset="1"/></radialGradient>',
  )

  const vars = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(';')
  const edge = 'var(--pe)'
  const head =
    `svg{${vars(LIGHT)}}` +
    `@media (prefers-color-scheme:dark){svg{${vars(DARK)}}.mv{filter:drop-shadow(0 0 2.5px var(--gw))}.dl{filter:drop-shadow(0 0 5px rgba(150,175,220,.45))}.lb{opacity:.6}}` +
    `text{font-family:ui-monospace,Menlo,Consolas,monospace;white-space:pre;text-anchor:middle;dominant-baseline:central}` +
    `text:has(>textPath){text-anchor:start}` +
    `.bg{fill:var(--bg)}.mo{fill:url(#g-moon)}.s0{stop-color:var(--mn0)}.s1{stop-color:var(--mn1)}.s2{stop-color:var(--mn2)}.s3{stop-color:var(--mn3)}` +
    `.bri{filter:drop-shadow(.9px 0 0 ${edge}) drop-shadow(-.9px 0 0 ${edge}) drop-shadow(0 .9px 0 ${edge}) drop-shadow(0 -.9px 0 ${edge}) drop-shadow(2px 4px 4px var(--sh))}` +
    `.q0{stop-color:rgba(255,196,120,0)}.q1{stop-color:rgba(255,196,120,.8)}.q2{stop-color:rgba(255,196,120,.35)}` +
    // the glint runs down the margins only, never across the chat column
    `.gl{fill:url(#g-glint);mix-blend-mode:overlay;opacity:var(--gl);translate:0 -340px;animation:gl 19s ease-in-out 3s infinite}` +
    `.gl+.gl{animation-delay:12.5s}` +
    `@keyframes gl{0%{translate:0 -340px}35%,100%{translate:0 ${H + 40}px}}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'

  const parts = [
    `<rect class="bg" width="${W}" height="${H}"/>`,
    perlage(),
    `<circle class="mo" cx="${DIAL.x}" cy="${DIAL.y}" r="${DIAL.r + 60}"/>`,
    dial(),
    fusee(),
    scrolls(),
    engraving(),
    lb,
    // lower wheels, then main wheels
    buildGear(G),
    buildGear(G4),
    buildGear(E),
    buildGear(A),
    buildGear(B),
    buildGear(C),
    buildGear(F),
    pendulum(),
    buildGear(D),
    // bridges over the wheels
    barrelBridge,
    trainBridge,
    moon,
    moonRim,
    moonCover,
    // top level
    buildGear(K),
    buildGear(Q),
    click,
    balance(),
    cock,
    furniture,
    anchor(),
    `<rect class="gl" x="-90" width="540" height="320"/>`,
    `<rect class="gl" x="1150" width="540" height="320"/>`,
  ]
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice">` +
    `<style>${head}${css.join('')}${reduce}</style><defs>${defs.join('')}</defs>${parts.join('')}</svg>`
  const cut = svg.indexOf('</style>')
  if (/[()[\]{}]/.test(svg.slice(cut))) throw new Error('bracket in markup')
  return svg
}
