// The kage-themes picker. Ported from Anthropic's theme-examples 0.6.0 (Apache-2.0, see NOTICE): its card, list,
// per-project and per-session choice and the backdrop-setting fallbacks across engine versions are kept; its
// fireworks, sounds and scenes are not. A theme row may also carry a palette (`colors`), sent in the same set.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeColors, Timer } from 'claude-code'

import { overShader } from './interactive'
import { keyToWrite, keysToClear, keysToRead, projectKeyFor } from './project-key'
import type { KeptKey, KeyEngine } from './project-key'
import { PALETTES } from './palettes'
import {
  PANE,
  applyColours,
  isTerminalOnly,
  lookAt,
  openPicker,
  paletteNamed,
  pickerPane,
  restoreColours,
  startColours,
} from './terminal'
import { THEMES, sceneFault, sceneOf, stillOf } from './themes'
import type { Theme } from './themes'
import type { ThemeChoice } from '../types'

const PLUGIN = 'kage-themes'
const CARD = 'theme-card'
// Not `theme`: that is the engine's own command (the terminal's color theme).
const COMMAND = 'kage-themes'
const PREVIEW_MS = 20_000
const SESSION_PREFIX = 'session:'
// How many sessions' own choices the store keeps: past it, the one written longest ago goes.
const SESSIONS_KEPT = 200
// Said where a theme is set and the engine answers that nothing draws it. That answer is what the attached windows said of themselves at the moment of
// the set: one that attaches later still draws the theme, and one that draws themes under another name than this engine asks after draws it all the
// same. An engine with none of the three calls is answered the same way (setBackdrop's last line), and there nothing draws it. So the words hold
// whether or not the theme shows, and never say why.
const UNSHOWN = 'If no theme shows, this window may not draw themes yet'
const KEPT_UNSHOWN = `${UNSHOWN}. Your choice is saved.`
// The module's own variables start over on a reload.
let previewEnding: Timer | undefined
// The loader's scan reads this reference: both names are written as string literals.
const choice = atom({ plugin: 'kage-themes', key: 'choice' } as const, {}, {
  shape: 'choice-1',
})

/** What a set comes to on any engine, as far as this mod reads it: drawn or not. */
type BackdropAnswer = { isDrawn: boolean }
type BackdropChoice = { id: string; glass: Theme['glass']; colors?: ThemeColors }
/**
 * The engines this mod meets, for the type checker alone: the theme noun or the older call may be absent.
 * A CALL ON A MEMBER THAT MAY BE ABSENT IS WRITTEN PLAINLY, as $.noun.method(...), under a line of "@ts-expect-error". A "!" or a
 * "?." on the call would satisfy the type checker too, but a plain call is one that a tool reading a mod's source as written, without
 * compiling it, such as the plugin directory's validator, can follow. That line covers the call's own line and no other, so what the
 * call is given stands on lines of its own or in a const above it, where the type checker still reads it.
 */
type AnyEngine = {
  theme?: { set(args: unknown): Promise<BackdropAnswer>; clear(): Promise<unknown> }
  // `toast` is named only so that this type shares a member with every engine's ui noun: the checker refuses one that shares none.
  ui: {
    toast: EngineInterface['ui']['toast']
    log: EngineInterface['ui']['log']
    backdrop?(args: BackdropChoice | undefined): Promise<BackdropAnswer>
  }
}
// The way of setting a backdrop this engine took, learnt at the first set that can tell; a reload learns it again.
let taken: 'beside' | 'nested' | 'older' | 'none' | undefined
// True once an engine has refused a set as holding an attribute "colors" that it does not know: no palette is then
// sent; a reload learns it again.
let engineLacksColors = false

/**
 * A try may be followed by the next one only where the engine lacks the call (reaching for it throws a TypeError) or
 * refuses the shape as one it does not know: in its own words for that, or by naming the member that this try alone
 * bears, should those words ever move. Any other fault is the caller's to see.
 * NO CALL IS ASKED AFTER AHEAD OF ITS TRY: the engine loads a module only where each call on its handle is called on the
 * spot; one that is read, bound or passed keeps the whole module from loading. So each is made, and its fault judged.
 */
function isNotThisEnginesWay(error: unknown, member?: string): boolean {
  return (
    error instanceof TypeError ||
    (error instanceof Error &&
      (error.message.includes('does not know the attribute') || (member !== undefined && error.message.includes(member))))
  )
}

/** Whether a refused set shows that the engine is from before palettes: it says it does not know the attribute "colors". */
function isEngineWithoutColors(error: unknown): boolean {
  return (
    error instanceof Error && error.message.includes('does not know the attribute') && error.message.includes('colors')
  )
}

/**
 * The arguments of a set in the newest shape: the backdrop, and the theme's palette beside it at the top level where
 * `withColors` asks for it. No `overrideColorScheme` ever: every scene draws its own light and dark, and a palette
 * gives both halves, so the person's own mode stands.
 */
function newestShape(backdrop: BackdropChoice, withColors: boolean): Record<string, unknown> {
  return {
    backdrop: { scene: backdrop.id, id: backdrop.id, glass: backdrop.glass },
    ...(withColors && backdrop.colors !== undefined && { colors: backdrop.colors }),
  }
}

/**
 * Sets a backdrop by whichever call this engine has: the theme noun in the newest shape, the theme noun with the
 * scene's name under `id` alone, or the older call on the ui noun. The calls are written out plainly, each in its own
 * try: a call the engine lacks throws as it is reached for, and a shape it does not take it refuses.
 * THE SCENE's NAME GOES UNDER TWO NAMES AT ONCE in the newest shape: the newest engines read `scene`, the ones before
 * them `id`. Each engine's own theme noun lets the members it knows cross and drops any other, so one shape serves both;
 * a backdrop with the one name alone is refused by the engines that read the other, in words that name no unknown attribute.
 * A THEME WITH A PALETTE IS TRIED WITH IT FIRST, in the newest shape, then in the newest shape without it, before the
 * older ways: an engine from before palettes refuses `colors` by name, and the older ways carry no palette, while a
 * newer engine refuses their `id`-only shapes in words that name no attribute, so walking on from the refusal of
 * `colors` would end in a throw. Only a set that carried the palette and was taken teaches the engine's way: a shape
 * without one is the next way's too, and tells nothing of the engine.
 * Answers nothing where no way was taken.
 */
async function setByAWay($: AnyEngine, backdrop: BackdropChoice): Promise<BackdropAnswer | undefined> {
  if (taken === undefined || taken === 'beside') {
    if (backdrop.colors !== undefined && !engineLacksColors) {
      try {
        const shape = newestShape(backdrop, true)
        // @ts-expect-error An engine may lack this call: see AnyEngine.
        const set = await $.theme.set(shape)

        taken = 'beside'

        return set
      } catch (error) {
        if (!isNotThisEnginesWay(error, 'colors')) throw error
        if (isEngineWithoutColors(error)) engineLacksColors = true
      }
    }

    try {
      const shape = newestShape(backdrop, false)
      // @ts-expect-error An engine may lack this call: see AnyEngine.
      const set = await $.theme.set(shape)

      return set
    } catch (error) {
      if (!isNotThisEnginesWay(error)) throw error
    }
  }

  if (taken === undefined || taken === 'nested') {
    try {
      // @ts-expect-error An engine may lack this call: see AnyEngine.
      const set = await $.theme.set({
        backdrop: {
          id: backdrop.id,
          glass: backdrop.glass,
        },
      })
      taken = 'nested'

      return set
    } catch (error) {
      if (!isNotThisEnginesWay(error)) throw error
    }
  }

  if (taken === undefined || taken === 'older') {
    try {
      // The older call is given the id and the glass alone.
      const older: BackdropChoice = { id: backdrop.id, glass: backdrop.glass }
      // @ts-expect-error An engine may lack this call: see AnyEngine.
      const set = await $.ui.backdrop(older)
      taken = 'older'

      return set
    } catch (error) {
      if (!isNotThisEnginesWay(error)) throw error
    }
  }

  return undefined
}

/**
 * A way once learnt is the only one tried. Where the engine does not take it after all the ways are walked anew; an
 * engine with none of them draws nothing, and the answer says so.
 */
async function setBackdrop($: AnyEngine, backdrop: BackdropChoice): Promise<BackdropAnswer> {
  if (taken === 'none') {
    return { isDrawn: false }
  }

  const learnt = taken
  const set = await setByAWay($, backdrop)

  if (set !== undefined) {
    return set
  }

  if (learnt !== undefined) {
    taken = undefined

    const again = await setByAWay($, backdrop)

    if (again !== undefined) {
      return again
    }
  }

  taken = 'none'

  return { isDrawn: false }
}

/** Clears the backdrop by whichever call this engine has; an engine with neither is left alone. */
async function clearBackdrop($: AnyEngine): Promise<void> {
  try {
    // @ts-expect-error An engine may lack this call: see AnyEngine.
    await $.theme.clear()

    return
  } catch (error) {
    if (!isNotThisEnginesWay(error)) throw error
  }

  try {
    // @ts-expect-error An engine may lack this call: see AnyEngine.
    await $.ui.backdrop(undefined)
  } catch (error) {
    if (!isNotThisEnginesWay(error)) throw error
  }
}

/**
 * The scene's name as the engine hands it to the Backdrop hook: under `scene` on the newest engines, under `id` on the
 * ones before them. Read under either, the newer first: a hook that knew the one name alone would find no theme on the
 * other engines and pass the ask on, and nothing would say so.
 */
function sceneNameOf(props: { scene?: unknown; id?: unknown }): string | undefined {
  if (typeof props.scene === 'string') {
    return props.scene
  }

  return typeof props.id === 'string' ? props.id : undefined
}

function themeOf(id: string | undefined): Theme | undefined {
  return THEMES.find(theme => theme.id === id)
}

/** A name as typed, a title as shown and an id all come to one key: lower case, each run of anything else a hyphen. */
function keyOf(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** The theme a person named: by its id or its title, in any case, with spaces or hyphens between the words. */
function themeNamed(text: string): Theme | undefined {
  const key = keyOf(text)

  return THEMES.find(theme => theme.id === key || keyOf(theme.title) === key)
}

/** How many single-letter edits turn one word into the other. */
function editsBetween(from: string, to: string): number {
  let row = Array.from({ length: to.length + 1 }, (_, column) => column)

  for (let line = 1; line <= from.length; line += 1) {
    const next = [line]

    for (let column = 1; column <= to.length; column += 1) {
      const swap = (row[column - 1] ?? 0) + (from[line - 1] === to[column - 1] ? 0 : 1)

      next.push(Math.min(swap, (row[column] ?? 0) + 1, (next[column - 1] ?? 0) + 1))
    }

    row = next
  }

  return row[to.length] ?? 0
}

/**
 * The theme whose name is nearest a mistyped one. A few edits away speaks first (one id can be the start of another);
 * else the longest id the typed name starts with (a name with a wrong word behind
 * it); else the first id that starts with what was typed; else none.
 */
function nearestTheme(text: string): Theme | undefined {
  const key = keyOf(text)

  if (key === '') return undefined

  const byEdits = THEMES.map(theme => ({ theme, edits: editsBetween(key, theme.id) })).sort(
    (one, other) => one.edits - other.edits,
  )
  const nearest = byEdits[0]

  if (nearest !== undefined && nearest.edits <= Math.max(2, Math.floor(key.length / 3))) {
    return nearest.theme
  }

  const startsIt = THEMES.filter(theme => key.startsWith(theme.id)).sort(
    (one, other) => other.id.length - one.id.length,
  )

  return startsIt[0] ?? THEMES.find(theme => theme.id.startsWith(key))
}

/** Every theme, a row each: the name to type, its title and what it is. */
function themeList(): string {
  return [
    `Kage themes (${THEMES.length}):`,
    ...THEMES.map(theme => `  ${theme.id}: ${theme.title}. ${theme.blurb}`),
    `Apply one with /${COMMAND} <name>, add "session" for this session only, /${COMMAND} off clears it.`,
  ].join('\n')
}

/** What a set of a theme's backdrop carries: its id, its glass and, where it has one, its palette. */
function backdropOf(theme: Theme): BackdropChoice {
  return { id: theme.id, glass: theme.glass, ...(theme.colors !== undefined && { colors: theme.colors }) }
}

/**
 * Shows a theme behind the chat, or with none clears the session's theme, and answers what a set came to.
 * A set names the whole theme: a theme with no palette leaves none behind, so the app's own colors come back when
 * another theme follows Kage Sumi.
 * A clear takes away whatever theme stands, whichever mod set it, so `show` is given none only on a person's ask
 * (off, a preview's end) or to take a theme of this mod's own away, never over a window it left bare.
 */
async function show($: EngineInterface, id: string | undefined): Promise<BackdropAnswer | undefined> {
  const theme = themeOf(id)

  if (theme === undefined) {
    await clearBackdrop($)

    return undefined
  }

  return setBackdrop($, backdropOf(theme))
}

const PROJECT_PREFIX = 'project:'

// The key made for a root is kept beside that root and made again only when the root has moved. A reload starts it over.
let keptProjectKey: KeptKey | null = null
// The end last told to the log: told again only when it changes, so a turn's start adds no line.
let toldKeyStep: string | undefined

/**
 * Says which end of the seven steps gave the project's key, or that the making failed: no path and no key.
 * TO THE DEBUG LOG ALONE: with no option the engine's log call appends a line to the person's transcript.
 * The engine leads every such line with the plugin's name: the text does not say it again.
 */
async function tellKeyStep($: EngineInterface, step: string): Promise<void> {
  if (step === toldKeyStep) {
    return
  }

  toldKeyStep = step

  try {
    await $.ui.log(`the project's key came by ${step}`, { to: 'debug' })
  } catch {
    // An engine without that call, or one that refuses it: nothing more to tell.
  }
}

/** The engine's four calls as the key's maker asks them: the repository's root alone, and the stat's `dir` as its `directory`. */
function keyEngineOf($: EngineInterface): KeyEngine {
  return {
    root: () => $.session.root(),
    cwd: () => $.session.cwd(),
    repo: async () => (await $.session.repo())?.root ?? null,
    stat: async path => {
      const { kind, realPath } = await $.fs.stat(path, { resolve: true })
      const told = kind === 'dir' ? 'directory' : kind

      return realPath === undefined ? { kind: told } : { kind: told, realPath }
    },
  }
}

/** The keys a project's choice is read under, in order; the one it is written under; the ones a clear takes away. */
type ProjectKeys = { toRead: string[]; write: string; clear: string[] }

/**
 * One choice per project: a session in a linked git worktree shares the key of the matching folder in the main tree.
 * A fault nobody foresaw in the making ends where each foreseen one does: in the key every earlier version used.
 */
async function projectKeys($: EngineInterface): Promise<ProjectKeys> {
  try {
    const found = await projectKeyFor(keyEngineOf($), PROJECT_PREFIX, keptProjectKey)

    keptProjectKey = found.kept
    await tellKeyStep($, found.answer.step)

    return { toRead: keysToRead(found.answer), write: keyToWrite(found.answer), clear: keysToClear(found.answer) }
  } catch {
    const today = `${PROJECT_PREFIX}${await $.session.root()}`

    await tellKeyStep($, 'fault')

    return { toRead: [today], write: today, clear: [today] }
  }
}

/** What the store keeps for one session: its own theme's id, or null where it chose none. */
type SessionChoice = { theme: string | null }

/** An id an engine may not offer: a fault counts as no answer. */
async function orNothing(ask: () => Promise<string | undefined>): Promise<string | undefined> {
  try {
    return await ask()
  } catch {
    return undefined
  }
}

/**
 * The key a session's own choice is stored under: one per row a person sees in the desktop app, else one per
 * Claude Code session. An empty id counts as none. With neither id there is no key, and the choice lasts as long
 * as this process does.
 */
async function sessionKey($: EngineInterface): Promise<string | undefined> {
  const id =
    // The desktop app's own name for its row, unpromised: it outlives /clear and an archive. Unset (the terminal, another app), the next line serves.
    (await orNothing(() => $.env.get('CLAUDE_CODE_HOST_SESSION_ID'))) ||
    (await orNothing(() => $.session.id()))

  return id === undefined || id === '' ? undefined : `${SESSION_PREFIX}${id}`
}

/** The choice stored under a session's key, or nothing: none was made, or its theme is no longer in the table. */
async function sessionChoice($: EngineInterface, key: string): Promise<SessionChoice | undefined> {
  const stored = await $.store.get(key)

  if (typeof stored !== 'object' || stored === null || !('theme' in stored)) {
    return undefined
  }

  const theme = stored.theme

  return theme === null || (typeof theme === 'string' && themeOf(theme) !== undefined) ? { theme } : undefined
}

/**
 * Stores a session's own choice. The key is taken out first, so that the store's order is the order of the last
 * writes and the cap drops the session that chose longest ago. Those are two writes: where the second fails, what
 * stood is put back as far as the store lets it, so that a choice that was not applied does not cost the earlier one.
 * The cap is housekeeping: its fault costs the choice nothing.
 */
async function keepForSession($: EngineInterface, key: string, id: string | undefined): Promise<void> {
  const kept: SessionChoice = { theme: id ?? null }
  const stood = await $.store.get(key)

  await $.store.delete(key)

  try {
    await $.store.set(key, kept)
  } catch (error) {
    if (stood !== undefined) {
      try {
        await $.store.set(key, stood)
      } catch {
        // The first fault is the one to tell.
      }
    }

    throw error
  }

  try {
    const keys = (await $.store.keys()).filter(name => name.startsWith(SESSION_PREFIX))

    for (const oldest of keys.slice(0, Math.max(0, keys.length - SESSIONS_KEPT))) {
      await $.store.delete(oldest)
    }
  } catch {
    // The next choice tries again.
  }
}

/**
 * THE ONE WAY this mod changes which theme stands behind the chat: nothing else calls `show`.
 * It asks the engine for a theme (or none) and only then keeps the choice: `keep` writes the store or the state.
 * A set the engine refuses throws here with nothing written and what stood still shown. Where `keep` fails, the
 * window is put back to what stood, so that what a person sees and what they are told agree, and that first
 * fault is thrown on, whatever the put-back comes to. Each caller words its own plain sentence from the fault.
 * It answers what the set came to: a set the engine takes may be drawn by no surface, and the choice is kept all the
 * same (the engine hands what stands to a client that joins the session later and draws backdrops). A caller with a
 * person to tell says so; one that runs unasked stays quiet.
 */
async function showThenKeep(
  $: EngineInterface,
  id: string | undefined,
  keep?: () => Promise<unknown>,
): Promise<BackdropAnswer | undefined> {
  const stood = await read($, choice)
  const set = await show($, id)

  try {
    await keep?.()
  } catch (error) {
    try {
      await show($, stood.preview ?? stood.applied)
    } catch {
      // The first fault is the one to tell.
    }

    throw error
  }

  return set
}

/**
 * Applies a theme (or none) to this session, and with `forProject` to every later session of the project.
 * A choice for this session alone is stored under the session's key; one for the project takes that key away.
 */
async function apply(
  $: EngineInterface,
  id: string | undefined,
  forProject: boolean,
): Promise<BackdropAnswer | undefined> {
  return showThenKeep($, id, async () => {
    const own = await sessionKey($)

    // The session's key first: where that fails, nothing is written for the project, and "could not be applied" is true.
    if (own !== undefined) {
      await (forProject ? $.store.delete(own) : keepForSession($, own, id))
    }

    if (forProject) {
      const keys = await projectKeys($)

      if (id === undefined) {
        for (const key of keys.clear) {
          await $.store.delete(key)
        }
      } else {
        await $.store.set(keys.write, id)
      }
    }

    await update($, choice, (was): ThemeChoice => ({
      cardInBand: was.cardInBand,
      cardAway: was.cardAway,
      applied: id,
      scope: forProject ? 'project' : 'session',
    }))
  })
}

/** A fault's own words. */
function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Runs a step that must never cost a person their start or their prompt: its fault is told in one dim line of the
 * transcript, which is not sent to the model: the one sign a person gets. No toast: one at every turn would nag.
 */
async function quietly($: EngineInterface, step: () => Promise<void>): Promise<void> {
  try {
    await step()
  } catch (error) {
    try {
      await $.ui.log(`a step nobody waits on failed, and the window stays as it is (${reasonOf(error)})`)
    } catch {
      // An engine without that call, or one that refuses it: nothing more to tell.
    }
  }
}

/**
 * What is said where a theme is set that no surface draws. Only a project's choice is said to be saved: it is always
 * stored. A session's own is stored under the id of the moment, and with no id not at all. No place is promised.
 */
function unshownNote(isSaved: boolean): string {
  return isSaved ? KEPT_UNSHOWN : `${UNSHOWN}.`
}

/** What became of a pick: a fault's one plain sentence; or none, and whether a theme was set that no surface draws. */
type Picked = { fault: string } | { fault: undefined; isUnshown: boolean }

/**
 * Applies what a person picked, a theme or none, or says in one plain sentence why it could not: a scene that does
 * not build, a set the engine refuses, a store that fails, in the fault's own words. A person must read why, not the
 * engine's hint for authors. Nothing is kept then and the theme that stood stays.
 * A clear promises nothing to see, so it is never unshown.
 */
async function applyOrSay(
  $: EngineInterface,
  theme: Theme | undefined,
  forProject: boolean,
): Promise<Picked> {
  const fault = theme === undefined ? undefined : sceneFault(theme)

  if (theme !== undefined && fault !== undefined) {
    return { fault: `${theme.title} could not be drawn: ${fault}` }
  }

  try {
    const set = await apply($, theme?.id, forProject)

    return { fault: undefined, isUnshown: set?.isDrawn === false }
  } catch (error) {
    return {
      fault:
        theme === undefined
          ? `The theme could not be cleared: ${reasonOf(error)}`
          : `${theme.title} could not be applied: ${reasonOf(error)}`,
    }
  }
}

/** The project's stored choice: a theme's id, or none. The first key that holds one wins. */
async function projectChoice($: EngineInterface): Promise<string | undefined> {
  for (const key of (await projectKeys($)).toRead) {
    const stored = await $.store.get(key)

    if (typeof stored === 'string' && themeOf(stored) !== undefined) {
      return stored
    }
  }

  return undefined
}

/**
 * Brings a session to the choice it is due: at a start, and at each turn's start, so that a session open while
 * another one changed the project takes the change at its next turn.
 * A session with a choice of its own in this process is left alone. A choice kept before the scope was is the
 * session's own where it differs from the project's (it can only have come from this session), else the project's.
 * A session whose own choice an earlier process stored takes that up again. Any other follows its project.
 * ONE RULE FOR THE TWO IDS: the key of the moment is the only one read or written. Where this process holds the
 * session's own choice and the store holds nothing under that key (the app's id came late), the choice is written
 * there: the same process, so nothing is guessed. No choice is ever looked for under another key.
 */
async function followChoice($: EngineInterface): Promise<void> {
  const now = await read($, choice)
  const project = await projectChoice($)
  const isOwn = now.scope === 'session' || (now.scope === undefined && now.applied !== undefined && now.applied !== project)

  if (now.preview !== undefined) {
    return
  }

  const key = await sessionKey($)
  const kept = key === undefined ? undefined : await sessionChoice($, key)

  if (isOwn) {
    if (key !== undefined && kept === undefined) {
      await keepForSession($, key, now.applied)
    }

    return
  }

  if (kept !== undefined) {
    const own = kept.theme ?? undefined
    const take = (): Promise<unknown> =>
      update($, choice, (was): ThemeChoice => ({ ...was, applied: own, scope: 'session' }))

    // None chosen and none shown: the engine is asked nothing, or a clear would take another mod's theme away.
    await (own === undefined && now.applied === undefined ? take() : showThenKeep($, own, take))

    return
  }

  if (now.applied === project) {
    return
  }

  // Asked first: a theme the engine refuses is not taken as applied, and the next turn tries it again.
  await showThenKeep($, project, () =>
    update($, choice, (was): ThemeChoice => ({ ...was, applied: project, scope: 'project' })),
  )
}

/**
 * Ends a look at a theme unless it was applied meanwhile: back to what the session shows.
 * An end runs from a timer, with nobody to tell: it runs `quietly`. One that comes after the mod is unloaded or the
 * session is over is refused by the engine, and so is its note: nothing is left for the mod to do.
 */
async function endPreview($: EngineInterface, id: string): Promise<void> {
  previewEnding = undefined

  const later = await read($, choice)

  if (later.preview === id) {
    await showThenKeep($, later.applied, () => update($, choice, was => ({ ...was, preview: undefined })))
  }
}


type CardElements = Pick<
  ReturnType<EngineInterface['ui']['resolve']>,
  'Box' | 'Text' | 'Button'
>;

/** Puts the card away, placed or above the prompt, until the command shows it again. */
async function putCardAway($: EngineInterface): Promise<void> {
  await update($, choice, was => ({ ...was, cardInBand: false, cardAway: true }))
}

/**
 * A pick on the card: the theme (or none) applied, and the card put away, as a menu closes on a choice.
 * A pick that could not be kept is said, and the card stays for another. One that is kept and that no surface draws is said too.
 */
async function pick($: EngineInterface, theme: Theme | undefined, forProject: boolean): Promise<void> {
  const picked = await applyOrSay($, theme, forProject)

  if (picked.fault !== undefined) {
    void $.ui.toast(picked.fault)

    return
  }

  if (picked.isUnshown) {
    void $.ui.toast(unshownNote(forProject))
  }

  await putCardAway($)
}

/**
 * The card. Close and No theme stand at its head, so that it can be put away without scrolling past every row.
 * The themes stand in one list: every scene draws its own light and dark, so none is made for one kind of window.
 * Each theme is its title, its blurb beneath, and its three buttons kept together. The desktop draws a button's
 * `label` and never its children, and a row there does not wrap; other surfaces draw the children. So both are one
 * short word that carries the state, and the theme's title on the row above says whose the three are: every theme's
 * buttons share each word, and the keys alone tell them apart.
 * Applied is said only of the project's choice; a session's own choice is marked on This session.
 */
function card($: EngineInterface, { Box, Text, Button }: CardElements, now: ThemeChoice) {
  // Spacing flows from each parent's gap: more between two themes than anywhere inside one, so that a row of
  // buttons reads as its own theme's. A title and its buttons share a row, which wraps where the card is narrow.
  return (
    <Box flexDirection="column" borderStyle="round" paddingX={1} gap="md">
      <Box flexDirection="row" gap={1}>
        <Text bold>Kage themes</Text>
        <Button key="off" label="No theme" onPress={() => pick($, undefined, true)}>
          No theme
        </Button>
        {/* Where a surface carries it, the keyboard's ring starts here: Enter on Close changes nothing but the card. */}
        <Button
          key="close"
          label="Close"
          role="dismiss"
          autoFocus
          onPress={() => putCardAway($)}
        >
          Close
        </Button>
      </Box>
      {THEMES.map(theme => {
        const applyWord = now.applied === theme.id && now.scope !== 'session' ? 'Applied' : 'Apply'
        const sessionWord = now.applied === theme.id && now.scope === 'session' ? '✓ This session' : 'This session'
        const previewWord = now.preview === theme.id ? 'Previewing' : 'Preview'

        return (
          <Box key={`theme-${theme.id}`} flexDirection="column" gap="xs">
            <Box flexDirection="row" flexWrap="wrap" justifyContent="space-between" columnGap="md" rowGap="xs">
              <Text bold={now.applied === theme.id}>
                {now.applied === theme.id ? '✓ ' : ''}
                {theme.title}
              </Text>
              <Box flexDirection="row" gap={1}>
                <Button key={`apply-${theme.id}`} label={applyWord} onPress={() => pick($, theme, true)}>
                  {applyWord}
                </Button>
                <Button
                  key={`session-${theme.id}`}
                  label={sessionWord}
                  onPress={() => pick($, theme, false)}
                >
                  {sessionWord}
                </Button>
                <Button
                  key={`preview-${theme.id}`}
                  label={previewWord}
                  onPress={async () => {
                    let set: BackdropAnswer | undefined

                    try {
                      set = await showThenKeep($, theme.id, () => update($, choice, was => ({ ...was, preview: theme.id })))
                    } catch (error) {
                      // A look that did not begin leaves an earlier one its own end.
                      void $.ui.toast(`${theme.title} could not be shown: ${reasonOf(error)}`)

                      return
                    }

                    // This look's seconds start now: an earlier timer is stopped, or it would end this look early.
                    previewEnding?.cancel()
                    previewEnding = $.clock.after(PREVIEW_MS, () => void quietly($, () => endPreview($, theme.id)))

                    // A look stores nothing: the short form. Behind the timer's start: nothing stands between the state's write and its clock.
                    if (set?.isDrawn === false) {
                      void $.ui.toast(unshownNote(false))
                    }
                  }}
                >
                  {previewWord}
                </Button>
              </Box>
            </Box>
            <Text dimColor>{theme.blurb}</Text>
          </Box>
        )
      })}
    </Box>
  )
}

/** The project's key for its terminal colours: apart from its desktop theme, so that neither choice changes the other. */
async function coloursKey($: EngineInterface): Promise<string> {
  return `terminal:${(await projectKeys($)).write}`
}

/** The command in a terminal, where the names are the palettes' and not the scenes'. */
async function runInTerminal($: EngineInterface, name: string, forProject: boolean): Promise<string | undefined> {
  const key = keyOf(name)
  const storeKey = forProject ? await coloursKey($) : undefined

  if (name === '') {
    await openPicker($)

    return undefined
  }

  if (key === 'list') {
    return [
      `Terminal colours (${PALETTES.length}):`,
      ...PALETTES.map(palette => `  ${palette.id} (${palette.variant})`),
      `The ${THEMES.length} animated scenes draw in the Claude desktop app only.`,
    ].join('\n')
  }

  if (key === 'off') {
    return applyColours($, undefined, storeKey)
  }

  const palette = await paletteNamed($, key)

  if (palette !== undefined) {
    return applyColours($, palette, storeKey)
  }

  const scene = themeNamed(name)

  return scene === undefined
    ? `No terminal colours named "${name}". /${COMMAND} opens the list.`
    : `${scene.title} has no terminal colours: it draws in the Claude desktop app only. /${COMMAND} opens the list of those that do.`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // A refused name must not cost the session its backdrop: go on without the command.
    try {
      await $.command.register({
        name: COMMAND,
        description: 'Pick a theme. Add a name to apply it, "list" to see all, "off" to clear.',
      })
    } catch (error) {
      void $.ui.toast(`kage-themes: /${COMMAND} is not available (${String(error)})`)
    }

    // A preview left in the state has no clock in this load (the module's own variables start over): its end
    // never ran. Drop it, or this session would never follow its project again.
    if ((await read($, choice)).preview !== undefined) {
      await update($, choice, was => ({ ...was, preview: undefined }))
    }

    // A session's own choice outlives a reload and a new process; any other follows the project's.
    // Two steps, each quiet by itself: a choice that cannot be followed must not cost the window what the state holds.
    await quietly($, () => followChoice($))
    await quietly($, async () => {
      const shown = (await read($, choice)).applied

      if (themeOf(shown) !== undefined) {
        await showThenKeep($, shown)
      }
    })

    if (e.surface === 'terminal') {
      await quietly($, async () => startColours($, await coloursKey($)))
    }

    return next(e)
  })

  // A turn's start: an open session takes a change another session made to the project. It always passes on:
  // a fault of its own must never cost the person their prompt.
  on('prompt.submit', async ($, e, next) => {
    await quietly($, () => followChoice($))

    return next(e)
  })

  on('command.run', { command: COMMAND }, async ($, e) => {
    const words = e.args.trim().split(/\s+/).filter(word => word !== '')
    const last = words.at(-1)?.toLowerCase()
    // A scope word is the last of two or more words, and only these two: any other word is part of the name.
    const isScoped = words.length > 1 && (last === 'session' || last === 'project')
    const forProject = !(isScoped && last === 'session')
    const name = (isScoped ? words.slice(0, -1) : words).join(' ')
    const key = keyOf(name)

    if (await isTerminalOnly($)) {
      const text = await runInTerminal($, name, forProject)

      return text === undefined ? {} : { text }
    }

    if (name === '') {
      // A surface that draws no placed rows yet gets the card above the prompt.
      const placed = await $.ui.place({ id: CARD })

      await update($, choice, was => ({ ...was, cardInBand: !placed.isPlaced, cardAway: false }))

      return { text: 'Pick a theme on the card.' }
    }

    if (key === 'list') {
      return { text: themeList() }
    }

    if (key === 'off') {
      const cleared = await applyOrSay($, undefined, forProject)

      if (cleared.fault !== undefined) {
        return { text: cleared.fault }
      }

      return {
        text: forProject
          ? 'Theme cleared for this project. Other open sessions of it clear at their next turn.'
          : 'Theme cleared for this session only. The project keeps its theme for other sessions.',
      }
    }

    const theme = themeNamed(name)

    if (theme === undefined) {
      // One line: the reason stays in view. Nothing is applied and nothing is stored.
      const nearest = nearestTheme(name)

      return {
        text:
          `No theme named "${name}". ` +
          (nearest === undefined ? '' : `The nearest is ${nearest.id}. `) +
          `/${COMMAND} list names all ${THEMES.length}; "session" as the last word is this session only.`,
      }
    }

    const picked = await applyOrSay($, theme, forProject)

    if (picked.fault !== undefined) {
      return { text: picked.fault }
    }

    const said = forProject
      ? `${theme.title} applied to this project. Other open sessions of it take it at their next turn.`
      : `${theme.title} applied to this session only.`

    return { text: picked.isUnshown ? `${said} ${unshownNote(forProject)}` : said }
  })

  // The terminal's list: the ring's move is a look, a press keeps it, and any close puts back what is kept.
  on('ui.render', { component: 'Pane', requestId: 'terminal-colours' }, ($, e) =>
    pickerPane($, $.ui.resolve(e), async palette => {
      void $.ui.toast(await applyColours($, palette, await coloursKey($)))
      await $.ui.close({ id: PANE })
    }),
  )

  on('ui.focus', { requestId: 'terminal-colours' }, async ($, e, next) => {
    const moved = await next(e)

    void quietly($, () => lookAt($, e.element))

    return moved
  })

  on('ui.close', { id: 'terminal-colours' }, async ($, e, next) => {
    const closed = await next(e)

    await quietly($, () => restoreColours($))

    return closed
  })

  // The shell gets its own colours back. A /clear goes on in the same window, so there they stay.
  on('session.end', async ($, e, next) => {
    if (e.reason !== 'clear' && e.reason !== 'resume') {
      await quietly($, () => restoreColours($, true))
    }

    return next(e)
  })

  // Drawn behind the chat on desktop and full screen on a phone. Each scene follows the person's own light or dark by
  // itself. A theme with a shader plays it over its still on desktop alone: a phone shows a Shader's still alone, so
  // there, as on a Claude Code from before shaders, the scene shows with its own CSS motion.
  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.props.plugin !== PLUGIN) {
      return next(e)
    }

    const theme = themeOf(sceneNameOf(e.props))

    // A scene that does not build passes the ask on, rather than draw an empty picture.
    if (theme === undefined || sceneFault(theme) !== undefined) {
      return next(e)
    }

    const alt = `${theme.title}: ${theme.blurb}`

    if (e.surface === 'mobile') {
      const { Svg } = $.ui.resolve(e)

      return <Svg isInteractive alt={alt} source={sceneOf(theme)} />
    }

    if (e.surface !== 'desktop') {
      return next(e)
    }

    const { Svg, Shader } = $.ui.resolve(e)

    return overShader(
      Shader,
      theme.shader,
      <Svg isInteractive alt={alt} source={stillOf(theme)} />,
      <Svg isInteractive alt={alt} source={sceneOf(theme)} />,
    )
  })

  on('ui.render', { component: 'Placed' }, async ($, e, next) => {
    if (e.props.plugin !== PLUGIN || e.props.id !== CARD) {
      return next(e)
    }

    const now = await read($, choice)

    // Put away: a placed row whose hook passes draws nothing.
    if (now.cardAway === true) {
      return next(e)
    }

    return card($, $.ui.resolve(e), now)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const now = await read($, choice)

    if (now.cardInBand !== true) {
      return next(e)
    }

    return card($, $.ui.resolve(e), now)
  })
}
