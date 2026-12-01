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
  let blocks = ''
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
    blocks += svg.slice(open, i - 1)
    at = i
    found++
  }
  light += svg.slice(at)
  dark += svg.slice(at)
  if (found === 0) throw new Error(`${id}: no @media (prefers-color-scheme:dark) block found`)
  for (const [name, out] of [['light', light], ['dark', dark]]) {
    if (/prefers-color-scheme/.test(out)) throw new Error(`${id}-${name}: a color-scheme query is left over`)
  }
  return { light, dark, blocks }
}

/**
 * A scene's own accent for one mode: its most used saturated color within a lightness band that reads on the page
 * (bright on ink for dark, deep on paper for light). Colors the scene sets for night come first in dark mode.
 */
function accentOf(css, [lo, hi], fallback) {
  const counts = new Map()
  for (const m of css.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-z_-])/gi)) {
    const h = m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1]
    counts.set(h.toLowerCase(), (counts.get(h.toLowerCase()) ?? 0) + 1)
  }
  let best = fallback
  let bestScore = 0
  for (const [h, n] of counts) {
    const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const l = (max + min) / 2
    const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1))
    if (s < 0.42 || l < lo || l > hi) continue
    const score = Math.sqrt(n) * s
    if (score > bestScore) [best, bestScore] = [`#${h}`, score]
  }
  return best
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
  const accent = {
    dark: accentOf(live.blocks, [0.5, 0.78], null) ?? accentOf(live.dark, [0.5, 0.78], '#e0532f'),
    light: accentOf(live.light, [0.26, 0.5], '#b83a1c'),
  }
  themes.push({ id, title, blurb, held, accent })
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

// ------------------------------------------------------------------ the title, set in block glyphs

// A 5x8 bitmap per letter (rows top to bottom, baseline under row 6, descender in row 7). Each lit cell is drawn
// as two full-block glyphs so a cell comes out square at line-height 1.2.
function glyphRows(ch) {
  return {
  k: ['#....', '#....', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '.....'],
  a: ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####', '.....'],
  g: ['.....', '.....', '.####', '#...#', '#...#', '.####', '....#', '.###.'],
  e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.###.', '.....'],
  '-': ['....', '....', '....', '....', '####', '....', '....', '....'],
  t: ['.#...', '.#...', '####.', '.#...', '.#...', '.#...', '..##.', '.....'],
  h: ['#....', '#....', '#.##.', '##..#', '#...#', '#...#', '#...#', '.....'],
  m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#.#.#', '#.#.#', '.....'],
  s: ['.....', '.....', '.####', '#....', '.###.', '....#', '####.', '.....'],
  }[ch]
}

/** One word as eight rows of glyph text; the hyphen's cells are wrapped so they can take the accent. */
function glyphWord(word) {
  const rows = []
  for (let r = 0; r < 8; r++) {
    rows.push(
      [...word]
        .map(ch => {
          const cells = glyphRows(ch)[r].replace(/#/g, '██').replace(/\./g, '  ')
          return ch === '-' ? `<span class="gl-dash">${cells}</span>` : cells
        })
        .join('  '),
    )
  }
  return rows.join('\n')
}

// ------------------------------------------------------------------ the page

function page(list) {
  const n = list.length
  const held = list.filter(t => t.held)
  const heldTitles = joinAnd(held.map(t => t.title))
  const icon = {
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="1.5"/><path d="M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6"/></svg>',
  }
  const words = cmd => cmd.split(' ').map(w => `<span>${esc(w)}</span>`).join(' ')
  const seg = (label, cls) => `<div class="seg ${cls}" role="group" aria-label="${esc(label)}">
          <button type="button" data-mode="light" aria-pressed="false">${icon.sun}<span>Day</span></button>
          <button type="button" data-mode="dark" aria-pressed="false">${icon.moon}<span>Night</span></button>
        </div>`
  const accentStyle = t => `--acc-d:${t.accent.dark};--acc-l:${t.accent.light}`
  const pad = i => String(i + 1).padStart(2, '0')

  const slides = list
    .map(
      (t, i) => `
      <article class="slide" id="scene-${esc(t.id)}" data-id="${esc(t.id)}" data-index="${i}" tabindex="-1" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${n}: ${esc(t.title)}" style="${accentStyle(t)}">
        <img class="rest" src="thumbs/${esc(t.id)}-dark.webp" width="640" height="360" loading="lazy" decoding="async" alt="${esc(t.title)}: ${esc(t.blurb)}">
        <img class="live" alt="" aria-hidden="true">
        <div class="slide-veil" aria-hidden="true"></div>
        <div class="slide-copy">
          <p class="slide-num"><span>${pad(i)}</span> of ${n}${t.held ? ' <span class="still-mark">still picture</span>' : ''}</p>
          <h3>${esc(t.title)}</h3>
          <p class="slide-blurb">${esc(t.blurb)}</p>
          <div class="slide-actions">
            ${seg(`${t.title}: day or night`, 'slide-seg')}
            <button type="button" class="cmd" data-copy="/kage-themes ${esc(t.id)}" aria-label="Copy /kage-themes ${esc(t.id)}"><code>/kage-themes ${esc(t.id)}</code>${icon.copy}</button>
          </div>
        </div>
      </article>`,
    )
    .join('')

  const ticks = list
    .map(
      (t, i) =>
        `<button type="button" class="tick" data-goto="${esc(t.id)}" style="${accentStyle(t)}" aria-label="Show ${esc(t.title)}"><span></span></button>`,
    )
    .join('')

  const tiles = list
    .map(
      t => `
      <li style="${accentStyle(t)}">
        <a class="tile" href="#scene-${esc(t.id)}" data-goto="${esc(t.id)}">
          <img src="thumbs/${esc(t.id)}-dark.webp" data-id="${esc(t.id)}" width="640" height="360" loading="lazy" decoding="async" alt="">
          <span class="tile-title">${esc(t.title)}${t.held ? ' <span class="tile-still">still</span>' : ''}</span>
          <span class="tile-id">${esc(t.id)}</span>
        </a>
      </li>`,
    )
    .join('')

  const data = JSON.stringify(list.map(({ id, title, held, accent }) => ({ id, title, held, accent }))).replace(/</g, '\\u003c')
  const first = list[0]

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>kage-themes</title>
<meta name="description" content="${n} animated backdrops for the Claude desktop app: a Claude Code plugin by Roi Yotvat.">
<meta name="color-scheme" content="dark light">
<meta name="theme-color" content="#0e0d0c">
<meta property="og:title" content="kage-themes">
<meta property="og:description" content="${n} animated backdrops for the Claude desktop app.">
<meta property="og:type" content="website">
<meta property="og:image" content="https://roiyot26.github.io/kage-themes/thumbs/kage-sumi-dark.webp">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;700;800&amp;display=swap">
<link rel="stylesheet" href="assets/site.css">
<script>try{var m=localStorage.getItem('kage-themes-mode');if(m==='light'||m==='dark')document.documentElement.dataset.theme=m}catch(e){}</script>
<script src="assets/site.js" defer></script>
</head>
<body>
<a class="skip" href="#scenes">Skip to the scenes</a>

<header class="top">
  <a class="brand" href="./"><span class="seal" aria-hidden="true">影</span><span>kage-themes</span></a>
  <div class="top-right">
    ${seg('Page and scenes: day or night', 'global')}
    <a class="gh" href="${REPO_URL}">GitHub</a>
  </div>
</header>

<main>
  <section class="hero" aria-labelledby="title" style="${accentStyle(first)}">
    <h1 id="title" class="title">
      <span class="vh">kage-themes</span>
      <span class="glyphs" aria-hidden="true"><span class="gl-word">${glyphWord('kage-')}</span><span class="gl-word">${glyphWord('themes')}</span></span>
    </h1>
    <div class="hero-grid">
      <p class="lede">${n} animated backdrops for the Claude desktop app.</p>
      <div class="hero-copy">
        <p class="sub">A Claude Code plugin. Pick a scene for a project and it plays behind the chat, by day and by night.</p>
        <div class="cmd-big">
          <code>${words(INSTALL)}</code>
          <button type="button" class="copy" data-copy="${esc(INSTALL)}" aria-label="Copy the install command">${icon.copy}<span>Copy</span></button>
        </div>
        <p class="hero-links"><a href="#scenes">Browse the ${n} scenes</a><a href="#install">Install steps</a></p>
      </div>
      <figure class="stage">
        <div class="win" aria-hidden="true">
          <div class="win-bar"><i></i><i></i><i></i></div>
          <div class="win-body">
            <div class="win-side">
              <b class="w-new"></b>
              <b style="--w:78%"></b><b class="on" style="--w:64%"></b><b style="--w:84%"></b><b style="--w:52%"></b>
              <b style="--w:70%"></b><b style="--w:46%"></b><b style="--w:74%"></b>
            </div>
            <div class="win-main">
              <img class="layer on" src="thumbs/${esc(first.id)}-dark.webp" alt="">
              <img class="layer" alt="">
              <div class="chat">
                <div class="msg me"><b style="--w:92%"></b><b style="--w:58%"></b></div>
                <div class="msg"><b style="--w:96%"></b><b style="--w:88%"></b><b style="--w:93%"></b><b style="--w:61%"></b></div>
                <div class="msg me"><b style="--w:70%"></b></div>
                <div class="msg"><b style="--w:90%"></b><b style="--w:76%"></b></div>
              </div>
              <div class="composer"><b></b><i></i></div>
            </div>
          </div>
        </div>
        <figcaption class="chip">
          <a href="#scene-${esc(first.id)}" class="chip-link"><span class="chip-dot" aria-hidden="true"></span><span class="chip-label">Now playing</span> <strong class="chip-title">${esc(first.title)}</strong></a>
        </figcaption>
      </figure>
    </div>
  </section>

  <section class="film" id="scenes" aria-labelledby="film-h">
    <div class="film-head wrap">
      <h2 id="film-h">Every scene, full size</h2>
      <p>Swipe, or use the arrows. Only the scene on screen moves.</p>
    </div>
    <div class="strip" role="region" aria-roledescription="carousel" aria-label="The ${n} scenes" tabindex="0">${slides}
    </div>
    <div class="film-nav wrap">
      <button type="button" class="nav-btn prev" aria-label="Previous scene">${icon.prev}</button>
      <div class="ticks" role="group" aria-label="Jump to a scene">${ticks}</div>
      <button type="button" class="nav-btn next" aria-label="Next scene">${icon.next}</button>
    </div>
  </section>

  <section class="index wrap" aria-labelledby="index-h">
    <h2 id="index-h">All ${n} at a glance</h2>
    <ol class="tiles">${tiles}
    </ol>
  </section>

  <section class="install wrap" id="install" aria-labelledby="install-h">
    <h2 id="install-h">Install</h2>
    <div class="cmd-big cmd-huge">
      <code>${words(INSTALL)}</code>
      <button type="button" class="copy" data-copy="${esc(INSTALL)}" aria-label="Copy the install command">${icon.copy}<span>Copy</span></button>
    </div>
    <p class="fallback-label">On Claude Code before 2.1.275, add the marketplace first:</p>
    <div class="cmd-big cmd-small">
      <code>${FALLBACK.map(words).join('\n')}</code>
      <button type="button" class="copy" data-copy="${esc(FALLBACK.join('\n'))}" aria-label="Copy the two fallback commands">${icon.copy}<span>Copy</span></button>
    </div>
    <ol class="steps">
      <li><h3>Install</h3><p>Run the command above in Claude Code.</p></li>
      <li><h3>Open the picker</h3><p>Type <code>/kage-themes</code> for a card with every scene, each with Apply, This session and Preview.</p></li>
      <li><h3>Pick one per project</h3><p>Type <code>/kage-themes &lt;name&gt;</code> in a session of a project. Every later session of that project shows it.</p></li>
    </ol>
    <ul class="notes">
      <li>The backdrops draw in the Claude desktop app only.</li>
      <li>A theme is picked once per project, not for every project at once.</li>
      <li>${held.length === 1 ? `${heldTitles} is a still picture` : `${words2(held.length)} scenes are still pictures: ${heldTitles}`}, by design.</li>
      <li>Keep one theme plugin enabled at a time.</li>
    </ul>
  </section>
</main>

<footer class="foot">
  <div class="wrap foot-inner">
    <p class="foot-brand"><span class="seal" aria-hidden="true">影</span> kage-themes by Roi Yotvat <a href="${REPO_URL}">github.com/roiyot26/kage-themes</a></p>
    <p><a href="${REPO_URL}/blob/main/LICENSE">Apache-2.0</a>. The picker is adapted from Anthropic's theme-examples plugin.</p>
    <p>Not affiliated with or endorsed by Anthropic.</p>
  </div>
</footer>
<div class="toast" role="status" aria-live="polite"></div>
<script type="application/json" id="scene-data">${data}</script>
</body>
</html>
`
}

function words2(k) {
  return ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][k] ?? String(k)
}
function joinAnd(a) {
  return a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`
}
