#!/usr/bin/env node
// build.mjs - builds the kage-themes gallery site from the plugin repo.
//
//   node --experimental-strip-types build.mjs ~/Desktop/dev/kage-themes
//
// Reads hooks/themes.ts (ids, titles, blurbs, order, which rows are held still)
// and every scene it imports, then writes, next to this file:
//   scenes/<id>-light.svg, scenes/<id>-dark.svg   the live scenes, one per mode
//   scenes/kage-sumi-dark-still.svg               the hero's resting picture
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
  if (id === 'kage-sumi') writeFileSync(join(SITE, 'scenes', 'kage-sumi-dark-still.svg'), still.dark)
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

// ------------------------------------------------------------------ the page

function page(list) {
  const n = list.length
  const heldTitles = list.filter(t => t.held).map(t => t.title)
  const heldLine =
    heldTitles.length === 0
      ? ''
      : ` ${heldTitles.length === 1 ? 'One is' : `${words(heldTitles.length)} are`} still by design: ${joinAnd(heldTitles)}.`
  const sun = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>'
  const moon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z"/></svg>'
  const copyIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="1.5"/><path d="M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/></svg>'
  const codeBox = (lines, label) => `
        <div class="code">
          <pre><code>${lines.map(l => l.split(' ').map(w => `<span>${esc(w)}</span>`).join(' ')).join('\n')}</code></pre>
          <button type="button" class="copy" data-copy="${esc(lines.join('\n'))}" aria-label="${esc(label)}">${copyIcon}<span>Copy</span></button>
        </div>`
  const modeSeg = (label, cls = 'seg') => `<div class="${cls}" role="group" aria-label="${esc(label)}">
            <button type="button" data-mode="light" aria-pressed="false" title="Light">${sun}<span class="vh">Light</span></button>
            <button type="button" data-mode="dark" aria-pressed="false" title="Dark">${moon}<span class="vh">Dark</span></button>
          </div>`

  const cards = list
    .map(
      (t, i) => `
      <li class="card" id="theme-${esc(t.id)}" data-id="${esc(t.id)}" data-title="${esc(t.title)}" data-blurb="${esc(t.blurb)}"${t.held ? ' data-held' : ''}>
        <button type="button" class="thumb" aria-label="Open a live preview of ${esc(t.title)}">
          <img src="thumbs/${esc(t.id)}-light.webp" width="640" height="360" ${i < 4 ? 'fetchpriority="low"' : 'loading="lazy"'} decoding="async" alt="${esc(t.title)}, light: ${esc(t.blurb)}">
          <span class="open-hint" aria-hidden="true">Preview</span>
        </button>
        <div class="meta">
          <h3><span class="num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span> ${esc(t.title)}${t.held ? ' <span class="tag" title="Held still in the app by design">still</span>' : ''}</h3>
          <p class="blurb">${esc(t.blurb)}</p>
          <div class="row">
          ${modeSeg(`${t.title}: light or dark`)}
            <button type="button" class="cmd" data-copy="/kage-themes ${esc(t.id)}" aria-label="Copy /kage-themes ${esc(t.id)}"><code>/kage-themes ${esc(t.id)}</code>${copyIcon}</button>
          </div>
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
<meta name="description" content="${n} animated backdrops for the Claude desktop app: a Claude Code plugin by Roi Yotvat.">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#efe9dd" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#14120f" media="(prefers-color-scheme: dark)">
<meta property="og:title" content="kage-themes">
<meta property="og:description" content="${n} animated backdrops for the Claude desktop app.">
<meta property="og:type" content="website">
<meta property="og:image" content="https://roiyot26.github.io/kage-themes/thumbs/kage-sumi-dark.webp">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;700&amp;display=swap">
<link rel="stylesheet" href="assets/site.css">
<script>try{var m=localStorage.getItem('kage-themes-mode');if(m==='light'||m==='dark')document.documentElement.dataset.theme=m}catch(e){}</script>
<script src="assets/site.js" defer></script>
</head>
<body>
<a class="skip" href="#gallery">Skip to the gallery</a>

<header class="hero">
  <div class="hero-art" aria-hidden="true">
    <img class="hero-still" src="scenes/kage-sumi-dark-still.svg" alt="">
    <img class="hero-live" data-src="scenes/kage-sumi-dark.svg" alt="" hidden>
  </div>
  <div class="hero-veil" aria-hidden="true"></div>
  <nav class="hero-nav" aria-label="Site">
    <a class="brand" href="./"><span class="seal" aria-hidden="true">影</span><span>kage-themes</span></a>
    <a class="gh" href="${REPO_URL}">GitHub</a>
  </nav>
  <div class="hero-body">
    <p class="eyebrow">A Claude Code plugin</p>
    <h1>kage-themes</h1>
    <p class="lede">${n} animated backdrops for the Claude desktop app.</p>
    <div class="install">
      <p class="install-label" id="install-h">Install in Claude Code</p>${codeBox([INSTALL], 'Copy the install command')}
      <p class="install-label small">On a version before 2.1.275, add the marketplace first, then install:</p>${codeBox(FALLBACK, 'Copy the two fallback commands')}
    </div>
    <p class="hero-links"><a class="btn" href="#gallery">See all ${n}</a><a class="btn ghost" href="${REPO_URL}">Source on GitHub</a></p>
  </div>
  <p class="hero-caption">Behind this text: <strong>Kage Sumi</strong>, a ninja's run through an ASCII forest.</p>
</header>

<main>
  <section class="how wrap" aria-labelledby="how-h">
    <h2 id="how-h"><span class="mark" aria-hidden="true"></span>How it works</h2>
    <ol class="steps">
      <li>
        <h3>Install</h3>
        <p>Run the install command above in Claude Code.</p>
      </li>
      <li>
        <h3>Open the picker</h3>
        <p>Type <code>/kage-themes</code> for a card with every theme: Apply, This session and Preview on each.</p>
      </li>
      <li>
        <h3>Pick one per project</h3>
        <p>Type <code>/kage-themes &lt;name&gt;</code> in a session of a project. Every later session of that project shows it.</p>
      </li>
    </ol>
    <ul class="notes">
      <li><strong>Once per project.</strong> A theme is picked once per project, not for all of them at once.</li>
      <li><strong>Desktop app only.</strong> The backdrops draw in the Claude desktop app.</li>
      <li><strong>One theme plugin.</strong> Keep one theme plugin enabled at a time.</li>
    </ul>
  </section>

  <section class="gallery wrap" id="gallery" aria-labelledby="gallery-h">
    <div class="gallery-head">
      <div>
        <h2 id="gallery-h"><span class="mark" aria-hidden="true"></span>All ${n} scenes</h2>
        <p>Each scene draws a day and a night picture and follows the app's light or dark mode.${esc(heldLine)} Open one to watch it move.</p>
      </div>
      ${modeSeg('Show every scene in light or dark', 'seg global')}
    </div>
    <ul class="grid">${cards}
    </ul>
  </section>
</main>

<footer class="foot">
  <div class="wrap foot-inner">
    <p class="foot-brand"><span class="seal" aria-hidden="true">影</span> kage-themes by Roi Yotvat. <a href="${REPO_URL}">github.com/roiyot26/kage-themes</a></p>
    <p><a href="${REPO_URL}/blob/main/LICENSE">Apache-2.0</a>. The picker is adapted from Anthropic's theme-examples plugin.</p>
    <p>Not affiliated with or endorsed by Anthropic.</p>
  </div>
</footer>

<dialog class="preview" aria-labelledby="pv-title">
  <div class="pv-frame">
    <img class="pv-img" alt="">
  </div>
  <div class="pv-bar">
    <div class="pv-text">
      <h2 id="pv-title"></h2>
      <p class="pv-blurb"></p>
    </div>
    <div class="pv-controls">
      ${modeSeg('Preview in light or dark', 'seg pv-seg')}
      <button type="button" class="cmd pv-cmd" data-copy=""><code></code>${copyIcon}</button>
      <button type="button" class="icon-btn pv-prev" aria-label="Previous scene"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg></button>
      <button type="button" class="icon-btn pv-next" aria-label="Next scene"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6"/></svg></button>
      <button type="button" class="icon-btn pv-close" aria-label="Close preview" autofocus><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg></button>
    </div>
  </div>
</dialog>
<div class="toast" role="status" aria-live="polite"></div>
</body>
</html>
`
}

function words(k) {
  return ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][k] ?? String(k)
}
function joinAnd(a) {
  return a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`
}
