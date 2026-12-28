// The terminal's side of the picker. A terminal draws no backdrop, but it does take a new palette from escape codes
// (OSC 4, 10, 11 and 12), so there /kage-themes is a short list of the twelve palettes in palettes.ts: the arrows
// recolour the window as they move, Enter keeps the colours for the project, Escape puts back what stood.
// Nothing in the terminal's own settings is written: the codes for "reset" bring its profile back.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, RenderElement } from 'claude-code'

import { PALETTES } from './palettes'
import type { Palette } from './palettes'
import type { TerminalChoice } from '../types'

export const PANE = 'terminal-colours'
const OWN = 'own'
const ROW = 'palette-'

const colours = atom({ plugin: 'kage-themes', key: 'terminal' } as const, {}, { shape: 'terminal-1' })

/**
 * Finds the terminal Claude Code runs in, walking up from this shell to the first process that has one, and writes
 * what comes on stdin there. A child of Claude Code has no terminal of its own, so /dev/tty does not serve.
 */
const WRITE = `pid=$PPID
while [ "\${pid:-0}" -gt 1 ]; do
  tty=$(ps -o tty= -p "$pid" | tr -d ' ')
  case "$tty" in
    ''|'?'|'??'|-) pid=$(ps -o ppid= -p "$pid" | tr -d ' ') ;;
    *) exec cat > "/dev/$tty" ;;
  esac
done
echo 'no terminal found' >&2
exit 1`

const ESC = '\u001b]'
const END = '\u0007'
const RESET = ['104', '110', '111', '112'].map(code => `${ESC}${code}${END}`).join('')

function codesOf(palette: Palette | undefined): string {
  if (palette === undefined) return RESET

  return [
    ...palette.ansi.map((colour, index) => `4;${index};${colour}`),
    `10;${palette.foreground}`,
    `11;${palette.background}`,
    `12;${palette.cursor}`,
  ]
    .map(code => `${ESC}${code}${END}`)
    .join('')
}

export function paletteOf(id: string | undefined): Palette | undefined {
  return PALETTES.find(palette => palette.id === id)
}

// The arrows can outrun the writes: each waits for the one before, and one that is no longer the latest is skipped.
let latest = 0
let writing: Promise<void> = Promise.resolve()

/** Recolours the terminal, or with none gives it its own colours back. Throws where there is no terminal to write to. */
async function paint($: EngineInterface, palette: Palette | undefined): Promise<void> {
  latest += 1

  const turn = latest
  const mine = writing.then(async () => {
    if (turn !== latest) return

    const ran = await $.process.run(['/bin/sh', '-c', WRITE], { stdin: codesOf(palette), timeoutMs: 5000 })

    if (ran.exitCode !== 0) throw new Error(ran.stderr.trim() || 'the terminal could not be written to')
  })

  writing = mine.catch(() => undefined)

  return mine
}

/** Whether the session draws in a terminal and nowhere else. An engine without the call is taken as not one. */
export async function isTerminalOnly($: EngineInterface): Promise<boolean> {
  try {
    const surfaces = await $.session.surfaces()

    return surfaces.length > 0 && surfaces.every(surface => surface === 'terminal')
  } catch {
    return false
  }
}

/** Claude Code's own /theme, or nothing where it can't be told. */
async function appTheme($: EngineInterface): Promise<string | undefined> {
  try {
    const row = (await $.config.list()).find(one => one.key === 'theme')

    return typeof row?.value === 'string' ? row.value : undefined
  } catch {
    return undefined
  }
}

/** Claude Code picks its text colours by its own light or dark theme: said where that is the other one. */
async function mismatch($: EngineInterface, palette: Palette): Promise<string> {
  const theme = await appTheme($)
  const isOther = theme !== undefined && theme.startsWith(palette.variant === 'light' ? 'dark' : 'light')

  return isOther ? ` Claude Code is on its ${theme} theme: run /theme and pick ${palette.variant}-ansi to match.` : ''
}

/** A palette by its id, or by a scene's name alone: the half that matches Claude Code's own light or dark. */
export async function paletteNamed($: EngineInterface, key: string): Promise<Palette | undefined> {
  const exact = paletteOf(key)

  if (exact !== undefined) return exact

  const half = (await appTheme($))?.startsWith('light') === true ? 'light' : 'dark'

  return paletteOf(`${key}-${half}`) ?? PALETTES.find(palette => palette.id === `${key}-light` || palette.id === `${key}-dark`)
}

/** Applies a palette or none. `storeKey` is the project's; without it the choice is this session's alone. */
export async function applyColours(
  $: EngineInterface,
  palette: Palette | undefined,
  storeKey: string | undefined,
): Promise<string> {
  try {
    await paint($, palette)

    if (storeKey !== undefined) {
      await (palette === undefined ? $.store.delete(storeKey) : $.store.set(storeKey, palette.id))
    }

    await update($, colours, (): TerminalChoice => ({ applied: palette?.id }))
  } catch (error) {
    return `The terminal's colours could not be changed: ${error instanceof Error ? error.message : String(error)}`
  }

  const where = storeKey === undefined ? 'this session' : 'this project'

  return palette === undefined
    ? `Your terminal's own colours are back for ${where}.`
    : `${palette.title} colours applied to ${where}.${await mismatch($, palette)}`
}

/** At a start: the project's stored colours, where it has any. */
export async function startColours($: EngineInterface, storeKey: string): Promise<void> {
  const held = (await read($, colours)).applied
  const stored = await $.store.get(storeKey)
  const palette = paletteOf(held ?? (typeof stored === 'string' ? stored : undefined))

  if (palette === undefined) return

  await paint($, palette)
  await update($, colours, (): TerminalChoice => ({ applied: palette.id }))
}

/** Puts back what the session has applied: after a look, or `isOver`, the terminal's own as Claude Code leaves it. */
export async function restoreColours($: EngineInterface, isOver = false): Promise<void> {
  const applied = paletteOf((await read($, colours)).applied)

  if (isOver && applied === undefined) return

  await paint($, isOver ? undefined : applied)
}

export async function openPicker($: EngineInterface): Promise<void> {
  // A row each, the terminal's own, the two headings and the line of keys.
  await $.ui.open({ id: PANE, title: 'Kage themes', focus: true, closeOnEscape: true, rows: PALETTES.length + 4 })
}

/** The colours of the row the ring is on, shown for a look. */
export async function lookAt($: EngineInterface, element: string | undefined): Promise<void> {
  if (element === undefined || !element.startsWith(ROW)) return

  await paint($, paletteOf(element.slice(ROW.length)))
}

type PaneElements = Pick<ReturnType<EngineInterface['ui']['resolve']>, 'Box' | 'Text' | 'Button'>

/** One line a palette: its name on its own ground, then its six hues, so that it can be told before it is tried. */
export async function pickerPane(
  $: EngineInterface,
  { Box, Text, Button }: PaneElements,
  onPick: (palette: Palette | undefined) => Promise<unknown>,
): Promise<RenderElement> {
  const applied = (await read($, colours)).applied
  const width = Math.max(...PALETTES.map(palette => palette.title.length)) + 2
  const row = (palette: Palette) => (
    <Button
      key={`${ROW}${palette.id}`}
      plain
      {...(applied === palette.id && { autoFocus: true as const })}
      onPress={() => onPick(palette)}
    >
      {applied === palette.id ? '✓ ' : '  '}
      <Text backgroundColor={palette.background} color={palette.foreground}>
        {` ${palette.title}`.padEnd(width)}
      </Text>
      {palette.ansi.slice(1, 7).map(colour => (
        <Text backgroundColor={palette.background} color={colour}>
          {'██ '}
        </Text>
      ))}
    </Button>
  )

  return (
    <Box flexDirection="column">
      <Text dimColor>↑↓ try it on · Enter keep for this project · Esc cancel</Text>
      <Button
        key={`${ROW}${OWN}`}
        plain
        {...(applied === undefined && { autoFocus: true as const })}
        onPress={() => onPick(undefined)}
      >
        {applied === undefined ? '✓ ' : '  '} My terminal's own colours
      </Button>
      <Text bold>Dark</Text>
      {PALETTES.filter(palette => palette.variant === 'dark').map(row)}
      <Text bold>Light</Text>
      {PALETTES.filter(palette => palette.variant === 'light').map(row)}
    </Box>
  )
}
