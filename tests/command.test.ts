import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

const COMMAND = 'kage-themes'

const IDS = [
  'kage-sumi',
  'isobar',
  'weft',
  'trace',
  'lantern-rain',
  'interchange',
  'forge',
  'hive',
  'escapement',
  'the-wall',
  'hyperspace',
  'gargoyle',
  'glowfall',
  'hidden-village',
  'four-elements',
  'night-train',
  'stacks',
  'geode',
  'mainframe',
  'savanna',
  'clipper',
  'ascent',
  'neon-grid',
  'city-pop',
  'cybertech',
  'underworld',
  'orbit',
  'event-horizon',
  'christmas-eve',
  'two-cities',
  'switchboard',
  'glasshouse',
  'letterpress',
  'rose-window',
  'ant-farm',
  'fireplace',
]

const TITLES = [
  'Kage Sumi',
  'Isobar',
  'Weft',
  'Trace',
  'Lantern Rain',
  'Interchange',
  'Forge',
  'Hive',
  'Escapement',
  'The Wall',
  'Hyperspace',
  'Gargoyle',
  'Glowfall',
  'Hidden Village',
  'Four Elements',
  'Night Train',
  'Stacks',
  'Geode',
  'Mainframe',
  'Savanna',
  'Clipper',
  'Ascent',
  'Neon Grid',
  'City Pop',
  'Cybertech',
  'Underworld',
  'Orbit',
  'Event Horizon',
  'Christmas Eve',
  'Two Cities',
  'Switchboard',
  'Glasshouse',
  'Letterpress',
  'Rose Window',
  'Ant Farm',
  'Fireplace',
]

/**
 * The engine beneath the plugin, for a session in a plain folder outside any repository; every theme set it takes is
 * recorded. With `refused`, it is an engine from before palettes: a set that carries `colors` is refused by name and
 * recorded there.
 */
function engine(on: On, refused?: Record<string, unknown>[]): Record<string, unknown>[] {
  const sets: Record<string, unknown>[] = []

  mock.store(on)
  mock.env(on, {})
  on('session.root', () => ({ value: '/work/project' }))
  on('session.cwd', () => ({ value: '/work/project' }))
  on('session.repo', () => ({ value: null }))
  on('session.id', () => ({ value: 'session-1' }))
  on('fs.stat', () => ({ value: { kind: 'dir', size: 0, mtimeMs: 0, isLink: false, realPath: '/work/project' } }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('theme.set', (_, e) => {
    if (refused !== undefined && 'colors' in e) {
      refused.push(JSON.parse(JSON.stringify(e)) as Record<string, unknown>)
      return { deny: 'theme.set does not know the attribute "colors"' }
    }

    sets.push(JSON.parse(JSON.stringify(e)) as Record<string, unknown>)

    return { value: { isDrawn: true, requestId: `set-${sets.length}` } }
  })
  on('theme.clear', () => ({ value: { isDrawn: false, reason: 'cleared' } }))

  return sets
}

/** The command as a person types it, `args` being what follows the name. */
const run = ($: Engine, args: string) =>
  $.command.run({
    command: COMMAND,
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })

test('list names all thirty-six themes', async ($, on) => {
  engine(on)

  const text = String((await run($, 'list'))?.text)

  expect(text).toContain('Kage themes (36):')
  for (const [index, id] of IDS.entries()) {
    expect(text).toContain(`  ${id}: ${TITLES[index]}.`)
  }
  expect(text).not.toContain('windows')
})

// The card has a title, a blurb and Apply, This session and Preview for every theme, in the list's order.
test('the card shows all thirty-six themes', async $ => {
  const ui = await $.ui.mount({
    plugin: 'kage-themes',
    surface: 'desktop',
    component: 'Placed',
    props: { plugin: 'kage-themes', id: 'theme-card' },
  })
  const keys = (await ui.findAll({ type: 'Button' })).map(button => String(button.props.key))
  const texts = (await ui.findAll({ type: 'Text' })).map(text => text.text)

  expect(IDS).toHaveLength(36)
  for (const [index, id] of IDS.entries()) {
    expect(keys).toContain(`apply-${id}`)
    expect(keys).toContain(`session-${id}`)
    expect(keys).toContain(`preview-${id}`)
    expect(texts).toContain(TITLES[index])
  }
  expect(keys.filter(key => key.startsWith('apply-'))).toEqual(IDS.map(id => `apply-${id}`))
  await ui.unmount()
})

test('kage-sumi is set with its palette and no color scheme override', async ($, on) => {
  const sets = engine(on)

  expect(String((await run($, 'kage-sumi'))?.text)).toContain('Kage Sumi applied to this project.')

  const set = sets.at(-1)
  expect(set?.backdrop).toEqual({ scene: 'kage-sumi', id: 'kage-sumi', glass: { blur: 3 } })
  expect((set?.colors as { label?: string } | undefined)?.label).toBe('Kage sumi-ink')
  expect(Object.keys((set?.colors as { inputs: object }).inputs).sort()).toEqual(['dark', 'light'])
  expect(set).not.toHaveProperty('overrideColorScheme')
})

test('switching from kage-sumi to another theme sends no palette', async ($, on) => {
  const sets = engine(on)

  await run($, 'kage-sumi')
  expect(String((await run($, 'isobar'))?.text)).toContain('Isobar applied to this project.')

  // A set names the whole theme: one with no `colors` leaves the app's own palette, not Kage Sumi's.
  const set = sets.at(-1)
  expect(set).toEqual({ backdrop: { scene: 'isobar', id: 'isobar', glass: { blur: 3 } } })
})

test('an engine that does not know colors still gets kage-sumi in the newest shape', async ($, on) => {
  const refused: Record<string, unknown>[] = []
  const sets = engine(on, refused)

  expect(String((await run($, 'kage-sumi session'))?.text)).toContain('Kage Sumi applied to this session only.')
  expect(refused).toHaveLength(1)
  expect(sets.at(-1)).toEqual({ backdrop: { scene: 'kage-sumi', id: 'kage-sumi', glass: { blur: 3 } } })
})

test('a mistyped name applies nothing and names the nearest', async ($, on) => {
  const sets = engine(on)

  const text = String((await run($, 'lantern ran'))?.text)

  expect(text).toContain('No theme named "lantern ran".')
  expect(text).toContain('The nearest is lantern-rain.')
  expect(sets).toHaveLength(0)
})
