import type { Register, ThemeSetArgs } from 'claude-code'

import { buildForest } from './forest'
import { makeColors } from './make-colors.js'

// Kage sumi-ink: washi paper by day, an ink-stone night by dark.
// Accent is the vermilion of a hanko seal; danger is kept a cooler crimson
// so the two read apart. Success is matcha, warning amber, pro wisteria.
const KAGE = makeColors({
  label: 'Kage sumi-ink',
  roles: { accent: '#d0522f', danger: '#b0233f', success: '#5d7a3a', warning: '#b07a1e', pro: '#6b4f8f' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#ece6da',
        'surface-1': '#f2ede3',
        'surface-2': '#f8f5ee',
        'text-primary': '#1c1a17',
        'text-secondary': '#45413a',
        'text-muted': '#5e5950',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#141312',
        'surface-1': '#1b1a18',
        'surface-2': '#22211e',
        'surface-3': '#282623',
        'text-primary': '#ece8df',
        'text-secondary': '#c7c2b7',
        'text-muted': '#a39e93',
      },
    },
  },
})

// The ASCII forest (forest.ts, "Kage v2"): a colored, choreographed ninja in
// a living moonlit forest; CSS-only SVG, route re-rolled on every load.
// Empty when a build ever overflows the host's size limit: colors only then.
const SCENE = buildForest()

// The still under the shader (forest-shader.ts): the same forest with its CSS held at rest, the ninja
// standing on the cedar tip. The shader owns the motion; a still that kept moving would be caught mid-move
// when the app takes its picture, and doubled by the shader's own ninja. Its fireflies are left out: the
// shader's wander in their place. Under Reduce Motion, or where the shader fails or runs too slowly, this
// picture shows alone, finished as it is.
const STILL = SCENE
  ? SCENE.replace('@media (prefers-reduced-motion:reduce){*{animation:none!important}}', '*{animation:none!important}.ffs{opacity:0}')
  : ''

// Follows the app's own light/dark mode (Roi, 2026-11-25): both color halves
// are given, and the scene reads the app's mode.
const LOOK: ThemeSetArgs = SCENE
  ? { colors: KAGE.theme, backdrop: { scene: 'forest', glass: { blur: 3 } } }
  : { colors: KAGE.theme }

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = KAGE.problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }
    await $.theme.set(LOOK)
    $.ui.invalidate('ui.render')

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.scene !== 'forest' || !SCENE) {
      return next(e)
    }
    const { Shader, Svg } = $.ui.resolve(e)

    // A Claude Code from before shaders gives no Shader, and mobile shows a Shader's still alone: both keep
    // the CSS-animated forest.
    if (Shader === undefined || e.surface !== 'desktop' || STILL === SCENE) {
      return <Svg source={SCENE} alt="An ASCII ninja leaps, flips and slashes through a colorful moonlit forest" isInteractive />
    }

    // The module path is read off this source: keep it a string literal in an element named Shader.
    return (
      <Shader module="./forest-shader.ts">
        <Svg source={STILL} alt="An ASCII ninja stands on a cedar tip in a colorful moonlit forest" isInteractive />
      </Shader>
    )
  })
}
