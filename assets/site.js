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

  // Light first: night only when someone picks it here.
  const pageMode = () => (root.dataset.theme === 'dark' ? 'dark' : 'light')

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
    if (ok) btn.innerHTML = CHECK
    btn.classList.add('done')
    announce.textContent = ok ? `Copied ${btn.dataset.copy}` : 'Copy is blocked here; select the text instead'
    setTimeout(() => {
      btn.innerHTML = was
      btn.classList.remove('done')
    }, 1500)
  })

  // ---------------------------------------------------------------- day and night

  function setCard(card, mode) {
    card.dataset.mode = mode
    const img = $('.thumb img', card)
    const src = thumb(card.dataset.id, mode)
    if (img.getAttribute('src') !== src) img.src = src
    img.alt = `${card.dataset.title}, ${byDay(mode)}: ${card.dataset.blurb}`
    press($('.dn', card), mode)
  }
  function setAll(mode) {
    for (const c of cards) setCard(c, mode)
    press($('.dn.global'), mode)
    smMode = mode
    press(smDn, mode)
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
    if (b.dataset.mode === 'dark') root.dataset.theme = 'dark'
    else delete root.dataset.theme
    try { localStorage.setItem(KEY, b.dataset.mode) } catch {}
    setAll(b.dataset.mode)
  })

  // ---------------------------------------------------------------- search and filters

  const q = $('#q')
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
  const smCmd = $('.sm-cmd')
  let smTab = $('.sm-tab[aria-pressed="true"]')
  let smMode = pageMode()
  let smSeen = true
  let dialogOpen = false
  let smTicket = 0
  async function smSync(force = false) {
    const id = smTab.dataset.id
    const still = thumb(id, smMode)
    if (smStill.getAttribute('src') !== still) {
      smStill.src = still
      smStill.alt = `${smTab.dataset.title}, ${byDay(smMode)}: ${smTab.dataset.blurb}`
    }
    const want = smSeen && !dialogOpen && !document.hidden
    const mine = ++smTicket
    if (want && (force || !smLive.getAttribute('src'))) {
      smLive.hidden = true
      const src = await sceneUrl(id, smMode)
      if (mine !== smTicket) return
      smLive.onload = () => { if (mine === smTicket) smLive.hidden = false }
      smLive.src = src
    } else if (!want && smLive.getAttribute('src')) {
      smLive.hidden = true
      smLive.removeAttribute('src')
    }
  }
  function smShow(tab) {
    smTab = tab
    for (const t of $$('.sm-tab')) t.setAttribute('aria-pressed', String(t === tab))
    $('code', smCmd).textContent = `/kage-themes ${tab.dataset.id}`
    const copyBtn = $('[data-copy]', smCmd)
    copyBtn.dataset.copy = `/kage-themes ${tab.dataset.id}`
    copyBtn.setAttribute('aria-label', `Copy /kage-themes ${tab.dataset.id}`)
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

  // ---------------------------------------------------------------- the dialog

  const dlg = $('.sheet-dlg')
  const dImg = $('.dlg-img', dlg)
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
    $('.dlg-by', dlg).innerHTML = $('.by', card).innerHTML
    $('.dlg-desc', dlg).textContent = card.hasAttribute('data-held') ? `${blurb} It is a still picture, on purpose.` : blurb
    dCmd.textContent = `/kage-themes ${id}`
    dCmdCopy.dataset.copy = `/kage-themes ${id}`
    dCmdCopy.setAttribute('aria-label', `Copy /kage-themes ${id}`)
    if (dlg.dataset.kind === 'preview') setDialogMode(card.dataset.mode || pageMode())
    else { dTicket++; dImg.removeAttribute('src') }
  }
  async function setDialogMode(mode) {
    const { id, title, blurb } = current.dataset
    const mine = ++dTicket
    press(dDn, mode)
    dImg.dataset.mode = mode
    dImg.alt = `${title}, ${byDay(mode)}, ${current.hasAttribute('data-held') ? 'still' : 'moving'}: ${blurb}`
    const src = await sceneUrl(id, mode)
    if (mine === dTicket && dlg.open && dlg.dataset.kind === 'preview') dImg.src = src
  }
  function open(card, kind, from) {
    opener = from || $('.thumb', card)
    dlg.dataset.kind = kind
    if (!dlg.open) {
      dlg.showModal()
      dialogOpen = true
      smSync()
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
    dImg.removeAttribute('src')
    dialogOpen = false
    smSync()
    if (opener && opener.isConnected) opener.focus({ preventScroll: true })
    if (location.hash.startsWith('#preview=')) history.replaceState(null, '', location.pathname + location.search)
  })

  setAll(pageMode())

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
      if (a.classList.contains('star')) a.setAttribute('aria-label', `Star kage-themes on GitHub, ${label} ${n === 1 ? 'star' : 'stars'} so far`)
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
