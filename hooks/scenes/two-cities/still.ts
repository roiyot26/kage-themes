// @ts-nocheck
// two-cities-painterly.ts - "Two Cities" in a hand-painted look: the upper
// city at noon above (white marble and gold, Vi-red accents, a ring gate
// with a blue core, winged statues, brass gauntlets on a plinth, a fight
// corner) and the undercity at night below (green light from beneath,
// rusted shanties, fans, neon, the shrine, the arsenal, pink / cyan bursts).
// Dependency-free, deterministic: twoCitiesSvg() returns the same
// string on every call. Scenery and props only, no figures.
//
// Painterly means: gradients for light and rim light, CSS blur() for haze
// and bloom, feTurbulence + feDisplacementMap for brushy edges, a paper and
// a canvas grain overlay, a vignette. Budget: every shape is an
// attribute-less element with one class whose geometry and paint live in
// the stylesheet; filters, gradients and patterns are shared in one <defs>.
// Motion stays on small unfiltered parts (fan blades, flags, banners,
// airships, the ship, the core pulse, neon flicker, bursts, the bag, candle
// flames, rain); the filtered groups are static except the smog (opacity).
// path data carried over from the glyph build (gauntlet, statue)
const PD: Record<string, string> = {
  lgp0: 'M38 176 L46 300 L154 300 L162 176 Z',
  lgp1: 'M16 204 L36 204 L40 292 L20 292 Z M184 204 L164 204 L160 292 L180 292 Z',
  lgp2: 'M21 180 L31 180 L32 210 L22 210 Z M179 180 L169 180 L168 210 L178 210 Z',
  lgp3: 'M24 96 C62 88 104 92 150 78 L153 88 C106 102 64 100 27 106 Z M118 160 C136 154 160 150 176 140 L178 148 C160 160 138 164 120 168 Z',
  lgp4: 'M24 176 C16 150 14 112 20 86 C24 62 34 52 46 52 C56 52 63 58 66 64 C69 48 78 42 88 42 C99 42 106 50 108 58 C112 46 121 43 130 45 C141 47 148 55 149 66 C157 60 168 62 174 72 C184 88 186 124 182 152 C179 168 168 178 148 180 L52 180 C38 180 28 179 24 176 Z',
  lgp5: 'M66 64 L67 112 M108 58 L108 112 M149 66 L148 112 M22 112 C60 122 140 122 183 112 M24 86 C36 90 54 90 66 86 M24 100 C36 104 54 104 66 100 M67 80 C80 84 96 84 108 80 M67 96 C80 100 96 100 108 96 M108 82 C120 86 138 86 149 82 M108 98 C120 102 138 102 149 98 M149 88 C160 92 172 92 181 88 M149 102 C160 106 172 106 182 102',
  lgp6: 'M34 68 C40 58 54 56 61 64 M77 55 C84 46 98 46 103 55 M118 55 C124 48 138 48 143 59 M156 76 C162 68 172 72 177 84',
  lgp7: 'M18 124 C44 112 96 114 124 122 C140 127 142 146 126 150 C100 155 58 152 30 154 C18 154 14 136 18 124 Z',
  lgp8: 'M104 121 C109 130 109 142 104 150',
  lgp9: 'M34 174 L166 174 L163 204 L37 204 Z M44 274 L156 274 L156 292 L44 292 Z',
  lgpa: 'M100 208 L125 222.5 L125 251.5 L100 266 L75 251.5 L75 222.5 Z',
  lgpb: 'M30 160 C22 130 22 100 28 84 C30 72 36 64 44 62',
  lgpr: 'M43.4 189 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0 Z M67.4 189 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0 Z M97.4 189 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0 Z M127.4 189 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0 Z M151.4 189 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0 Z M33.4 138 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0 Z M57.4 140 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0 Z M81.4 139 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0 Z M55.4 277 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0 Z M139.4 277 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0 Z M51.4 230 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0 Z M143.4 230 a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0 Z',
  lgpu: 'M60 70 C64 80 66 96 64 110 L58 110 C60 96 58 82 54 72 Z M134 62 C140 74 142 92 140 108 L134 108 C136 92 134 76 128 64 Z M20 166 C40 170 70 172 100 170 L100 177 C70 179 40 177 20 174 Z',
  lgpw: 'M40 176 L58 204 M60 175 L80 204 M82 175 L102 204 M104 175 L124 204 M126 175 L146 204 M148 175 L163 196 M48 274 L60 292 M70 274 L82 292 M92 274 L104 292 M114 274 L126 292 M136 274 L148 292',
  lst0: 'M8 156 L72 156 L72 166 L64 166 L64 192 L74 192 L74 202 L6 202 L6 192 L16 192 L16 166 L8 166 Z',
  lst1: 'M40 56 C30 62 28 82 26 102 L20 156 L60 156 L54 102 C52 82 50 62 40 56 Z M32 44 a8 9 0 1 0 16 0 a8 9 0 1 0 -16 0 Z',
  lst2: 'M35 66 C18 52 6 26 4 2 C16 14 26 28 32 42 C25 31 21 19 21 9 C31 23 36 41 38 60 Z M45 66 C62 52 74 26 76 2 C64 14 54 28 48 42 C55 31 59 19 59 9 C49 23 44 41 42 60 Z M57 26 L60 26 L62 156 L59 156 Z',
  lst3: 'M34 92 L30 152 M40 88 L40 152 M46 92 L50 152 M18 172 L62 172 M18 182 L62 182',
}

const W = 1600
const H = 900
const HZ = 372
const DEG = 180 / Math.PI

// ------------------------------------------------------------------ utils
function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}
const f1 = (v: number) => {
  const s = String(Math.round(v * 10) / 10)
  return s === '-0' ? '0' : s
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// ------------------------------------------------------------------ sinks
// Every shape is an attribute-less element with one class; its geometry
// (d:path, cx/cy/r, x/y/width/height) and its paint live in the stylesheet,
// so each costs two names in the markup.
let css: string[] = []
let defs: string[] = []
let uid = 0
const add = (s: string) => css.push(s)
const cls = () => 'q' + (uid++).toString(36)
const P = (d: string, st: string) => { const c = cls(); add(`.${c}{d:path('${d}');${st}}`); return `<path class="${c}"/>` }
const C = (cx: number, cy: number, r: number, st: string) => { const c = cls(); add(`.${c}{cx:${f1(cx)}px;cy:${f1(cy)}px;r:${f1(r)}px;${st}}`); return `<circle class="${c}"/>` }
const E = (cx: number, cy: number, rx: number, ry: number, st: string) => { const c = cls(); add(`.${c}{cx:${f1(cx)}px;cy:${f1(cy)}px;rx:${f1(rx)}px;ry:${f1(ry)}px;${st}}`); return `<ellipse class="${c}"/>` }
const R = (x: number, y: number, w: number, h: number, st: string) => { const c = cls(); add(`.${c}{x:${f1(x)}px;y:${f1(y)}px;width:${f1(w)}px;height:${f1(h)}px;${st}}`); return `<rect class="${c}"/>` }
const G = (inner: string | string[], st: string) => { const c = cls(); add(`.${c}{${st}}`); return `<g class="${c}">${Array.isArray(inner) ? inner.join('') : inner}</g>` }
const T = (s: string, st: string) => { const c = cls(); add(`.${c}{${st}}`); return `<text class="${c}">${esc(s)}</text>` }
// shared gradients: stops are offset/colour pairs, offset 0 implied first
const stops = (S: (string | number)[][]) => S.map(([o, c, a]) => `<stop${o ? ` offset="${o}"` : ''} stop-color="${c}"${a !== undefined && a !== 1 ? ` stop-opacity="${a}"` : ''}/>`).join('')
const LG = (id: string, vertical: boolean, S: (string | number)[][]) => defs.push(`<linearGradient id="${id}"${vertical ? ' x2="0" y2="1"' : ''}>${stops(S)}</linearGradient>`)
const LGd = (id: string, S: (string | number)[][]) => defs.push(`<linearGradient id="${id}" x2="1" y2="1">${stops(S)}</linearGradient>`)
const RG = (id: string, S: (string | number)[][], attrs = '') => defs.push(`<radialGradient id="${id}"${attrs}>${stops(S)}</radialGradient>`)

// ------------------------------------------------------------------ geometry
const rp = (x: number, y: number, w: number, h: number) => `M${f1(x)} ${f1(y)} H${f1(x + w)} V${f1(y + h)} H${f1(x)} Z`
const cp = (cx: number, cy: number, r: number) => `M${f1(cx - r)} ${f1(cy)} a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0 a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0 Z`
const poly = (pts: number[][], close = true) => 'M' + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join(' L') + (close ? ' Z' : '')
const xfp = (pts: number[][], tx: number, ty: number, s: number, rot = 0, sy = s) => {
  const c = Math.cos(rot / DEG), n = Math.sin(rot / DEG)
  return pts.map(([x, y]) => [tx + x * s * c - y * sy * n, ty + x * s * n + y * sy * c])
}
const cloudD = (x: number, y: number, s: number) => {
  const p = (a: number, b: number) => `${f1(x + a * s)} ${f1(y + b * s)}`
  return `M${p(10, 30)} C${p(0, 30)} ${p(0, 16)} ${p(10, 16)} C${p(10, 6)} ${p(24, 2)} ${p(30, 10)} C${p(36, 0)} ${p(52, 2)} ${p(52, 14)} C${p(62, 14)} ${p(62, 30)} ${p(52, 30)} Z`
}

// ------------------------------------------------------------------ shared defs
function sharedDefs() {
  defs.push(
    '<filter id="tp-brush" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>',
    '<filter id="tp-brush2" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="9"/><feDisplacementMap in="SourceGraphic" scale="8" xChannelSelector="R" yChannelSelector="G"/></filter>',
    '<filter id="tp-spray" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="2" seed="2"/><feDisplacementMap in="SourceGraphic" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>',
    '<filter id="tp-paper"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .45 0 0 0 0 .4 0 0 0 -1.1 .62"/></filter>',
    '<filter id="tp-canvas"><feTurbulence type="fractalNoise" baseFrequency=".012 .18" numOctaves="2" seed="5"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 -.9 .5"/></filter>',
  )
}

// ================================================================== LIGHT
const LTOWERS = [
  { x0: 30, x1: 140, top: 130, back: true, crown: 'spire' },
  { x0: 236, x1: 330, top: 176, back: true, crown: 'dome' },
  { x0: 1290, x1: 1380, top: 160, back: true, crown: 'dome' },
  { x0: 1470, x1: 1580, top: 100, back: true, crown: 'spire' },
  { x0: 140, x1: 236, top: 74, crown: 'clock' },
  { x0: 0, x1: 130, top: 256, crown: 'mansard' },
  { x0: 196, x1: 340, top: 300, crown: 'dome' },
  { x0: 0, x1: 340, top: 620, crown: 'flat' },
  { x0: 1262, x1: 1400, top: 290, crown: 'dome' },
  { x0: 1400, x1: 1490, top: 220, crown: 'glass' },
  { x0: 1490, x1: 1600, top: 266, crown: 'mansard' },
  { x0: 1262, x1: 1600, top: 636, crown: 'flat' },
]
const GATE = { x: 800, y: 250, r: 116 }

function lightDefs() {
  LG('ls-sky', true, [[0, '#7FA9DA'], [0.3, '#B4CDEA'], [0.42, '#EADCC8'], [1, '#F2DCC8']])
  RG('ls-sun', [[0, '#FFF7E0', 0.95], [1, '#FFE6B0', 0]])
  LG('ls-city', true, [[0, '#93A9CF'], [1, '#D6DCE8']])
  LG('ls-haze', true, [[0, '#F4E6D4', 0], [0.75, '#F4E6D4', 0.6], [1, '#F4E6D4', 0.8]])
  LG('ls-sea', true, [[0, '#A9C3E2'], [0.18, '#7299CC'], [0.6, '#5A80B6'], [1, '#C7CFDC']])
  RG('ls-core', [[0, '#FFFFFF'], [0.25, '#D9F7FF'], [0.6, '#79D2F6'], [0.9, '#3A8FD6'], [1, '#2A6FB8']], ' fx=".42" fy=".4"')
  RG('ls-pulse', [[0, '#FFFFFF', 0.9], [0.5, '#BFF2FF', 0.35], [1, '#BFF2FF', 0]])
  LGd('ls-gold', [[0, '#FFF0B8'], [0.3, '#EBC25A'], [0.65, '#C99A2E'], [1, '#7A5716']])
  RG('ls-gem', [[0, '#FFFFFF'], [0.4, '#9BE7FF'], [1, '#2F8FD8']], ' fx=".35" fy=".3"')
  LG('ls-marble', false, [[0, '#7E7462'], [0.3, '#C8BCA4'], [0.65, '#EFE6D4'], [0.9, '#FFFDF6'], [1, '#FFE9C4']])
  LGd('ls-wing', [[0, '#FFE7A0'], [0.5, '#D9B24A'], [1, '#8A6420']])
  LG('ls-tower', false, [[0, '#CDBFA6'], [0.12, '#EDE3D0'], [0.85, '#F7F0E2'], [1, '#FFFFFF']])
  LG('ls-back', true, [[0, '#9EAFCD'], [1, '#C7D0E0']])
  LG('ls-ao', true, [[0, '#D8CDB9', 0], [1, '#C2B49C', 0.85]])
  RG('ls-dome', [[0, '#FFF1C0'], [0.45, '#E8BE58'], [1, '#8A6420']], ' cx=".65" cy=".35" r=".8"')
  LG('ls-red', true, [[0, '#E8505F'], [0.5, '#C8303F'], [1, '#8C1F2E']])
  LG('ls-redh', false, [[0, '#8C1F2E'], [0.3, '#D23B4C'], [0.6, '#E8505F'], [1, '#A8283A']])
  LG('ls-deck', true, [[0, '#3A4E80'], [1, '#141C34']])
  LG('ls-pier', true, [[0, '#4A5E8E', 0.9], [1, '#4A5E8E', 0]])
  RG('ls-bronze', [[0, '#FFE2A0'], [0.3, '#D9A048'], [0.7, '#9E6C24'], [1, '#5A3A10']], ' cx=".7" cy=".3" r=".9"')
  LG('ls-arm', false, [[0, '#5E3E12'], [0.5, '#A87632'], [0.85, '#D7A050'], [1, '#8A5E1E']])
  LGd('ls-steel', [[0, '#F7F9FC'], [0.5, '#B8C1D0'], [1, '#6E7890']])
  LG('ls-wrap', true, [[0, '#FBF4E6'], [1, '#CBBFA6']])
  LG('ls-canvas', true, [[0, '#FBF1E0'], [1, '#D9C9AE']])
  LG('ls-wall', true, [[0, '#5A2422', 0.75], [1, '#2A1010', 0.35]])
  RG('ls-lamp', [[0, '#FFE7A8', 0.55], [1, '#FFE7A8', 0]])
  RG('ls-vig', [[0.6, '#000', 0], [1, '#20140A', 0.32]], ' r=".75"')
  // the window pattern: an arched pane with a gold frame and a red sill
  defs.push(`<pattern id="ls-win" width="28" height="52" patternUnits="userSpaceOnUse"><path class="lpw1"/><path class="lpw2"/><path class="lpw3"/><path class="lpw4"/></pattern>`)
  add(`.lpw1{d:path('M8 40 V18 C8 10 20 10 20 18 V40 Z');fill:#4A6FA8}.lpw2{d:path('M8 22 V18 C8 10 20 10 20 18 V22 Z');fill:#9CC0E8}.lpw3{d:path('M6 18 C6 7 22 7 22 18');fill:none;stroke:#C9A227;stroke-width:2px}.lpw4{d:path('M6 41 H22 V44 H6 Z');fill:#C8303F}`)
  defs.push(`<pattern id="ls-brick" width="44" height="26" patternUnits="userSpaceOnUse"><path class="lpb"/></pattern>`)
  add(`.lpb{d:path('M0 0 H44 V12 H0 Z M22 13 H66 V25 H22 Z M-22 13 H21 V25 H-22 Z');fill:#9C3A34;stroke:#5E1F1C;stroke-width:1.5px}`)
  defs.push(`<pattern id="ls-fence" width="16" height="16" patternUnits="userSpaceOnUse"><path class="lpf"/></pattern>`)
  add(`.lpf{d:path('M0 0 L16 16 M16 0 L0 16');stroke:#8E97A8;stroke-width:1.6px}`)
  defs.push(`<pattern id="ls-awn" width="36" height="22" patternUnits="userSpaceOnUse"><path class="lpa"/></pattern>`)
  add(`.lpa{d:path('M0 0 H18 V16 C18 22 0 22 0 16 Z');fill:#D23B4C}`)
  defs.push(`<pattern id="ls-bal" width="12" height="12" patternUnits="userSpaceOnUse"><path class="lpl"/></pattern>`)
  add(`.lpl{d:path('M3 2 C3 6 6 6 6 10 M9 2 C9 6 6 6 6 10');fill:none;stroke:#2E3F6E;stroke-width:2.2px}`)
}

function towers(): string {
  const back: string[] = [], body: string[] = [], shade: string[] = [], rim: string[] = [], win: string[] = [], gold: string[] = [], domes: string[] = [], glass: string[] = [], red: string[] = [], marbleCrown: string[] = [], flags: string[] = []
  for (const t of LTOWERS) {
    const w = t.x1 - t.x0, cm = (t.x0 + t.x1) / 2
    ;(t.back ? back : body).push(rp(t.x0, t.top, w, H - t.top))
    if (!t.back) {
      shade.push(rp(t.x0, t.top, 14, H - t.top))
      rim.push(rp(t.x1 - 3, t.top, 3, H - t.top))
      if (t.crown !== 'flat') {
        win.push(rp(t.x0 + 16, t.top + 26, w - 30, Math.max(0, 600 - t.top - 26)))
        for (let y = t.top + 18; y < 600; y += 156) gold.push(rp(t.x0, y, w, 6))
      } else gold.push(rp(t.x0, t.top - 4, w, 8))
    }
    if (t.crown === 'dome' || t.crown === 'glass') {
      const d = `M${t.x0 + 6} ${t.top} C${t.x0 + 8} ${t.top - w * 0.62} ${t.x1 - 8} ${t.top - w * 0.62} ${t.x1 - 6} ${t.top} Z`
      ;(t.crown === 'glass' ? glass : domes).push(d)
      gold.push(rp(cm - 2, t.top - w * 0.46 - 34, 4, 36))
      flags.push(poly([[cm + 2, t.top - w * 0.46 - 34], [cm + 26, t.top - w * 0.46 - 26], [cm + 2, t.top - w * 0.46 - 18]]))
    }
    if (t.crown === 'spire') {
      marbleCrown.push(rp(t.x0 + 8, t.top - 22, w - 16, 22), rp(cm - 10, t.top - 70, 20, 24))
      domes.push(rp(cm - 22, t.top - 46, 44, 24), poly([[cm - 6, t.top - 70], [cm, t.top - 170], [cm + 6, t.top - 70]]))
    }
    if (t.crown === 'clock') {
      marbleCrown.push(rp(t.x0 + 8, t.top - 20, w - 16, 20))
      domes.push(`M${cm - 26} ${t.top - 20} C${cm - 24} ${t.top - 64} ${cm + 24} ${t.top - 64} ${cm + 26} ${t.top - 20} Z`)
      gold.push(rp(cm - 2, t.top - 92, 4, 40))
      flags.push(poly([[cm + 2, t.top - 92], [cm + 26, t.top - 84], [cm + 2, t.top - 76]]))
    }
    if (t.crown === 'mansard') red.push(poly([[t.x0 - 4, t.top], [t.x0 + 16, t.top - 40], [t.x1 - 16, t.top - 40], [t.x1 + 4, t.top]]))
  }
  const o: string[] = []
  o.push(P(back.join(' '), 'fill:url(#ls-back)'))
  o.push(P(body.join(' '), 'fill:url(#ls-tower)'))
  o.push(P(win.join(' '), 'fill:url(#ls-win)'))
  o.push(P(shade.join(' '), 'fill:#B9AA90;opacity:.55'))
  o.push(P(rim.join(' '), 'fill:#FFFFFF;opacity:.85'))
  o.push(P(marbleCrown.join(' '), 'fill:url(#ls-tower)'))
  o.push(P(domes.join(' '), 'fill:url(#ls-dome)'))
  o.push(P(glass.join(' '), 'fill:#CFE3F5;stroke:#C9A227;stroke-width:2px'))
  o.push(P(red.join(' '), 'fill:url(#ls-red)'))
  o.push(P(gold.join(' '), 'fill:#D9AF45'))
  // red-and-cream awnings over the street level, an AO wash below
  o.push(R(0, 536, 344, 20, 'fill:#FFF3E6'), R(0, 536, 344, 22, 'fill:url(#ls-awn)'))
  o.push(R(1256, 532, 344, 20, 'fill:#FFF3E6'), R(1256, 532, 344, 22, 'fill:url(#ls-awn)'))
  o.push(R(0, 600, 350, 300, 'fill:url(#ls-ao)'), R(1250, 600, 350, 300, 'fill:url(#ls-ao)'))
  const tw = G(o, 'filter:url(#tp-brush)')
  // red flags on the finials wave, unfiltered
  const fl = flags.map((d, i) => P(d, `fill:#D8303F;transform-box:fill-box;transform-origin:left center;animation:tp-flag ${f1(1.3 + i * 0.2)}s ease-in-out ${f1(-i * 0.4)}s infinite alternate`)).join('')
  add('@keyframes tp-flag{from{scale:1 1}to{scale:.72 .9}}')
  return tw + fl
}

function statues(): string {
  const X = [400, 548, 1052, 1200]
  const sc = 1.47
  const lift = 40
  const st: Record<string, string> = {
    lst0: 'fill:url(#ls-marble)', lst1: 'fill:url(#ls-marble)',
    lst2: 'fill:url(#ls-wing);stroke:#7A5716;stroke-width:1px;transform-box:fill-box;transform-origin:50% 90%;scale:1.32 1.06',
    lst3: 'fill:none;stroke:#9C907A;stroke-width:1.6px;opacity:.7',
  }
  const cl: Record<string, string> = {}
  for (const k of ['lst2', 'lst0', 'lst1', 'lst3']) { cl[k] = cls(); add(`.${cl[k]}{d:path('${PD[k]}');${st[k]}}`) }
  // gilded highlights along the wing tops, rim light on the sun side
  const hi = cls(), rim = cls()
  add(`.${hi}{d:path('M35 62 C20 50 9 28 6 6 M45 62 C60 50 71 28 74 6');fill:none;stroke:#FFF2B8;stroke-width:1.6px;opacity:.85;transform-box:fill-box;transform-origin:50% 90%;scale:1.32 1.06}`)
  add(`.${rim}{d:path('M47 60 C51 70 53 86 55 104 L60 154 M46 40 C48 44 48 48 46 52');fill:none;stroke:#FFF6DC;stroke-width:2px;opacity:.9}`)
  const inner = ['lst2'].map((k) => `<path class="${cl[k]}"/>`).join('') + `<path class="${hi}"/>` + ['lst0', 'lst1', 'lst3'].map((k) => `<path class="${cl[k]}"/>`).join('') + `<path class="${rim}"/>`
  // higher stepped plinths on the deck
  let ped = ''
  for (const x of X) ped += `M${x - 50} 432 H${x + 50} V420 H${x - 50} Z M${x - 42} 420 H${x + 42} V${432 - lift} H${x - 42} Z M${x - 48} ${432 - lift} H${x + 48} V${426 - lift} H${x - 48} Z `
  const peds = P(ped, 'fill:url(#ls-marble);stroke:#9C907A;stroke-width:1.5px')
  return G([peds, ...X.map((x) => G(inner, `transform:translate(${f1(x - 40 * sc)}px,${f1(432 - lift - 202 * sc)}px) scale(${sc})`))], 'filter:url(#tp-brush)')
}

function gate(): string {
  const o: string[] = []
  const g = GATE
  o.push(E(g.x, 380, 128, 34, 'fill:none;stroke:#E8C86A;stroke-width:10px;opacity:.3;filter:blur(6px)'))
  o.push(C(g.x, g.y, 150, 'fill:#8FE0FF;opacity:.45;filter:blur(30px)'))
  o.push(C(g.x, g.y, 110, 'fill:url(#ls-core)'))
  // unfiltered pulse and swirl over the core
  o.push(C(g.x, g.y, 104, `fill:url(#ls-pulse);transform-origin:${g.x}px ${g.y}px;animation:tp-pulse 4.6s ease-in-out infinite alternate`))
  add('@keyframes tp-pulse{from{opacity:.35;scale:.9}to{opacity:1;scale:1.04}}')
  o.push(P(`M${g.x - 70} ${g.y + 10} C${g.x - 60} ${g.y - 60} ${g.x + 40} ${g.y - 70} ${g.x + 70} ${g.y - 10} M${g.x - 40} ${g.y + 50} C${g.x} ${g.y + 80} ${g.x + 60} ${g.y + 40} ${g.x + 60} ${g.y + 10}`, `fill:none;stroke:#FFFFFF;stroke-width:3px;opacity:.45;transform-origin:${g.x}px ${g.y}px;animation:tp-spin 18s linear infinite`))
  add('@keyframes tp-spin{to{rotate:360deg}}')
  let ck = ''
  ;[18, 78, 138].forEach((a, i) => {
    const r = a / DEG, n = 12, len = 170, pts: number[][] = []
    for (let k = 0; k <= n; k++) { const t = -len / 2 + (k / n) * len, oo = (k % 2 ? 1 : -1) * 9; pts.push([g.x + t * Math.cos(r) - oo * Math.sin(r), g.y + t * Math.sin(r) + oo * Math.cos(r)]) }
    ck += poly(pts, false) + ' '
  })
  o.push(P(ck, 'fill:none;stroke:#BFF2FF;stroke-width:7px;opacity:.22;stroke-linejoin:round'))
  o.push(P(ck, 'fill:none;stroke:#FFFFFF;stroke-width:1.8px;opacity:.85;stroke-linejoin:round;animation:tp-zap 1.7s steps(1,end) infinite'))
  add('@keyframes tp-zap{0%{opacity:1}30%{opacity:.2}45%{opacity:.9}70%{opacity:.1}100%{opacity:.7}}')
  return o.join('')
}

function ring(): string {
  const g = GATE
  const C2 = 2 * Math.PI * 132
  const o: string[] = []
  o.push(C(g.x + 4, g.y + 6, 132, 'fill:none;stroke:#3A2A10;stroke-width:30px;opacity:.35;filter:blur(6px)'))
  o.push(C(g.x, g.y, 132, 'fill:none;stroke:url(#ls-gold);stroke-width:26px'))
  o.push(C(g.x, g.y, 132, `fill:none;stroke:#5A3F10;stroke-width:26px;stroke-dasharray:2.4 ${f1(C2 / 24 - 2.4)};opacity:.8`))
  o.push(C(g.x, g.y, 120, 'fill:none;stroke:#FFF1C2;stroke-width:2.5px;opacity:.9'))
  o.push(C(g.x, g.y, 145, 'fill:none;stroke:#6A4A12;stroke-width:2px'))
  let gm = ''
  for (let k = 0; k < 8; k++) { if (k === 4) continue; const a = (-90 + k * 45) / DEG; gm += cp(g.x + 132 * Math.cos(a), g.y + 132 * Math.sin(a), 7.5) + ' ' }
  const out = G(o, 'filter:url(#tp-brush)')
  return out + P(gm, 'fill:#7FE0FF;opacity:.55;filter:blur(5px)') + P(gm, 'fill:url(#ls-gem);stroke:#2E5A8A;stroke-width:1.5px')
}

function ship(): string {
  const x = 560, y = 368
  const o = [
    P(`M${x} ${y - 16} H${x + 110} L${x + 100} ${y} H${x + 10} Z`, 'fill:url(#ls-red)'),
    P(`M${x + 2} ${y - 20} H${x + 108} V${y - 15} H${x + 2} Z`, 'fill:#2E3F6E'),
    P(`M${x + 30} ${y - 22} L${x + 30} ${y - 86} L${x + 70} ${y - 26} Z M${x + 74} ${y - 22} L${x + 74} ${y - 74} L${x + 104} ${y - 26} Z`, 'fill:#FFF8EE;stroke:#C9BFA8;stroke-width:1px'),
    P(`M${x + 30} ${y - 86} L${x + 46} ${y - 80} L${x + 30} ${y - 74} Z`, 'fill:#D8303F'),
  ]
  add('@keyframes tp-sail{from{translate:-420px 0}to{translate:900px 0}}')
  return G(o, 'animation:tp-sail 46s linear -14s infinite')
}

function airships(): string {
  const big = (x: number, y: number, s: number, dir: number) => {
    const d = (pts: string) => pts
    const o = [
      P(`M${x - 130 * s} ${y} C${x - 110 * s} ${y - 44 * s} ${x + 110 * s} ${y - 44 * s} ${x + 140 * s} ${y} C${x + 110 * s} ${y + 40 * s} ${x - 110 * s} ${y + 40 * s} ${x - 130 * s} ${y} Z`, 'fill:url(#ls-red)'),
      P(`M${x - 120 * s} ${y - 4 * s} C${x - 40 * s} ${y - 12 * s} ${x + 60 * s} ${y - 12 * s} ${x + 130 * s} ${y - 4 * s}`, 'fill:none;stroke:#F2C55E;stroke-width:3px;opacity:.9'),
      P(`M${x - 100 * s} ${y - 26 * s} C${x - 20 * s} ${y - 36 * s} ${x + 60 * s} ${y - 36 * s} ${x + 110 * s} ${y - 22 * s}`, 'fill:none;stroke:#F59AA4;stroke-width:3px;opacity:.7'),
      P(`M${x - 128 * s} ${y} L${x - 160 * s} ${y - 26 * s} L${x - 150 * s} ${y} L${x - 160 * s} ${y + 26 * s} Z`, 'fill:#2E3F6E'),
      P(rp(x - 30 * s, y + 34 * s, 60 * s, 14 * s), 'fill:#6A1622'),
      P(`M${x - 160 * s} ${y + 6} C${x - 180 * s} ${y + 18} ${x - 200 * s} ${y - 4} ${x - 230 * s} ${y + 10}`, 'fill:none;stroke:#E8789A;stroke-width:3px'),
    ]
    return o
  }
  add('@keyframes tp-fly{from{translate:-700px 0}to{translate:1400px 0}}@keyframes tp-fly2{from{translate:600px 0}to{translate:-1400px 0}}')
  return G(big(520, 100, 1, 1), 'animation:tp-fly 120s linear -43s infinite') + G(big(1080, 190, 0.5, -1), 'opacity:.8;animation:tp-fly2 150s linear -50s infinite')
}

function bridge(): string {
  const o: string[] = []
  let piers = ''
  for (let x = 380; x < 1260; x += 150) piers += `M${x} 468 H${x + 20} V560 H${x} Z M${x - 50} 468 C${x - 40} 500 ${x - 10} 504 ${x} 504 M${x + 20} 504 C${x + 30} 504 ${x + 60} 500 ${x + 70} 468 `
  o.push(P(piers, 'fill:url(#ls-pier);stroke:#4A5E8E;stroke-width:3px;stroke-opacity:.5'))
  o.push(R(330, 420, 940, 14, 'fill:url(#ls-bal)'))
  o.push(R(330, 432, 940, 36, 'fill:url(#ls-deck)'))
  o.push(R(330, 432, 940, 3, 'fill:#D9B24A'))
  let pen = ''
  for (let x = 340; x < 1260; x += 26) pen += `M${x} 468 H${x + 16} L${x + 8} 486 Z `
  o.push(P(pen, 'fill:#C8303F'))
  let posts = '', lamps = ''
  for (const x of [470, 620, 700, 900, 980, 1130]) { posts += rp(x - 1.5, 384, 3, 48) + ' '; lamps += cp(x, 380, 5) + ' ' }
  o.push(P(posts, 'fill:#C9A227'))
  o.push(P(lamps, 'fill:#7FE0FF;opacity:.6;filter:blur(4px)'), P(lamps, 'fill:url(#ls-gem)'))
  return G(o, 'filter:url(#tp-brush)')
}

function farCity(): string {
  let d = '', dm = ''
  for (const [xa, xb] of [[300, 700], [900, 1300]]) {
    let x = xa, i = xa
    while (x < xb) {
      const w = 16 + Math.floor(hash(i, 1, 7) * 34)
      const dd = Math.max(0, Math.min(1, (Math.abs(x + w / 2 - 800) - 100) / 400))
      const h = 24 + dd * 90 + hash(i, 2, 7) * 50
      d += rp(x, HZ - h, w, h) + ' '
      if (w > 24 && hash(i, 3, 7) < 0.5) dm += `M${x + 3} ${f1(HZ - h)} C${x + 5} ${f1(HZ - h - w * 0.55)} ${x + w - 5} ${f1(HZ - h - w * 0.55)} ${x + w - 3} ${f1(HZ - h)} Z `
      else d += poly([[x + w / 2 - 2, HZ - h], [x + w / 2, HZ - h - 26], [x + w / 2 + 2, HZ - h]]) + ' '
      x += w + Math.floor(hash(i, 4, 7) * 5)
      i++
    }
  }
  return G([P(d, 'fill:url(#ls-city)'), P(dm, 'fill:#E8C878')], 'filter:blur(1.2px)')
}

function gauntlets(): string {
  const order = ['lgp0', 'lgp1', 'lgp2', 'lgp9', 'lgpw', 'lgp4', 'lgp5', 'lgp6', 'lgp7', 'lgp8', 'lgpr', 'lgpb']
  const st: Record<string, string> = {
    lgp0: 'fill:url(#ls-arm);stroke:#2A1C08;stroke-width:2.5px', lgp1: 'fill:url(#ls-steel);stroke:#2A2F3A;stroke-width:2px', lgp2: 'fill:#F2F5FA',
    lgp9: 'fill:url(#ls-wrap);stroke:#6E6450;stroke-width:1.5px', lgpw: 'fill:none;stroke:#A8987A;stroke-width:2px',
    lgp4: 'fill:url(#ls-bronze);stroke:#2A1C08;stroke-width:3px', lgp5: 'fill:none;stroke:#3A2408;stroke-width:2.6px;stroke-linecap:round;opacity:.85',
    lgp6: 'fill:none;stroke:url(#ls-steel);stroke-width:9px;stroke-linecap:round', lgp7: 'fill:url(#ls-steel);stroke:#2A2F3A;stroke-width:2px',
    lgp8: 'fill:none;stroke:#2A2F3A;stroke-width:2px', lgpr: 'fill:#F2F5FA;stroke:#4A5060;stroke-width:.8px', lgpb: 'fill:none;stroke:#FFE9B0;stroke-width:4px;stroke-linecap:round;opacity:.8',
  }
  const cl: Record<string, string> = {}
  for (const k of [...order, 'lgp3', 'lgpu', 'lgpa']) { cl[k] = cls(); add(`.${cl[k]}{d:path('${PD[k]}');${st[k] || ''}}`) }
  add(`.${cl.lgp3}{fill:#D23B4C;opacity:.92}.${cl.lgpu}{fill:#3F7FD0;opacity:.92}.${cl.lgpa}{fill:url(#ls-gem);stroke:#E8FBFF;stroke-width:2px}`)
  const one = order.map((k) => `<path class="${cl[k]}"/>`).join('')
  const paint = `<path class="${cl.lgp3}"/><path class="${cl.lgpu}"/>`
  const gem = `<path class="${cl.lgpa}"/>`
  const T1 = 'transform:translate(-2px,566px) scale(1.04)', T2 = 'transform:translate(426px,566px) scale(-1.04,1.04)'
  const o: string[] = []
  o.push(R(-6, 866, 480, 14, 'fill:#D9AF45'), R(-6, 880, 480, 20, 'fill:#1F2A4A'))
  o.push(E(104, 872, 104, 10, 'fill:#3A2A18;opacity:.45;filter:blur(6px)'), E(320, 872, 104, 10, 'fill:#3A2A18;opacity:.45;filter:blur(6px)'))
  o.push(G(one, T1), G(one, T2))
  const solid = G(o, 'filter:url(#tp-brush)')
  const sprayed = G([G(paint, T1), G(paint, T2)], 'filter:url(#tp-spray)')
  // gems and their pulsing glow, unfiltered
  const glow = C(-2 + 100 * 1.04, 566 + 237 * 1.04, 40, 'fill:url(#ls-pulse);animation:tp-pulse 2.6s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:center') + C(426 - 100 * 1.04, 566 + 237 * 1.04, 40, 'fill:url(#ls-pulse);animation:tp-pulse 2.6s ease-in-out -1.3s infinite alternate;transform-box:fill-box;transform-origin:center')
  return solid + sprayed + G(gem, T1) + G(gem, T2) + glow
}

function fightCorner(): string {
  const o: string[] = []
  o.push(R(1256, 690, 344, 156, 'fill:url(#ls-brick)'), R(1256, 690, 344, 156, 'fill:url(#ls-wall)'))
  o.push(R(1262, 556, 338, 134, 'fill:url(#ls-fence)'), R(1262, 552, 338, 5, 'fill:#7C879C'))
  o.push(R(1240, 840, 360, 34, 'fill:url(#ls-canvas)'))
  o.push(P('M1240 850 H1600 M1240 862 H1600', 'fill:none;stroke:#C9B898;stroke-width:1.5px;stroke-dasharray:6 4'))
  o.push(R(1240, 872, 360, 28, 'fill:url(#ls-red)'), R(1240, 882, 360, 5, 'fill:#FFF3E6'))
  // ropes: a corner post with padded turnbuckles, three ropes each way
  let r1 = '', r2 = '', hl = ''
  for (let k = 0; k < 3; k++) {
    const y = 704 + k * 40
    r1 += `M1320 ${y} L1600 ${y - 30} `
    hl += `M1330 ${y - 4} L1600 ${y - 33} `
    r2 += `M1312 ${y} L1244 ${y + 170} `
  }
  o.push(P(r2, 'fill:none;stroke:#8C1F2E;stroke-width:9px;stroke-linecap:round'))
  o.push(P(r1, 'fill:none;stroke:#C8303F;stroke-width:10px;stroke-linecap:round'), P(hl, 'fill:none;stroke:#F58E98;stroke-width:3px;stroke-linecap:round'))
  o.push(R(1306, 676, 24, 170, 'fill:url(#ls-steel)'), R(1302, 668, 32, 10, 'fill:#D9AF45'))
  o.push(P(`${rp(1300, 692, 36, 24)} ${rp(1300, 732, 36, 24)} ${rp(1300, 772, 36, 24)}`, 'fill:url(#ls-redh)'))
  // stool, bucket with sponge, towel over the rope, wraps on a line
  o.push(P('M1368 778 H1452 V792 H1368 Z M1374 792 L1366 840 L1374 840 L1382 792 Z M1438 792 L1446 840 L1454 840 L1446 792 Z M1382 818 H1440 V822 H1382 Z', 'fill:#1F2A4A'))
  o.push(P('M1470 802 H1520 L1514 840 H1476 Z', 'fill:url(#ls-steel)'), P('M1472 800 C1474 776 1516 776 1518 800', 'fill:none;stroke:#1F2A4A;stroke-width:3px'), E(1495, 800, 14, 5, 'fill:#E8C45A'))
  o.push(P('M1532 664 L1558 660 L1562 728 L1536 732 Z', 'fill:#FFFFFF'), P('M1550 662 L1558 660 L1562 728 L1553 730 Z', 'fill:#D8CDB8'))
  o.push(P('M1286 528 L1440 534', 'fill:none;stroke:#1F2A4A;stroke-width:2px'))
  o.push(P([1300, 1324, 1352, 1380, 1408].map((x, i) => `M${x} ${531 + i} C${x + 8} ${560 + i} ${x - 4} ${580} ${x + 4} ${575 + (i % 2) * 14} L${x + 12} ${575 + (i % 2) * 14} C${x + 4} ${580} ${x + 16} ${560 + i} ${x + 9} ${531 + i} Z`).join(' '), 'fill:#D23B4C'))
  // the hanging lamp and its warm pool
  o.push(P('M1450 690 V712 M1430 726 L1438 712 H1462 L1470 726 Z', 'fill:#1F2A4A;stroke:#1F2A4A;stroke-width:2px'))
  // torn fight-night poster
  const PO = (pts: number[][]) => xfp(pts, 1414, 346, 1)
  o.push(P(poly(PO([[0, 0], [158, 0], [164, 9], [171, 5], [176, 18], [170, 25], [180, 33], [180, 184], [0, 184]])), 'fill:#F7E6CF;stroke:#A8283A;stroke-width:5px'))
  o.push(P('M1434 440 V408 C1434 394 1446 392 1449 402 C1451 390 1463 390 1465 402 C1467 390 1479 390 1481 402 C1484 392 1496 394 1496 408 V436 C1476 446 1454 446 1434 440 Z', 'fill:#D23B4C;stroke:#5A1018;stroke-width:3px'), P('M1440 418 H1478 M1449 402 V412 M1465 402 V412', 'fill:none;stroke:#5A1018;stroke-width:2.5px;stroke-linecap:round'))
  o.push(P('M1514 440 V408 C1514 394 1526 392 1529 402 C1531 390 1543 390 1545 402 C1547 390 1559 390 1561 402 C1564 392 1576 394 1576 408 V436 C1556 446 1534 446 1514 440 Z', 'fill:#2E3F6E;stroke:#141C34;stroke-width:3px'), P('M1538 418 H1570 M1529 402 V412 M1545 402 V412', 'fill:none;stroke:#141C34;stroke-width:2.5px;stroke-linecap:round'))
  o.push(P(poly([[1505, 446], [1512, 464], [1531, 464], [1516, 475], [1522, 494], [1505, 482], [1488, 494], [1494, 475], [1479, 464], [1498, 464]]), 'fill:#D9AF45'))
  o.push(R(1430, 506, 148, 8, 'fill:#C8303F'))
  const solid = G(o, 'filter:url(#tp-brush)')
  const pool = E(1450, 800, 150, 110, 'fill:url(#ls-lamp)') + C(1450, 728, 6, 'fill:#FFF3C4')
  // the heavy bag swings, unfiltered
  const bag = G([
    P('M1237 430 V474', 'fill:none;stroke:#7C879C;stroke-width:3px'),
    P('M1218 488 C1218 470 1256 470 1256 488 V602 C1256 620 1218 620 1218 602 Z', 'fill:url(#ls-redh)'),
    R(1218, 514, 38, 6, 'fill:#D9AF45'), R(1218, 580, 38, 6, 'fill:#D9AF45'),
  ], 'transform-origin:1237px 430px;animation:tp-sway 3.2s ease-in-out infinite alternate')
  add('@keyframes tp-sway{from{rotate:-2.2deg}to{rotate:2.2deg}}')
  return solid + pool + bag
}

function banners(): string {
  const B = [{ x: 330, y: 340, n: 150 }, { x: 70, y: 330, n: 130 }, { x: 1272, y: 340, n: 130 }, { x: 1540, y: 300, n: 110 }]
  return B.map((b, i) => G([
    P(rp(b.x - 22, b.y - 4, 44, 5), 'fill:#C9A227'),
    P(`M${b.x - 16} ${b.y} H${b.x + 16} V${b.y + b.n} L${b.x} ${b.y + b.n - 16} L${b.x - 16} ${b.y + b.n} Z`, 'fill:url(#ls-redh)'),
    P(rp(b.x - 16, b.y + 10, 32, 4), 'fill:#E3C565'),
  ], `transform-origin:${b.x}px ${b.y}px;animation:tp-sway ${f1(5 + i * 0.7)}s ease-in-out ${f1(-i * 1.3)}s infinite alternate`)).join('')
}

function clock(): string {
  const x = 188, y = 128
  return C(x, y, 22, 'fill:#FFF6E8;stroke:#C9A227;stroke-width:5px') +
    P(`M${x} ${y} L${x + 14} ${y - 6}`, `fill:none;stroke:#1F2A4A;stroke-width:3px;stroke-linecap:round;transform-origin:${x}px ${y}px;animation:tp-spin 40s linear infinite`) +
    P(`M${x} ${y} L${x - 4} ${y + 10}`, `fill:none;stroke:#8C1F2E;stroke-width:3.5px;stroke-linecap:round;transform-origin:${x}px ${y}px;animation:tp-spin 480s linear infinite`)
}

function lightScene(): string {
  lightDefs()
  const o: string[] = []
  o.push(R(0, 0, W, H, 'fill:url(#ls-sky)'))
  o.push(C(1250, 90, 190, 'fill:url(#ls-sun)'), C(1250, 90, 40, 'fill:#FFF8E6'))
  o.push(G([E(260, 70, 150, 16, 'fill:#FFFFFF'), E(700, 112, 120, 12, 'fill:#FFF4E4'), E(1060, 188, 160, 14, 'fill:#FFFFFF'), E(380, 190, 90, 9, 'fill:#FFFFFF;opacity:.7')], 'filter:url(#tp-brush2) blur(4px);opacity:.85'))
  o.push(farCity())
  o.push(R(0, 200, W, HZ - 200, 'fill:url(#ls-haze)'))
  o.push(R(0, HZ, W, H - HZ, 'fill:url(#ls-sea)'))
  o.push(P('M250 380 H560 M300 394 H500 M560 388 H700 M100 402 H230 M340 412 H460 M900 384 H1180 M1000 398 H1300', 'fill:none;stroke:#FFFFFF;stroke-width:2.5px;opacity:.7;filter:blur(2px)'))
  o.push(airships())
  o.push(gate())
  o.push(ship())
  o.push(ring())
  o.push(bridge())
  o.push(statues())
  o.push(towers())
  o.push(clock())
  o.push(banners())
  o.push(fightCorner())
  o.push(gauntlets())
  o.push(R(0, 0, W, H, 'filter:url(#tp-canvas);opacity:.12;mix-blend-mode:overlay'), R(0, 0, W, H, 'filter:url(#tp-paper);opacity:.45;mix-blend-mode:multiply'), R(0, 0, W, H, 'fill:url(#ls-vig)'))
  return o.join('')
}

// ================================================================== DARK
function darkDefs() {
  LG('ds-sky', true, [[0, '#211A2C'], [0.2, '#0C0E10'], [0.62, '#122016'], [1, '#26481C']])
  LG('ds-shaft', true, [[0, '#FFE7B0', 0.26], [0.55, '#D9F0C0', 0.07], [1, '#D9F0C0', 0]])
  LG('ds-tier', true, [[0, '#0E100E'], [0.55, '#151E14'], [1, '#22401C', 0.2]])
  LG('ds-rust', true, [[0, '#B08060'], [0.45, '#6B4A33'], [1, '#2A1C12']])
  LG('ds-rusth', false, [[0, '#2A1C12'], [0.5, '#8A6448'], [1, '#2A1C12']])
  LG('ds-stack', true, [[0, '#1E1B22'], [0.6, '#232A24'], [1, '#2E4A2C']])
  RG('ds-fanl', [[0, '#F0FFD0'], [0.35, '#B6EC6E'], [0.75, '#5EAE36'], [1, '#2A5A1A']])
  RG('ds-gspill', [[0, '#7FD13B', 0.45], [1, '#7FD13B', 0]])
  RG('ds-pspill', [[0, '#FF3EA5', 0.32], [1, '#FF3EA5', 0]])
  RG('ds-aspill', [[0, '#FFB347', 0.6], [1, '#FFB347', 0]])
  RG('ds-vspill', [[0, '#B06CFF', 0.6], [1, '#B06CFF', 0]])
  RG('ds-cpuff', [[0, '#2EC4F1', 0.5], [1, '#2EC4F1', 0]])
  RG('ds-ppuff', [[0, '#FF3EA5', 0.5], [1, '#FF3EA5', 0]])
  RG('ds-smoke', [[0, '#C9D8C0', 0.45], [1, '#C9D8C0', 0]])
  LG('ds-hull', true, [[0, '#B4C2D2'], [0.3, '#7A889C'], [0.7, '#4A5668'], [1, '#1E252E']])
  LGd('ds-fin', [[0, '#FF8CC6'], [0.6, '#FF3EA5'], [1, '#9E1660']])
  LG('ds-cyan', true, [[0, '#9AF0FF'], [0.5, '#2EC4F1'], [1, '#147A9E']])
  LG('ds-pinkb', true, [[0, '#FF8CC6'], [0.45, '#FF3EA5'], [1, '#B01868']])
  RG('ds-gren', [[0, '#FFC2E2'], [0.3, '#FF5DB4'], [0.75, '#D01E80'], [1, '#6A0C40']], ' fx=".38" fy=".32"')
  LG('ds-steel', true, [[0, '#E2E6EC'], [0.5, '#9AA2B0'], [1, '#4A5260']])
  LG('ds-grey', false, [[0, '#4E5156'], [0.4, '#8E9196'], [1, '#B4B7BC']])
  LG('ds-paperp', true, [[0, '#F3E9DA'], [1, '#CFC2AE']])
  LG('ds-wood', true, [[0, '#7A5238'], [1, '#3E2A1D']])
  RG('ds-vig', [[0.6, '#000', 0], [1, '#000', 0.5]], ' r=".75"')
  defs.push(`<pattern id="ds-win" width="22" height="16" patternUnits="userSpaceOnUse"><path class="dpw"/></pattern>`)
  add(`.dpw{d:path('M3 4 H7 V9 H3 Z M13 4 H17 V9 H13 Z');fill:#F5C26B}`)
  defs.push(`<pattern id="ds-brick" width="40" height="22" patternUnits="userSpaceOnUse"><path class="dpb"/></pattern>`)
  add(`.dpb{d:path('M0 0 H40 M0 11 H40 M20 0 V11 M0 11 V22');fill:none;stroke:#000;stroke-width:1.6px;opacity:.55}`)
  defs.push(`<pattern id="ds-rail" width="20" height="18" patternUnits="userSpaceOnUse"><path class="dpr"/></pattern>`)
  add(`.dpr{d:path('M0 2 H20 M2 2 V18 M12 2 V18 M2 10 C5 4 9 4 12 10 C15 16 19 16 22 10');fill:none;stroke:#7A5238;stroke-width:2px}`)
  defs.push(`<pattern id="ds-rain" width="60" height="90" patternUnits="userSpaceOnUse"><path class="dpn"/></pattern>`)
  add(`.dpn{d:path('M10 0 L4 22 M44 40 L38 62 M30 70 L26 84');fill:none;stroke:#9FB89A;stroke-width:1.3px;opacity:.3}`)
}

function upperCity(): string {
  let d = '', sp = ''
  let x = 250, i = 0
  while (x < 1350) {
    const w = 16 + Math.floor(hash(i, 1, 27) * 36)
    const h = 20 + hash(i, 2, 27) * 76 + (Math.abs(x - 800) < 160 ? 16 : 0)
    d += rp(x, 144 - h, w, h + 2) + ' '
    if (hash(i, 3, 27) < 0.45) sp += poly([[x + w / 2 - 3, 144 - h], [x + w / 2, 144 - h - 22], [x + w / 2 + 3, 144 - h]]) + ' '
    x += w + Math.floor(hash(i, 4, 27) * 5)
    i++
  }
  return [
    E(800, 120, 560, 80, 'fill:#F5C26B;opacity:.18;filter:blur(30px)'),
    P(d + sp, 'fill:#1E1A24'),
    P(d, 'fill:url(#ds-win);opacity:.85'),
    R(240, 144, 1120, 16, 'fill:#1A1620'),
    P('M240 162 H1360', 'fill:none;stroke:#F5C26B;stroke-width:4px;stroke-dasharray:3 14;opacity:.9'),
  ].join('')
}

// shanty stacks on both walls: rust-rimmed shacks, ironwork walkways,
// ladders, lit windows; a bare wall low on the left for the colonnade
function stacks(): string {
  let body = '', rims = '', walks = '', rails = '', ladders = '', amber = '', green = '', pink = '', rimG = '', warm = ''
  for (const side of [0, 1]) {
    for (let L = 0; L < 9; L++) {
      const y0 = 30 + L * 98
      const ext = 220 + 110 * hash(L, side + 1, 3) + (L < 2 ? 40 : 0)
      const X = (x: number, w: number) => (side === 0 ? x : W - x - w)
      if (side === 0 && y0 >= 590) { body += rp(0, y0, 330, 98) + ' '; continue }
      let x = 0
      while (x < ext) {
        const w = Math.min(46 + Math.floor(hash(x, L * 7 + side * 100, 5) * 60), ext - x)
        const top = y0 + (hash(x, L, side + 6) < 0.3 ? 14 : 0)
        body += rp(X(x, w - 6), top, w - 6, 66 - (top - y0)) + ' '
        rims += rp(X(x, w - 6), top - 3, w - 6, 4) + ' '
        const ex = side === 0 ? x + w - 9 : W - x - w + 6
        warm += rp(ex, top, 3, 66 - (top - y0)) + ' '
        for (let k = 10; k < w - 18; k += 22) {
          const h = hash(x + k, L, side * 31 + 21)
          if (h < 0.82) {
            const wx = X(x + k, 10)
            const r = rp(wx, top + 24, 10, 14) + ' '
            const c = hash(x + k, L, 23)
            if (c < 0.55) amber += r
            else if (c < 0.85) green += r
            else pink += r
          }
        }
        x += w
      }
      walks += rp(X(0, ext + 24), y0 + 66, ext + 24, 7) + ' '
      warm += rp(X(0, ext + 24), y0 + 64, ext + 24, 2) + ' '
      rails += rp(X(0, ext + 24), y0 + 48, ext + 24, 18) + ' '
      rimG += `M${side === 0 ? ext + 24 : W - ext - 24} ${y0 + 73} V${y0 + 98} `
      if (L % 2 === 1) { const lx = side === 0 ? ext + 6 : W - ext - 18; ladders += `M${lx} ${y0 + 66} V${y0 + 166} M${lx + 12} ${y0 + 66} V${y0 + 166} ` ; for (let k = y0 + 76; k < y0 + 166; k += 12) ladders += `M${lx} ${k} H${lx + 12} ` }
    }
  }
  return [
    P(body, 'fill:url(#ds-stack)'),
    P(body, 'fill:url(#ds-brick)'),
    P(rims, 'fill:#7A5238'),
    P(rails, 'fill:url(#ds-rail)'),
    P(walks, 'fill:url(#ds-rust)'),
    P(ladders, 'fill:none;stroke:#6B4A33;stroke-width:3px'),
    P(rimG, 'fill:none;stroke:#7FD13B;stroke-width:3px;opacity:.5'),
    P(warm, 'fill:#F5C26B;opacity:.45'),
    G([P(amber, 'fill:#FFB347'), P(green, 'fill:#A8E05F'), P(pink, 'fill:#FF5DC8')], 'filter:drop-shadow(0 0 5px #FFB34799)'),
  ].join('')
}

function backTier(): string {
  let d = ''
  let x = 480, i = 0
  while (x < 1120) {
    const w = 30 + Math.floor(hash(i, 1, 41) * 60)
    const h = 80 + hash(i, 2, 41) * 180
    d += rp(x, 660 - h, w, h) + ' '
    if (hash(i, 3, 41) < 0.5) d += rp(x + w - 14, 660 - h - 30, 8, 30) + ' '
    x += w + 6
    i++
  }
  return P(d, 'fill:url(#ds-tier);filter:blur(1.5px)')
}

function pipesFans(): string {
  const o: string[] = []
  o.push(R(0, 318, 410, 32, 'fill:url(#ds-rust)'), P(`${rp(80, 312, 16, 44)} ${rp(230, 312, 16, 44)} ${rp(392, 312, 18, 44)}`, 'fill:#5A3E2A'))
  o.push(R(1234, 110, 28, 790, 'fill:url(#ds-rusth)'), P(`${rp(1228, 290, 40, 14)} ${rp(1228, 640, 40, 14)}`, 'fill:#5A3E2A'))
  for (const [x, y, r] of [[250, 334, 20], [1248, 470, 16]] as number[][])
    o.push(P(`${cp(x, y, r)} M${x - r} ${y} H${x + r} M${x} ${y - r} V${y + r}`, `fill:none;stroke:#9A6E4E;stroke-width:4px;transform-origin:${x}px ${y}px;animation:tp-spin 14s linear infinite`))
  // steam puffs from the valves, unfiltered radial gradients
  for (const [x, y, d] of [[264, 300, 6], [1226, 440, 7.5]] as number[][])
    o.push(C(x, y, 34, `fill:url(#ds-smoke);transform-origin:${x}px ${y}px;animation:tp-steam ${d}s ease-out infinite`))
  add('@keyframes tp-steam{0%,55%{opacity:0;scale:.3;translate:0 0}62%{opacity:.9}100%{opacity:0;scale:2.2;translate:0 -80px}}')
  // fans: green backlight, light beams, blades turning, rust housing
  for (const [x, y, R0, beam] of [[262, 424, 46, 1], [1300, 352, 36, 0]] as number[][]) {
    o.push(C(x, y, R0 * 1.9, 'fill:url(#ds-gspill)'))
    o.push(C(x, y, R0 * 0.86, 'fill:url(#ds-fanl)'))
    if (beam) o.push(P(`M${x} ${y} L${x + 150} ${y + 160} L${x + 90} ${y + 180} Z M${x} ${y} L${x - 150} ${y + 160} L${x - 90} ${y + 180} Z`, 'fill:#B6EC6E;opacity:.16;filter:blur(8px)'))
    let bl = ''
    for (let k = 0; k < 5; k++) {
      const a = (k * 72 + 12) / DEG
      const pts = [[0, 0], [16, -18], [52, -24], [58, -6], [24, 3]].map(([u, v]) => [x + (R0 / 74) * (u * Math.cos(a) - v * Math.sin(a)), y + (R0 / 74) * (u * Math.sin(a) + v * Math.cos(a))])
      bl += `M${f1(pts[0][0])} ${f1(pts[0][1])} C${f1(pts[1][0])} ${f1(pts[1][1])} ${f1(pts[2][0])} ${f1(pts[2][1])} ${f1(pts[3][0])} ${f1(pts[3][1])} L${f1(pts[4][0])} ${f1(pts[4][1])} Z `
    }
    o.push(P(bl, `fill:#24211D;stroke:#0E0D0C;stroke-width:1.5px;transform-origin:${x}px ${y}px;animation:tp-spin ${R0 > 40 ? 2.6 : 3.4}s linear infinite`))
    o.push(C(x, y, R0 * 0.93, 'fill:none;stroke:url(#ds-rust);stroke-width:' + f1(R0 * 0.18) + 'px'), C(x, y, R0 * 0.16, 'fill:#8A6448'))
  }
  // dripping slime
  o.push(P('M96 352 V368 M290 352 V362', 'fill:none;stroke:#7FD13B;stroke-width:4px;stroke-linecap:round;opacity:.8'))
  return o.join('')
}

function barAndNeon(): string {
  const o: string[] = []
  o.push(C(120, 240, 90, 'fill:url(#ds-aspill)'))
  o.push(P(`${rp(88, 192, 64, 94)} ${rp(96, 200, 48, 86)}`, 'fill-rule:evenodd;fill:#6B4A33'))
  o.push(R(96, 200, 48, 86, 'fill:#C9862E;opacity:.85'))
  const sign = 'M188 186 L188 208 C176 214 174 228 174 244 L174 276 L204 276 L204 244 C204 228 202 214 194 208 L194 186 Z M216 214 L252 214 L236 236 L236 266 M226 268 L246 268'
  o.push(G([P(sign, 'fill:none;stroke:#FF3EA5;stroke-width:12px;opacity:.18'), P(sign, 'fill:none;stroke:#FF3EA5;stroke-width:6px;opacity:.35'), P(sign, 'fill:none;stroke:#FFC2E2;stroke-width:2.5px')], 'animation:tp-flk 5.2s steps(1,end) infinite'))
  o.push(P('M70 176 C120 190 190 188 250 176', 'fill:none;stroke:#FFB347;stroke-width:5px;stroke-linecap:round;stroke-dasharray:0 22;animation:tp-blink 1.7s steps(1,end) infinite'))
  add('@keyframes tp-flk{0%,100%{opacity:1}61%{opacity:.2}62%{opacity:1}64%{opacity:.2}66%{opacity:1}83%{opacity:.3}84%{opacity:1}}@keyframes tp-blink{0%{opacity:1}50%{opacity:.45}}')
  // neon blade signs in a made-up script, glow from stacked strokes
  for (const [x, y, s, c, an] of [[362, 140, 'ϟѪЖΨ', '#FF3EA5', 7], [1212, 150, 'ЖϟΨѪ', '#FF3EA5', 9], [1196, 520, 'ϡΞϟ', '#FF5DC8', 5.3]] as any[]) {
    const n = [...s].length
    o.push(R(x - 20, y - 8, 40, n * 30 + 14, 'fill:#0C0B0E;stroke:#3A3530;stroke-width:2px'))
    const st = `font:700 24px ui-monospace,Menlo,monospace;writing-mode:vertical-rl;text-orientation:upright;letter-spacing:6px;transform:translate(${x}px,${y}px)`
    o.push(G([T(s, `${st};fill:none;stroke:${c};stroke-width:7px;opacity:.3`), T(s, `${st};fill:#FFD0EA`)], `animation:tp-flk ${an}s steps(1,end) ${-an / 3}s infinite`))
    o.push(C(x, y + n * 15, 60, 'fill:url(#ds-pspill)'))
  }
  return o.join('')
}

function colonnade(): string {
  const o: string[] = []
  o.push(P('M232 900 L232 646 L240 638 L248 650 L258 636 L268 648 L278 640 L280 900 Z M320 900 L320 712 L316 712 L316 700 L378 700 L378 712 L374 712 L374 900 Z M414 900 L414 770 L424 758 L432 770 L442 762 L454 774 L454 900 Z M366 882 L428 860 L436 880 L374 900 Z', 'fill:url(#ds-grey);stroke:#2E3034;stroke-width:2.5px'))
  o.push(P('M244 900 L244 652 M256 900 L256 646 M268 900 L268 650 M332 900 L332 714 M346 900 L346 714 M360 900 L360 714 M426 900 L426 766 M440 900 L440 768', 'fill:none;stroke:#5E6166;stroke-width:2px'))
  o.push(R(220, 700, 250, 200, 'fill:url(#ds-gspill)'))
  return G(o, 'filter:url(#tp-brush)')
}

function graffiti(): string {
  const o: string[] = []
  o.push(P(`${cloudD(322, 724, 0.9)} ${cloudD(36, 610, 0.7)} ${cloudD(1510, 316, 0.6)} ${cloudD(1500, 664, 0.8)}`, 'fill:#4FD4FA;stroke:#BDF4FF;stroke-width:2px'))
  o.push(P('M40 660 L84 708 M84 660 L40 708 M1300 600 L1332 632 M1332 600 L1300 632 M420 790 L446 816 M446 790 L420 816', 'fill:none;stroke:#FF3EA5;stroke-width:8px;stroke-linecap:round'))
  o.push(P('M56 708 V736 M70 708 V726 M1312 632 V656 M1324 632 V648', 'fill:none;stroke:#FF3EA5;stroke-width:3.5px;stroke-linecap:round'))
  o.push(P(`${cp(256, 690, 26)} ${cp(1446, 690, 22)}`, 'fill:none;stroke:#FF5DC8;stroke-width:5px'))
  o.push(P('M244 680 L252 688 M252 680 L244 688 M260 680 L268 688 M268 680 L260 688 M240 698 C248 712 264 712 272 698 M1436 682 L1442 688 M1442 682 L1436 688 M1450 682 L1456 688 M1456 682 L1450 688 M1434 698 C1440 708 1452 708 1458 698', 'fill:none;stroke:#FF5DC8;stroke-width:3.5px;stroke-linecap:round'))
  o.push(P('M80 790 L200 760 M186 752 L202 760 L190 772 M1376 760 L1470 744', 'fill:none;stroke:#2EC4F1;stroke-width:6px;stroke-linecap:round;stroke-linejoin:round'))
  o.push(P('M300 790 C292 778 274 782 278 796 C282 808 300 816 300 816 C300 816 318 808 322 796 C326 782 308 778 300 790 Z M1546 770 C1540 760 1526 764 1529 775 C1532 784 1546 790 1546 790 C1546 790 1560 784 1563 775 C1566 764 1552 760 1546 770 Z', 'fill:#FF3EA5'))
  o.push(P(`${cp(26, 860, 5)} ${cp(46, 872, 3.5)} ${cp(68, 856, 4)} ${cp(1580, 600, 5)} ${cp(1566, 616, 3)} ${cp(204, 616, 4)}`, 'fill:#FF5DC8'))
  return G(o, 'filter:url(#tp-spray)') + G([P(`${cloudD(322, 724, 0.9)} ${cloudD(36, 610, 0.7)}`, 'fill:#2EC4F1'), P('M40 660 L84 708 M84 660 L40 708', 'fill:none;stroke:#FF3EA5;stroke-width:16px')], 'opacity:.3;filter:blur(6px)')
}

function arsenal(): string {
  const o: string[] = []
  // rotary gun
  const gun = [
    P('M20 104 L6 162 L32 162 L44 104 Z', 'fill:#3A3530;stroke:#1A1030;stroke-width:3px'),
    P('M46 44 L46 18 L126 18 L126 44', 'fill:none;stroke:#8A8F96;stroke-width:9px;stroke-linecap:round'),
    P('M18 40 L156 40 Q166 40 166 50 L166 100 Q166 110 156 110 L18 110 Q8 110 8 100 L8 50 Q8 40 18 40 Z', 'fill:url(#ds-pinkb);stroke:#1A1030;stroke-width:4px'),
    P('M58 142 a38 38 0 1 0 76 0 a38 38 0 1 0 -76 0 Z', 'fill:url(#ds-gren);stroke:#2EC4F1;stroke-width:5px'),
    P('M80 142 a16 16 0 1 0 32 0 a16 16 0 1 0 -32 0 Z', 'fill:url(#ds-cyan)'),
    P('M26 52 L50 52 L50 98 L26 98 Z M62 52 L70 52 L70 98 L62 98 Z M84 58 L152 58 L152 66 L84 66 Z', 'fill:url(#ds-cyan)'),
    P('M98 86 L110 76 L116 90 L130 78 L136 94 L150 82', 'fill:none;stroke:#FFF6FA;stroke-width:3px;stroke-linecap:round;stroke-linejoin:round'),
    P([48, 57, 66, 75, 84, 93].map((y) => `M186 ${y} L334 ${y} L334 ${y + 7} L186 ${y + 7} Z`).join(' '), 'fill:url(#ds-steel);stroke:#1A1030;stroke-width:1.5px'),
    P('M166 42 L188 42 L188 108 L166 108 Z M250 44 L262 44 L262 106 L250 106 Z', 'fill:#6E7480;stroke:#1A1030;stroke-width:3px'),
    P('M330 42 L344 42 L344 108 L330 108 Z', 'fill:url(#ds-cyan);stroke:#1A1030;stroke-width:3px'),
  ]
  o.push(G(gun, 'transform:translate(4px,468px)'))
  o.push(G(P('M196 51 L232 51 M268 60 L300 60 M204 78 L240 78 M276 87 L310 87', 'fill:none;stroke:#FFFFFF;stroke-width:2.5px;stroke-linecap:round'), 'transform:translate(4px,468px);animation:tp-blink .3s steps(1,end) infinite'))
  o.push(P('M96 640 C120 700 84 760 104 900', 'fill:none;stroke:#7A5A20;stroke-width:16px'), P('M96 640 C120 700 84 760 104 900', 'fill:none;stroke:#E6B652;stroke-width:12px;stroke-dasharray:6 3'))
  // crate of toothy grenades with sparking fuses
  o.push(P('M8 840 H262 V900 H8 Z', 'fill:url(#ds-wood);stroke:#1A1010;stroke-width:3px'), P('M20 848 L120 892 M120 848 L20 892 M150 848 L250 892 M250 848 L150 892', 'fill:none;stroke:#2A1C12;stroke-width:4px'))
  let gb = '', mouths = '', teeth = '', eyes = '', pupils = '', fuses = ''
  ;[[56, 818], [134, 814], [212, 820]].forEach(([x, y]) => {
    gb += cp(x, y, 34) + ' '
    mouths += rp(x - 30, y - 2, 60, 18) + ' '
    for (let k = 0; k < 6; k++) { const tx = x - 30 + k * 10; teeth += `M${tx} ${y - 2} H${tx + 10} L${tx + 5} ${y + 8} Z M${tx} ${y + 16} H${tx + 10} L${tx + 5} ${y + 7} Z ` }
    eyes += cp(x - 11, y - 16, 6) + ' ' + cp(x + 11, y - 16, 6) + ' '
    pupils += cp(x - 10, y - 15, 2.8) + ' ' + cp(x + 12, y - 15, 2.8) + ' '
    fuses += `M${x + 6} ${y - 32} C${x + 10} ${y - 46} ${x + 20} ${y - 50} ${x + 24} ${y - 60} `
  })
  o.push(P(gb, 'fill:url(#ds-gren);stroke:#4A0A2E;stroke-width:2px'), P(mouths, 'fill:#2A0618'), P(teeth, 'fill:#FBF1EA'), P(eyes, 'fill:#FFFFFF'), P(pupils, 'fill:#111'), P(fuses, 'fill:none;stroke:#8A7F70;stroke-width:3px;stroke-linecap:round'))
  o.push(P(`${cp(80, 752, 5)} ${cp(158, 750, 5)} ${cp(236, 756, 5)}`, 'fill:#FFF3C4;animation:tp-blink .5s steps(1,end) infinite'), P(`${cp(80, 752, 14)} ${cp(158, 750, 14)} ${cp(236, 756, 14)}`, 'fill:#FFE9A8;opacity:.35'))
  // zap pistol resting on a bracketed shelf: boxy body, capacitor rings,
  // a fat barrel ending in two prongs with an arc between them, an angled
  // grip with a pink wrap, a trigger guard
  o.push(P('M1336 506 H1598 V516 H1336 Z', 'fill:url(#ds-rust)'), P('M1356 516 L1376 548 M1572 516 L1552 548', 'fill:none;stroke:#5A3E2A;stroke-width:5px;stroke-linecap:round'))
  o.push(E(1470, 508, 120, 8, 'fill:#000;opacity:.5;filter:blur(4px)'))
  const zp = [
    P('M20 26 H40 V64 H20 C12 64 12 64 12 56 V34 C12 26 12 26 20 26 Z', 'fill:#3A3F4A;stroke:#0A0C10;stroke-width:3px'),
    P('M48 70 L88 70 L76 130 C74 136 70 138 64 138 H44 C38 138 36 134 37 128 Z', 'fill:#2A2420;stroke:#0A0C10;stroke-width:3px'),
    P('M46 84 L86 80 M44 96 L84 92 M42 108 L82 104 M40 120 L80 116', 'fill:none;stroke:#FF5DC8;stroke-width:6px;stroke-linecap:round'),
    P('M88 72 C110 72 114 100 94 104 H76', 'fill:none;stroke:#9AA2B0;stroke-width:4px;stroke-linecap:round'),
    P('M88 74 L92 90', 'fill:none;stroke:#C7CBD2;stroke-width:3px;stroke-linecap:round'),
    P('M40 20 H150 C158 20 158 20 158 28 V62 C158 70 158 70 150 70 H40 C32 70 32 70 32 62 V28 C32 20 32 20 40 20 Z', 'fill:url(#ds-steel);stroke:#0A0C10;stroke-width:3px'),
    P('M40 26 H150 V34 H40 Z', 'fill:#E8ECF2;opacity:.55'),
    P('M58 12 H70 C74 12 74 14 74 18 V72 C74 76 74 78 70 78 H58 C54 78 54 76 54 72 V18 C54 14 54 12 58 12 Z M82 12 H94 C98 12 98 14 98 18 V72 C98 76 98 78 94 78 H82 C78 78 78 76 78 72 V18 C78 14 78 12 82 12 Z M106 12 H118 C122 12 122 14 122 18 V72 C122 76 122 78 118 78 H106 C102 78 102 76 102 72 V18 C102 14 102 12 106 12 Z', 'fill:url(#ds-cyan);stroke:#0A2A3A;stroke-width:2.5px'),
    P('M158 30 H192 V60 H158 Z', 'fill:#4A5260;stroke:#0A0C10;stroke-width:3px'),
    P('M192 30 L218 22 L222 30 L196 40 Z M192 60 L218 68 L222 60 L196 50 Z', 'fill:#C7CBD2;stroke:#0A0C10;stroke-width:2.5px'),
    P('M136 40 H150 V52 H136 Z', 'fill:#FF3EA5'),
  ]
  o.push(C(1360 + 64 * 1.05, 372 + 45 * 1.05, 70, 'fill:url(#ds-cpuff)'))
  o.push(G(zp, 'transform:translate(1360px,372px) scale(1.05)'))
  const arc = 'M220 26 L212 36 L222 44 L210 52 L220 64'
  o.push(G([P(arc, 'fill:none;stroke:#2EC4F1;stroke-width:8px;opacity:.35;stroke-linejoin:round'), P(arc, 'fill:none;stroke:#E8FBFF;stroke-width:2.5px;stroke-linejoin:round')], 'transform:translate(1360px,372px) scale(1.05);animation:tp-zap 1.1s steps(1,end) infinite'))
  return o.join('')
}

function shrine(): string {
  const x = 1326, y = 90
  const o: string[] = []
  o.push(R(x, y, 262, 200, 'fill:#2A2420;stroke:#6B4A33;stroke-width:4px'))
  const paper = (px: number, py: number, w: number, h: number, a: number) => poly(xfp([[0, 0], [w, 0], [w, h], [0, h]], px, py, 1, a))
  o.push(P([paper(x + 14, y + 40, 56, 44, 4), paper(x + 76, y + 46, 78, 54, -6), paper(x + 160, y + 34, 48, 50, 8), paper(x + 206, y + 52, 46, 44, -3), paper(x + 30, y + 114, 76, 52, -4), paper(x + 120, y + 112, 52, 54, 5), paper(x + 182, y + 120, 56, 50, -7)].join(' '), 'fill:url(#ds-paperp)'))
  o.push(P([paper(x + 168, y + 42, 32, 26, 8), paper(x + 212, y + 58, 32, 26, -3), paper(x + 128, y + 120, 34, 28, 5)].join(' '), 'fill:#2F3A36'))
  o.push(P(`M${x + 20} ${y + 44} L${x + 56} ${y + 78} M${x + 56} ${y + 44} L${x + 20} ${y + 78} M${x + 190} ${y + 126} L${x + 224} ${y + 160} M${x + 224} ${y + 126} L${x + 190} ${y + 160}`, 'fill:none;stroke:#FF3EA5;stroke-width:5px;stroke-linecap:round'))
  o.push(P(`M${x + 40} ${y + 120} L${x + 84} ${y + 160} M${x + 84} ${y + 120} L${x + 40} ${y + 160}`, 'fill:none;stroke:#2EC4F1;stroke-width:5px;stroke-linecap:round'))
  o.push(P([paper(x + 30, y + 34, 26, 8, 4), paper(x + 100, y + 40, 30, 8, -6), paper(x + 176, y + 28, 24, 8, 8), paper(x + 60, y + 108, 26, 8, -4)].join(' '), 'fill:#FF5DC8;opacity:.8'))
  o.push(R(x - 6, y + 204, 274, 10, 'fill:#6E6455'))
  let cnd = '', fl = ''
  for (const [cx, h] of [[x + 24, 26], [x + 52, 18], [x + 66, 30], [x + 120, 22], [x + 150, 16], [x + 196, 28], [x + 214, 20], [x + 244, 24]]) { cnd += rp(cx - 4, y + 204 - h, 8, h) + ' '; fl += `M${cx} ${y + 204 - h - 14} C${cx + 5} ${y + 204 - h - 6} ${cx + 4} ${y + 204 - h} ${cx} ${y + 204 - h} C${cx - 4} ${y + 204 - h} ${cx - 5} ${y + 204 - h - 6} ${cx} ${y + 204 - h - 14} Z ` }
  o.push(P(cnd, 'fill:#F3E9DA'))
  o.push(E(x + 131, y + 170, 150, 40, 'fill:url(#ds-aspill);opacity:.7'))
  o.push(P(fl, 'fill:#FFC86B;transform-box:fill-box;transform-origin:center bottom;animation:tp-candle .8s ease-in-out infinite alternate'))
  add('@keyframes tp-candle{from{scale:1 1;opacity:1}to{scale:.85 1.15;opacity:.8}}')
  o.push(P(`M${x - 6} ${y + 8} L${x + 268} ${y + 16}`, 'fill:none;stroke:#6E6455;stroke-width:2px'))
  o.push(P(Array.from({ length: 9 }, (_, k) => cp(x + 8 + k * 31, y + 14 + k, 5)).join(' '), 'fill:#FF5DC8;animation:tp-blink 1.8s steps(1,end) infinite'))
  o.push(P(Array.from({ length: 8 }, (_, k) => cp(x + 24 + k * 31, y + 15 + k, 5)).join(' '), 'fill:#2EC4F1;animation:tp-blink 2.3s steps(1,end) -1s infinite'))
  return o.join('')
}

function rocket(): string {
  const T = (pts: number[][]) => poly(xfp(pts, 1564, 792, -0.84, 8, 0.84))
  const o: string[] = []
  o.push(P('M1330 880 L1380 822 M1470 880 L1430 818 M1320 884 H1490', 'fill:none;stroke:#4A5568;stroke-width:7px;stroke-linecap:round'))
  o.push(E(1420, 896, 200, 14, 'fill:#000;opacity:.55;filter:blur(8px)'))
  o.push(P(T([[-16, -30], [2, -30], [2, 30], [-16, 30]]), 'fill:#1E232A'))
  o.push(P(`${T([[10, -44], [-40, -96], [70, -44]])} ${T([[10, 44], [-40, 96], [70, 44]])} ${T([[30, -6], [-34, 0], [30, 6]])}`, 'fill:url(#ds-fin);stroke:#3A0822;stroke-width:2px'))
  o.push(P(T([[0, -44], [340, -44], [404, -32], [430, -16], [430, 18], [404, 34], [340, 44], [0, 44]]), 'fill:url(#ds-hull);stroke:#0E1116;stroke-width:2.5px'))
  o.push(P(T([[20, 30], [340, 30], [400, 26], [340, 42], [20, 42]]), 'fill:#7FD13B;opacity:.35'))
  o.push(P(T([[20, -40], [330, -40], [330, -34], [20, -34]]), 'fill:#FF8CC6;opacity:.45'))
  o.push(P(`${T([[80, -44], [102, -44], [102, 44], [80, 44]])} ${T([[118, -44], [130, -44], [130, 44], [118, 44]])}`, 'fill:url(#ds-cyan)'))
  o.push(P(T([[312, -2], [434, -22], [434, 28], [312, 6]]), 'fill:#3A0820'))
  let te = ''
  for (let k = 0; k < 6; k++) { const xx = 322 + k * 18; te += T([[xx, -3.5 - k * 3], [xx + 16, -6.5 - k * 3], [xx + 8, 11.5 - k * 3]]) + ' ' + T([[xx, 7 + k * 3.4], [xx + 16, 10 + k * 3.4], [xx + 8, -6 + k * 3.4]]) + ' ' }
  o.push(P(te, 'fill:#FBF1EA;stroke:#B8A898;stroke-width:1px'))
  const [ex, ey] = xfp([[362, -24]], 1564, 792, -0.84, 8, 0.84)[0]
  const [px, py] = xfp([[365, -24]], 1564, 792, -0.84, 8, 0.84)[0]
  o.push(C(ex, ey, 9, 'fill:#FFFFFF;stroke:#1A1A1A;stroke-width:1.5px'), C(px, py, 4, 'fill:#FF3EA5'))
  const solid = G(o, 'filter:url(#tp-brush)')
  const puffs = C(1590, 800, 30, 'fill:url(#ds-smoke);transform-origin:1590px 800px;animation:tp-steam 4.2s ease-out infinite') + C(1596, 780, 24, 'fill:url(#ds-smoke);transform-origin:1596px 780px;animation:tp-steam 4.2s ease-out -2.1s infinite')
  return solid + puffs
}

function vialsFungi(): string {
  const o: string[] = []
  o.push(R(24, 430, 130, 6, 'fill:#6E6455'))
  o.push(C(80, 414, 70, 'fill:url(#ds-vspill);animation:tp-pulse 2.6s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:center'))
  o.push(P(`${rp(32, 404, 10, 26)} ${rp(52, 398, 12, 32)} ${rp(74, 406, 10, 24)} ${rp(96, 400, 12, 30)} ${rp(118, 404, 10, 26)}`, 'fill:#B06CFF;stroke:#E2C8FF;stroke-width:1.5px'))
  o.push(R(296, 400, 10, 160, 'fill:#8A2BE2;opacity:.85'), R(292, 400, 18, 160, 'fill:#B06CFF;opacity:.25'))
  let fu = ''
  for (const [x, y, n] of [[40, 316, 5], [170, 316, 4], [1236, 520, 3], [1240, 690, 4], [20, 760, 4], [1560, 470, 3], [200, 884, 5], [1440, 884, 6]] as number[][])
    for (let k = 0; k < n; k++) fu += cp(x + k * 9, y - (k % 2) * 4, 3 + (k % 3)) + ' '
  o.push(P(fu, 'fill:#C8F58A'))
  o.push(P(fu, 'fill:none;stroke:#7FD13B;stroke-width:10px;opacity:.25;animation:tp-pulse 3.4s ease-in-out infinite alternate'))
  return o.join('')
}

function bursts(): string {
  const o: string[] = []
  const F = [[470, 230, '#FF3EA5', '#2EC4F1', 140, 0], [1110, 200, '#2EC4F1', '#FF3EA5', 150, -2], [800, 300, '#FF5DC8', '#2EC4F1', 120, -4], [650, 140, '#2EC4F1', '#FF5DC8', 110, -5.5]] as any[]
  F.forEach(([x, y, c1, c2, r, del]) => {
    const t = `transform-origin:${x}px ${y}px`
    o.push(C(x, y, r * 0.7, `fill:url(#${c1 === '#2EC4F1' ? 'ds-cpuff' : 'ds-ppuff'});${t};opacity:0;animation:tp-puff 7s ease-out ${del}s infinite`))
    o.push(C(x, y, r, `fill:none;stroke:${c1};stroke-width:6px;stroke-linecap:round;stroke-dasharray:0 16;${t};animation:tp-boom 7s ease-out ${del}s infinite`))
    o.push(C(x, y, r * 0.55, `fill:none;stroke:${c2};stroke-width:3.5px;stroke-linecap:round;stroke-dasharray:9 10;${t};animation:tp-boom 7s ease-out ${del}s infinite`))
    o.push(C(x, y, r * 0.8, `fill:none;stroke:#FFF0A8;stroke-width:3px;stroke-dasharray:2 20;${t};animation:tp-veil 7s ease-in ${del}s infinite`))
  })
  add('@keyframes tp-boom{0%,12%{scale:.05;opacity:0;translate:0 0}13%{scale:.12;opacity:1}34%{scale:1;opacity:1;translate:0 4px}54%{scale:1.08;opacity:0;translate:0 26px}100%{opacity:0}}')
  add('@keyframes tp-veil{0%,28%{scale:.9;opacity:0;translate:0 0}36%{opacity:.95}75%{scale:1.15;opacity:0;translate:0 90px}100%{opacity:0}}')
  add('@keyframes tp-puff{0%,22%{opacity:0;scale:.3}34%{opacity:.9;scale:1}70%{opacity:.6;scale:1.2;translate:0 -18px}92%{opacity:0;scale:1.35;translate:0 -34px}100%{opacity:0}}')
  // a bullet-belt garland across the band
  o.push(P('M330 372 C560 420 1040 420 1268 352', 'fill:none;stroke:#7A5A20;stroke-width:10px'), P('M330 372 C560 420 1040 420 1268 352', 'fill:none;stroke:#E6B652;stroke-width:7px;stroke-dasharray:5 3'))
  return o.join('')
}

function darkScene(): string {
  darkDefs()
  const o: string[] = []
  o.push(R(0, 0, W, H, 'fill:url(#ds-sky)'))
  o.push(upperCity())
  o.push(P('M690 150 H890 L1070 930 H870 Z', 'fill:url(#ds-shaft)'))
  for (let i = 0; i < 4; i++) o.push(C(760 + i * 40, 260 + i * 120, 2.4, `fill:#FFEBC2;opacity:.6;animation:tp-dust ${9 + i * 2}s ease-in-out ${-i * 3}s infinite alternate`))
  add('@keyframes tp-dust{from{translate:0 0;opacity:.15}to{translate:-14px 40px;opacity:.8}}')
  o.push(backTier())
  o.push(G([E(300, 560, 520, 70, 'fill:#4FBF6A;opacity:.18'), E(900, 700, 640, 90, 'fill:#7FD13B;opacity:.2'), E(500, 840, 700, 80, 'fill:#A8E05F;opacity:.18'), E(700, 470, 260, 40, 'fill:#8A2BE2;opacity:.2')], 'filter:blur(26px);animation:tp-smog 9s ease-in-out infinite alternate'))
  add('@keyframes tp-smog{from{opacity:.7}to{opacity:1}}')
  o.push(E(800, 940, 760, 160, 'fill:#7FD13B;opacity:.14;filter:blur(40px)'))
  o.push(bursts())
  o.push(G(stacks(), 'filter:url(#tp-brush)'))
  o.push(E(170, 760, 330, 280, 'fill:url(#ds-gspill);opacity:.75;mix-blend-mode:screen'), E(1440, 740, 330, 300, 'fill:url(#ds-gspill);opacity:.75;mix-blend-mode:screen'), E(160, 470, 240, 200, 'fill:url(#ds-aspill);opacity:.22;mix-blend-mode:screen'))
  o.push(pipesFans())
  o.push(barAndNeon())
  o.push(colonnade())
  o.push(graffiti())
  o.push(arsenal())
  o.push(shrine())
  o.push(rocket())
  o.push(vialsFungi())
  o.push(R(0, 0, W, H, 'fill:url(#ds-rain);animation:tp-rain .9s linear infinite'))
  add('@keyframes tp-rain{from{translate:30px -90px}to{translate:0 0}}')
  o.push(R(0, 0, W, H, 'filter:url(#tp-canvas);opacity:.05;mix-blend-mode:screen'), R(0, 0, W, H, 'filter:url(#tp-paper);opacity:.35;mix-blend-mode:multiply'), R(0, 0, W, H, 'fill:url(#ds-vig)'))
  return o.join('')
}

// ------------------------------------------------------------------ build
export function twoCitiesSvg(): string {
  css = []
  defs = []
  uid = 0
  sharedDefs()
  const light = lightScene()
  const dark = darkScene()
  const head = `.tp-dk{display:none}@media (prefers-color-scheme:dark){.tp-dk{display:inline}.tp-lt{display:none}}`
  const reduce = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice">` +
    `<style>${head}${css.join('')}${reduce}</style>` +
    `<defs>${defs.join('')}</defs><g class="tp-lt">${light}</g><g class="tp-dk">${dark}</g></svg>`
  )
}
