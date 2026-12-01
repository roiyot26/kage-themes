#!/usr/bin/env node
// build.mjs - builds the kage-themes gallery site from the plugin repo.
//
//   node --experimental-strip-types build.mjs ~/Desktop/dev/kage-themes
//
// Reads hooks/themes.ts (ids, titles, blurbs, order, which rows are held still)
// and every scene it imports, then writes, next to this file:
//   scenes/<id>-light.svg, scenes/<id>-dark.svg   the live scenes, one per mode
//   thumbs/<id>-light.webp, thumbs/<id>-dark.webp 640x360 stills for the grid (WebP, quality 80)
//   index.html                                    the page
// assets/ (css, js, icon) is hand-written and left alone. Adding a theme to the
// plugin is: re-run this. Thumbnails need Google Chrome (set CHROME to its path
// if it is not in the usual macOS place) and cwebp (CWEBP; `brew install webp`); `--no-thumbs` skips them.

import { registerHooks } from 'node:module'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SITE = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const repoArg = args.find(a => !a.startsWith('--'))
if (!repoArg) {
  console.error('usage: node --experimental-strip-types build.mjs <path to the kage-themes plugin repo> [--no-thumbs]')
  process.exit(2)
}
const REPO = resolve(repoArg.replace(/^~(?=\/)/, process.env.HOME))
const THUMBS = !args.includes('--no-thumbs')
const REPO_URL = 'https://github.com/roiyot26/kage-themes'
const INSTALL = '/plugin install kage-themes --marketplace roiyot26/kage-themes'
const FALLBACK = ['/plugin marketplace add roiyot26/kage-themes', '/plugin install kage-themes@kage-themes']

const FOREWORD =
  'i made the first one for myself - a ninja running through a forest, all in text characters. then i kept going. these are the 29 so far. pick one per project and let it run behind your chat.'

// The plates run in a repeating rhythm, as an art book would set them: one across the page, a spread of two, one
// with its caption beside it on the right, another spread, one with its caption on the left.
const RHYTHM = [
  ['full', 1],
  ['pair', 2],
  ['side-r', 1],
  ['pair', 2],
  ['side-l', 1],
]

// The plugin imports its scenes without an extension ('./scenes/weft/still'); let Node find the .ts.
registerHooks({
  resolve(spec, ctx, next) {
    if (/^\.\.?\//.test(spec) && !/\.[cm]?[jt]sx?$/.test(spec) && ctx.parentURL) {
      const url = new URL(spec + '.ts', ctx.parentURL)
      if (existsSync(fileURLToPath(url))) return next(url.href, ctx)
    }
    return next(spec, ctx)
  },
})

const themesPath = join(REPO, 'hooks/themes.ts')
const { THEMES } = await import(pathToFileURL(themesPath).href)
if (!Array.isArray(THEMES) || THEMES.length === 0) throw new Error(`no THEMES exported from ${themesPath}`)

// Which rows wrap their scene in held(...): read from the source, row by row.
const source = readFileSync(themesPath, 'utf8')
const heldIds = new Set()
for (const row of source.split(/\n\s*\{\s*\n/).slice(1)) {
  const id = row.match(/id:\s*'([^']+)'/)?.[1]
  if (id && /scene:\s*held\(/.test(row)) heldIds.add(id)
}

const FREEZE_FROM = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
const DARK_QUERY = /@media\s*\(\s*prefers-color-scheme\s*:\s*dark\s*\)\s*\{/g

/** Split a scene into its two modes. dark: every dark block unwrapped in place; light: every dark block removed. */
function modes(svg, id) {
  let light = ''
  let dark = ''
  let at = 0
  let found = 0
  for (const m of svg.matchAll(DARK_QUERY)) {
    if (m.index < at) continue
    const open = m.index + m[0].length
    let depth = 1
    let i = open
    while (depth > 0) {
      if (i >= svg.length) throw new Error(`${id}: unbalanced braces in a dark media block`)
      const c = svg[i++]
      if (c === '{') depth++
      else if (c === '}') depth--
    }
    light += svg.slice(at, m.index)
    dark += svg.slice(at, m.index) + svg.slice(open, i - 1)
    at = i
    found++
  }
  light += svg.slice(at)
  dark += svg.slice(at)
  if (found === 0) throw new Error(`${id}: no @media (prefers-color-scheme:dark) block found`)
  for (const [name, out] of [['light', light], ['dark', dark]]) {
    if (/prefers-color-scheme/.test(out)) throw new Error(`${id}-${name}: a color-scheme query is left over`)
  }
  return { light, dark }
}


const esc = s =>
  String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const DASHES = /[\u2013\u2014]/

mkdirSync(join(SITE, 'scenes'), { recursive: true })
mkdirSync(join(SITE, 'thumbs'), { recursive: true })

const work = mkdtempSync(join(tmpdir(), 'kage-site-'))
const jobs = [] // thumbnail renders: { src, out }
const themes = []

for (const theme of THEMES) {
  const { id, title, blurb } = theme
  for (const [k, v] of Object.entries({ id, title, blurb })) {
    if (DASHES.test(v)) throw new Error(`${id}: the ${k} has an en or em dash`)
  }
  const scene = theme.scene() // held rows come out of themes.ts already frozen
  if (!scene) throw new Error(`${id}: the scene came out empty`)
  const held = heldIds.has(id)
  if (held && scene.includes(FREEZE_FROM)) throw new Error(`${id}: held in themes.ts but still animates`)

  const live = modes(scene, id)
  writeFileSync(join(SITE, 'scenes', `${id}-light.svg`), live.light)
  writeFileSync(join(SITE, 'scenes', `${id}-dark.svg`), live.dark)

  // The thumbnail is the scene at rest: the theme's own still where it has one, else its reduced-motion picture.
  const rest = theme.still ? theme.still(scene) : scene.replace(FREEZE_FROM, '*{animation:none!important}')
  const still = modes(rest, id)
  for (const mode of ['light', 'dark']) {
    const src = join(work, `${id}-${mode}.svg`)
    writeFileSync(src, still[mode])
    jobs.push({ src, out: join(SITE, 'thumbs', `${id}-${mode}.webp`) })
  }
  themes.push({ id, title, blurb, held })
}

if (!themes.some(t => t.id === 'kage-sumi')) throw new Error('the hero needs the kage-sumi scene')

writeFileSync(join(SITE, 'index.html'), page(themes))
writeFileSync(join(SITE, '.nojekyll'), '')
console.log(`wrote ${themes.length} themes (${themes.filter(t => t.held).map(t => t.id).join(', ')} held still)`)

if (THUMBS) {
  await renderThumbs(jobs)
  console.log(`rendered ${jobs.length} thumbnails`)
}
rmSync(work, { recursive: true, force: true })

// ------------------------------------------------------------------ thumbnails (headless Chrome over CDP)

async function renderThumbs(list) {
  const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  if (!existsSync(chrome)) throw new Error(`Chrome not found at ${chrome}; set CHROME or pass --no-thumbs`)
  const cwebp = process.env.CWEBP || 'cwebp'
  if (spawnSync(cwebp, ['-version']).status !== 0) throw new Error(`cwebp not found (${cwebp}); install webp, set CWEBP or pass --no-thumbs`)
  const profile = mkdtempSync(join(tmpdir(), 'kage-site-chrome-'))
  const proc = spawn(chrome, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars',
    '--no-first-run', '--no-default-browser-check', '--mute-audio', 'about:blank',
  ], { stdio: 'ignore' })
  try {
    const portFile = join(profile, 'DevToolsActivePort')
    for (let i = 0; !existsSync(portFile) || !readFileSync(portFile, 'utf8').includes('\n'); i++) {
      if (i > 150) throw new Error('Chrome did not open its debugging port')
      await new Promise(r => setTimeout(r, 100))
    }
    const [port, path] = readFileSync(portFile, 'utf8').trim().split('\n')
    const cdp = await connect(`ws://127.0.0.1:${port}${path}`)
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true })
    const s = (method, params) => cdp.send(method, params, sessionId)
    await s('Page.enable')
    await s('Emulation.setDeviceMetricsOverride', { width: 640, height: 360, deviceScaleFactor: 1, mobile: false })
    for (const { src, out } of list) {
      const loaded = cdp.once('Page.loadEventFired', sessionId)
      await s('Page.navigate', { url: pathToFileURL(src).href })
      await loaded
      await new Promise(r => setTimeout(r, 120))
      const { data } = await s('Page.captureScreenshot', { format: 'png' })
      const png = src.replace(/\.svg$/, '.png')
      writeFileSync(png, Buffer.from(data, 'base64'))
      const res = spawnSync(cwebp, ['-quiet', '-q', '80', '-m', '6', png, '-o', out], { encoding: 'utf8' })
      if (res.status !== 0) throw new Error(`cwebp failed on ${png}: ${res.error?.message ?? res.stderr}`)
    }
    cdp.close()
  } finally {
    proc.kill()
    await new Promise(r => setTimeout(r, 300))
    rmSync(profile, { recursive: true, force: true })
  }
}

function connect(url) {
  return new Promise((resolveWs, reject) => {
    const ws = new WebSocket(url)
    let seq = 0
    const pending = new Map()
    const waiters = []
    ws.onerror = () => reject(new Error('CDP connection failed'))
    ws.onmessage = ev => {
      const msg = JSON.parse(ev.data)
      if (msg.id && pending.has(msg.id)) {
        const { ok, fail } = pending.get(msg.id)
        pending.delete(msg.id)
        msg.error ? fail(new Error(msg.error.message)) : ok(msg.result)
      } else if (msg.method) {
        for (const w of [...waiters]) {
          if (w.method === msg.method && w.sessionId === msg.sessionId) {
            waiters.splice(waiters.indexOf(w), 1)
            w.ok(msg.params)
          }
        }
      }
    }
    ws.onopen = () =>
      resolveWs({
        send: (method, params = {}, sessionId) =>
          new Promise((ok, fail) => {
            const id = ++seq
            pending.set(id, { ok, fail })
            ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
          }),
        once: (method, sessionId) => new Promise(ok => waiters.push({ method, sessionId, ok })),
        close: () => ws.close(),
      })
  })
}

// ------------------------------------------------------------------ the book

function page(list) {
  const n = list.length
  const year = 2026
  const held = list.filter(t => t.held)

  const caption = (t, i) => `
          <figcaption class="cap">
            <p class="cap-no">Pl. ${i + 1}</p>
            <h3 class="cap-title">${esc(t.title)}</h3>
            <p class="cap-text">${esc(t.blurb)}${t.held ? ' <em>Still, by design.</em>' : ''}</p>
            <p class="cap-modes" role="group" aria-label="${esc(t.title)}: show by day or by night"><button type="button" class="tl" data-mode="light" aria-pressed="false">day</button> / <button type="button" class="tl" data-mode="dark" aria-pressed="false">night</button></p>
            <p class="cap-cmd"><code>/kage-themes ${esc(t.id)}</code> <button type="button" class="tl copy" data-copy="/kage-themes ${esc(t.id)}" aria-label="Copy /kage-themes ${esc(t.id)}">copy</button></p>
          </figcaption>`
  const plate = (t, i, cls) => `
        <figure class="plate ${cls}" id="pl-${esc(t.id)}" data-id="${esc(t.id)}" data-no="${i + 1}">
          <div class="print">
            <img class="rest" src="thumbs/${esc(t.id)}-light.webp" width="640" height="360" loading="lazy" decoding="async" alt="Plate ${i + 1}, ${esc(t.title)}: ${esc(t.blurb)}">
            <img class="live" alt="" aria-hidden="true">
          </div>${caption(t, i)}
        </figure>`

  const groups = []
  for (let i = 0, r = 0; i < n; r++) {
    let [kind, size] = RHYTHM[r % RHYTHM.length]
    if (i + size > n) [kind, size] = ['full', 1]
    const items = list.slice(i, i + size).map((t, k) => plate(t, i + k, kind === 'pair' ? (k ? 'pair-b' : 'pair-a') : kind))
    groups.push(`\n      <div class="group g-${kind}">${items.join('')}\n      </div>`)
    i += size
  }

  // An index sorts "The Wall" under W, as "Wall, The".
  const sortKey = title => title.replace(/^The\s+(.*)$/, '$1, The')
  const index = list
    .map((t, i) => ({ t, no: i + 1, key: sortKey(t.title) }))
    .sort((a, b) => a.key.localeCompare(b.key))
    .map(({ t, no, key }) => `\n        <li><a href="#pl-${esc(t.id)}"><span class="ix-name">${esc(key)}</span><span class="ix-lead" aria-hidden="true"></span><span class="ix-no"><span class="vh">plate </span>${no}</span></a></li>`)
    .join('')

  const copyLine = (cmd, label) =>
    `${cmdHtml(cmd)} <button type="button" class="tl copy" data-copy="${esc(cmd)}" aria-label="${esc(label)}">copy</button>`

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>kage-themes</title>
<meta name="description" content="${cap(numberWords(n))} backdrops for the Claude desktop app, drawn in text characters. A Claude Code plugin by Roi Yotvat.">
<meta name="color-scheme" content="light dark">
<meta property="og:title" content="kage-themes">
<meta property="og:description" content="${cap(numberWords(n))} backdrops for the Claude desktop app, drawn in text characters.">
<meta property="og:type" content="website">
<meta property="og:image" content="https://roiyot26.github.io/kage-themes/thumbs/kage-sumi-light.webp">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&amp;display=swap">
<link rel="stylesheet" href="assets/site.css">
<script>try{var m=localStorage.getItem('kage-themes-mode');if(m==='light'||m==='dark')document.documentElement.dataset.theme=m}catch(e){}</script>
<script src="assets/site.js" defer></script>
</head>
<body>
<a class="skip" href="#plates">Skip to the plates</a>

<header class="titlepage">
  <p class="tp-top"><span class="sc">A catalogue in ${numberWords(n)} plates</span><span class="tp-modes" role="group" aria-label="Read the book by day or by night"><button type="button" class="tl" data-mode="light" aria-pressed="false">day</button> / <button type="button" class="tl" data-mode="dark" aria-pressed="false">night</button></span></p>
  <h1 class="tp-title">kage-themes</h1>
  <p class="tp-sub">${cap(numberWords(n))} backdrops for the Claude desktop app, drawn in text characters</p>
  <div class="tp-foot">
    <span class="seal" aria-hidden="true">影</span>
    <p class="tp-author"><span class="sc">Roi Yotvat</span><br><span class="tp-year">${year}</span></p>
  </div>
</header>

<nav class="contents" aria-labelledby="contents-h">
  <h2 id="contents-h" class="sc-head">Contents</h2>
  <ol>
    <li><a href="#foreword"><span>Foreword</span></a></li>
    <li><a href="#plates"><span>Plates</span><span class="ix-lead" aria-hidden="true"></span><span class="ct-no">1 to ${n}</span></a></li>
    <li><a href="#index"><span>Index</span></a></li>
    <li><a href="#colophon"><span>Colophon</span></a></li>
  </ol>
  <p class="imprint">To install, in Claude Code: ${copyLine(INSTALL, 'Copy the install command')}</p>
</nav>

<main>
  <section class="foreword" id="foreword" aria-labelledby="foreword-h">
    <h2 id="foreword-h" class="sc-head">Foreword</h2>
    <p class="fw-text">${esc(FOREWORD)}</p>
    <p class="fw-sign"><em>Roi Yotvat</em>, ${year}</p>
  </section>

  <section class="plates" id="plates" aria-labelledby="plates-h">
    <h2 id="plates-h" class="half-title">Plates</h2>${groups.join('')}
  </section>

  <section class="index" id="index" aria-labelledby="index-h">
    <h2 id="index-h" class="sc-head">Index</h2>
    <ol class="ix">${index}
    </ol>
  </section>

  <section class="colophon" id="colophon" aria-labelledby="colophon-h">
    <h2 id="colophon-h" class="sc-head">Colophon</h2>
    <div class="col-grid">
      <div>
        <h3>How it is made</h3>
        <p>Every plate is one SVG drawn in text characters and set moving with CSS. Each draws a day picture and a night picture and shows the one that matches the app's light or dark mode.</p>
        <p>${cap(numberWords(held.length))} plates are still: ${joinAnd(held.map(t => `<a href="#pl-${esc(t.id)}">${esc(t.title)}</a>`))}. Their text is laid along curves, and the app does not animate text on curves, so they hold still there and here.</p>
        <p>Set in EB Garamond, with commands in the system monospace.</p>
      </div>
      <div>
        <h3>To install</h3>
        <p>In Claude Code 2.1.275 or later:<br>${copyLine(INSTALL, 'Copy the install command')}</p>
        <p>On an earlier version, add the marketplace first, then install:<br>${cmdHtml(FALLBACK[0])}<br>${cmdHtml(FALLBACK[1])} <button type="button" class="tl copy" data-copy="${esc(FALLBACK.join('\n'))}" aria-label="Copy both fallback commands">copy both</button></p>
        <p>Then type <code>/kage-themes</code> for the picker, or <code>/kage-themes &lt;name&gt;</code> to set one.</p>
      </div>
      <div>
        <h3>Notes</h3>
        <p>The backdrops draw in the Claude desktop app only. A theme is picked once per project, and every later session of that project shows it. Keep one theme plugin enabled at a time.</p>
        <p>Apache-2.0, <a href="${REPO_URL}/blob/main/LICENSE">see the licence</a>. The picker is adapted from Anthropic's theme-examples plugin. Not affiliated with or endorsed by Anthropic.</p>
        <p>By Roi Yotvat. Source on <a href="${REPO_URL}">GitHub</a>.</p>
      </div>
    </div>
    <p class="finis"><span class="seal small" aria-hidden="true">影</span></p>
  </section>
</main>
<p class="vh" role="status" aria-live="polite" id="announce"></p>
</body>
</html>
`
}

function cmdHtml(cmd) {
  return `<code>${cmd.split(' ').map(w => `<span class="nw">${esc(w)}</span>`).join(' ')}</code>`
}
function numberWords(k) {
  const ones = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
    'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
  if (k < 20) return ones[k]
  if (k < 100) return tens[Math.floor(k / 10)] + (k % 10 ? `-${ones[k % 10]}` : '')
  return String(k)
}
function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
function joinAnd(a) {
  return a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`
}
