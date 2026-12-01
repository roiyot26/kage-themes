#!/usr/bin/env node
// build.mjs - builds the kage-themes gallery site from the plugin repo.
//
//   node --experimental-strip-types build.mjs ~/Desktop/dev/kage-themes
//
// Reads hooks/themes.ts (ids, titles, blurbs, order, which rows are held still)
// and every scene it imports, then writes, next to this file:
//   scenes/<id>-light.svg, scenes/<id>-dark.svg   the live scenes, one per mode
//   thumbs/<id>-light.webp, thumbs/<id>-dark.webp 1280x720 stills for the grid (WebP, quality 80)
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
    await s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false })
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

// ------------------------------------------------------------------ the page

function page(list) {
  const n = list.length
  const held = list.filter(t => t.held)
  const heldTitles = joinAnd(held.map(t => t.title))
  const modes = (label, cls = 'modes') =>
    `<span class="${cls}" role="group" aria-label="${esc(label)}"><button type="button" class="tl" data-mode="light" aria-pressed="false">day</button> / <button type="button" class="tl" data-mode="dark" aria-pressed="false">night</button></span>`
  const copyBtn = (cmd, label, text = 'copy') =>
    `<button type="button" class="tl copy" data-copy="${esc(cmd)}" aria-label="${esc(label)}"><span class="cl">${text}</span></button>`

  const cards = list
    .map(
      (t, i) => `
      <li class="work" id="theme-${esc(t.id)}" data-id="${esc(t.id)}" data-no="${i + 1}" data-title="${esc(t.title)}" data-blurb="${esc(t.blurb)}"${t.held ? ' data-held' : ''}>
        <button type="button" class="frame" aria-label="Open a live preview of ${esc(t.title)}">
          <picture><source media="(prefers-color-scheme: dark)" srcset="thumbs/${esc(t.id)}-dark.webp"><img src="thumbs/${esc(t.id)}-light.webp" width="1280" height="720" loading="lazy" decoding="async" alt="${esc(t.title)}: ${esc(t.blurb)}"></picture>
        </button>
        <div class="label">
          <p class="no">No. ${i + 1}</p>
          <h3>${esc(t.title)}</h3>
          <p class="blurb">${esc(t.blurb)}${t.held ? ' <em>Still, by design.</em>' : ''}</p>
          <p class="acts">${modes(`${t.title}: day or night`)}<span class="sep" aria-hidden="true"></span><button type="button" class="tl copy" data-copy="/kage-themes ${esc(t.id)}" aria-label="Copy /kage-themes ${esc(t.id)}"><span class="cl">copy</span> <code>/kage-themes ${esc(t.id)}</code></button></p>
        </div>
      </li>`,
    )
    .join('')

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>kage-themes</title>
<meta name="description" content="${n} animated backdrops for the Claude desktop app, drawn in text characters. A Claude Code plugin by Roi Yotvat.">
<meta name="color-scheme" content="light dark">
<meta property="og:title" content="kage-themes">
<meta property="og:description" content="${n} animated backdrops for the Claude desktop app.">
<meta property="og:type" content="website">
<meta property="og:image" content="https://roiyot26.github.io/kage-themes/thumbs/kage-sumi-dark.webp">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;1,400&amp;display=swap">
<link rel="stylesheet" href="assets/site.css">
<script>try{var m=localStorage.getItem('kage-themes-mode');if(m==='light'||m==='dark')document.documentElement.dataset.theme=m}catch(e){}</script>
<script src="assets/site.js" defer></script>
</head>
<body>
<a class="skip" href="#gallery">Skip to the gallery</a>

<header class="hero">
  <div class="hero-art" aria-hidden="true">
    <img class="hero-still" src="thumbs/kage-sumi-dark.webp" alt="">
    <img class="hero-live" data-src="scenes/kage-sumi-dark.svg" alt="" hidden>
  </div>
  <nav class="hero-top sheet" aria-label="Site">
    <a class="brand" href="./"><span class="seal" aria-hidden="true">影</span>kage-themes</a>
    <a href="${REPO_URL}">GitHub</a>
  </nav>
  <div class="hero-text sheet">
    <div class="hero-col">
      <h1>kage-themes</h1>
      <p class="lede">${n} animated backdrops for the Claude desktop app.</p>
      <p class="cmd-line">${cmdHtml(INSTALL)} ${copyBtn(INSTALL, 'Copy the install command')}</p>
      <p class="cmd-old">Before Claude Code 2.1.275, add the marketplace first: ${cmdHtml(FALLBACK[0])}, then ${cmdHtml(FALLBACK[1])} ${copyBtn(FALLBACK.join('\n'), 'Copy both commands', 'copy both')}</p>
    </div>
  </div>
  <p class="hero-credit sheet">Behind this text: <a href="#theme-kage-sumi">No. 1, Kage Sumi</a>, playing live.</p>
</header>

<main>
  <section class="foreword sheet" aria-label="Foreword">
    <p class="fw">${esc(FOREWORD)}</p>
    <p class="fw-sign">- Roi Yotvat</p>
  </section>

  <section class="how sheet" aria-labelledby="how-h">
    <h2 id="how-h">How it works</h2>
    <ol class="steps">
      <li><h3>Install</h3><p>Run the install command above in Claude Code.</p></li>
      <li><h3>Open the picker</h3><p>Type <code>/kage-themes</code> for a card with every theme, each with Apply, This session and Preview.</p></li>
      <li><h3>Pick one per project</h3><p>Type <code>/kage-themes &lt;name&gt;</code> in a session of a project. Every later session of that project shows it.</p></li>
    </ol>
    <ul class="notes">
      <li>A theme is picked once per project, not for all projects at once.</li>
      <li>The backdrops draw in the Claude desktop app only.</li>
      <li>Keep one theme plugin enabled at a time.</li>
      <li>${held.length === 1 ? `${heldTitles} is a still picture` : `${cap(numberWords(held.length))} are still pictures: ${heldTitles}`}, by design. The app does not animate text laid on curves.</li>
    </ul>
  </section>

  <section class="gallery sheet" id="gallery" aria-labelledby="gallery-h">
    <div class="gallery-head">
      <h2 id="gallery-h">The ${numberWords(n)}</h2>
      <p class="gallery-note">Each one draws a day and a night picture and follows the app's mode. Choose a print to see it move.</p>
      <p class="gallery-modes">Show every print by ${modes('Show every print by day or by night', 'modes global')}</p>
    </div>
    <ol class="wall">${cards}
    </ol>
  </section>
</main>

<footer class="foot sheet">
  <p class="foot-brand"><span class="seal small" aria-hidden="true">影</span>kage-themes, by Roi Yotvat. Source on <a href="${REPO_URL}">GitHub</a>.</p>
  <p><a href="${REPO_URL}/blob/main/LICENSE">Apache-2.0</a>. The picker is adapted from Anthropic's theme-examples plugin. Not affiliated with or endorsed by Anthropic.</p>
  <p>Every scene is text characters in one SVG, set moving with CSS. Set in EB Garamond, commands in the system monospace.</p>
</footer>

<dialog class="preview" aria-labelledby="pv-title">
  <div class="pv-print"><img class="pv-img" alt=""></div>
  <div class="pv-label">
    <p class="no pv-no"></p>
    <h2 id="pv-title"></h2>
    <p class="blurb pv-blurb"></p>
    <p class="acts">${modes('Preview by day or by night', 'modes pv-modes')}<span class="sep" aria-hidden="true"></span><button type="button" class="tl copy pv-cmd" data-copy=""><span class="cl">copy</span> <code></code></button></p>
    <p class="pv-nav"><button type="button" class="tl pv-prev">previous</button><button type="button" class="tl pv-next">next</button><button type="button" class="tl pv-close" autofocus>close</button></p>
  </div>
</dialog>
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
