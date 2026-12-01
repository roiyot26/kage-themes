// kage-themes: the gallery. Text links for everything. The hero forest plays while it is on screen, the index panel
// plays the row in focus, and a print opens as one live preview while the other two rest: never more than two
// scenes move at once.
;(() => {
  const $ = (sel, root = document) => root.querySelector(sel)
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]
  const root = document.documentElement
  const KEY = 'kage-themes-mode'
  const systemDark = matchMedia('(prefers-color-scheme: dark)')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const wall = $('.wall')
  const made = $$('.work') // the order they were made in
  let works = made.slice() // the order on the wall now
  const announce = $('#announce')
  const thumb = (id, mode) => `thumbs/${id}-${mode}.webp`
  const byDay = mode => (mode === 'dark' ? 'by night' : 'by day')
  const pad2 = n => String(n).padStart(2, '0')
  const workOf = id => document.getElementById(`theme-${id}`)

  const pageMode = () => root.dataset.theme || (systemDark.matches ? 'dark' : 'light')

  // Chrome does not reliably pass reduced motion into an SVG shown as an image, so under it a scene is fetched and
  // shown as a copy with every animation switched off.
  const stills = new Map()
  function sceneUrl(id, mode) {
    const url = `scenes/${id}-${mode}.svg`
    if (!reduce.matches) return Promise.resolve(url)
    const key = `${id}-${mode}`
    if (!stills.has(key)) {
      stills.set(
        key,
        fetch(url)
          .then(r => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
          .then(svg => {
            const at = svg.lastIndexOf('</style>')
            const still = at < 0 ? svg : `${svg.slice(0, at)}*{animation:none!important}${svg.slice(at)}`
            return URL.createObjectURL(new Blob([still], { type: 'image/svg+xml' }))
          })
          .catch(() => url),
      )
    }
    return stills.get(key)
  }

  function press(group, value, attr = 'mode') {
    for (const b of $$(`button[data-${attr}]`, group)) b.setAttribute('aria-pressed', String(b.dataset[attr] === value))
  }

  // ---------------------------------------------------------------- copy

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
    e.stopPropagation()
    const ok = await copy(btn.dataset.copy)
    const label = $('.cl', btn)
    const was = btn.dataset.was || (btn.dataset.was = label.textContent)
    label.textContent = ok ? 'copied' : 'select it'
    btn.classList.add('done')
    announce.textContent = ok ? `Copied ${btn.dataset.copy.split('\n').join(' and ')}` : 'Copy is blocked here; select the text instead'
    setTimeout(() => {
      label.textContent = was
      btn.classList.remove('done')
    }, 1600)
  })

  // ---------------------------------------------------------------- day and night

  function setWork(work, mode) {
    work.dataset.mode = mode
    const img = $('.frame img', work)
    const src = thumb(work.dataset.id, mode)
    // The <source> answers the system mode before any script runs; both follow the choice from here on.
    $('.frame source', work).srcset = src
    if (img.getAttribute('src') !== src) img.src = src
    img.alt = `${work.dataset.title}, ${byDay(mode)}: ${work.dataset.blurb}`
    press($('.modes', work), mode)
  }
  function setAll(mode) {
    for (const w of made) setWork(w, mode)
    press($('.modes.global'), mode)
    panelShow(panelId)
  }
  for (const w of made) {
    $('.modes', w).addEventListener('click', e => {
      const b = e.target.closest('button[data-mode]')
      if (b) setWork(w, b.dataset.mode)
    })
  }
  $('.modes.global').addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]')
    if (!b) return
    root.dataset.theme = b.dataset.mode
    try { localStorage.setItem(KEY, b.dataset.mode) } catch {}
    setAll(b.dataset.mode)
  })
  systemDark.addEventListener('change', () => { if (!root.dataset.theme) setAll(pageMode()) })

  // ---------------------------------------------------------------- filter, order, view

  const shown = $('.shown')
  let filter = 'all'
  function applyFilter() {
    let count = 0
    for (const w of made) {
      const on = filter === 'all' || w.dataset.families.split(' ').includes(filter)
      w.hidden = !on
      count += on
    }
    for (const li of $$('.ix li')) li.hidden = !(filter === 'all' || li.dataset.families.split(' ').includes(filter))
    shown.textContent = filter === 'all' ? '' : `showing ${count} of ${made.length}, drawn in ${filter}`
  }
  $('.bar').addEventListener('click', e => {
    const f = e.target.closest('button[data-filter]')
    if (f) {
      filter = f.dataset.filter
      press(f.parentElement, filter, 'filter')
      applyFilter()
      return
    }
    const o = e.target.closest('button[data-order]')
    if (o) {
      press(o.parentElement, o.dataset.order, 'order')
      if (o.dataset.order === 'shuffle') {
        works = made.slice()
        for (let i = works.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[works[i], works[j]] = [works[j], works[i]]
        }
        o.setAttribute('aria-pressed', 'false') // shuffle stays a link: each press deals again
        $('[data-order="made"]', o.parentElement).setAttribute('aria-pressed', 'false')
        announce.textContent = 'Shuffled'
      } else {
        works = made.slice()
        announce.textContent = 'Back in the order they were made'
      }
      wall.append(...works)
      return
    }
    const v = e.target.closest('button[data-view]')
    if (v) setView(v.dataset.view)
  })

  const ixView = $('.ix-view')
  function setView(view) {
    press($('.bar'), view, 'view')
    wall.hidden = view !== 'gallery'
    ixView.hidden = view !== 'index'
    panelSync()
  }

  // ---------------------------------------------------------------- the index panel: the row in focus, live

  const panel = $('.ix-panel')
  const panelImg = $('.ix-img')
  let panelId = made[0].dataset.id
  let panelSeen = false
  let panelTicket = 0
  let previewOpen = false
  let hoverTimer

  const panelMayPlay = () => !ixView.hidden && panelSeen && !previewOpen && !document.hidden && getComputedStyle(panel).display !== 'none'

  async function panelShow(id) {
    panelId = id
    const w = workOf(id)
    $('.no', panel).textContent = `No. ${pad2(w.dataset.no)}`
    $('.name', panel).textContent = w.dataset.title
    for (const r of $$('.ix-row')) r.setAttribute('aria-current', String(r.dataset.id === id))
    const mode = w.dataset.mode || pageMode()
    panelImg.alt = `${w.dataset.title}, ${byDay(mode)}: ${w.dataset.blurb}`
    const mine = ++panelTicket
    const src = panelMayPlay() ? await sceneUrl(id, mode) : thumb(id, mode)
    if (mine === panelTicket) panelImg.src = src
  }
  const panelSync = () => panelShow(panelId)
  new IntersectionObserver(entries => {
    panelSeen = entries[0].isIntersecting
    panelSync()
  }).observe(panel)

  const ix = $('.ix')
  const pick = e => {
    const row = e.target.closest('.ix-row')
    if (!row || row.dataset.id === panelId) return
    clearTimeout(hoverTimer)
    hoverTimer = setTimeout(() => panelShow(row.dataset.id), e.type === 'focusin' ? 0 : 120)
  }
  ix.addEventListener('pointerover', pick)
  ix.addEventListener('focusin', pick)
  ix.addEventListener('click', e => {
    const row = e.target.closest('.ix-row')
    if (row) open(workOf(row.dataset.id), row)
  })

  // ---------------------------------------------------------------- the hero forest: live only while seen

  const hero = $('.hero')
  const live = $('.hero-live')
  let heroSeen = true
  let heroTicket = 0
  async function syncHero() {
    const want = heroSeen && !previewOpen && !document.hidden
    const mine = ++heroTicket
    if (want && !live.getAttribute('src')) {
      const src = await sceneUrl('kage-sumi', 'dark')
      if (mine !== heroTicket) return
      live.onload = () => { live.hidden = false }
      live.src = src
    } else if (!want && live.getAttribute('src')) {
      live.hidden = true
      live.removeAttribute('src')
    }
  }
  new IntersectionObserver(entries => {
    heroSeen = entries[0].isIntersecting
    syncHero()
  }).observe(hero)
  reduce.addEventListener('change', () => {
    live.removeAttribute('src')
    syncHero()
    panelSync()
  })
  document.addEventListener('visibilitychange', () => { syncHero(); panelSync() })

  // ---------------------------------------------------------------- the preview: the one print that moves

  const dialog = $('.preview')
  const pvImg = $('.pv-img', dialog)
  const pvModes = $('.pv-modes', dialog)
  const pvCmd = $('.pv-cmd', dialog)
  let current = null
  let opener = null
  let pvTicket = 0

  function show(work, mode) {
    current = work
    const { id, title, blurb, no } = work.dataset
    $('.pv-no', dialog).textContent = `No. ${pad2(no)}`
    $('#pv-title').textContent = title
    $('.pv-meta', dialog).textContent = $('.meta', work).textContent
    $('.pv-blurb', dialog).textContent = blurb
    pvCmd.dataset.copy = `/kage-themes ${id}`
    pvCmd.setAttribute('aria-label', `Copy /kage-themes ${id}`)
    $('.pv-cmdtext', pvCmd).textContent = `/kage-themes ${id}`
    setPreviewMode(mode)
  }
  async function setPreviewMode(mode) {
    const { id, title, blurb } = current.dataset
    const mine = ++pvTicket
    press(pvModes, mode)
    pvImg.dataset.mode = mode
    pvImg.alt = `${title}, ${byDay(mode)}, ${current.hasAttribute('data-held') ? 'still' : 'moving'}: ${blurb}`
    const src = await sceneUrl(id, mode)
    if (mine === pvTicket && dialog.open) pvImg.src = src
    if (location.hash !== `#preview=${id}`) history.replaceState(null, '', `#preview=${id}`)
  }
  function open(work, from) {
    opener = from || $('.frame', work)
    if (!dialog.open) {
      dialog.showModal()
      previewOpen = true
      syncHero()
      panelSync()
    }
    show(work, work.dataset.mode || pageMode())
  }
  // Previous and next walk the wall as it stands: shuffled or not, filtered or not.
  function step(delta) {
    const list = works.filter(w => !w.hidden)
    const i = list.indexOf(current)
    show(list[(i + delta + list.length) % list.length], pvImg.dataset.mode)
  }

  for (const w of made) $('.frame', w).addEventListener('click', () => open(w))
  pvModes.addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]')
    if (b && current) setPreviewMode(b.dataset.mode)
  })
  $('.pv-prev', dialog).addEventListener('click', () => step(-1))
  $('.pv-next', dialog).addEventListener('click', () => step(1))
  $('.pv-close', dialog).addEventListener('click', () => dialog.close())
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close() })
  dialog.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') step(1)
    else if (e.key === 'ArrowLeft') step(-1)
  })
  dialog.addEventListener('close', () => {
    pvTicket++
    pvImg.removeAttribute('src')
    previewOpen = false
    syncHero()
    panelSync()
    if (opener && opener.isConnected && !opener.closest('[hidden]')) opener.focus({ preventScroll: true })
    if (location.hash.startsWith('#preview=')) history.replaceState(null, '', location.pathname + location.search)
  })

  setAll(pageMode())
  syncHero()

  // A link straight to one print: #preview=<id>
  function fromHash() {
    const m = location.hash.match(/^#preview=([a-z0-9-]+)$/)
    const work = m && workOf(m[1])
    if (work) open(work)
  }
  window.addEventListener('hashchange', fromHash)
  fromHash()
})()
