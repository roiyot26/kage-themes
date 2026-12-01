# Terminal palettes

Terminal colour themes that match the kage-themes desktop scenes of the same name. One palette per scene, built into every common terminal format, with contrast and colour-blindness checks.

| Theme | Variant | Background / text | Description |
| :- | :- | :- | :- |
| `kage-sumi-light` | light | `#ece6da` / `#1c1a17` | Washi paper and sumi ink by day, a vermilion hanko seal for the cursor. |
| `kage-sumi-dark` | dark | `#141312` / `#ece8df` | An ink-stone night: warm black, rice-paper text, vermilion seal for the cursor. |
| `isobar-light` | light | `#f6f2e7` / `#1c2f5c` | The printed weather chart: off-white paper, ink-blue isobars, red warm fronts and blue cold fronts. |
| `isobar-dark` | dark | `#0b1626` / `#c4f2f7` | The radar screen: deep navy scope, pale cyan isolines, green and amber rain echoes, a cyan sweep cursor. |
| `weft-light` | light | `#f7f2e7` / `#1f2a44` | Cream wool on the loom: madder red, saffron and indigo threads, walnut-brown ink. |
| `city-pop-light` | light | `#fdeee6` / `#2b2457` | A pastel sunset over the city: peach-pink paper, periwinkle ink, coral and mint, deepened to stay readable. |
| `city-pop-dark` | dark | `#170c30` / `#fbeedd` | City pop after dark: deep plum night, magenta and cyan neon signs, amber windows. |
| `neon-grid` | dark | `#140924` / `#f1e7f8` | Synthwave dusk over a neon floor grid: purple-black, magenta, cyan and a sunset orange sun. |
| `lantern-rain` | dark | `#0d1124` / `#e3e7ea` | A wet night street: navy sky, amber paper lanterns, a teal shop sign and red neon in the puddles. |
| `forge` | dark | `#0b0807` / `#ece0d2` | The forge at night: soot black, ember orange, iron red, ash grey. |
| `glowfall` | dark | `#070d24` / `#cdd6ff` | Bioluminescent falls: indigo night, cyan glow, violet and magenta spores, jade moss. |
| `hive` | dark | `#0c0703` / `#f6e6c4` | Inside the hive: brown-black comb, amber honey, gold wax, pollen orange. |

Colours come from each scene's light/dark CSS variables (`hooks/scenes/<scene>/still.ts`, and `forest.ts` plus `colors.ts` for kage-sumi). A `-light` / `-dark` suffix means the theme follows that half of the scene; themes without one are dark. Four themes are light: kage-sumi-light, isobar-light, weft-light, city-pop-light. Semantic roles stay conventional so CLI tools keep their meaning: red is errors and removed lines, green is success and added lines, yellow is warnings, blue is directories and info, cyan is symlinks and diff hunks, bright black is comments and hints. They are only tinted toward each scene.

![kage-sumi-light](preview/kage-sumi-light.png)
![kage-sumi-dark](preview/kage-sumi-dark.png)
![isobar-light](preview/isobar-light.png)
![isobar-dark](preview/isobar-dark.png)
![weft-light](preview/weft-light.png)
![city-pop-light](preview/city-pop-light.png)
![city-pop-dark](preview/city-pop-dark.png)
![neon-grid](preview/neon-grid.png)
![lantern-rain](preview/lantern-rain.png)
![forge](preview/forge.png)
![glowfall](preview/glowfall.png)
![hive](preview/hive.png)

## Install

Files are in `dist/<theme>/`. Nothing here installs itself; each step is yours to run.

- **Cursor / VS Code**: open the Command Palette, run "Preferences: Open User Settings (JSON)", and paste the `workbench.colorCustomizations` block from `cursor-vscode-settings.json` (merge it if you already have one). It recolours the integrated terminal only, and applies under every editor theme. To tie it to one editor theme, wrap the keys in `"[Theme Name]": { ... }` inside `workbench.colorCustomizations`.
- **Terminal.app**: double-click `<theme>.terminal`, then in Terminal > Settings > Profiles select it and click Default.
- **iTerm2**: Settings > Profiles > Colors > Color Presets > Import, pick `<theme>.itermcolors`, then choose it from the same menu.
- **Ghostty**: copy the extensionless `<theme>` file to `~/.config/ghostty/themes/` (Ghostty looks up theme names in `$XDG_CONFIG_HOME/ghostty/themes`), add `theme = <theme>` to your Ghostty config and reload it. A pair that follows the system appearance: `theme = dark:kage-sumi-dark,light:kage-sumi-light`.
- **Alacritty** (TOML config): copy `<theme>.alacritty.toml` to `~/.config/alacritty/` and list it under `[general]` as `import = ["~/.config/alacritty/<theme>.alacritty.toml"]`.
- **kitty**: copy `<theme>.kitty.conf` to `~/.config/kitty/` and add `include <theme>.kitty.conf` to `kitty.conf`.
- **Warp**: copy `<theme>.warp.yaml` to `~/.warp/themes/` (create it with `mkdir -p ~/.warp/themes`), then pick it in Settings > Appearance > Themes or with "Open Theme Picker" in the Command Palette.
- **Windows Terminal**: open settings.json, add the object from `<theme>.windows-terminal.json` to the `schemes` array, and set `"colorScheme": "<theme>"` on a profile.

The Terminal.app profile carries colours only (no font, size or window settings), so your current font stays.

## Claude Code inside these terminals

Claude Code has two built-in themes that draw only with the terminal's own ANSI palette: `dark-ansi` and `light-ansi` ("the dark theme using only your terminal's ANSI color palette"). Pick one in `/theme` or set `"theme": "dark-ansi"` in settings, and Claude Code's interface follows whichever palette here is active: `light-ansi` for the four light themes, `dark-ansi` for the others. Source: [settings reference, `theme`](https://code.claude.com/docs/en/settings-reference#theme).

## Build

```sh
node terminal/build.mjs          # checks, then writes dist/ and preview/index.html
node terminal/check.mjs          # checks only
node terminal/preview/shoot.mjs  # preview/<theme>.png via headless Chrome
```

Node 22, no dependencies. Edit `palettes/<theme>.json` only; everything in `dist/` and `preview/index.html` is generated. The Terminal.app profile is written through AppKit (`osascript -l JavaScript lib/terminal-app.js`), so it needs macOS; the build lints it with `plutil` and decodes every archived colour back to compare with the palette. On other systems that file is skipped with a warning.

## Checks

`check.mjs` fails the build if any of these miss, and prints a table per theme:

- foreground on background at least 7:1 (WCAG AAA body text)
- every ANSI colour at least 4.5:1 on the background, except the paper colour (black on dark, white on light) and any slot equal to the background (`kage-sumi-light` sets bright white to the background, as Solarized Light does)
- each bright colour differs from its normal one (CIE76 deltaE at least 6) and, on dark themes, is not darker
- selection text, and plain foreground, on the selection colour at least 4.5:1; cursor text on cursor at least 4.5:1; cursor on background at least 3:1
- red vs green, and bright red vs bright green, at least deltaE 20 apart after a deuteranopia simulation (Machado 2009, full severity); protanopia is reported but not gated
