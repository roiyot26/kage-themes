# kage-themes

Thirty-six animated backdrops behind your Claude desktop chat, from an ASCII ninja forest to a black hole bending its own light.

**See all 36, live: [roiyot26.github.io/kage-themes](https://roiyot26.github.io/kage-themes/)**

Or look inside the toy viewer and pull the lever: [roiyot26.github.io/kage-themes/viewer](https://roiyot26.github.io/kage-themes/viewer/)

| | |
|---|---|
| <img src="https://roiyot26.github.io/kage-themes/thumbs/kage-sumi-dark.webp?v=2" alt="Kage Sumi: an ASCII ninja in a moonlit forest"> | <img src="https://roiyot26.github.io/kage-themes/thumbs/lantern-rain-dark.webp?v=2" alt="Lantern Rain: a neon alley in the rain"> |
| <img src="https://roiyot26.github.io/kage-themes/thumbs/event-horizon-dark.webp?v=2" alt="Event Horizon: a black hole bending its disk"> | <img src="https://roiyot26.github.io/kage-themes/thumbs/city-pop-light.webp?v=2" alt="City Pop: a pastel 80s city at sunset"> |

> i made the first one for myself - a ninja running through a forest, all in text characters. then i kept going. these are the 36 so far. pick one per project and let it run behind your chat. - Roi

**A theme is picked once per project:** type `/kage-themes <name>` in a session of that project, and every later session of it shows the theme. To pick one for the current session only, add `session`: `/kage-themes <name> session`. There is no setting for every project at once; pick a theme in each project where you want one.

## Install

In the Claude desktop app:

1. Open **Settings > Customize > Plugins** (typing `/plugin` in a session opens it too).
2. Click **+ Add**, choose **Add marketplace**, and enter `roiyot26/kage-themes`.
3. kage-themes now shows in the plugin list - install it. Choose to install it on your computer, so every project can use it (you can also limit it to one project).
4. Open a new session and type `/kage-themes` to pick a theme.

Using Claude Code in a terminal? Add the marketplace, then install:

```
/plugin marketplace add roiyot26/kage-themes
/plugin install kage-themes@kage-themes
```

The animated scenes draw in the Claude desktop app. A terminal cannot draw them, so there the same command picks from twelve matching colour palettes instead: see [Terminal colours](#terminal-colours).

Keep one theme plugin enabled at a time. A session shows one theme, so another theme plugin can clear this one's, or this one can replace another's.

## Update

New versions do not arrive on their own: Claude Code leaves auto-update off for plugins from outside Anthropic. To get the latest one, run this in a terminal, then quit and reopen the app:

```
claude plugin update kage-themes@kage-themes
```

If you limited the install to one project, run it in that project's folder and add `--scope project` (or `--scope local`). `claude plugin list` shows which version and scope you have. No `claude` command yet? [Install Claude Code](https://code.claude.com/docs/en/setup) first.

To get new versions automatically, open `/plugin` in a terminal session of Claude Code, go to **Marketplaces**, select **kage-themes** and turn on auto-update. They then download in the background and load the next time you start Claude Code.

## Commands

- `/kage-themes` shows a card with every theme, each with Apply, This session and Preview buttons. A preview lasts 20 seconds, then the session goes back to its own theme.
- `/kage-themes list` names all thirty-six.
- `/kage-themes <name>` applies one to this project. Other open sessions of the project that have no choice of their own take it at their next turn. The name can be typed as the list prints it or as its title, in any case.
- `/kage-themes <name> session` applies it to this session only.
- `/kage-themes off` clears the project's theme. Other open sessions of the project that have no choice of their own clear at their next turn.
- `/kage-themes off session` clears this session alone. The project keeps its theme.

## Themes

- `kage-sumi`, Kage Sumi: A 41-second ninja run through a moonlit ASCII forest: flips, shuriken, a wall-run, a smoke teleport. Washi paper by day, ink by night.
- `isobar`, Isobar: A living weather map: two storms, fronts, snow and thunder. A paper chart by day, a radar screen by night.
- `weft`, Weft: A kilim on the loom, the shuttle laying a new row. Cream wool by day, indigo silk by night.
- `trace`, Trace: A circuit board with data packets running its traces. Green board by day, glowing teal by night.
- `lantern-rain`, Lantern Rain: A rainy alley strung with lanterns, a cat on the sill. Grey morning by day, neon by night.
- `interchange`, Interchange: An invented city's transit map, trains gliding between stations.
- `forge`, Forge: A blacksmith's hearth, anvil and sparks. At night the fire is the only light.
- `hive`, Hive: Honeycomb, crawling bees and dripping honey. At night the honey glows like lamps.
- `escapement`, Escapement: Inside a watch: gears under engraved bridges, an escape wheel, a moon phase.
- `the-wall`, The Wall: A colossal ice wall with watch fires and a dragon crossing the moon.
- `hyperspace`, Hyperspace: Mid-jump through streaking stars by night; arrived over a twin-sun desert by day.
- `gargoyle`, Gargoyle: Gothic rooftops in a storm, a searchlight sweeping the clouds, lightning.
- `glowfall`, Glowfall: Floating mountains pouring waterfalls; the forest below glows at night.
- `hidden-village`, Hidden Village: A mountain village of lanterns, steam and wind-blown leaves.
- `four-elements`, Four Elements: Water, earth, fire and air, each moving its own way.
- `night-train`, Night Train: The view from a moving carriage: fields, poles and a moon that keeps pace.
- `stacks`, Stacks: An old library: towering shelves, a rolling ladder, dust in a beam of light.
- `geode`, Geode: A crystal cave; at night the crystals glow from inside.
- `mainframe`, Mainframe: A 1960s machine room: tape reels, blinking lamp panels, a plotter at work.
- `savanna`, Savanna: Acacias and a slow herd; giraffes cross a huge orange moon at night.
- `clipper`, Clipper: A tall ship pitching on the swell; a lighthouse turns at night.
- `ascent`, Ascent: Hot air balloons rising over a misty valley, burners flaring.
- `neon-grid`, Neon Grid: A synthwave horizon: striped sun, wireframe mountains, an endless grid.
- `city-pop`, City Pop: An 80s neon city from a rooftop: signs, a train on the viaduct, light trails.
- `cybertech`, Cybertech: A future megacity from a command deck: holograms, maglevs, a space tether.
- `underworld`, Underworld: A city carved into a vast cavern, lit by its own small sun.
- `orbit`, Orbit: A blue planet below a space station; city lights and aurora at night.
- `event-horizon`, Event Horizon: A black hole bending its own blazing disk; an astronomer's plate by day.
- `christmas-eve`, Christmas Eve: Santa's sleigh across the moon over a snowy village of chimneys and gifts.
- `two-cities`, Two Cities: painted by hand: a marble city of brass and banners by day, a green-lit undercity of neon and graffiti by night.
- `switchboard`, Switchboard: A 1940s telephone exchange: lamps lighting as calls come in, cords swinging to the jacks. Sunlit walnut by day, only the lamps by night.
- `glasshouse`, Glasshouse: Painted by hand: an iron-and-glass conservatory in the rain, palms, a spiral stair and a lily pond. Oil lamps by night.
- `letterpress`, Letterpress: An old print shop: type cases, a platen press, fresh broadsides drying on the line. Skylight by day, one brass lamp by night.
- `rose-window`, Rose Window: A cathedral nave where colored light from a rose window crawls across the floor. Sun by day, moon and candles by night.
- `ant-farm`, Ant Farm: A leafcutter ant colony in cross-section: ants carry leaves and petals down to the gardens, a queen holds court. Layered sand by day, glowing rooms by night.
- `fireplace`, Fireplace: A log cabin in winter: a stone hearth in the middle, snow at the window, an armchair and a sleeping cat. Low sun by day, firelight and moonlit snow by night.

## Terminal colours

In a terminal session, `/kage-themes` opens a short list of palettes. The arrows try each one on the window as you move, Enter keeps it for the project, Escape puts back what you had. `/kage-themes forge` applies one by name, add `session` for this session only, and `/kage-themes off` brings your own colours back. Your terminal's settings are not touched, and its own colours return when you leave Claude Code. This needs macOS or Linux and a terminal that takes colour changes (tested in macOS Terminal). A terminal's choice is kept apart from the project's desktop theme.

To have the colours outside Claude Code too, install them in the terminal itself: twelve palettes (four light, eight dark) in [`terminal/`](terminal/), for Cursor and VS Code, macOS Terminal, iTerm2, Ghostty, Alacritty, kitty, Warp and Windows Terminal. Each one keeps text at 7:1 contrast or better, every colour at 4.5:1, and red apart from green for colour-blind eyes. Install steps per app are in [`terminal/README.md`](terminal/README.md).

In Claude Code, `/theme` -> `dark-ansi` (or `light-ansi`) makes Claude Code use your terminal's colours, so it picks these up too.

## Light and dark

Every theme follows the app's own light or dark mode: each scene draws a day and a night version and shows the one that matches. No theme changes your mode.

Kage Sumi also paints the app itself in a sumi-ink palette (washi paper by day, ink-black by night, a vermilion accent), with both halves included. The other themes leave the app's own colors, so switching from Kage Sumi to another theme brings them back.

## Motion and performance

Each scene moves with CSS animation inside one SVG. Kage Sumi's motion on desktop is a shader, a small program for the GPU, drawn over a still picture of the forest; `claude plugin validate` prints its cost, about 3 ms per frame on a fast GPU at 30 frames per second. Where the shader does not play (a GPU too weak for it, or your system asking for reduced motion), the still picture shows alone, the ninja standing on a cedar tip. On a Claude Code from before shaders, and on mobile, the forest moves with CSS animation instead.

Four scenes are still pictures by design: Isobar, Escapement, Orbit and Event Horizon.

Where your system asks for reduced motion, the scenes hold still.

## What it stores, reads and sends

It stores the name of the theme you chose, per project, under the project folder's path. For a session in a linked git worktree that is the path of the matching folder in the repository's main working tree. For a session with a choice of its own it stores that name under the session's id, and keeps it for the 200 sessions that chose last. A session's own state also has its choice, the theme being previewed and two flags for the card; that state lives in memory and ends with the session.

To tell which project a session belongs to, it asks Claude Code for the session's folder and repository, and looks from the project folder upward for an entry named `.git` with `stat`; it opens no file. It writes a line to Claude Code's debug log saying how it found the project, and another whenever that changes, with no path in them; that log is kept when Claude Code runs with debugging on. If a background step fails, it adds a dim line with the error's own words to the transcript; that line is not sent to Claude.

In a terminal it also stores the name of the palette you chose, per project. To change the colours it runs a short shell command that finds the terminal Claude Code runs in (with `ps`) and writes the colour codes to it.

To tell sessions apart it reads one environment variable, the desktop app's id for the session (`CLAUDE_CODE_HOST_SESSION_ID`), and nothing else from your environment.

At the start of each turn it checks the chosen theme. It reads no text of your prompts or of Claude's replies, and it sends nothing anywhere.

## Known limits

In a new session and after /clear, no theme shows until you send a message.

A session has one theme at a time, so clearing a theme clears whichever one stands, another plugin's too.

A session that runs elsewhere, such as over SSH or in WSL, shares no saved theme with the sessions on this machine.

## Files

- `hooks/register.tsx` is the picker: the command, the card, the per-project and per-session choice, and the Backdrop drawing.
- `hooks/terminal.tsx` is the terminal's list; `hooks/palettes.ts` holds its colours, generated from `terminal/palettes/` by `node tools/gen-palettes.mjs`.
- `hooks/themes.ts` holds one row per theme; `hooks/scenes/<id>/` holds each scene.
- `hooks/scenes/kage-sumi/forest.ts` builds the ASCII forest; `hooks/scenes/kage-sumi/scene.ts` is its shader. The shader is generated by `tools/gen.mjs` from `tools/template.ts`: edit those and run `node tools/gen.mjs .` from the plugin folder rather than editing the shader by hand. The generator is a development tool only; the plugin never runs it.
- `hooks/make-colors.js` turns a few anchor colors into Kage Sumi's full palette.

## Credits and license

The picker (`hooks/register.tsx`, `hooks/project-key.ts`, `hooks/interactive.tsx`) is adapted from Anthropic's theme-examples plugin, and `hooks/make-colors.js` comes from it unmodified. Both are Apache-2.0.

Apache-2.0. See `LICENSE` and `NOTICE`.
