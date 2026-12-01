// kage-themes site: copy buttons, light/dark per card and for all, one live preview at a time.
;(() => {
  const $ = (sel, root = document) => root.querySelector(sel)
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]
  const root = document.documentElement
  const KEY = 'kage-themes-mode'
  const systemDark = matchMedia('(prefers-color-scheme: dark)')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const cards = $$('.card')
  const toast = $('.toast')

  // ---------------------------------------------------------------- copy

  let toastTimer
  function say(text) {
    toast.textContent = text
    toast.classList.add('show')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => toast.classList.remove('show'), 1600)
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      const area = document.createElement('textarea')
      area.value = text
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.opacity = '0'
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
    if (!btn) return
    e.stopPropagation()
    const text = btn.dataset.copy
    const ok = await copy(text)
    const label = btn.querySelector('span')
    btn.classList.add('done')
    if (label && btn.classList.contains('copy')) label.textContent = ok ? 'Copied' : 'Press Cmd+C'
    say(ok ? `Copied: ${text.split('\n')[0]}${text.includes('\n') ? ' ...' : ''}` : 'Copy did not work here; select the text instead')
    setTimeout(() => {
      btn.classList.remove('done')
      if (label && btn.classList.contains('copy')) label.textContent = 'Copy'
    }, 1600)
  })

  // ---------------------------------------------------------------- light / dark

  const pageMode = () => root.dataset.theme || (systemDark.matches ? 'dark' : 'light')

  function press(group, mode) {
    for (const b of $$('button[data-mode]', group)) b.setAttribute('aria-pressed', String(b.dataset.mode === mode))
  }

  function setCard(card, mode) {
    card.dataset.mode = mode
    const img = $('.thumb img', card)
    img.src = `thumbs/${card.dataset.id}-${mode}.webp`
    img.alt = `${card.dataset.title}, ${mode}: ${card.dataset.blurb}`
    press($('.seg', card), mode)
  }

  function setAll(mode) {
    for (const card of cards) setCard(card, mode)
    press($('.seg.global'), mode)
  }

  for (const card of cards) {
    $('.seg', card).addEventListener('click', e => {
      const b = e.target.closest('button[data-mode]')
      if (b) setCard(card, b.dataset.mode)
    })
  }

  $('.seg.global').addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]')
    if (!b) return
    root.dataset.theme = b.dataset.mode
    try { localStorage.setItem(KEY, b.dataset.mode) } catch {}
    setAll(b.dataset.mode)
  })

  systemDark.addEventListener('change', () => {
    if (!root.dataset.theme) setAll(pageMode())
  })

  setAll(pageMode())

  // ---------------------------------------------------------------- hero: live only while seen

  const hero = $('.hero')
  const live = $('.hero-live')
  let heroSeen = true
  let previewOpen = false

  function syncHero() {
    const want = heroSeen && !previewOpen && !reduce.matches && !document.hidden
    if (want && !live.getAttribute('src')) {
      live.onload = () => { live.hidden = false }
      live.src = live.dataset.src
    } else if (!want && live.getAttribute('src')) {
      live.hidden = true
      live.removeAttribute('src')
    }
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      heroSeen = entries[0].isIntersecting
      syncHero()
    }).observe(hero)
  }
  reduce.addEventListener('change', syncHero)
  document.addEventListener('visibilitychange', syncHero)
  syncHero()

  // ---------------------------------------------------------------- preview: the one live scene

  const dialog = $('.preview')
  const frame = $('.pv-frame', dialog)
  const pvImg = $('.pv-img', dialog)
  const pvSeg = $('.pv-seg', dialog)
  const pvCmd = $('.pv-cmd', dialog)
  let current = null

  function show(card, mode) {
    current = card
    const { id, title, blurb } = card.dataset
    const held = card.hasAttribute('data-held')
    $('#pv-title').textContent = title
    $('.pv-blurb', dialog).textContent = held ? `${blurb} Held still by design.` : blurb
    pvCmd.dataset.copy = `/kage-themes ${id}`
    pvCmd.setAttribute('aria-label', `Copy /kage-themes ${id}`)
    $('code', pvCmd).textContent = `/kage-themes ${id}`
    setPreviewMode(mode)
  }

  function setPreviewMode(mode) {
    const { id, title, blurb } = current.dataset
    frame.dataset.mode = mode
    pvImg.alt = `${title}, ${mode}, ${current.hasAttribute('data-held') ? 'still' : 'animated'}: ${blurb}`
    load(`scenes/${id}-${mode}.svg`)
    press(pvSeg, mode)
    if (location.hash !== `#preview=${id}`) history.replaceState(null, '', `#preview=${id}`)
  }

  // Under reduced motion the preview is the scene held at rest: the same file with every animation switched off,
  // so the stillness does not depend on the browser passing the setting into an SVG image.
  let blobUrl = null
  let ticket = 0
  function load(url) {
    const mine = ++ticket
    if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null }
    if (!reduce.matches) { pvImg.src = url; return }
    pvImg.removeAttribute('src')
    fetch(url)
      .then(r => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then(svg => {
        if (mine !== ticket) return
        const at = svg.lastIndexOf('</style>')
        const still = at < 0 ? svg : `${svg.slice(0, at)}*{animation:none!important}${svg.slice(at)}`
        blobUrl = URL.createObjectURL(new Blob([still], { type: 'image/svg+xml' }))
        pvImg.src = blobUrl
      })
      .catch(() => { if (mine === ticket) pvImg.src = url })
  }

  function open(card) {
    show(card, card.dataset.mode || pageMode())
    if (!dialog.open) {
      dialog.append(toast)
      dialog.showModal()
      previewOpen = true
      syncHero()
    }
  }

  function step(delta) {
    const i = cards.indexOf(current)
    const next = cards[(i + delta + cards.length) % cards.length]
    show(next, frame.dataset.mode)
  }

  for (const card of cards) {
    card.addEventListener('click', e => {
      if (e.target.closest('.row')) return
      open(card)
    })
  }

  pvSeg.addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]')
    if (b && current) setPreviewMode(b.dataset.mode)
  })
  $('.pv-prev', dialog).addEventListener('click', () => step(-1))
  $('.pv-next', dialog).addEventListener('click', () => step(1))
  $('.pv-close', dialog).addEventListener('click', () => dialog.close())
  dialog.addEventListener('click', e => {
    if (e.target === dialog) dialog.close() // a click on the backdrop
  })
  dialog.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') step(1)
    else if (e.key === 'ArrowLeft') step(-1)
  })
  dialog.addEventListener('close', () => {
    ticket++
    pvImg.removeAttribute('src') // stop the scene: only one plays at a time
    if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null }
    document.body.append(toast)
    previewOpen = false
    syncHero()
    if (current) $('.thumb', current).focus({ preventScroll: true })
    if (location.hash.startsWith('#preview=')) history.replaceState(null, '', location.pathname + location.search)
  })

  // A link straight to one scene: #preview=<id>
  function fromHash() {
    const m = location.hash.match(/^#preview=([a-z0-9-]+)$/)
    const card = m && document.getElementById(`theme-${m[1]}`)
    if (card) open(card)
  }
  window.addEventListener('hashchange', fromHash)
  fromHash()
})()
