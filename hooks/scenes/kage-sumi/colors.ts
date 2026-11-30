import type { ThemeColors } from 'claude-code'

import { makeColors } from '../../make-colors.js'

// Kage sumi-ink: washi paper by day, an ink-stone night by dark.
// Accent is the vermilion of a hanko seal; danger is kept a cooler crimson
// so the two read apart. Success is matcha, warning amber, pro wisteria.
// Both halves are given and no overrideColorScheme is sent, so the palette
// follows the app's own light/dark mode (Roi, 2026-11-25).
export const KAGE_SUMI_COLORS: ThemeColors = makeColors({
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
}).theme
