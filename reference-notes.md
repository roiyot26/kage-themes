# Reference notes: buildwithclaude.com/themes (looked at 2026-12-01)

Roi's reference for round 6: "like this, but more human and a bit brighter". Structure and feel only;
none of its text, logos or assets are used here.

## What it is

- **Page:** dark (#0a0a0a body, #141414 cards, #242424 borders), one orange accent (#be5f37) for the
  active filter and the "Official" tag. System UI sans everywhere; its wordmark uses Outfit.
- **Top bar:** a sticky nav with a hairline under it: the wordmark, a few text links, search and GitHub
  on the right.
- **Header:** a big plain title (48px, regular weight) and one paragraph of description underneath, left
  aligned in a 1248px column. There is no hero image.
- **Toolbar:** a full-width search field (36px tall, 6px radius) and filter buttons with counts beside
  it (`All 99`, `Desktop app 74`, `Terminal 25`). The active one is filled orange; the others are
  outlined. 12px medium type, 32px tall.
- **Grid:** 3 columns at 1440 (403px cards, 16px gap). On a phone it is 1 column, with 16px gutters.
- **Card:** 8px radius, 1px border, the border tints toward the accent on hover, and nothing lifts.
  - The image area is 16:9 at the top, full bleed, object-fit cover from the top. It is the scene's own
    SVG in an `<img>`, so every card animates.
  - The body has 20px padding: the name (16px medium), "by <author>" (12px muted), and a row of small
    pill tags (Desktop app, Light / Dark / Light + dark, Official in orange tint).
  - Then the description (14px muted, clamped to 3 lines) and two small actions: **Install** (an
    outlined 28px button with an icon) and **GitHub** (a ghost link).
- **Install dialog:** a centred dialog with the theme name as its title, one line of instruction, each
  command in its own bordered row with a copy icon, a short paragraph on where it draws, and a source
  note.

## What I take

- The whole page shape: a nav bar, a plain title and paragraph, search plus counted filter buttons,
  a 3-column card grid, and an install dialog with one copy row per command.
- The card anatomy: a 16:9 image on top, then name, a byline, small tags, a clamped description, and a
  row of small actions. The radii are 8px on cards, 6px on buttons and full round on tags. The border
  colour changes on hover; nothing else moves.
- The tone of the dialog: plain instructions, commands in rows, and honest small print.

## What I change

- **Brighter, light first:** a warm paper-white page (#fdfbf6) with white cards, ink text, and
  saturated accents taken from the scenes themselves: Kage Sumi's vermilion, Trace's teal, Weft's
  indigo, Lantern Rain's amber, Neon Grid's pink. They are used on the tags and the active filter.
  There are no gradients, no glows and no glass. Dark mode is the same page at night.
- **More human:** Roi's foreword sits as a note at the top, next to the first scene running live. The
  cards carry honest tags where they are true ("the first one", "still on purpose"). A plain "how it
  was made" section and the real limits (desktop app only, once per project, one theme plugin) close
  the page. There is no marketing copy.
- **Not every card animates:** the reference plays every scene at once. Here the cards show stills
  and a scene plays when it is opened (a preview dialog with day and night), with at most two
  playing at once. That keeps the page light on a laptop.
- **Type:** Schibsted Grotesk for the page (warm, a little newsy, not a default), Departure Mono for
  commands and numbers.
