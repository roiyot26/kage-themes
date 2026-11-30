import { expect, test } from 'claude-code/testing'

const FOREST = { scene: 'forest', plugin: 'kage-sumi', glass: { blur: 3, tint: '#141312', opacity: 0.6 } }

// The forest backdrop must survive the desktop and mobile Backdrop rules.
for (const surface of ['desktop', 'mobile'] as const) {
  test(`forest backdrop draws on ${surface}`, async $ => {
    const ui = await $.ui.mount({ plugin: 'kage-sumi', surface, component: 'Backdrop', props: FOREST })
    const svg = await ui.find({ type: 'Svg' })

    expect(svg).toBeDefined()
    await ui.unmount()
  })
}

// On desktop the still is wrapped in the forest shader, which supplies the motion.
test('forest backdrop on desktop is a Shader over the still Svg', async $ => {
  const ui = await $.ui.mount({ plugin: 'kage-sumi', surface: 'desktop', component: 'Backdrop', props: FOREST })
  const shader = await ui.find({ type: 'Shader' })

  expect(shader).toBeDefined()
  // the engine hands the path back from the plugin's root: hooks/forest-shader.ts
  expect(String(shader?.props.module)).toMatch(/(^|\/)forest-shader\.ts$/)
  expect(shader?.children).toHaveLength(1)
  expect((shader?.children[0] as { type?: string }).type).toBe('Svg')
  // the still holds its CSS at rest, so the shader's picture of it never catches the CSS ninja mid-move
  const still = String((await ui.find({ type: 'Svg' }))?.props.source)
  expect(still).toContain('*{animation:none!important}')
  await ui.unmount()
})
