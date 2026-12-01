// kage-themes: the gallery. Text links for day, night and copy; the hero forest plays while it is on screen; a print
// opens as one live preview, and the hero rests while it is open. At most two scenes ever move at once.
;(() => {
  const $ = (sel, root = document) => root.querySelector(sel)
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]
  const root = document.documentElement
  const KEY = 'kage-themes-mode'
  const systemDark = matchMedia('(prefers-color-scheme: dark)')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const works = $$('.work')
  const announce = $('#announce')
  const thumb = (id, mode) => `thumbs/${id}-${mode}.webp`
  const byDay = mode => (mode === 'dark' ? 'by night' : 'by day')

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

  function press(group, mode) {
    for (const b of $$('button[data-mode]', group)) b.setAttribute('aria-pressed', String(b.dataset.mode === mode))
  }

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
    for (const w of works) setWork(w, mode)
    press($('.modes.global'), mode)
  }

  for (const w of works) {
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
  setAll(pageMode())

  // ---------------------------------------------------------------- the hero forest: live only while seen

  const hero = $('.hero')
  const live = $('.hero-live')
  let heroSeen = true
  let previewOpen = false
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
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      heroSeen = entries[0].isIntersecting
      syncHero()
    }).observe(hero)
  }
  reduce.addEventListener('change', () => {
    live.removeAttribute('src')
    syncHero()
  })
  document.addEventListener('visibilitychange', syncHero)
  syncHero()

  // ---------------------------------------------------------------- the preview: the one print that moves

  const dialog = $('.preview')
  const pvImg = $('.pv-img', dialog)
  const pvModes = $('.pv-modes', dialog)
  const pvCmd = $('.pv-cmd', dialog)
  let current = null
  let pvTicket = 0

  function show(work, mode) {
    current = work
    const { id, title, blurb, no } = work.dataset
    $('.pv-no', dialog).textContent = `No. ${no}`
    $('#pv-title').textContent = title
    $('.pv-blurb', dialog).textContent = work.hasAttribute('data-held') ? `${blurb} Still, by design.` : blurb
    pvCmd.dataset.copy = `/kage-themes ${id}`
    pvCmd.setAttribute('aria-label', `Copy /kage-themes ${id}`)
    $('code', pvCmd).textContent = `/kage-themes ${id}`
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

  function open(work) {
    if (!dialog.open) {
      dialog.showModal()
      previewOpen = true
      syncHero()
    }
    show(work, work.dataset.mode || pageMode())
  }

  function step(delta) {
    const i = works.indexOf(current)
    show(works[(i + delta + works.length) % works.length], pvImg.dataset.mode)
  }

  for (const w of works) $('.frame', w).addEventListener('click', () => open(w))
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
    if (current) $('.frame', current).focus({ preventScroll: true })
    if (location.hash.startsWith('#preview=')) history.replaceState(null, '', location.pathname + location.search)
  })

  // A link straight to one print: #preview=<id>
  function fromHash() {
    const m = location.hash.match(/^#preview=([a-z0-9-]+)$/)
    const work = m && document.getElementById(`theme-${m[1]}`)
    if (work) open(work)
  }
  window.addEventListener('hashchange', fromHash)
  fromHash()
})()
