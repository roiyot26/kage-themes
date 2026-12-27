// kage-themes: cards, search, filters, and one dialog that previews a theme live or shows how to install it.
// Cards show stills; the sampler near the top plays its one scene while it is on screen, and the dialog plays the
// theme it shows while the sampler rests, so no more than two scenes ever move at once (in practice one).
;(() => {
  const $ = (sel, root = document) => root.querySelector(sel)
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]
  const root = document.documentElement
  const KEY = 'kage-themes-mode'
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const cards = $$('.card')
  const announce = $('#announce')
  const thumb = (id, mode) => `thumbs/${id}-${mode}.webp`
  const byDay = mode => (mode === 'dark' ? 'by night' : 'by day')
  const pad2 = n => String(n).padStart(2, '0')
  const cardOf = id => document.getElementById(`theme-${id}`)

  // Night first: day only when someone picks it here (the choice is remembered).
  const pageMode = () => (root.dataset.theme === 'light' ? 'light' : 'dark')

  // A scene plays as a live drawing in its own shadow tree, not as an <img>: only there does the browser move its layers
  // on the graphics chip, which is what lets it hold 60 frames a second. Its styles are attached as a sheet, so the
  // page's policy needs no inline styles. Under reduced motion it is shown with every animation switched off.
  const scenes = new Map()
  function sceneText(id, mode) {
    const key = `${id}-${mode}`
    if (!scenes.has(key)) {
      scenes.set(
        key,
        fetch(`scenes/${key}.svg`)
          .then(r => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
          .catch(() => {
            scenes.delete(key)
            return ''
          }),
      )
    }
    return scenes.get(key)
  }
  function stop(box) {
    box.hidden = true
    box.toggleAttribute('data-on', false)
    if (box.shadowRoot) {
      box.shadowRoot.replaceChildren()
      box.shadowRoot.adoptedStyleSheets = []
    }
  }
  /** Puts a scene in its box; a scene that did not load leaves the still beneath in view. */
  function play(box, text) {
    stop(box)
    const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement
    if (svg.localName !== 'svg') return
    let css = ':host{all:initial}svg{display:block;width:100%;height:100%}'
    for (const s of $$('style', svg)) {
      css += s.textContent
      s.replaceWith('')
    }
    if (reduce.matches) css += '*{animation:none!important}'
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    const tree = box.shadowRoot || box.attachShadow({ mode: 'open' })
    tree.adoptedStyleSheets = [sheet]
    tree.append(document.importNode(svg, true))
    box.toggleAttribute('data-on', true)
    box.hidden = false
  }

  function press(group, mode) {
    for (const b of $$('button[data-mode]', group)) b.setAttribute('aria-pressed', String(b.dataset.mode === mode))
  }

  // ---------------------------------------------------------------- copy

  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      const area = document.createElement('textarea')
      area.value = text
      area.setAttribute('readonly', '')
      area.style.cssText = 'position:fixed;opacity:0'
      document.body.append(area)
      area.select()
      let ok = false
      try { ok = document.execCommand('copy') } catch {}
      area.remove()
      return ok
    }
  }
  document.addEventListener('click', async e => {
    const btn = e.target.closest('[data-copy]')
    if (!btn || !btn.dataset.copy) return
    const ok = await copy(btn.dataset.copy)
    const was = btn.innerHTML
    if (ok) btn.innerHTML = btn.classList.contains('term-copy') ? 'Copied' : CHECK
    btn.classList.add('done')
    announce.textContent = ok ? `Copied ${btn.dataset.copy}` : 'Copy is blocked here; select the text instead'
    setTimeout(() => {
      btn.innerHTML = was
      btn.classList.remove('done')
    }, 1500)
  })

  // ---------------------------------------------------------------- day and night

  // Grid thumbnails come in two widths; the browser picks by the card's width and the screen's density.
  const SIZES = '(min-width: 1060px) 400px, (min-width: 720px) 50vw, 100vw'
  const thumbSet = (id, mode) => `thumbs/${id}-${mode}-640.webp 640w, thumbs/${id}-${mode}.webp 1280w`
  const nearView = (el, margin = 0) => {
    const b = el.getBoundingClientRect()
    return b.bottom > -margin && b.top < innerHeight + margin && b.width > 0
  }
  // The same picture the card would choose, fetched (or found in cache) and decoded off to the side.
  function preload(id, mode, priority = 'auto') {
    const im = new Image()
    im.fetchPriority = priority
    im.sizes = SIZES
    im.srcset = thumbSet(id, mode)
    im.src = `thumbs/${id}-${mode}-640.webp`
    return im
  }

  // A card in view keeps its old picture until the new one is decoded, so it never flashes empty; a card out of
  // view just takes the new srcset, and its lazy image loads when it scrolls in.
  function setCard(card, mode) {
    card.dataset.mode = mode
    const img = $('.thumb img', card)
    const id = card.dataset.id
    const set = thumbSet(id, mode)
    const swap = () => {
      if (card.dataset.mode !== mode) return // another switch came first
      img.srcset = set
      img.src = `thumbs/${id}-${mode}-640.webp`
    }
    if (img.getAttribute('srcset') !== set) {
      if (nearView(img, 200) && img.complete) {
        const next = preload(id, mode, 'high')
        next.decode().then(swap, swap)
      } else swap()
    }
    img.alt = `${card.dataset.title}, ${byDay(mode)}: ${card.dataset.blurb}`
    press($('.dn', card), mode)
  }

  // Once the page is idle, quietly fetch the other mode's thumbnails: the cards near the view first, then the rest
  // a few at a time at low priority, so a day/night switch mostly finds them in cache.
  const prefetched = new Set()
  function prefetchOther() {
    const other = pageMode() === 'dark' ? 'light' : 'dark'
    const todo = cards
      .filter(c => !prefetched.has(`${c.dataset.id}-${other}`))
      .sort((a, b) => Number(nearView(b, innerHeight)) - Number(nearView(a, innerHeight)))
    let running = 0
    const next = () => {
      while (running < 3 && todo.length) {
        const c = todo.shift()
        const key = `${c.dataset.id}-${other}`
        prefetched.add(key)
        running++
        const im = preload(c.dataset.id, other, nearView(c, innerHeight) ? 'auto' : 'low')
        const done = () => { running--; next() }
        im.onload = done
        im.onerror = done
      }
    }
    next()
  }
  const whenIdle = fn => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 2000))
  addEventListener('load', () => whenIdle(prefetchOther), { once: true })
  function setAll(mode) {
    for (const c of cards) setCard(c, mode)
    press($('.dn.global'), mode)
    smMode = mode
    press(smDn, mode)
    rlMode = mode
    rollSync(true)
    smSync(true)
  }
  for (const c of cards) {
    $('.dn', c).addEventListener('click', e => {
      const b = e.target.closest('button[data-mode]')
      if (b) setCard(c, b.dataset.mode)
    })
    $('.thumb', c).addEventListener('click', () => open(c, 'preview'))
    $('.act-preview', c).addEventListener('click', () => open(c, 'preview'))
    $('.act-install', c).addEventListener('click', e => open(c, 'install', e.currentTarget))
  }
  $('.dn.global').addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]')
    if (!b) return
    root.dataset.theme = b.dataset.mode
    try { localStorage.setItem(KEY, b.dataset.mode) } catch {}
    setAll(b.dataset.mode)
  })

  // ---------------------------------------------------------------- search and filters

  const q = $('#q')
  const askTile = $('.ask-tile')
  const shown = $('.shown')
  const empty = $('.empty')
  let filter = 'all'
  function apply() {
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean)
    let count = 0
    for (const c of cards) {
      const on =
        (filter === 'all' || c.dataset.families.split(' ').includes(filter)) &&
        words.every(w => c.dataset.search.includes(w))
      c.hidden = !on
      count += on
    }
    empty.hidden = count > 0
    askTile.hidden = count === 0
    shown.textContent = count === cards.length ? '' : `${count} of ${cards.length}`
  }
  q.addEventListener('input', apply)
  $('.filters').addEventListener('click', e => {
    const b = e.target.closest('button[data-filter]')
    if (!b) return
    filter = b.dataset.filter
    for (const f of $$('.filter')) f.setAttribute('aria-pressed', String(f === b))
    apply()
  })
  $('.reset').addEventListener('click', () => {
    q.value = ''
    filter = 'all'
    for (const f of $$('.filter')) f.setAttribute('aria-pressed', String(f.dataset.filter === 'all'))
    apply()
    q.focus()
  })

  // ---------------------------------------------------------------- the sampler: one scene, live while seen

  const sampler = $('.sampler')
  const smStill = $('.sm-still')
  const smLive = $('.sm-live')
  const smDn = $('.sm-dn')
  let smTab = $('.sm-tab[aria-pressed="true"]')
  let smMode = pageMode()
  let smSeen = false // it sits below the hero now: it plays once it scrolls into view
  let dialogOpen = false
  let smTicket = 0
  let rollLive = false // the rolled theme is playing: the sampler rests
  async function smSync(force = false) {
    const id = smTab.dataset.id
    const still = thumb(id, smMode)
    if (smStill.getAttribute('src') !== still) {
      smStill.src = still
      smStill.alt = `${smTab.dataset.title}, ${byDay(smMode)}: ${smTab.dataset.blurb}`
    }
    const want = smSeen && !dialogOpen && !rollLive && !document.hidden
    const mine = ++smTicket
    if (want && (force || !smLive.hasAttribute('data-on'))) {
      stop(smLive)
      const text = await sceneText(id, smMode)
      if (mine === smTicket) play(smLive, text)
    } else if (!want) stop(smLive)
  }
  function smShow(tab) {
    smTab = tab
    for (const t of $$('.sm-tab')) t.setAttribute('aria-pressed', String(t === tab))
    smSync(true)
  }
  $('.sm-tabs').addEventListener('click', e => {
    const t = e.target.closest('.sm-tab')
    if (t && t !== smTab) smShow(t)
  })
  smDn.addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]')
    if (!b || b.dataset.mode === smMode) return
    smMode = b.dataset.mode
    press(smDn, smMode)
    smSync(true)
  })
  press(smDn, smMode)
  new IntersectionObserver(entries => {
    smSeen = entries[0].intersectionRatio > 0.2
    smSync()
  }, { threshold: [0, 0.2, 0.5] }).observe($('.sm-frame', sampler))
  reduce.addEventListener('change', () => smSync(true))
  document.addEventListener('visibilitychange', () => smSync())

  // ---------------------------------------------------------------- roll one: a random theme, live in place

  const rolled = $('.rolled')
  const rlFrame = $('.rl-frame', rolled)
  const rlStill = $('.rl-still', rolled)
  const rlLive = $('.rl-live', rolled)
  const rlDn = $('.rl-dn', rolled)
  const rlCmd = $('.rl-cmd', rolled)
  let rlCard = null
  let rlMode = pageMode()
  let rlSeen = false
  let rlTicket = 0
  async function rollSync(force = false) {
    if (!rlCard) return
    const { id, title, blurb } = rlCard.dataset
    const still = thumb(id, rlMode)
    if (rlStill.getAttribute('src') !== still) rlStill.src = still
    rlStill.alt = `${title}, ${byDay(rlMode)}: ${blurb}`
    const want = rlSeen && !dialogOpen && !document.hidden
    const mine = ++rlTicket
    rollLive = want
    smSync() // the sampler rests while this one plays, and wakes when it stops
    if (want && (force || !rlLive.hasAttribute('data-on'))) {
      stop(rlLive)
      const text = await sceneText(id, rlMode)
      if (mine === rlTicket) play(rlLive, text)
    } else if (!want) stop(rlLive)
  }
  function roll() {
    const pool = cards.filter(c => c !== rlCard)
    rlCard = pool[Math.floor(Math.random() * pool.length)]
    const { id, title, blurb } = rlCard.dataset
    $('.rl-title', rolled).textContent = title
    $('.rl-blurb', rolled).textContent = rlCard.hasAttribute('data-held') ? `${blurb} A still picture, on purpose.` : blurb
    $('code', rlCmd).textContent = `/kage-themes ${id}`
    const copyBtn = $('[data-copy]', rlCmd)
    copyBtn.dataset.copy = `/kage-themes ${id}`
    copyBtn.setAttribute('aria-label', `Copy /kage-themes ${id}`)
    press(rlDn, rlMode)
    rolled.hidden = false
    announce.textContent = `Rolled ${title}`
    rollSync(true)
  }
  for (const b of $$('.roll')) b.addEventListener('click', roll)
  rlDn.addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]')
    if (!b || b.dataset.mode === rlMode) return
    rlMode = b.dataset.mode
    press(rlDn, rlMode)
    rollSync(true)
  })
  new IntersectionObserver(entries => {
    rlSeen = entries[0].intersectionRatio > 0.2
    rollSync()
  }, { threshold: [0, 0.2, 0.5] }).observe(rlFrame)
  reduce.addEventListener('change', () => rollSync(true))
  document.addEventListener('visibilitychange', () => rollSync())

  // ---------------------------------------------------------------- the dialog

  const dlg = $('.sheet-dlg')
  const dImg = $('.dlg-img', dlg)
  const dLive = $('.dlg-live', dlg)
  const dDn = $('.dlg-dn', dlg)
  const dCmd = $('.dlg-cmd', dlg)
  const dCmdCopy = $('.dlg-cmd-copy', dlg)
  let current = null
  let opener = null
  let dTicket = 0

  function fill(card) {
    current = card
    const { id, title, blurb } = card.dataset
    $('#dlg-title').textContent = dlg.dataset.kind === 'install' ? `Install ${title}` : title
    const by = $('.dlg-by', dlg)
    by.textContent = ''
    const no = document.createElement('span')
    no.className = 'mono'
    no.textContent = `No. ${pad2(card.dataset.no)}`
    by.append(no, ` ${card.dataset.drawn}`)
    const chips = $('.dlg-chips', dlg)
    chips.textContent = ''
    for (const ch of card.dataset.chips || '') {
      const c = document.createElement('span')
      c.textContent = ch
      chips.append(c)
    }
    $('.dlg-desc', dlg).textContent = card.hasAttribute('data-held') ? `${blurb} Static in the app: its text runs along curves, and the app does not animate text on curves.` : blurb
    dCmd.textContent = `/kage-themes ${id}`
    dCmdCopy.dataset.copy = `/kage-themes ${id}`
    dCmdCopy.setAttribute('aria-label', `Copy /kage-themes ${id}`)
    if (dlg.dataset.kind === 'preview') setDialogMode(card.dataset.mode || pageMode())
    else { dTicket++; stop(dLive); dImg.removeAttribute('src') }
  }
  async function setDialogMode(mode) {
    const { id, title, blurb } = current.dataset
    const mine = ++dTicket
    press(dDn, mode)
    dImg.dataset.mode = mode
    dImg.alt = `${title}, ${byDay(mode)}, ${current.hasAttribute('data-held') ? 'still' : 'moving'}: ${blurb}`
    stop(dLive)
    dImg.src = thumb(id, mode)
    const text = await sceneText(id, mode)
    if (mine === dTicket && dlg.open && dlg.dataset.kind === 'preview') play(dLive, text)
  }
  function open(card, kind, from) {
    opener = from || $('.thumb', card)
    dlg.dataset.kind = kind
    if (!dlg.open) {
      dlg.showModal()
      dialogOpen = true
      smSync()
      rollSync()
    }
    fill(card)
    if (kind === 'preview') history.replaceState(null, '', `#preview=${card.dataset.id}`)
  }
  // Previous and next walk the cards that are showing.
  function step(delta) {
    const list = cards.filter(c => !c.hidden)
    const i = list.indexOf(current)
    const next = list[(i + delta + list.length) % list.length]
    next.dataset.mode = dImg.dataset.mode
    fill(next)
    history.replaceState(null, '', `#preview=${next.dataset.id}`)
  }
  dDn.addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]')
    if (b && current) setDialogMode(b.dataset.mode)
  })
  $('.dlg-prev', dlg).addEventListener('click', () => step(-1))
  $('.dlg-next', dlg).addEventListener('click', () => step(1))
  $('.dlg-close', dlg).addEventListener('click', () => dlg.close())
  $('.dlg-to-install', dlg).addEventListener('click', () => dlg.close())
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close() })
  dlg.addEventListener('keydown', e => {
    if (dlg.dataset.kind !== 'preview') return
    if (e.key === 'ArrowRight') step(1)
    else if (e.key === 'ArrowLeft') step(-1)
  })
  dlg.addEventListener('close', () => {
    dTicket++
    stop(dLive)
    dImg.removeAttribute('src')
    dialogOpen = false
    rollSync()
    smSync()
    if (opener && opener.isConnected) opener.focus({ preventScroll: true })
    if (location.hash.startsWith('#preview=')) history.replaceState(null, '', location.pathname + location.search)
  })

  setAll(pageMode())

  // ---------------------------------------------------------------- the hero screenshot, enlarged on request

  const shotDlg = $('.shot-dlg')
  if (shotDlg) {
    const opener = $('.shot-open')
    opener.addEventListener('click', () => shotDlg.showModal())
    $('.shot-close', shotDlg).addEventListener('click', () => shotDlg.close())
    shotDlg.addEventListener('click', e => { if (e.target === shotDlg || e.target.tagName === 'IMG') shotDlg.close() })
    shotDlg.addEventListener('close', () => opener.focus({ preventScroll: true }))
  }

  // ---------------------------------------------------------------- terminal colours: one app, one button per card

  const termPick = $('.term-pick')
  if (termPick) {
    const KEY_APP = 'kage-themes-terminal-app'
    const labels = Object.fromEntries($$('.term-apps button').map(b => [b.dataset.app, b.textContent]))
    const isMac = /Mac/i.test(navigator.platform || navigator.userAgent) && !/iPhone|iPad/i.test(navigator.userAgent)
    let app = isMac ? 'mac' : 'vscode'
    try { const saved = localStorage.getItem(KEY_APP); if (saved && labels[saved]) app = saved } catch {}
    const tdata = JSON.parse($('#term-data').textContent)
    const schemeSel = $('#term-scheme')
    const cmdList = $('.term-cmd-list')
    const COPY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/></svg>'
    // The commands for the chosen app, with the chosen theme's name, files and live URLs filled in.
    const renderCmds = () => {
      const spec = tdata.cmds[app]
      const name = schemeSel.value
      const files = tdata.files[name] || {}
      const fill = t => t
        .replace(/\{name\}/g, name)
        .replace(/\{file:(\w+)\}/g, (_, k) => files[k] || '')
        .replace(/\{url:(\w+)\}/g, (_, k) => `${tdata.site}terminal/${name}/${files[k] || ''}`)
      cmdList.textContent = ''
      if (!spec || spec.none) {
        const p = document.createElement('p')
        p.className = 'term-none'
        p.innerHTML = spec ? spec.none : ''
        cmdList.append(p)
        schemeSel.closest('.term-for').hidden = true
        return
      }
      schemeSel.closest('.term-for').hidden = false
      for (const [cmd, note] of spec.cmds) {
        const box = document.createElement('div')
        box.className = 'term-cmd'
        const row = document.createElement('div')
        row.className = 'cmd-row'
        const code = document.createElement('code')
        code.textContent = fill(cmd)
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.className = 'icon-btn'
        btn.dataset.copy = code.textContent
        btn.setAttribute('aria-label', 'Copy this command')
        btn.innerHTML = COPY_SVG
        row.append(code, btn)
        const p = document.createElement('p')
        p.innerHTML = note
        box.append(row, p)
        cmdList.append(box)
      }
      const src = document.createElement('p')
      src.className = 'term-src'
      src.textContent = spec.tested ? 'Tested on macOS.' : "From the app's own docs; not tested here."
      cmdList.append(src)
    }
    schemeSel.addEventListener('change', renderCmds)
    // Taking a theme from a card also points the commands at it.
    $('.term-grid').addEventListener('click', e => {
      const card = e.target.closest('.term-card')
      if (card && e.target.closest('.term-get')) { schemeSel.value = card.dataset.scheme; renderCmds() }
    })
    const setApp = next => {
      app = next
      renderCmds()
      for (const b of $$('.term-apps button')) b.setAttribute('aria-pressed', String(b.dataset.app === app))
      for (const ol of $$('.term-steps')) ol.hidden = ol.dataset.app !== app
      for (const card of $$('.term-card')) {
        const get = $('a.term-get', card)
        const copyBtn = $('button.term-copy', card)
        const name = card.dataset.scheme
        if (app === 'vscode') {
          get.hidden = true
          copyBtn.hidden = !card.dataset.vscode
          copyBtn.dataset.copy = card.dataset.vscode || ''
          copyBtn.textContent = 'Copy for Cursor / VS Code'
          copyBtn.setAttribute('aria-label', `Copy the ${name} settings for Cursor and VS Code`)
        } else {
          copyBtn.hidden = true
          const files = JSON.parse(card.dataset.files || '{}')
          const href = files[app]
          get.hidden = !href
          if (href) {
            get.href = href
            get.setAttribute('download', href.split('/').pop())
            get.textContent = `Get for ${labels[app]}`
            get.setAttribute('aria-label', `Get ${name} for ${labels[app]}`)
          }
        }
      }
    }
    $('.term-apps').addEventListener('click', e => {
      const b = e.target.closest('button[data-app]')
      if (!b) return
      setApp(b.dataset.app)
      try { localStorage.setItem(KEY_APP, app) } catch {}
    })
    setApp(app)
  }

  // ---------------------------------------------------------------- stars: the repo's live count, kept 10 minutes

  ;(async () => {
    const KEY_STARS = 'kage-themes-stars'
    let n = null
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY_STARS) || 'null')
      if (saved && Date.now() - saved.at < 10 * 60 * 1000 && Number.isFinite(saved.n)) n = saved.n
    } catch {}
    if (n === null) {
      try {
        const r = await fetch('https://api.github.com/repos/roiyot26/kage-themes', { headers: { Accept: 'application/vnd.github+json' } })
        if (!r.ok) return // rate limited or gone: the links stay, without a number
        const data = await r.json()
        if (!Number.isFinite(data.stargazers_count)) return
        n = data.stargazers_count
        try { sessionStorage.setItem(KEY_STARS, JSON.stringify({ n, at: Date.now() })) } catch {}
      } catch { return }
    }
    if (n < 1) return // no stars yet: the invitation reads better without a zero
    const label = n.toLocaleString('en-US')
    for (const a of $$('a[data-stars]')) {
      const span = $('.star-n', a)
      span.textContent = label
      span.hidden = false
      if (a.classList.contains('star')) a.setAttribute('aria-label', `kage-themes on GitHub: star it, ${label} ${n === 1 ? 'star' : 'stars'} so far`)
    }
  })()

  // A link straight to one theme: #preview=<id>
  function fromHash() {
    const m = location.hash.match(/^#preview=([a-z0-9-]+)$/)
    const card = m && cardOf(m[1])
    if (card) open(card, 'preview')
  }
  window.addEventListener('hashchange', fromHash)
  fromHash()
})()
