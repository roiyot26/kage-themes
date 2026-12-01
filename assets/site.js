// kage-themes site. Live scenes are expensive, so this file is mostly a budget: the hero window plays one scene
// (two only while it crossfades), the filmstrip plays the one slide on screen, and the hero never crossfades while
// a slide plays, so no more than two scenes ever animate at once. Everything else shows a still thumbnail.
;(() => {
  const $ = (sel, root = document) => root.querySelector(sel)
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]
  const root = document.documentElement
  const KEY = 'kage-themes-mode'
  const systemDark = matchMedia('(prefers-color-scheme: dark)')
  const systemLight = matchMedia('(prefers-color-scheme: light)')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const data = JSON.parse($('#scene-data').textContent)
  const byId = new Map(data.map(t => [t.id, t]))
  const toast = $('.toast')
  const thumb = (id, mode) => `thumbs/${id}-${mode}.webp`

  // Dark first: the page is night unless the system asks for day or the visitor picked one.
  const pageMode = () => root.dataset.theme || (systemLight.matches && !systemDark.matches ? 'light' : 'dark')

  // ---------------------------------------------------------------- scene files, held still under reduced motion

  // Chrome does not reliably pass reduced motion into an SVG shown as an image, so under it a scene is fetched and
  // shown as a copy with every animation switched off.
  const stills = new Map()
  async function sceneUrl(id, mode) {
    const url = `scenes/${id}-${mode}.svg`
    if (!reduce.matches) return url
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

  let toastTimer
  function say(text) {
    toast.textContent = text
    toast.classList.add('show')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => toast.classList.remove('show'), 1700)
  }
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
    if (!btn) return
    const text = btn.dataset.copy
    const ok = await copy(text)
    const label = btn.classList.contains('copy') ? btn.querySelector('span') : null
    btn.classList.add('done')
    if (label) label.textContent = ok ? 'Copied' : 'Select it'
    say(ok ? `Copied ${text.split('\n')[0]}${text.includes('\n') ? ' and the next line' : ''}` : 'Copy is blocked here; select the text instead')
    setTimeout(() => {
      btn.classList.remove('done')
      if (label) label.textContent = 'Copy'
    }, 1700)
  })

  // ---------------------------------------------------------------- the title settles out of glyph noise

  const glyphs = $('.glyphs')
  if (glyphs && !reduce.matches) {
    const nodes = []
    const walk = document.createTreeWalker(glyphs, NodeFilter.SHOW_TEXT)
    while (walk.nextNode()) nodes.push({ node: walk.currentNode, text: walk.currentNode.nodeValue })
    const noise = '.:-=+*#%@'
    const width = 130
    const start = performance.now()
    const frame = now => {
      const t = Math.min(1, (now - start) / 1100)
      for (const { node, text } of nodes) {
        let col = 0
        let out = ''
        for (const ch of text) {
          if (ch === '\n') { col = 0; out += ch; continue }
          col++
          const settled = col / width < t * 1.25 - 0.15 + Math.random() * 0.12
          out += ch === '█' && !settled ? noise[(Math.random() * noise.length) | 0] : ch
        }
        node.nodeValue = out
      }
      if (t < 1) requestAnimationFrame(frame)
      else for (const { node, text } of nodes) node.nodeValue = text
    }
    requestAnimationFrame(frame)
  }

  // ---------------------------------------------------------------- the hero window

  const hero = $('.hero')
  const stage = $('.stage')
  const layers = $$('.layer', stage)
  const chipLink = $('.chip-link')
  const chipTitle = $('.chip-title')
  const heroIds = data.filter(t => !t.held).map(t => t.id)
  let heroIndex = 0
  let front = 0 // which layer is showing
  let heroShown = null // { id, mode, live }
  let heroSeen = true
  let heroHold = false // hover or focus
  let fadeTimer = null

  const heroMayPlay = () => heroSeen && !document.hidden

  function paint(t) {
    hero.style.setProperty('--acc-d', t.accent.dark)
    hero.style.setProperty('--acc-l', t.accent.light)
    chipTitle.textContent = t.title
    chipLink.href = `#scene-${t.id}`
  }

  // Put a scene in the window. A new id fades over the old one; the same id only swaps file (live or still).
  async function heroShow(id, { fade }) {
    const mode = pageMode()
    const live = heroMayPlay()
    if (heroShown && heroShown.id === id && heroShown.mode === mode && heroShown.live === live) return
    const src = live ? await sceneUrl(id, mode) : thumb(id, mode)
    stage.dataset.mode = mode
    const t = byId.get(id)
    if (!fade) {
      finishFade()
      layers[front].src = src
      heroShown = { id, mode, live }
      paint(t)
      return
    }
    finishFade()
    const back = layers[1 - front]
    const old = layers[front]
    back.onload = () => {
      back.onload = null
      back.classList.add('on')
      old.classList.remove('on')
      front = 1 - front
      paint(t)
      fadeTimer = setTimeout(finishFade, reduce.matches ? 0 : 1300)
    }
    back.src = src
    heroShown = { id, mode, live }
  }
  // After a fade only the front layer keeps a file: the old scene stops.
  function finishFade() {
    clearTimeout(fadeTimer)
    fadeTimer = null
    const back = layers[1 - front]
    back.onload = null
    back.classList.remove('on')
    if (back.getAttribute('src')) back.removeAttribute('src')
  }

  function heroSync() {
    if (heroShown) heroShow(heroShown.id, { fade: false })
  }
  setInterval(() => {
    if (reduce.matches || heroHold || !heroMayPlay() || stripLive()) return
    heroIndex = (heroIndex + 1) % heroIds.length
    heroShow(heroIds[heroIndex], { fade: true })
  }, 6000)

  const hold = on => () => {
    heroHold = on || stage.matches(':hover') || stage.contains(document.activeElement)
    stage.classList.toggle('paused', heroHold && !reduce.matches)
  }
  stage.addEventListener('pointerenter', hold(true))
  stage.addEventListener('pointerleave', hold(false))
  stage.addEventListener('focusin', hold(true))
  stage.addEventListener('focusout', () => setTimeout(hold(false)))

  new IntersectionObserver(
    entries => {
      heroSeen = entries[0].intersectionRatio > 0.25
      heroSync()
    },
    { threshold: [0, 0.25, 0.5] },
  ).observe(stage)

  // ---------------------------------------------------------------- the filmstrip

  const strip = $('.strip')
  const slides = $$('.slide', strip)
  const ticks = $$('.tick')
  let filmSeen = false
  let current = slides[0]
  const playing = new Set()

  const stripLive = () => playing.size > 0

  function slideMode(slide) {
    return slide.dataset.mode || pageMode()
  }

  function setSlideMode(slide, mode) {
    slide.dataset.mode = mode
    $('.rest', slide).src = thumb(slide.dataset.id, mode)
    for (const b of $$('.seg button', slide)) b.setAttribute('aria-pressed', String(b.dataset.mode === mode))
    if (playing.has(slide)) play(slide, true)
  }

  async function play(slide, reload = false) {
    const live = $('.live', slide)
    if (playing.has(slide) && !reload) return
    finishFade() // a slide coming alive ends any hero crossfade first
    playing.add(slide)
    const src = await sceneUrl(slide.dataset.id, slideMode(slide))
    if (!playing.has(slide)) return
    live.onload = () => live.classList.add('on')
    live.src = src
  }
  function rest(slide) {
    if (!playing.delete(slide)) return
    const live = $('.live', slide)
    live.onload = null
    live.classList.remove('on')
    live.removeAttribute('src')
  }

  function filmSync() {
    for (const s of slides) {
      if (s === current && filmSeen && !document.hidden) play(s)
      else rest(s)
    }
  }

  function setCurrent(slide) {
    if (current === slide) return
    current = slide
    const i = slides.indexOf(slide)
    ticks.forEach((t, k) => t.setAttribute('aria-current', String(k === i)))
    filmSync()
  }
  ticks[0].setAttribute('aria-current', 'true')

  const slideObserver = new IntersectionObserver(
    entries => {
      for (const e of entries) if (e.intersectionRatio >= 0.6) setCurrent(e.target)
    },
    { root: strip, threshold: [0.6] },
  )
  slides.forEach(s => slideObserver.observe(s))

  new IntersectionObserver(
    entries => {
      filmSeen = entries[0].intersectionRatio >= 0.45
      filmSync()
    },
    { threshold: [0, 0.45, 0.8] },
  ).observe(strip)

  function scrollToSlide(slide, smooth = true) {
    strip.scrollTo({ left: slide.offsetLeft - strip.offsetLeft, behavior: smooth && !reduce.matches ? 'smooth' : 'auto' })
  }
  const step = d => scrollToSlide(slides[(slides.indexOf(current) + d + slides.length) % slides.length])
  $('.film-nav .prev').addEventListener('click', () => step(-1))
  $('.film-nav .next').addEventListener('click', () => step(1))
  strip.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
  })
  for (const slide of slides) {
    $('.seg', slide).addEventListener('click', e => {
      const b = e.target.closest('button[data-mode]')
      if (b) setSlideMode(slide, b.dataset.mode)
    })
  }

  // Ticks, index tiles and the hero chip all jump to a slide.
  function goTo(id, { focus = true } = {}) {
    const slide = document.getElementById(`scene-${id}`)
    if (!slide) return
    scrollToSlide(slide, false)
    strip.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' })
    if (focus) slide.focus({ preventScroll: true })
    history.replaceState(null, '', `#scene-${id}`)
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-goto]')
    if (a) {
      e.preventDefault()
      if (a.classList.contains('tick')) scrollToSlide(document.getElementById(`scene-${a.dataset.goto}`))
      else goTo(a.dataset.goto)
      return
    }
    const chip = e.target.closest('.chip-link')
    if (chip && heroShown) {
      e.preventDefault()
      goTo(heroShown.id)
    }
  })

  // ---------------------------------------------------------------- day and night for everything

  function applyMode(mode) {
    for (const b of $$('.top .seg button')) b.setAttribute('aria-pressed', String(b.dataset.mode === mode))
    for (const s of slides) setSlideMode(s, mode)
    for (const img of $$('.tile img')) img.src = thumb(img.dataset.id, mode)
    heroSync()
  }
  $('.top .seg').addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]')
    if (!b) return
    root.dataset.theme = b.dataset.mode
    try { localStorage.setItem(KEY, b.dataset.mode) } catch {}
    applyMode(b.dataset.mode)
  })
  const followSystem = () => { if (!root.dataset.theme) applyMode(pageMode()) }
  systemDark.addEventListener('change', followSystem)
  systemLight.addEventListener('change', followSystem)
  reduce.addEventListener('change', () => { heroSync(); for (const s of playing) play(s, true) })
  document.addEventListener('visibilitychange', () => { heroSync(); filmSync() })

  applyMode(pageMode())
  heroShow(heroIds[0], { fade: false })

  // A link straight to one scene: #scene-<id>
  const m = location.hash.match(/^#scene-([a-z0-9-]+)$/)
  if (m && byId.has(m[1])) requestAnimationFrame(() => goTo(m[1]))
})()
