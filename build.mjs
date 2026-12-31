#!/usr/bin/env node
// build.mjs - builds the kage-themes gallery site from the plugin repo.
//
//   node --experimental-strip-types build.mjs ~/Desktop/dev/kage-themes
//
// Reads hooks/themes.ts (ids, titles, blurbs, order, which rows are held still)
// and every scene it imports, then writes, next to this file:
//   scenes/<id>-light.svg, scenes/<id>-dark.svg   the live scenes, one per mode
//   thumbs/<id>-light.webp, thumbs/<id>-dark.webp 1280x720 stills for the grid (WebP, quality 80)
//   thumbs/<id>-<mode>-640.webp                 the same at 640x360, for the grid's srcset
//   terminal/<scheme>/...                         the terminal colour schemes' files, copied from terminal/dist
//   terminal/<scheme>.webp                        each scheme's preview, from terminal/preview/<scheme>.png
//   index.html                                    the page
// assets/ (css, js, icon) is hand-written and left alone. Adding a theme to the
// plugin is: re-run this. Thumbnails need Google Chrome (set CHROME to its path
// if it is not in the usual macOS place) and cwebp (CWEBP; `brew install webp`); `--no-thumbs` skips them.

import { registerHooks } from 'node:module'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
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
const GITHUB_PROFILE = 'https://github.com/roiyot26'
// Roi's other work, listed in the footer's Roi Yotvat column: title, a few words on what it is, and where it lives.
const PROJECTS = [
  ['3D Room', 'built in Blender, React and three.js', 'https://roiyot26.github.io/'],
]
// Roi's LinkedIn profile for the footer; the link is left out while this is empty.
const LINKEDIN_URL = 'https://www.linkedin.com/in/roi-yotvat-874ba9209/'
// What to paste in the desktop app's Add marketplace box. In the desktop app any /plugin command only opens
// Settings > Customize > Plugins, so the desktop route is clicks; the commands are for Claude Code in a terminal.
const MARKETPLACE = 'roiyot26/kage-themes'
const TERMINAL_CMDS_INSTALL = ['/plugin marketplace add roiyot26/kage-themes', '/plugin install kage-themes@kage-themes']
const ONE_LINE = '/plugin install kage-themes --marketplace roiyot26/kage-themes'
// The files each scheme ships, per app, in the order the page lists them. {n} is the scheme's name.
const TERMINAL_APPS = [
  ['mac', 'Mac Terminal', '{n}.terminal'],
  ['iterm2', 'iTerm2', '{n}.itermcolors'],
  ['ghostty', 'Ghostty', '{n}'],
  ['warp', 'Warp', '{n}.warp.yaml'],
  ['alacritty', 'Alacritty', '{n}.alacritty.toml'],
  ['kitty', 'kitty', '{n}.kitty.conf'],
  ['windows', 'Windows Terminal', '{n}.windows-terminal.json'],
]
// The picker's order, and three plain steps per app (rewritten from terminal/README.md). {file} is the file name.
const TERMINAL_PICK = ['vscode', 'mac', 'iterm2', 'ghostty', 'warp', 'alacritty', 'kitty', 'windows']
const TERMINAL_STEPS = {
  vscode: ['Click <b>Copy</b> on a theme.', 'Press Cmd+Shift+P (Ctrl+Shift+P on Windows), type <b>Open User Settings (JSON)</b> and press Enter.', 'Paste on a new line inside the outer { }, add a comma after the line above it, and save.'],
  mac: ['Click <b>Get</b> and open the downloaded file. Terminal adds the theme and opens a window in it.', 'Any time after: Shell &gt; New Window (or the Dock icon &gt; New Window with Profile) &gt; the theme.', 'To use it for every new window: Terminal &gt; Settings &gt; Profiles, pick the theme and click <b>Default</b>.'],
  iterm2: ['Click <b>Get</b> on a theme.', 'In iTerm2 open Settings &gt; Profiles &gt; Colors, open <b>Color Presets</b>, choose <b>Import</b> and pick the downloaded file.', 'Open <b>Color Presets</b> again and choose the theme.'],
  ghostty: ['Click <b>Get</b> on a theme.', 'Move the downloaded file into the folder <code>~/.config/ghostty/themes</code> (make the folder if it is not there).', 'Add a line <code>theme = </code> and the theme\'s name to your Ghostty config, for example <code>theme = forge</code>, then reload the config.'],
  warp: ['Click <b>Get</b> on a theme.', 'Move the downloaded file into the folder <code>~/.warp/themes</code> (make the folder if it is not there).', 'In Warp open Settings &gt; Appearance &gt; Themes and pick it.'],
  alacritty: ['Click <b>Get</b> on a theme.', 'Move the downloaded file into the folder <code>~/.config/alacritty</code>.', 'In <code>alacritty.toml</code>, under <code>[general]</code>, add <code>import = ["~/.config/alacritty/</code> and the file name <code>"]</code>, for example <code>import = ["~/.config/alacritty/forge.alacritty.toml"]</code>.'],
  kitty: ['Click <b>Get</b> on a theme.', 'Move the downloaded file into the folder <code>~/.config/kitty</code>.', 'Add a line <code>include</code> and the file name to <code>kitty.conf</code>, for example <code>include forge.kitty.conf</code>.'],
  windows: ['Click <b>Get</b> on a theme.', 'In Windows Terminal open Settings and click <b>Open JSON file</b>. Paste the downloaded file\'s contents into the <code>"schemes"</code> list, with a comma between entries.', 'Back in Settings, open a profile, then Appearance &gt; Color scheme, and pick the theme.'],
}
// The live site, for the commands: they download from here.
const SITE_URL = 'https://roiyot26.github.io/kage-themes/'
// Commands per app. {name} is the scheme, {url:<key>} the live URL of its file for that app, {file:<key>} the file
// name. tested: run on Roi's Mac (Terminal.app); otherwise written from the app's own docs.
const TERMINAL_CMDS = {
  vscode: { none: 'No command needed: use <b>Copy for Cursor / VS Code</b> on a card and paste it as in the steps above.' },
  windows: { none: 'No command needed: use <b>Get for Windows Terminal</b> on a card and paste it as in the steps above.' },
  mac: {
    tested: true,
    cmds: [
      ['d=$(mktemp -d) && curl -fsSLo "$d/{file:mac}" {url:mac} && open "$d/{file:mac}"', 'Downloads the theme and opens it: Terminal adds it and opens a window in it.'],
      [`osascript -e 'tell application "Terminal" to set default settings to settings set "{name}"' -e 'tell application "Terminal" to set startup settings to settings set "{name}"'`, 'Makes it the default for every new window.'],
    ],
  },
  iterm2: {
    cmds: [['d=$(mktemp -d) && curl -fsSLo "$d/{file:iterm2}" {url:iterm2} && open "$d/{file:iterm2}"', 'Downloads and imports it. Then pick it in Settings &gt; Profiles &gt; Colors &gt; Color Presets.']],
  },
  ghostty: {
    cmds: [["mkdir -p ~/.config/ghostty/themes && curl -fsSLo ~/.config/ghostty/themes/{file:ghostty} {url:ghostty} && { grep -qxF 'theme = {name}' ~/.config/ghostty/config 2>/dev/null || echo 'theme = {name}' >> ~/.config/ghostty/config; }", 'Downloads it into the themes folder and sets it in your config. Reload the config to see it.']],
  },
  warp: {
    cmds: [['mkdir -p ~/.warp/themes && curl -fsSLo ~/.warp/themes/{file:warp} {url:warp}', 'Downloads it into the themes folder. Then pick it in Settings &gt; Appearance &gt; Themes.']],
  },
  alacritty: {
    cmds: [
      ['mkdir -p ~/.config/alacritty && curl -fsSLo ~/.config/alacritty/{file:alacritty} {url:alacritty}', 'Downloads it next to your config.'],
      ['import = ["~/.config/alacritty/{file:alacritty}"]', 'Add this line under <code>[general]</code> in <code>alacritty.toml</code>.'],
    ],
  },
  kitty: {
    cmds: [["mkdir -p ~/.config/kitty && curl -fsSLo ~/.config/kitty/{file:kitty} {url:kitty} && { grep -qxF 'include {file:kitty}' ~/.config/kitty/kitty.conf 2>/dev/null || echo 'include {file:kitty}' >> ~/.config/kitty/kitty.conf; }", 'Downloads it next to your config and includes it. Restart kitty or reload its config.']],
  },
}
const TERMINAL_LABEL = { vscode: 'Cursor / VS Code', mac: 'Mac Terminal', iterm2: 'iTerm2', ghostty: 'Ghostty', warp: 'Warp', alacritty: 'Alacritty', kitty: 'kitty', windows: 'Windows Terminal' }
// The grid's cards: three across at about 400px from 1060px wide, two across from 720px, one below.
const GRID_SIZES = '(min-width: 1060px) 400px, (min-width: 720px) 50vw, 100vw'
const FAMILIES = ['blocks', 'box', 'ascii', 'braille', 'other']
// Glyphs the scenes use that Departure Mono v1.500 does not draw (checked in Chrome with CSS.getPlatformFontsForNode);
// a chip would show them in a fallback font, so they are left out of the chips.
const NOT_IN_MONO = new Set('◯∼◠∿◆≡●')

// The sampler near the top: the scenes it offers, in this order. Ids not in themes.ts are skipped.
const SAMPLER = ['kage-sumi', 'lantern-rain', 'city-pop', 'neon-grid', 'the-wall', 'christmas-eve', 'hive', 'night-train']

// Where "missing a theme? ask for it" goes: a new issue with the title and the question filled in.
const IDEA_URL = `${REPO_URL}/issues/new?title=Theme%20idea%3A%20&body=What%20should%20it%20show%2C%20by%20day%20and%20by%20night%3F`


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
  themes.push({ id, title, blurb, held, ...glyphStats(live.dark) })
}

if (!themes.some(t => t.id === 'kage-sumi')) throw new Error('the hero needs the kage-sumi scene')

const schemes = terminalSchemes(themes)
writeFileSync(join(SITE, 'index.html'), withCsp(page(themes, schemes)))
writeFileSync(join(SITE, '.nojekyll'), '')
// Strength at the outer edge of each margin; site.css fades it to nothing at the content and caps it behind the hero.
// Motifs stay neutral in both modes: tinted with the pack's amber, teal or vermilion at this strength they turned
// brown and muddy on the charcoal, which read as stains (tried 2026-12-02); pale on charcoal reads as drawn.
for (const [mode, ink, alpha, far] of [['light', '#1d1a16', 0.18, 0.07], ['dark', '#e9e6df', 0.24, 0.09]]) {
  const near = nearLayer(ink, alpha)
  writeFileSync(join(SITE, 'assets', `bg-far-${mode}.svg`), farLayer(ink, far))
  writeFileSync(join(SITE, 'assets', `bg-near-${mode}.svg`), near.still)
  writeFileSync(join(SITE, 'assets', `bg-near-move-${mode}.svg`), near.moving)
  writeFileSync(join(SITE, 'assets', `bg-near-rest-${mode}.svg`), near.resting)
  writeFileSync(join(SITE, 'assets', `bg-twinkle-${mode}.svg`), glyphTwinkle(ink, alpha))
  writeFileSync(join(SITE, 'assets', `bg-comet-${mode}.svg`), comet(ink, Math.min(0.7, alpha * 2.9)))
}
for (const old of ['light', 'dark']) rmSync(join(SITE, 'assets', `bg-field-${old}.svg`), { force: true })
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
      // A half-size copy for the grid, whose cards are about 400px wide on most screens.
      const small = out.replace(/\.webp$/, '-640.webp')
      const res2 = spawnSync(cwebp, ['-quiet', '-q', '80', '-m', '6', '-resize', '640', '0', png, '-o', small], { encoding: 'utf8' })
      if (res2.status !== 0) throw new Error(`cwebp failed on ${png} (640w): ${res2.error?.message ?? res2.stderr}`)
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

// ------------------------------------------------------------------ what each scene is drawn with

function familyOf(ch) {
  const p = ch.codePointAt(0)
  if (p >= 0x2580 && p <= 0x259f) return 'blocks'
  if (p >= 0x2500 && p <= 0x257f) return 'box'
  if (p >= 0x2800 && p <= 0x28ff) return 'braille'
  if (p > 0x20 && p < 0x7f) return 'ascii'
  return 'other'
}

/**
 * The characters a scene is drawn with, read from the text of its SVG (styles left out): the families that make up
 * at least 5% of its glyphs, most used first, and its most used glyphs.
 */
function glyphStats(svg) {
  const text = [...svg.replace(/<style[\s\S]*?<\/style>/g, '').matchAll(/>([^<]+)</g)]
    .map(m => m[1])
    .join('')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&')
  const glyphs = new Map()
  const fams = new Map()
  let total = 0
  for (const ch of text) {
    if (/\s/u.test(ch)) continue
    total++
    glyphs.set(ch, (glyphs.get(ch) ?? 0) + 1)
    fams.set(familyOf(ch), (fams.get(familyOf(ch)) ?? 0) + 1)
  }
  const families = [...fams].filter(([, n]) => n / total >= 0.05).sort((a, b) => b[1] - a[1]).map(([f]) => f)
  const chips = [...glyphs].filter(([c]) => !NOT_IN_MONO.has(c)).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([c]) => c)
  return { families, charset: families.join('+'), chips }
}


// ------------------------------------------------------------------ terminal colour schemes


/**
 * The plugin's terminal/ folder, when the checked-out branch has one: each scheme's palette, its files copied into
 * the site (so downloads are same-origin), its preview as WebP, the Cursor / VS Code block to copy, and the
 * README's install steps. Returns null when there is no terminal/ folder; the page then leaves the section out.
 */
function terminalSchemes(themes) {
  const dir = join(REPO, 'terminal')
  if (!existsSync(join(dir, 'palettes'))) return null
  const readme = existsSync(join(dir, 'README.md')) ? readFileSync(join(dir, 'README.md'), 'utf8') : ''
  // Order: the README's table, then any palette it does not list.
  const listed = [...readme.matchAll(/^\| `([a-z0-9-]+)` \|/gm)].map(m => m[1])
  const names = readdirSync(join(dir, 'palettes')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5))
  const order = [...listed.filter(n => names.includes(n)), ...names.filter(n => !listed.includes(n)).sort()]
  const cwebp = process.env.CWEBP || 'cwebp'
  const haveWebp = spawnSync(cwebp, ['-version']).status === 0
  const out = []
  for (const name of order) {
    const pal = JSON.parse(readFileSync(join(dir, 'palettes', `${name}.json`), 'utf8'))
    const base = name.replace(/-(light|dark)$/, '')
    const title = themes.find(t => t.id === base)?.title ?? base
    const dist = join(dir, 'dist', name)
    mkdirSync(join(SITE, 'terminal', name), { recursive: true })
    const files = []
    for (const [key, app, pattern] of TERMINAL_APPS) {
      const file = pattern.replace('{n}', name)
      if (!existsSync(join(dist, file))) continue
      copyFileSync(join(dist, file), join(SITE, 'terminal', name, file))
      files.push({ key, app, file })
    }
    // Cursor / VS Code: the inner "workbench.colorCustomizations": {...} member, without the outer braces.
    let vscode = null
    const vsPath = join(dist, 'cursor-vscode-settings.json')
    if (existsSync(vsPath)) {
      const obj = JSON.parse(readFileSync(vsPath, 'utf8'))
      const inner = obj['workbench.colorCustomizations']
      if (inner) {
        vscode = `"workbench.colorCustomizations": ${JSON.stringify(inner, null, 2)}`
        JSON.parse(`{${vscode}}`) // stays valid JSON once pasted inside settings.json's braces
      }
    }
    const png = join(dir, 'preview', `${name}.png`)
    const webp = join(SITE, 'terminal', `${name}.webp`)
    let preview = null
    if (existsSync(png) && haveWebp) {
      const crop = previewCrop(png, pal.background)
      const res = spawnSync(cwebp, ['-quiet', '-q', '82', '-m', '6', ...(crop ? ['-crop', '0', '0', String(crop.w), String(crop.h)] : []), '-resize', '800', '0', png, '-o', webp], { encoding: 'utf8' })
      if (res.status !== 0) throw new Error(`cwebp failed on ${png}: ${res.stderr}`)
    }
    if (existsSync(webp)) preview = `terminal/${name}.webp`
    for (const v of [pal.description, title]) if (DASHES.test(v ?? '')) throw new Error(`${name}: an en or em dash`)
    out.push({ name, title, variant: pal.variant === 'light' ? 'light' : 'dark', description: pal.description ?? '', bg: pal.background, files, vscode, preview })
  }
  // The README's install steps, one per app: "- **App**: text".
  const install = []
  const section = readme.split(/^## Install\s*$/m)[1]?.split(/^## /m)[0] ?? ''
  for (const m of section.matchAll(/^- \*\*([^*]+)\*\*(?: \(([^)]*)\))?: (.+)$/gm)) {
    install.push({ app: m[1], note: m[2] ?? '', text: m[3] })
  }
  console.log(`terminal: ${out.length} schemes, ${install.length} install steps`)
  return { schemes: out, install }
}

/**
 * Where a preview's content ends: its last row that is not the terminal's own background, plus 18px, so the card
 * shows no empty band below the colour swatches. Read through a BMP copy made by macOS `sips`; null elsewhere.
 */
function previewCrop(png, background) {
  const tmp = join(work, `crop-${Math.random().toString(36).slice(2)}.bmp`)
  if (spawnSync('sips', ['-s', 'format', 'bmp', png, '--out', tmp]).status !== 0) return null
  const b = readFileSync(tmp)
  const off = b.readUInt32LE(10)
  const w = b.readInt32LE(18)
  const rawH = b.readInt32LE(22)
  const h = Math.abs(rawH)
  const bpp = b.readUInt16LE(28)
  if (bpp < 24) return null
  const rowBytes = Math.ceil((w * bpp) / 32) * 4
  const at = (x, y) => {
    const i = off + (rawH > 0 ? h - 1 - y : y) * rowBytes + x * (bpp / 8)
    return [b[i + 2], b[i + 1], b[i]]
  }
  const bg = [1, 3, 5].map(k => parseInt(background.slice(k, k + 2), 16))
  const isBg = p => p.every((v, k) => Math.abs(v - bg[k]) < 6)
  for (let y = h - 1; y >= 0; y--) {
    for (let x = 0; x < w; x += 2) if (!isBg(at(x, y))) return { w, h: Math.min(h, y + 19) }
  }
  return null
}

/**
 * The page's Content-Security-Policy, as a meta tag in place of <!--CSP-->. Every inline script that runs gets its
 * sha256 hash, computed here from the page as written, so a change to the script can never drift from the policy;
 * JSON data blocks do not run and need none. The page has no inline styles: style-src stays 'self', and site.js
 * attaches a scene's styles as a sheet, which that allows. Scenes are fetched from the site itself; the only other
 * host is the GitHub API for the star count.
 */
function withCsp(html) {
  const hashes = []
  for (const m of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/type="application\/json"/.test(m[1])) continue
    hashes.push(`'sha256-${createHash('sha256').update(m[2], 'utf8').digest('base64')}'`)
  }
  if (/<style[\s>]/.test(html) || /\sstyle="/.test(html)) throw new Error('the page has an inline style; the CSP allows none')
  const policy = [
    "default-src 'self'",
    `script-src 'self' ${hashes.join(' ')}`.trim(),
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self' https://api.github.com",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')
  if (!html.includes('<!--CSP-->')) throw new Error('no <!--CSP--> slot in the page')
  return html.replace('<!--CSP-->', `<meta http-equiv="Content-Security-Policy" content="${policy}">`)
}

/** A small seeded random generator, so the backdrop comes out the same on every build. */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Points scattered over a tile, kept apart across its edges too, so the repeat shows no seam. */
function scatter(rnd, T, count, gap, taken = [], inset = 14) {
  const pts = []
  for (let tries = 0; pts.length < count && tries < 6000; tries++) {
    const x = inset + rnd() * (T - 2 * inset)
    const y = inset + rnd() * (T - 2 * inset)
    const clash = [...taken, ...pts].some(p => {
      const dx = Math.min(Math.abs(p.x - x), T - Math.abs(p.x - x))
      const dy = Math.min(Math.abs(p.y - y), T - Math.abs(p.y - y))
      return dx * dx + dy * dy < (gap + (p.gap ?? 0)) ** 2 / 4
    })
    if (!clash) pts.push({ x, y, gap })
  }
  return pts
}

// Motifs borrowed from the scenes, drawn bold around (0, 0) at about 34px: Lantern Rain's lantern, a constellation,
// Escapement's gear, a pine from Kage Sumi, a crescent moon, rain, a four-point star, Clipper's swell.
function motifs() {
  return [
    '<text y="-18" font-size="20">┳</text><text y="7" font-size="28">▐▓▌</text><text y="25" font-size="20">▀</text>',
    '<path d="M-22 11 L-8 -5 L7 0 L21 -17 M7 0 L15 18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="-22" cy="11" r="4"/><circle cx="-8" cy="-5" r="3.6"/><circle cx="7" cy="0" r="5"/><circle cx="21" cy="-17" r="3.6"/><circle cx="15" cy="18" r="3.6"/>',
    '<circle r="17" fill="none" stroke="currentColor" stroke-width="7" stroke-dasharray="5 4"/><circle r="9" fill="none" stroke="currentColor" stroke-width="3.5"/><circle r="3.4"/>',
    '<text y="-9" font-size="24">▲</text><text y="13" font-size="34">▲</text><text y="31" font-size="20">┃</text>',
    '<path d="M0 -20 A20 20 0 1 0 0 20 A24 24 0 0 1 0 -20 Z"/>',
    '<g stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M-14 -2 L-20 10 M-1 -10 L-7 2 M12 -4 L6 8 M3 10 L-3 22"/></g>',
    '<path d="M0 -19 L4 -4 L19 0 L4 4 L0 19 L-4 4 L-19 0 L-4 -4 Z"/>',
    '<path d="M-22 -3 q5.5 -7 11 0 t11 0 t11 0 t11 0 M-16 9 q5.5 -7 11 0 t11 0 t11 0" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>',
  ]
}

function svgOpen(w, h) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`
}

/**
 * The far layer: a few large, soft silhouettes in block glyphs (a moon disc, a distant pine row, a cloud band, 48 to
 * 72px) on their own 900px tile, at about 9% by night and 7% by day. It drifts slower than the page.
 */
function farLayer(ink, alpha) {
  const T = 900
  const shapes = [
    [190, 210, 72, '▓', 0],
    [640, 330, 52, '▲▲▲▲', -2],
    [330, 640, 56, '░▒▓▒░', 3],
    [760, 790, 48, '▲▲▲', 2],
  ]
  // The moon is a disc of ▓ (the block glyph clipped to a circle); the rest are glyph runs as they are.
  const items = shapes.map(([x, y, z, g, r], k) =>
    k === 0
      ? `<text x="${x}" y="${y + 22}" font-size="${z}" clip-path="url(#moon)">${g.repeat(3)}</text>`
      : `<text x="${x}" y="${y}" font-size="${z}" transform="rotate(${r} ${x} ${y})">${g}</text>`)
  const [mx, my] = shapes[0]
  return `${svgOpen(T, T)}<clipPath id="moon"><circle cx="${mx}" cy="${my}" r="34"/></clipPath><g fill="${ink}" fill-opacity="${alpha}" font-family="Menlo,Consolas,monospace" font-weight="700" text-anchor="middle">${items.join('')}</g></svg>`
}

/**
 * The near layer: eight bold motifs from the scenes (about 34 to 50px, slightly rotated) and six heavy loose glyphs
 * (26 to 44px) on a 760px tile. Three motifs have a slow life of their own (the lantern sways, the gear turns once a
 * minute, the moon glows up and down); they live in a second file of the same tile so that reduced motion can swap in
 * a resting copy, since a page's reduced-motion setting does not reliably reach an SVG shown as an image.
 */
function nearLayer(ink, alpha) {
  const T = 760
  const rnd = seeded(0x6b616765)
  const MOTIFS = motifs()
  const spots = scatter(rnd, T, MOTIFS.length, 210, [], 60)
  const life = { 0: 'sway', 2: 'turn', 4: 'glow' } // lantern, gear, moon
  const still = []
  const moving = []
  spots.forEach((p, k) => {
    const scale = (1 + rnd() * 0.45).toFixed(2)
    const rot = Math.round(rnd() * 24 - 12)
    const g = `<g transform="translate(${p.x.toFixed(0)} ${p.y.toFixed(0)}) rotate(${rot}) scale(${scale})">${life[k] ? `<g class="${life[k]}">${MOTIFS[k]}</g>` : MOTIFS[k]}</g>`
    ;(life[k] ? moving : still).push(g)
  })
  const glyphs = ['█', '▓', '▲', '●', '◆', '╋', '━', '┃']
  const loose = scatter(rnd, T, 6, 150, spots.map(p => ({ ...p, gap: 130 })), 30).map(p => `<text x="${p.x.toFixed(0)}" y="${p.y.toFixed(0)}" font-size="${26 + Math.floor(rnd() * 19)}">${glyphs[Math.floor(rnd() * glyphs.length)]}</text>`)
  const group = inner => `<g fill="${ink}" color="${ink}" fill-opacity="${alpha}" stroke-opacity="${alpha}" font-family="Menlo,Consolas,monospace" font-weight="700" text-anchor="middle">${inner}</g>`
  const css = '<style>.sway,.turn{transform-box:fill-box;transform-origin:50% 50%}.sway{transform-origin:50% 0;animation:sw 7s ease-in-out infinite alternate}.turn{animation:tn 60s linear infinite}.glow{animation:gl 9s ease-in-out infinite alternate}@keyframes sw{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}@keyframes tn{to{transform:rotate(360deg)}}@keyframes gl{from{opacity:.5}to{opacity:1}}</style>'
  return {
    still: `${svgOpen(T, T)}${group(loose.join('') + still.join(''))}</svg>`,
    moving: `${svgOpen(T, T)}${css}${group(moving.join(''))}</svg>`,
    resting: `${svgOpen(T, T)}${group(moving.join(''))}</svg>`,
  }
}

/** A comet, head at the lower right: a heavy trail of dashes thickening into a round head. */
function comet(ink, alpha) {
  const parts = [['━', 16, 0.2], ['━', 18, 0.35], ['━', 20, 0.5], ['━', 22, 0.65], ['━', 24, 0.8]]
  const items = parts.map(([g, z, o], k) => `<text x="${20 + k * 30}" y="0" font-size="${z}" fill-opacity="${(alpha * o).toFixed(3)}">${g}</text>`)
  items.push(`<circle cx="182" cy="-7" r="7" fill-opacity="${alpha}"/>`)
  return `${svgOpen(220, 110)}<g transform="translate(6 18) rotate(26)" fill="${ink}" font-family="Menlo,Consolas,monospace" font-weight="700" text-anchor="middle">${items.join('')}</g></svg>`
}

/**
 * The backdrop's life: a second, larger tile (so its repeat does not line up with the first) with five bold ✦ stars
 * whose opacity rises and falls on 6 to 14 second cycles, each out of step. The animation lives in the SVG's own
 * style; site.css drops the layer under reduced motion.
 */
function glyphTwinkle(ink, alpha) {
  const W = 760
  const H = 1100
  const rnd = seeded(0x74776b6c)
  const rules = []
  const items = []
  for (let k = 0; k < 5; k++) {
    const x = 50 + rnd() * (W - 100)
    const y = 50 + rnd() * (H - 100)
    const z = 22 + Math.floor(rnd() * 10)
    const dur = (6 + rnd() * 8).toFixed(1)
    const delay = (-rnd() * 14).toFixed(1)
    rules.push(`.t${k}{animation:tw ${dur}s ease-in-out ${delay}s infinite}`)
    items.push(`<text class="t${k}" x="${x.toFixed(0)}" y="${y.toFixed(0)}" font-size="${z}">✦</text>`)
  }
  return `${svgOpen(W, H)}<style>@keyframes tw{0%,100%{opacity:0}50%{opacity:1}}text{opacity:0}${rules.join('')}</style><g fill="${ink}" fill-opacity="${Math.min(0.32, alpha * 1.3).toFixed(3)}" font-family="Menlo,Consolas,monospace" font-weight="700" text-anchor="middle">${items.join('')}</g></svg>`
}

/** A line of README markdown as HTML: `code` and **bold** only, everything else escaped. */
function mdInline(text) {
  return esc(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
}

// ------------------------------------------------------------------ the ninja, up close

/**
 * The Kage Sumi ninja's standing pose, read from the scene source (the first pose family in forest.ts, the rows
 * shown in 'idle'), so the close-up is the real glyphs. Each row keeps its colour role: H headband, W belt, n body.
 * Returns null when the source no longer has that shape; the page then leaves the figure out.
 */
function ninjaCloseUp() {
  let src
  try { src = readFileSync(join(REPO, 'hooks/scenes/kage-sumi/forest.ts'), 'utf8') } catch { return null }
  const at = src.indexOf('const FAMS')
  if (at < 0) return null
  const start = src.indexOf('rows: [', at)
  const end = src.indexOf('],', start)
  if (start < 0 || end < 0) return null
  const rows = []
  const re = /\{\s*role:\s*'(\w)',\s*r:\s*(\d+),\s*s:\s*(?:'([^']*)'|String\.raw`([^`]*)`),\s*poses:\s*(UP|\[[^\]]*\])\s*\}/g
  for (const m of src.slice(start, end + 2).matchAll(re)) {
    if (m[5] !== 'UP' && !/'idle'/.test(m[5])) continue
    rows[Number(m[2])] = { role: m[1].toLowerCase(), s: (m[3] ?? m[4]).replace(/\s+$/, '') }
  }
  if (rows.length < 3 || [...rows].some(r => !r)) return null
  return { rows, html: rows.map(r => `<span class="r-${r.role}">${esc(r.s)}</span>`).join('\n') }
}

function page(list, terminal) {
  const n = list.length
  const sample = SAMPLER.map(id => list.find(t => t.id === id)).filter(Boolean)
  if (sample.length === 0) throw new Error('the sampler names no theme in themes.ts')
  const closeUp = ninjaCloseUp()
  const held = list.filter(t => t.held)
  const pad2 = i => String(i).padStart(2, '0')
  const icon = {
    down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/></svg>',
    gh: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/></svg>',
  }
  const dn = (label, cls = '') =>
    `<span class="dn ${cls}" role="group" aria-label="${esc(label)}"><button type="button" data-mode="light" aria-pressed="false" title="Day">${icon.sun}<span class="vh">Day</span></button><button type="button" data-mode="dark" aria-pressed="false" title="Night">${icon.moon}<span class="vh">Night</span></button></span>`
  const famName = { blocks: 'blocks', box: 'box lines', ascii: 'ASCII', braille: 'braille', other: 'symbols' }
  const famCount = f => list.filter(t => t.families.includes(f)).length
  const filterBtn = (key, label, count, on = false) =>
    `<button type="button" class="filter" data-filter="${key}" aria-pressed="${on}">${label}<span class="count">${count}</span></button>`
  const filters = [filterBtn('all', 'All', n, true)]
    .concat(['blocks', 'box', 'ascii'].filter(famCount).map(f => filterBtn(f, cap(famName[f]), famCount(f))))
    .concat(held.length ? [filterBtn('still', 'Still', held.length)] : [])
    .join('')
  const honest = (t, i) =>
    (i === 0 ? '<span class="tag t-first">the first one</span>' : '') + (t.held ? '<span class="tag t-still">Static in the app</span>' : '')
  // Scenes painted with SVG filters rather than drawn in glyphs: their glyph count says nothing about how they look.
  const PAINTED = new Set(['two-cities', 'glasshouse'])
  // Mostly vector shapes, with characters only for texture.
  const SHAPES = new Set(['ant-farm', 'fireplace'])
  const drawnIn = t => (PAINTED.has(t.id) ? 'painted by hand' : SHAPES.has(t.id) ? 'drawn in shapes and letters' : `drawn in ${joinAnd(t.families.map(f => famName[f]))}`)

  const cards = list
    .map(
      (t, i) => `
      <li class="card" id="theme-${esc(t.id)}" data-id="${esc(t.id)}" data-no="${i + 1}" data-title="${esc(t.title)}" data-blurb="${esc(t.blurb)}" data-families="${esc(t.families.join(' '))}${t.held ? ' still' : ''}" data-search="${esc(`${t.title} ${t.id} ${t.blurb} ${t.charset}`.toLowerCase())}" data-drawn="${esc(drawnIn(t))}" data-chips="${esc(PAINTED.has(t.id) ? '' : t.chips.join(''))}"${t.held ? ' data-held' : ''}>
        <button type="button" class="thumb" aria-label="Preview ${esc(t.title)}${t.held ? '' : ', moving'}">
          <img src="thumbs/${esc(t.id)}-dark-640.webp" srcset="${thumbSet(t.id, 'dark')}" sizes="${GRID_SIZES}" width="1280" height="720" loading="lazy" decoding="async" alt="${esc(t.title)}, by night: ${esc(t.blurb)}">
        </button>
        <div class="body">
          <p class="no mono">No. ${pad2(i + 1)}</p>
          <h3>${esc(t.title)}</h3>
          <p class="desc">${esc(t.blurb)}</p>${honest(t, i) ? `
          <p class="tags">${honest(t, i)}</p>` : ''}
          <div class="actions">
            <button type="button" class="btn act-install">${icon.down}Install</button>
            <button type="button" class="btn ghost act-preview">${icon.play}Preview</button>
            ${dn(`${t.title}: day or night`)}
          </div>
        </div>
      </li>`,
    )
    .join('')

  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>kage-themes</title>
<meta name="description" content="${n} animated backdrops for the Claude desktop app. A Claude Code plugin by Roi Yotvat.">
<meta name="color-scheme" content="dark light">
<meta property="og:title" content="kage-themes">
<meta property="og:description" content="${n} animated backdrops for the Claude desktop app.">
<meta property="og:type" content="website">
<meta property="og:image" content="https://roiyot26.github.io/kage-themes/thumbs/kage-sumi-dark.webp">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<!--CSP-->
<link rel="preload" as="image" imagesrcset="assets/shots/in-the-app-gargoyle-1000.webp 1000w, assets/shots/in-the-app-gargoyle.webp 2000w" imagesizes="(min-width: 1060px) 1000px, calc(100vw - 32px)" fetchpriority="high">
<link rel="preload" href="assets/fonts/SchibstedGrotesk-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/site.css">
<script>try{var m=localStorage.getItem('kage-themes-mode');if(m==='light'||m==='dark')document.documentElement.dataset.theme=m}catch(e){}</script>
<script src="assets/site.js" defer></script>
</head>
<body>
<div class="bg-field" aria-hidden="true"><div class="bg-far"></div><div class="bg-near"></div></div>
<div class="bg-sky" aria-hidden="true"><div class="comet c1"></div><div class="comet c2"></div></div>
<a class="skip" href="#themes">Skip to the themes</a>

<header class="nav">
  <div class="wrap nav-in">
    <a class="brand" href="./"><span class="seal" aria-hidden="true">影</span><span class="brand-word">kage-themes</span></a>
    <nav class="nav-links" aria-label="Page">
      <a href="#themes" aria-current="page">Themes</a>
${terminal ? `      <a href="#terminal">Terminal</a>
` : ''}      <a href="#made">How it was made</a>
      <a href="#install">Install</a>
    </nav>
    <a class="nav-install" href="#install">Install</a>
    <div class="nav-right">
      ${dn('The whole page by day or by night', 'global')}
      <a class="star" href="${REPO_URL}" data-stars aria-label="kage-themes on GitHub: star it">${icon.gh}<svg class="star-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg><span class="star-word">Star</span><span class="star-n" hidden></span></a>
    </div>
  </div>
</header>

<main class="wrap">
  <section class="hero" aria-labelledby="title">
    <h1 id="title">Give Claude a change of scenery.</h1>
    <p class="hero-sub">Animated backdrops for the Claude desktop app.</p>
    <p class="intro-acts"><a class="cta primary" href="#install">Install free</a><a class="cta" href="#themes">Explore all themes</a><a class="cta" href="viewer/">Open the toy viewer</a></p>
    <p class="byline">Made by <a href="${GITHUB_PROFILE}">Roi Yotvat</a></p>
    <figure class="hero-shot">
      <button type="button" class="shot-open" aria-label="Enlarge the screenshot of the app">
        <img src="assets/shots/in-the-app-gargoyle-1000.webp" srcset="assets/shots/in-the-app-gargoyle-1000.webp 1000w, assets/shots/in-the-app-gargoyle.webp 2000w" sizes="(min-width: 1060px) 1000px, calc(100vw - 32px)" width="2000" height="1132" fetchpriority="high" decoding="async" alt="The Claude desktop app with the Gargoyle theme: a gothic cathedral and a stone gargoyle at the edges, the chat in a calm middle.">
      </button>
    </figure>
  </section>

  <section class="sampler" aria-labelledby="sampler-h">
    <h2 id="sampler-h">Find your scene</h2>
    <div class="sm-body">
    <div class="sm-frame">
      <img class="sm-still" src="thumbs/${esc(sample[0].id)}-dark.webp" width="1280" height="720" loading="lazy" decoding="async" alt="${esc(sample[0].title)}, by night: ${esc(sample[0].blurb)}">
      <div class="sm-live scene" aria-hidden="true" hidden></div>
    </div>
    <div class="sm-side">
    <div class="sm-bar">
      <div class="sm-tabs" role="group" aria-label="Show a scene">${sample.map((t, k) => `<button type="button" class="sm-tab" data-id="${esc(t.id)}" data-title="${esc(t.title)}" data-blurb="${esc(t.blurb)}" aria-pressed="${k === 0}">${esc(t.title)}</button>`).join('')}</div>
      ${dn('The sample by day or by night', 'sm-dn')}
    </div>
    </div>
    </div>
  </section>

  <section class="themes" id="themes" aria-label="Themes">
    <div class="toolbar">
      <label class="vh" for="q">Search the themes</label>
      <input id="q" class="search" type="search" placeholder="Search ${n} themes, by name or what is in them" autocomplete="off">
      <div class="filters" role="group" aria-label="Show">${filters}</div>
    </div>
    <p class="shown" aria-live="polite"></p>
    <ul class="grid">${cards}
      <li class="ask-tile">
        <a class="ask-frame" href="${IDEA_URL}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true"><span>your idea here</span></a>
        <div class="body">
          <h3>Your idea here</h3>
          <p class="desc">A place, a mood, something that moves. Say what it should show by day and by night.</p>
          <p class="ask-link"><a href="${IDEA_URL}" target="_blank" rel="noopener">missing a theme? ask for it</a></p>
        </div>
      </li>
    </ul>
    <p class="empty" hidden>Nothing matches that. Try another word, or <button type="button" class="linkish reset">show all ${n}</button>.</p>
  </section>

${terminal ? `
  <section class="terminal" id="terminal" aria-labelledby="terminal-h">
    <h2 id="terminal-h">Terminal colours</h2>
    <p class="term-lead">the backdrops only draw in the desktop app. for your terminals there are matching colour schemes - Cursor, VS Code, macOS Terminal, iTerm2, Ghostty, Alacritty, kitty, Warp, Windows Terminal.</p>
    <p class="term-promise">Every scheme keeps text at 7:1 contrast and every colour at 4.5:1, and keeps red and green apart for colour-blind eyes.</p>
    <div class="term-pick" id="term-pick">
      <p class="term-q" id="term-q">Which terminal do you use?</p>
      <div class="term-apps" role="group" aria-labelledby="term-q">${TERMINAL_PICK.map(k => `<button type="button" data-app="${k}" aria-pressed="${k === 'mac'}">${esc(TERMINAL_LABEL[k])}</button>`).join('')}</div>
      ${TERMINAL_PICK.map(k => `<ol class="term-steps" data-app="${k}"${k === 'mac' ? '' : ' hidden'} aria-label="Steps for ${esc(TERMINAL_LABEL[k])}">${TERMINAL_STEPS[k].map(st => `<li>${st}</li>`).join('')}</ol>`).join('\n      ')}
      <details class="term-cmds">
        <summary>or use commands</summary>
        <p class="term-for"><label for="term-scheme">Theme</label> <select id="term-scheme">${terminal.schemes.map(sc => `<option value="${esc(sc.name)}">${esc(sc.name)}</option>`).join('')}</select></p>
        <div class="term-cmd-list" aria-live="polite"></div>
      </details>
      <script type="application/json" id="term-data">${JSON.stringify({
        site: SITE_URL,
        cmds: TERMINAL_CMDS,
        files: Object.fromEntries(terminal.schemes.map(sc => [sc.name, Object.fromEntries(sc.files.map(f => [f.key, f.file]))])),
      }).replace(/</g, '\\u003c')}</script>
    </div>
    <ul class="term-grid">${terminal.schemes.map(sc => {
      const files = Object.fromEntries(sc.files.map(f => [f.key, `terminal/${sc.name}/${f.file}`]))
      const mac = sc.files.find(f => f.key === 'mac')
      return `
      <li class="term-card" data-scheme="${esc(sc.name)}" data-files="${esc(JSON.stringify(files))}"${sc.vscode ? ` data-vscode="${esc(sc.vscode)}"` : ''}>
        <div class="term-shot">${sc.preview ? `<img src="${esc(sc.preview)}" width="800" height="688" loading="lazy" decoding="async" alt="The ${esc(sc.name)} terminal colours: ${esc(sc.description)}">` : ''}</div>
        <div class="body">
          <p class="term-head"><span class="term-name">${esc(sc.title)}</span><span class="term-variant">${sc.variant}</span></p>
          <p class="term-id"><code>${esc(sc.name)}</code></p>
          <p class="desc">${esc(sc.description)}</p>
          <div class="term-act">
            <a class="term-get" href="${mac ? `terminal/${esc(sc.name)}/${esc(mac.file)}` : '#term-pick'}"${mac ? ` download="${esc(mac.file)}"` : ''}>Get for Mac Terminal</a>
            <button type="button" class="term-get term-copy" data-copy="" hidden>Copy for Cursor / VS Code</button>
            <a class="term-other" href="#term-pick">other apps</a>
          </div>
        </div>
      </li>`}).join('')}
    </ul>
    <p class="term-cc">Using Claude Code? Type <code>/theme</code> and pick <code>dark-ansi</code> (or <code>light-ansi</code>) - Claude Code then uses these colours too.</p>
  </section>
` : ''}
  <section class="made" id="made" aria-labelledby="made-h">
    <h2 id="made-h">How it was made</h2>
    <div class="made-in">
      <div class="made-text">
        <p>almost every scene is one svg file made of text characters: blocks, box lines, plain ascii and a few symbols, the way old terminals drew pictures. css moves them. there is no video and no canvas, just letters changing place. a few are exceptions: two cities and glasshouse are painted, with svg brush filters, and ant farm and fireplace are mostly drawn shapes.</p>
        <p>each one has a day picture and a night picture and shows the one that matches the app's light or dark mode. it never changes your mode.</p>
        <p>the ones tagged static in the app hold still because their text runs along curves, and the app does not animate text on curves.</p>
      </div>${closeUp ? `
      <figure class="closeup">
        <pre class="closeup-art" role="img" aria-label="The Kage Sumi ninja drawn in ${closeUp.rows.length} rows of text characters">${closeUp.html}</pre>
        <figcaption>the ninja, up close: ${numberWords(closeUp.rows.length)} rows of plain characters, as they stand in Kage Sumi</figcaption>
      </figure>` : ''}
    </div>
  </section>

  <section class="install" id="install" aria-labelledby="install-h">
    <h2 id="install-h">Install</h2>
    <p>In the Claude desktop app, four steps:</p>
    ${desktopSteps(`<button type="button" class="icon-btn" data-copy="${MARKETPLACE}" aria-label="Copy ${MARKETPLACE}">${icon.copy}</button>`)}
    <details class="inst-term">
      <summary>Using Claude Code in a terminal?</summary>
      <p>Run these two commands, in order:</p>
      <div class="cmd-row"><code>${esc(TERMINAL_CMDS_INSTALL[0])}</code><button type="button" class="icon-btn" data-copy="${esc(TERMINAL_CMDS_INSTALL[0])}" aria-label="Copy the marketplace command">${icon.copy}</button></div>
      <div class="cmd-row"><code>${esc(TERMINAL_CMDS_INSTALL[1])}</code><button type="button" class="icon-btn" data-copy="${esc(TERMINAL_CMDS_INSTALL[1])}" aria-label="Copy the install command">${icon.copy}</button></div>
      <p class="small">On Claude Code 2.1.275 or later in a terminal, one line also works: <code>${esc(ONE_LINE)}</code>. In the desktop app, use the steps above.</p>
    </details>
    <ul class="good-to-know">
      <li>The backdrops draw in the Claude desktop app only.</li>
      <li>A theme is picked once per project, not for all projects at once.</li>
      <li>Keep one theme plugin enabled at a time.</li>
    </ul>
  </section>
</main>

  <section class="extras wrap" aria-label="Two more things">
    <p class="ex-line"><button type="button" class="ex-link roll" aria-controls="rolled">not sure? roll one</button><span class="ex-hint">a random theme, playing right here</span></p>
    <div class="rolled" id="rolled" hidden>
      <div class="rl-frame">
        <img class="rl-still" width="1280" height="720" alt="">
        <div class="rl-live scene" aria-hidden="true" hidden></div>
      </div>
      <div class="rl-text">
        <h3 class="rl-title"></h3>
        <p class="rl-blurb"></p>
        ${dn('The rolled theme by day or by night', 'rl-dn')}
        <div class="cmd-row rl-cmd"><code></code><button type="button" class="icon-btn" data-copy="" aria-label="">${icon.copy}</button></div>
        <p class="rl-again"><button type="button" class="ex-link roll">roll again</button></p>
      </div>
    </div>
    <p class="ex-line"><a class="ex-link" href="${IDEA_URL}" target="_blank" rel="noopener">missing a theme? ask for it</a><span class="ex-hint">opens an issue on GitHub</span></p>
  </section>

<footer class="foot">
  <div class="wrap">
    <div class="foot-cols">
      <div class="foot-about">
        <p class="foot-brand"><span class="seal" aria-hidden="true">影</span>kage-themes</p>
        <p>${n} backdrops for the Claude desktop app.</p>
        <p><a href="${REPO_URL}/blob/main/LICENSE">Apache-2.0</a></p>
      </div>
      <nav class="foot-col" aria-labelledby="fc-1">
        <h2 id="fc-1">kage-themes</h2>
        <ul>
          <li><a href="${REPO_URL}">Source on GitHub</a></li>
          <li><a href="${IDEA_URL}" target="_blank" rel="noopener">Ask for a theme</a></li>
          <li><a href="#install">Install</a></li>
        </ul>
      </nav>
      <nav class="foot-col foot-more" aria-labelledby="fc-3">
        <h2 id="fc-3">Roi Yotvat</h2>
        <ul>${PROJECTS.map(([title, what, url]) => `
          <li><a href="${esc(url)}">${esc(title)}</a><span class="what">${esc(what)}</span></li>`).join('')}${LINKEDIN_URL ? `
          <li><a href="${esc(LINKEDIN_URL)}">LinkedIn</a></li>` : ''}
          <li><a href="${GITHUB_PROFILE}">GitHub</a></li>
        </ul>
      </nav>
    </div>
    <div class="foot-bar">
      <p>© ${new Date().getFullYear()} Roi Yotvat</p>
      <p>The picker is adapted from Anthropic's theme-examples plugin. Not affiliated with or endorsed by Anthropic.</p>
    </div>
  </div>
</footer>

<dialog class="shot-dlg" aria-label="The app with the Gargoyle theme, enlarged">
  <img alt="The Claude desktop app with the Gargoyle theme: a gothic cathedral and a stone gargoyle at the edges, the chat in a calm middle." srcset="assets/shots/in-the-app-gargoyle-1000.webp 1000w, assets/shots/in-the-app-gargoyle.webp 2000w" sizes="100vw" width="2000" height="1132" loading="lazy" decoding="async">
  <button type="button" class="icon-btn shot-close" aria-label="Close">✕</button>
</dialog>

<dialog class="sheet-dlg" aria-labelledby="dlg-title">
  <div class="dlg-media"><img class="dlg-img" alt=""><div class="dlg-live scene" aria-hidden="true" hidden></div></div>
  <div class="dlg-body">
    <div class="dlg-head">
      <div>
        <h2 id="dlg-title"></h2>
        <p class="by dlg-by"></p>
        <p class="dlg-chips" aria-hidden="true"></p>
      </div>
      <button type="button" class="icon-btn dlg-close" aria-label="Close">✕</button>
    </div>
    <p class="dlg-desc"></p>
    <div class="dlg-row dlg-preview-only">${dn('Preview by day or by night', 'dlg-dn')}<span class="dlg-nav"><button type="button" class="btn ghost dlg-prev">Previous</button><button type="button" class="btn ghost dlg-next">Next</button></span></div>
    <p class="dlg-how">Once installed, type this in a session of the project:</p>
    <div class="cmd-row"><code class="dlg-cmd"></code><button type="button" class="icon-btn dlg-cmd-copy" data-copy="" aria-label="">${icon.copy}</button></div>
    <div class="dlg-install">
      <p class="dlg-how">Not installed yet? In the Claude desktop app:</p>
      ${desktopSteps(`<button type="button" class="icon-btn" data-copy="${MARKETPLACE}" aria-label="Copy ${MARKETPLACE}">${icon.copy}</button>`)}
    </div>
    <p class="small">It plays behind the chat in the Claude desktop app and stays with that project. In a terminal, see <a href="#install" class="dlg-to-install">Install</a>. The code is on <a href="${REPO_URL}">GitHub</a>; read it before you install.</p>
  </div>
</dialog>
<p class="vh" role="status" aria-live="polite" id="announce"></p>
</body>
</html>
`
}

function thumbSet(id, mode) {
  return `thumbs/${esc(id)}-${mode}-640.webp 640w, thumbs/${esc(id)}-${mode}.webp 1280w`
}

/** The desktop app's install steps (Roi, tested 2026-12-02), as one list for the section and the dialog. */
function desktopSteps(copyBtn) {
  return `<ol class="inst-steps">
      <li>Open <b>Settings &gt; Customize &gt; Plugins</b>. Typing <code>/plugin</code> in a session opens it too.</li>
      <li>Click <b>+ Add</b> (top right), choose <b>Add marketplace</b> and enter:
        <div class="cmd-row"><code>${MARKETPLACE}</code>${copyBtn}</div></li>
      <li>kage-themes now shows in the plugin list - install it. Choose to install it on your computer, so every project can use it (you can also limit it to one project).</li>
      <li>Open a new session and type <code>/kage-themes</code> to pick a theme (once per project).</li>
    </ol>`
}

function cmdWords(cmd) {
  return cmd.split(' ').map(w => `<span class="nw">${esc(w)}</span>`).join(' ')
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
