import { expect, test } from 'claude-code/testing'

const PLUGIN = 'kage-themes'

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
] as const

const backdrop = (id: string) => ({ scene: id, plugin: PLUGIN, glass: { blur: 3, opacity: 0.6 } })

// Every theme's Backdrop mounts and draws its Svg on desktop.
for (const id of IDS) {
  test(`${id} draws an Svg on desktop`, async $ => {
    const ui = await $.ui.mount({ plugin: PLUGIN, surface: 'desktop', component: 'Backdrop', props: backdrop(id) })
    const svg = await ui.find({ type: 'Svg' })

    expect(svg).toBeDefined()
    expect(String(svg?.props.source)).toStartWith('<svg')
    await ui.unmount()
  })
}

// On a phone no Shader plays, so Kage Sumi shows its CSS-animated forest, not the frozen still.
test('kage-sumi on mobile is the animated forest alone', async $ => {
  const ui = await $.ui.mount({ plugin: PLUGIN, surface: 'mobile', component: 'Backdrop', props: backdrop('kage-sumi') })

  expect(await ui.find({ type: 'Shader' })).toBeUndefined()
  const source = String((await ui.find({ type: 'Svg' }))?.props.source)
  expect(source).toStartWith('<svg')
  expect(source).not.toContain('*{animation:none!important}.ffs{opacity:0}')
  await ui.unmount()
})

// On desktop the still is wrapped in the forest shader, which supplies the motion.
test('kage-sumi on desktop is a Shader over the still Svg', async $ => {
  const ui = await $.ui.mount({ plugin: PLUGIN, surface: 'desktop', component: 'Backdrop', props: backdrop('kage-sumi') })
  const shader = await ui.find({ type: 'Shader' })

  expect(shader).toBeDefined()
  // the engine hands the path back from the plugin's root: hooks/scenes/kage-sumi/scene.ts
  expect(String(shader?.props.module)).toMatch(/(^|\/)scenes\/kage-sumi\/scene\.ts$/)
  expect(shader?.children).toHaveLength(1)
  expect((shader?.children[0] as { type?: string }).type).toBe('Svg')
  // the still holds its CSS at rest, so the shader's picture of it never catches the CSS ninja mid-move
  const still = String((await ui.find({ type: 'Svg' }))?.props.source)
  expect(still).toContain('*{animation:none!important}.ffs{opacity:0}')
  await ui.unmount()
})

// A scene with no shader is its CSS-animated Svg alone, with no Shader around it.
test('a scene without a shader has no Shader on desktop', async $ => {
  const ui = await $.ui.mount({ plugin: PLUGIN, surface: 'desktop', component: 'Backdrop', props: backdrop('isobar') })

  expect(await ui.find({ type: 'Shader' })).toBeUndefined()
  await ui.unmount()
})
