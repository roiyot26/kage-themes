// kage-themes: the catalogue. The only motion is the plates, and only the two most in view play at once; every
// other plate shows its printed still.
;(() => {
  const $ = (sel, root = document) => root.querySelector(sel)
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)]
  const root = document.documentElement
  const KEY = 'kage-themes-mode'
  const MAX_LIVE = 2
  const systemDark = matchMedia('(prefers-color-scheme: dark)')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const announce = $('#announce')
  const plates = $$('.plate')
  const thumb = (id, mode) => `thumbs/${id}-${mode}.webp`

  const pageMode = () => root.dataset.theme || (systemDark.matches ? 'dark' : 'light')

  // Chrome does not reliably pass reduced motion into an SVG shown as an image, so under it a plate is fetched and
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
    if (!btn) return
    const ok = await copy(btn.dataset.copy)
    const was = btn.dataset.label || (btn.dataset.label = btn.textContent)
    btn.textContent = ok ? 'copied' : 'select it'
    btn.classList.add('done')
    announce.textContent = ok ? `Copied ${btn.dataset.copy.split('\n').join(' and ')}` : 'Copy is blocked here; select the text instead'
    setTimeout(() => {
      btn.textContent = was
      btn.classList.remove('done')
    }, 1600)
  })

  // ---------------------------------------------------------------- plates: day or night, live or still

  const seen = new Map() // plate -> visible ratio
  const playing = new Set()

  function press(group, mode) {
    for (const b of $$('button[data-mode]', group)) b.setAttribute('aria-pressed', String(b.dataset.mode === mode))
  }

  function setPlate(plate, mode) {
    plate.dataset.mode = mode
    const rest = $('.rest', plate)
    rest.src = thumb(plate.dataset.id, mode)
    rest.alt = rest.alt.replace(/(, (by day|by night))?:/, `, ${mode === 'dark' ? 'by night' : 'by day'}:`)
    press($('.cap-modes', plate), mode)
    if (playing.has(plate)) play(plate, true)
  }

  async function play(plate, reload = false) {
    if (playing.has(plate) && !reload) return
    playing.add(plate)
    const live = $('.live', plate)
    const src = await sceneUrl(plate.dataset.id, plate.dataset.mode)
    if (!playing.has(plate)) return
    live.onload = () => live.classList.add('on')
    live.src = src
  }
  function rest(plate) {
    if (!playing.delete(plate)) return
    const live = $('.live', plate)
    live.onload = null
    live.classList.remove('on')
    live.removeAttribute('src')
  }

  // The two plates most in view play; a plate must be at least a third on screen.
  function sync() {
    const want = new Set(
      document.hidden
        ? []
        : [...seen]
            .filter(([, r]) => r >= 0.33)
            .sort((a, b) => b[1] - a[1])
            .slice(0, MAX_LIVE)
            .map(([p]) => p),
    )
    for (const p of [...playing]) if (!want.has(p)) rest(p)
    for (const p of want) play(p)
  }

  const observer = new IntersectionObserver(
    entries => {
      for (const e of entries) {
        const plate = e.target.closest('.plate')
        if (e.intersectionRatio > 0) seen.set(plate, e.intersectionRatio)
        else seen.delete(plate)
      }
      sync()
    },
    { threshold: [0, 0.15, 0.33, 0.5, 0.66, 0.85, 1] },
  )
  for (const plate of plates) {
    observer.observe($('.print', plate))
    $('.cap-modes', plate).addEventListener('click', e => {
      const b = e.target.closest('button[data-mode]')
      if (b) setPlate(plate, b.dataset.mode)
    })
  }

  // ---------------------------------------------------------------- the whole book by day or by night

  function applyMode(mode) {
    press($('.tp-modes'), mode)
    for (const p of plates) setPlate(p, mode)
  }
  $('.tp-modes').addEventListener('click', e => {
    const b = e.target.closest('button[data-mode]')
    if (!b) return
    root.dataset.theme = b.dataset.mode
    try { localStorage.setItem(KEY, b.dataset.mode) } catch {}
    applyMode(b.dataset.mode)
  })
  systemDark.addEventListener('change', () => { if (!root.dataset.theme) applyMode(pageMode()) })
  reduce.addEventListener('change', () => { for (const p of playing) play(p, true) })
  document.addEventListener('visibilitychange', sync)

  applyMode(pageMode())
})()
