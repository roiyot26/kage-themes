import type { ThemeBackdropGlass, ThemeColors } from 'claude-code'

import { KAGE_SUMI_COLORS } from './scenes/kage-sumi/colors'
import { buildForest } from './scenes/kage-sumi/forest'

/** The scenes a shader plays over. Each name is a folder under ./scenes, which holds the shader (scene.ts) and its still. */
export type ShaderScene = 'kage-sumi'

/**
 * One theme: what the card and the list say, the glass over it, and its scene: a function that builds one SVG whose
 * own CSS animates it. Every scene draws its own light and dark from `prefers-color-scheme`, so no theme is made for
 * one kind of window and none overrides the person's mode.
 */
export type Theme = {
  id: string
  title: string
  blurb: string
  glass: ThemeBackdropGlass
  scene: () => string
  /** The shader that plays over the scene, where there is one (see ./interactive). */
  shader?: ShaderScene
  /**
   * The still under the shader, made from the built scene, where it differs from it. The scene itself shows where no
   * shader plays (a Claude Code from before shaders, a phone), so a scene that animates by CSS keeps moving there.
   */
  still?: (scene: string) => string
  /** A whole palette, sent with the backdrop in the same set; both halves, so it follows the person's mode. */
  colors?: ThemeColors
}

// The forest's CSS held at rest, the ninja standing on the cedar tip. The shader owns the motion; a still that kept
// moving would be caught mid-move when the app takes its picture, and doubled by the shader's own ninja. Its
// fireflies are left out: the shader's wander in their place. Under Reduce Motion, or where the shader fails or runs
// too slowly, this picture shows alone, finished as it is.
const FREEZE_FROM = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
const FREEZE_TO = '*{animation:none!important}.ffs{opacity:0}'

export const THEMES: readonly Theme[] = [
  {
    id: 'kage-sumi',
    title: 'Kage Sumi',
    blurb:
      'A 41-second ninja run through a moonlit ASCII forest: flips, shuriken, a wall-run, a smoke teleport. Washi paper by day, ink by night.',
    glass: { blur: 3 },
    scene: buildForest,
    shader: 'kage-sumi',
    still: scene => scene.replace(FREEZE_FROM, FREEZE_TO),
    colors: KAGE_SUMI_COLORS,
  },
]

const built = new Map<string, string>()
const stills = new Map<string, string>()

/**
 * A theme's SVG, built the first time it is asked for: a session pays only for the scenes it shows. A build that
 * comes out empty (the forest leaves itself out when it would overflow the host's size limit) is a fault, not a
 * blank picture.
 */
export function sceneOf(theme: Theme): string {
  const ready = built.get(theme.id)
  if (ready !== undefined) return ready
  const source = theme.scene()
  if (source === '') throw new Error('the scene came out empty')
  built.set(theme.id, source)
  return source
}

/** The picture under a theme's shader: its still where it has one, else the scene itself. */
export function stillOf(theme: Theme): string {
  const ready = stills.get(theme.id)
  if (ready !== undefined) return ready
  const scene = sceneOf(theme)
  const source = theme.still === undefined ? scene : theme.still(scene)
  stills.set(theme.id, source)
  return source
}

/** Why a theme's scene cannot be drawn, in the fault's own words; nothing where it builds. */
export function sceneFault(theme: Theme): string | undefined {
  try {
    sceneOf(theme)

    return undefined
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}
