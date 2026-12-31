import type { ThemeBackdropGlass, ThemeColors } from 'claude-code'

import { antFarmSvg } from './scenes/ant-farm/still'
import { ascentSvg } from './scenes/ascent/still'
import { christmasEveSvg } from './scenes/christmas-eve/still'
import { cityPopSvg } from './scenes/city-pop/still'
import { clipperSvg } from './scenes/clipper/still'
import { cybertechSvg } from './scenes/cybertech/still'
import { escapementSvg } from './scenes/escapement/still'
import { eventHorizonSvg } from './scenes/event-horizon/still'
import { fireplaceSvg } from './scenes/fireplace/still'
import { forgeSvg } from './scenes/forge/still'
import { fourElementsSvg } from './scenes/four-elements/still'
import { gargoyleSvg } from './scenes/gargoyle/still'
import { geodeSvg } from './scenes/geode/still'
import { glowfallSvg } from './scenes/glowfall/still'
import { hiddenVillageSvg } from './scenes/hidden-village/still'
import { hiveSvg } from './scenes/hive/still'
import { hyperspaceSvg } from './scenes/hyperspace/still'
import { interchangeSvg } from './scenes/interchange/still'
import { isobarSvg } from './scenes/isobar/still'
import { lanternRainSvg } from './scenes/lantern-rain/still'
import { mainframeSvg } from './scenes/mainframe/still'
import { neonGridSvg } from './scenes/neon-grid/still'
import { nightTrainSvg } from './scenes/night-train/still'
import { orbitSvg } from './scenes/orbit/still'
import { savannaSvg } from './scenes/savanna/still'
import { stacksSvg } from './scenes/stacks/still'
import { theWallSvg } from './scenes/the-wall/still'
import { traceSvg } from './scenes/trace/still'
import { twoCitiesSvg } from './scenes/two-cities/still'
import { switchboardSvg } from './scenes/switchboard/still'
import { glasshouseSvg } from './scenes/glasshouse/still'
import { letterpressSvg } from './scenes/letterpress/still'
import { roseWindowSvg } from './scenes/rose-window/still'
import { underworldSvg } from './scenes/underworld/still'
import { weftSvg } from './scenes/weft/still'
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

// Scenes held still on purpose: the app drew them but did not play their motion; each turns text laid on curved
// paths (Roi, 2026-12-01: Orbit and Event Horizon "not move", then Isobar and Escapement "should stay still"). Each scene's reduced-motion picture is a finished still, so it is shown for everyone.
const held = (build: () => string) => (): string => build().replace(FREEZE_FROM, '*{animation:none!important}')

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
  {
    id: 'isobar',
    title: 'Isobar',
    blurb:
      'A living weather map: two storms, fronts, snow and thunder. A paper chart by day, a radar screen by night.',
    glass: { blur: 3 },
    scene: held(isobarSvg),
  },
  {
    id: 'weft',
    title: 'Weft',
    blurb: 'A kilim on the loom, the shuttle laying a new row. Cream wool by day, indigo silk by night.',
    glass: { blur: 3 },
    scene: weftSvg,
  },
  {
    id: 'trace',
    title: 'Trace',
    blurb: 'A circuit board with data packets running its traces. Green board by day, glowing teal by night.',
    glass: { blur: 3 },
    scene: traceSvg,
  },
  {
    id: 'lantern-rain',
    title: 'Lantern Rain',
    blurb: 'A rainy alley strung with lanterns, a cat on the sill. Grey morning by day, neon by night.',
    glass: { blur: 3 },
    scene: lanternRainSvg,
  },
  {
    id: 'interchange',
    title: 'Interchange',
    blurb: 'An invented city\'s transit map, trains gliding between stations.',
    glass: { blur: 3 },
    scene: interchangeSvg,
  },
  {
    id: 'forge',
    title: 'Forge',
    blurb: 'A blacksmith\'s hearth, anvil and sparks. At night the fire is the only light.',
    glass: { blur: 3 },
    scene: forgeSvg,
  },
  {
    id: 'hive',
    title: 'Hive',
    blurb: 'Honeycomb, crawling bees and dripping honey. At night the honey glows like lamps.',
    glass: { blur: 3 },
    scene: hiveSvg,
  },
  {
    id: 'escapement',
    title: 'Escapement',
    blurb: 'Inside a watch: gears under engraved bridges, an escape wheel, a moon phase.',
    glass: { blur: 3 },
    scene: held(escapementSvg),
  },
  {
    id: 'the-wall',
    title: 'The Wall',
    blurb: 'A colossal ice wall with watch fires and a dragon crossing the moon.',
    glass: { blur: 3 },
    scene: theWallSvg,
  },
  {
    id: 'hyperspace',
    title: 'Hyperspace',
    blurb: 'Mid-jump through streaking stars by night; arrived over a twin-sun desert by day.',
    glass: { blur: 3 },
    scene: hyperspaceSvg,
  },
  {
    id: 'gargoyle',
    title: 'Gargoyle',
    blurb: 'Gothic rooftops in a storm, a searchlight sweeping the clouds, lightning.',
    glass: { blur: 3 },
    scene: gargoyleSvg,
  },
  {
    id: 'glowfall',
    title: 'Glowfall',
    blurb: 'Floating mountains pouring waterfalls; the forest below glows at night.',
    glass: { blur: 3 },
    scene: glowfallSvg,
  },
  {
    id: 'hidden-village',
    title: 'Hidden Village',
    blurb: 'A mountain village of lanterns, steam and wind-blown leaves.',
    glass: { blur: 3 },
    scene: hiddenVillageSvg,
  },
  {
    id: 'four-elements',
    title: 'Four Elements',
    blurb: 'Water, earth, fire and air, each moving its own way.',
    glass: { blur: 3 },
    scene: fourElementsSvg,
  },
  {
    id: 'night-train',
    title: 'Night Train',
    blurb: 'The view from a moving carriage: fields, poles and a moon that keeps pace.',
    glass: { blur: 3 },
    scene: nightTrainSvg,
  },
  {
    id: 'stacks',
    title: 'Stacks',
    blurb: 'An old library: towering shelves, a rolling ladder, dust in a beam of light.',
    glass: { blur: 3 },
    scene: stacksSvg,
  },
  {
    id: 'geode',
    title: 'Geode',
    blurb: 'A crystal cave; at night the crystals glow from inside.',
    glass: { blur: 3 },
    scene: geodeSvg,
  },
  {
    id: 'mainframe',
    title: 'Mainframe',
    blurb: 'A 1960s machine room: tape reels, blinking lamp panels, a plotter at work.',
    glass: { blur: 3 },
    scene: mainframeSvg,
  },
  {
    id: 'savanna',
    title: 'Savanna',
    blurb: 'Acacias and a slow herd; giraffes cross a huge orange moon at night.',
    glass: { blur: 3 },
    scene: savannaSvg,
  },
  {
    id: 'clipper',
    title: 'Clipper',
    blurb: 'A tall ship pitching on the swell; a lighthouse turns at night.',
    glass: { blur: 3 },
    scene: clipperSvg,
  },
  {
    id: 'ascent',
    title: 'Ascent',
    blurb: 'Hot air balloons rising over a misty valley, burners flaring.',
    glass: { blur: 3 },
    scene: ascentSvg,
  },
  {
    id: 'neon-grid',
    title: 'Neon Grid',
    blurb: 'A synthwave horizon: striped sun, wireframe mountains, an endless grid.',
    glass: { blur: 3 },
    scene: neonGridSvg,
  },
  {
    id: 'city-pop',
    title: 'City Pop',
    blurb: 'An 80s neon city from a rooftop: signs, a train on the viaduct, light trails.',
    glass: { blur: 3 },
    scene: cityPopSvg,
  },
  {
    id: 'cybertech',
    title: 'Cybertech',
    blurb: 'A future megacity from a command deck: holograms, maglevs, a space tether.',
    glass: { blur: 3 },
    scene: cybertechSvg,
  },
  {
    id: 'underworld',
    title: 'Underworld',
    blurb: 'A city carved into a vast cavern, lit by its own small sun.',
    glass: { blur: 3 },
    scene: underworldSvg,
  },
  {
    id: 'orbit',
    title: 'Orbit',
    blurb: 'A blue planet below a space station; city lights and aurora at night.',
    glass: { blur: 3 },
    scene: held(orbitSvg),
  },
  {
    id: 'event-horizon',
    title: 'Event Horizon',
    blurb: 'A black hole bending its own blazing disk; an astronomer\'s plate by day.',
    glass: { blur: 3 },
    scene: held(eventHorizonSvg),
  },
  {
    id: 'christmas-eve',
    title: 'Christmas Eve',
    blurb: 'Santa\'s sleigh across the moon over a snowy village of chimneys and gifts.',
    glass: { blur: 3 },
    scene: christmasEveSvg,
  },
  {
    id: 'two-cities',
    title: 'Two Cities',
    blurb: 'Painted by hand: a marble city of brass and banners by day, a green-lit undercity of neon and graffiti by night.',
    glass: { blur: 3 },
    scene: twoCitiesSvg,
  },
  {
    id: 'switchboard',
    title: 'Switchboard',
    blurb: 'A 1940s telephone exchange: lamps lighting as calls come in, cords swinging to the jacks. Sunlit walnut by day, only the lamps by night.',
    glass: { blur: 3 },
    scene: switchboardSvg,
  },
  {
    id: 'glasshouse',
    title: 'Glasshouse',
    blurb: 'Painted by hand: an iron-and-glass conservatory in the rain, palms, a spiral stair and a lily pond. Oil lamps by night.',
    glass: { blur: 3 },
    scene: glasshouseSvg,
  },
  {
    id: 'letterpress',
    title: 'Letterpress',
    blurb: 'An old print shop: type cases, a platen press, fresh broadsides drying on the line. Skylight by day, one brass lamp by night.',
    glass: { blur: 3 },
    scene: letterpressSvg,
  },
  {
    id: 'rose-window',
    title: 'Rose Window',
    blurb: 'A cathedral nave where colored light from a rose window crawls across the floor. Sun by day, moon and candles by night.',
    glass: { blur: 3 },
    scene: roseWindowSvg,
  },
  {
    id: 'ant-farm',
    title: 'Ant Farm',
    blurb: 'A leafcutter ant colony in cross-section: ants carry leaves and petals down to the gardens, a queen holds court. Layered sand by day, glowing rooms by night.',
    glass: { blur: 3 },
    scene: antFarmSvg,
  },
  {
    id: 'fireplace',
    title: 'Fireplace',
    blurb: 'A log cabin in winter: a stone hearth in the middle, snow at the window, an armchair and a sleeping cat. Low sun by day, firelight and moonlit snow by night.',
    glass: { blur: 3 },
    scene: fireplaceSvg,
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
