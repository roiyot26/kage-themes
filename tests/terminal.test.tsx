import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

const FORGE_BG = '\u001b]11;#0b0807\u0007'
const RESET_BG = '\u001b]111\u0007'

/** A session in a terminal: what is written to it is recorded, and the panes asked for. */
function terminal(on: On, exitCode = 0) {
  const written: string[] = []
  const opened: string[] = []

  mock.store(on)
  mock.env(on, {})
  on('session.surfaces', () => ({ value: ['terminal'] }))
  on('session.root', () => ({ value: '/work/project' }))
  on('session.cwd', () => ({ value: '/work/project' }))
  on('session.repo', () => ({ value: null }))
  on('session.id', () => ({ value: 'session-1' }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.end', (_, e) => ({ sessionId: e.sessionId }))
  on('command.register', () => ({ value: { command: 'kage-themes' } }))
  on('fs.stat', () => ({ value: { kind: 'dir', size: 0, mtimeMs: 0, isLink: false, realPath: '/work/project' } }))
  on('config.list', () => ({ value: [] }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.open', (_, e) => {
    opened.push(e.id)
    return { value: { isPlaced: true } }
  })
  on('ui.close', () => ({ value: undefined }))
  on('process.run', (_, e) => {
    written.push(String(e.init?.stdin ?? (e as { stdin?: string }).stdin))
    return {
      value: { exitCode, stdout: '', stderr: exitCode === 0 ? '' : 'no terminal found', isStdoutTruncated: false, isStderrTruncated: false },
    }
  })

  return { written, opened }
}

const run = ($: Engine, args: string) =>
  $.command.run({
    command: 'kage-themes',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })

const PANE = {
  plugin: 'kage-themes',
  surface: 'terminal',
  component: 'Pane',
  requestId: 'terminal-colours',
  props: {
    title: 'Kage themes',
    isFocused: true,
    bodyColumns: 80,
    placement: 'inline',
    scroll: { offset: 0, bodyRows: 16 },
    view: {},
  },
} as const

test('in a terminal the command opens the short list, not the desktop card', async ($, on) => {
  const { opened } = terminal(on)

  await run($, '')
  expect(opened).toEqual(['terminal-colours'])

  const ui = await $.ui.mount(PANE)
  const keys = (await ui.findAll({ type: 'Button' })).map(button => String(button.props.key))

  expect(keys).toHaveLength(13)
  expect(keys[0]).toBe('palette-own')
  expect(keys).toContain('palette-forge')
  expect(keys).not.toContain('palette-ascent')
  await ui.unmount()
})

test('a name recolours the terminal, and a later start of the project does it again', async ($, on) => {
  const { written } = terminal(on)

  expect(String((await run($, 'forge'))?.text)).toContain('Forge colours applied to this project.')
  expect(written.at(-1)).toContain(FORGE_BG)

  await $.session.start({ cwd: '/work/project', surface: 'terminal', isInteractive: true })
  expect(written).toHaveLength(2)
  expect(written.at(-1)).toContain(FORGE_BG)

  await run($, 'off')
  expect(written.at(-1)).toContain(RESET_BG)
})

test('a scene with two palettes takes the dark one by default', async ($, on) => {
  terminal(on)

  expect(String((await run($, 'kage-sumi'))?.text)).toContain('Kage Sumi Dark colours applied')
})

test('a scene with no palette says so and changes nothing', async ($, on) => {
  const { written } = terminal(on)

  expect(String((await run($, 'ascent'))?.text)).toContain('Ascent has no terminal colours')
  expect(written).toHaveLength(0)
})

test('a terminal that cannot be written to is said, and nothing is kept', async ($, on) => {
  const { written } = terminal(on, 1)

  expect(String((await run($, 'forge'))?.text)).toContain('could not be changed: no terminal found')
  await $.session.start({ cwd: '/work/project', surface: 'terminal', isInteractive: true })
  expect(written).toHaveLength(1)
})
