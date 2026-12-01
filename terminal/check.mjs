#!/usr/bin/env node
// Compatibility checks for every palette in terminal/palettes.
// Run alone (`node terminal/check.mjs`) or through build.mjs, which refuses
// to write anything while a check fails. No dependencies, Node 22.

import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

export const HERE = dirname(fileURLToPath(import.meta.url))
export const PALETTE_DIR = join(HERE, 'palettes')

export const ANSI = [
  'black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white',
  'brightBlack', 'brightRed', 'brightGreen', 'brightYellow',
  'brightBlue', 'brightMagenta', 'brightCyan', 'brightWhite',
]
const BASE = ['background', 'foreground', 'cursor', 'cursorText', 'selectionBackground', 'selectionForeground']

// Thresholds. Change them here, nowhere else.
export const LIMITS = {
  fgOnBg: 7, // WCAG AAA body text
  ansiOnBg: 4.5, // WCAG AA
  selection: 4.5,
  cursorText: 4.5,
  brightDeltaE: 6, // bright must visibly differ from normal (CIE76)
  cvdDeltaE: 20, // red vs green after a deuteranopia simulation (CIE76)
}

// ---- colour math -----------------------------------------------------------

export function hexToRgb(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex)
  if (!m) throw new Error(`not a #rrggbb colour: ${hex}`)
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const toLinear = (c) => {
  c /= 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
const toSrgb8 = (l) => {
  l = Math.min(1, Math.max(0, l))
  const c = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055
  return Math.round(c * 255)
}
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(toLinear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
function linToLab([r, g, b]) {
  // linear sRGB -> XYZ (D65) -> CIELAB
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
  const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b
  const Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116)
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))]
}
export const lab = (hex) => linToLab(hexToRgb(hex).map(toLinear))
export function deltaE(a, b) {
  const [p, q] = [lab(a), lab(b)]
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
}
// Machado, Oliveira & Fernandes 2009, severity 1.0, applied in linear RGB.
const CVD = {
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
}
export function simulate(hex, kind) {
  const lin = hexToRgb(hex).map(toLinear)
  const out = CVD[kind].map((row) => row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2])
  return '#' + out.map((l) => toSrgb8(l).toString(16).padStart(2, '0')).join('')
}

// ---- palettes --------------------------------------------------------------

export function loadPalettes(dir = PALETTE_DIR) {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => {
      const p = JSON.parse(readFileSync(join(dir, f), 'utf8'))
      const missing = [...BASE, ...ANSI, 'name', 'variant'].filter((k) => !(k in p))
      if (missing.length) throw new Error(`${f}: missing ${missing.join(', ')}`)
      if (p.name + '.json' !== f) throw new Error(`${f}: name "${p.name}" does not match the file name`)
      if (!['light', 'dark'].includes(p.variant)) throw new Error(`${f}: variant must be light or dark`)
      for (const k of [...BASE, ...ANSI]) p[k] = p[k].toLowerCase(), hexToRgb(p[k])
      return p
    })
}

// ---- checks ----------------------------------------------------------------

export function checkPalette(p) {
  const rows = []
  const row = (check, value, limit, ok, note = '') => rows.push({ check, value, limit, ok, note })
  const bg = p.background
  const dark = p.variant === 'dark'

  row('foreground on background', contrast(p.foreground, bg), `>= ${LIMITS.fgOnBg}`, contrast(p.foreground, bg) >= LIMITS.fgOnBg)

  // The colour that plays "paper" is exempt: black on a dark theme, white on a
  // light one, and any slot that equals the background.
  const exempt = new Set([dark ? 'black' : 'white'])
  for (const k of ANSI) if (p[k] === bg) exempt.add(k)
  for (const k of ANSI) {
    const c = contrast(p[k], bg)
    if (exempt.has(k)) row(`${k} on background`, c, 'exempt', true, 'paper colour')
    else row(`${k} on background`, c, `>= ${LIMITS.ansiOnBg}`, c >= LIMITS.ansiOnBg)
  }

  for (const k of ANSI.slice(0, 8)) {
    const b = 'bright' + k[0].toUpperCase() + k.slice(1)
    const d = deltaE(p[k], p[b])
    const lighter = luminance(p[b]) >= luminance(p[k])
    const ok = d >= LIMITS.brightDeltaE && (!dark || lighter)
    row(`${b} vs ${k}`, d, `dE >= ${LIMITS.brightDeltaE}${dark ? ', not darker' : ''}`, ok, lighter ? 'lighter' : 'darker')
  }

  const sel = contrast(p.selectionForeground, p.selectionBackground)
  row('selection fg on selection bg', sel, `>= ${LIMITS.selection}`, sel >= LIMITS.selection)
  const fgSel = contrast(p.foreground, p.selectionBackground)
  row('foreground on selection bg', fgSel, `>= ${LIMITS.selection}`, fgSel >= LIMITS.selection, 'apps that ignore selectionForeground')
  const cur = contrast(p.cursorText, p.cursor)
  row('cursorText on cursor', cur, `>= ${LIMITS.cursorText}`, cur >= LIMITS.cursorText)
  const curBg = contrast(p.cursor, bg)
  row('cursor on background', curBg, '>= 3', curBg >= 3, 'non-text, WCAG 1.4.11')

  for (const [r, g] of [['red', 'green'], ['brightRed', 'brightGreen']]) {
    const d = deltaE(simulate(p[r], 'deuteranopia'), simulate(p[g], 'deuteranopia'))
    row(`${r}/${g} deuteranopia`, d, `dE >= ${LIMITS.cvdDeltaE}`, d >= LIMITS.cvdDeltaE)
    const pr = deltaE(simulate(p[r], 'protanopia'), simulate(p[g], 'protanopia'))
    row(`${r}/${g} protanopia`, pr, 'info', true, 'reported, not gated')
  }
  return rows
}

export function printTable(p, rows) {
  const w = Math.max(...rows.map((r) => r.check.length))
  const lines = [`\n${p.name} (${p.variant})  bg ${p.background}  fg ${p.foreground}`]
  for (const r of rows) {
    const v = r.value.toFixed(2).padStart(6)
    lines.push(`  ${r.ok ? 'ok  ' : 'FAIL'}  ${r.check.padEnd(w)}  ${v}  ${r.limit.padEnd(22)} ${r.note}`)
  }
  console.log(lines.join('\n'))
}

export function runChecks(palettes = loadPalettes(), { quiet = false } = {}) {
  let failures = 0
  for (const p of palettes) {
    const rows = checkPalette(p)
    if (!quiet) printTable(p, rows)
    failures += rows.filter((r) => !r.ok).length
  }
  return failures
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const failures = runChecks()
  if (failures) {
    console.error(`\n${failures} check(s) FAILED`)
    process.exit(1)
  }
  console.log('\nall checks passed')
}
