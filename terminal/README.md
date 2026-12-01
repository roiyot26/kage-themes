# Terminal palettes

Terminal colour themes that match the kage-themes desktop scenes of the same name. One palette per scene, built into every common terminal format, with contrast and colour-blindness checks.

| Theme | Variant | Scene | Feel |
| :- | :- | :- | :- |
| `kage-sumi-light` | light | kage-sumi (day) | Washi paper `#ece6da`, sumi ink `#1c1a17`, vermilion hanko cursor |
| `kage-sumi-dark` | dark | kage-sumi (night) | Ink-stone black `#141312`, rice-paper text `#ece8df`, vermilion cursor |
| `neon-grid` | dark | neon-grid | Purple-black dusk, magenta and cyan neon, sunset orange for warnings |
| `lantern-rain` | dark | lantern-rain | Wet navy sky, lantern amber, teal shop sign, red neon |

Colours come from the scenes (`hooks/scenes/*`) and the kage-sumi roles in `hooks/scenes/kage-sumi/colors.ts`. Semantic roles stay conventional so CLI tools keep their meaning: red is errors and removed lines, green is success and added lines, yellow is warnings, blue is directories and info, cyan is symlinks and diff hunks, bright black is comments and hints. They are only tinted toward each scene.

![kage-sumi-light](preview/kage-sumi-light.png)
![kage-sumi-dark](preview/kage-sumi-dark.png)
![neon-grid](preview/neon-grid.png)
![lantern-rain](preview/lantern-rain.png)

## Install

Files are in `dist/<theme>/`. Nothing here installs itself; each step is yours to run.

- **Cursor / VS Code**: open the Command Palette, run "Preferences: Open User Settings (JSON)", and paste the `workbench.colorCustomizations` block from `cursor-vscode-settings.json` (merge it if you already have one). It recolours the integrated terminal only, and applies under every editor theme. To tie it to one editor theme, wrap the keys in `"[Theme Name]": { ... }` inside `workbench.colorCustomizations`.
- **Terminal.app**: double-click `<theme>.terminal`, then in Terminal > Settings > Profiles select it and click Default.
- **iTerm2**: Settings > Profiles > Colors > Color Presets > Import, pick `<theme>.itermcolors`, then choose it from the same menu.
- **Ghostty**: copy the extensionless `<theme>` file to `~/.config/ghostty/themes/` and add `theme = <theme>` to your Ghostty config. For the sumi pair: `theme = light:kage-sumi-light,dark:kage-sumi-dark`.
- **Alacritty**: copy `<theme>.alacritty.toml` next to your config and add it to `[general] import = [...]`.
- **kitty**: copy `<theme>.kitty.conf` to `~/.config/kitty/` and add `include <theme>.kitty.conf` to `kitty.conf`.
- **Warp**: copy `<theme>.warp.yaml` to `~/.warp/themes/`, then pick it in Settings > Appearance > Themes.
- **Windows Terminal**: open settings.json, add the object from `<theme>.windows-terminal.json` to the `schemes` array, and set `"colorScheme": "<theme>"` on a profile.

The Terminal.app profile carries colours only (no font, size or window settings), so your current font stays.

## Claude Code inside these terminals

Claude Code has two built-in themes that draw only with the terminal's own ANSI palette: `dark-ansi` and `light-ansi` ("the dark theme using only your terminal's ANSI color palette"). Pick one in `/theme` or set `"theme": "dark-ansi"` in settings, and Claude Code's interface follows whichever palette here is active: `light-ansi` for `kage-sumi-light`, `dark-ansi` for the others. Source: [settings reference, `theme`](https://code.claude.com/docs/en/settings-reference#theme).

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
