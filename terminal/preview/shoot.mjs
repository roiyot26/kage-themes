#!/usr/bin/env node
// Screenshots preview/index.html once per palette with headless Chrome:
// preview/<name>.png. Run after build.mjs. Set CHROME to override the path.

import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { HERE, loadPalettes } from '../check.mjs'

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const page = pathToFileURL(join(HERE, 'preview', 'index.html')).href
const profile = mkdtempSync(join(tmpdir(), 'kage-shoot-'))
try {
  for (const p of loadPalettes()) {
    const out = join(HERE, 'preview', `${p.name}.png`)
    execFileSync(CHROME, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
      `--user-data-dir=${profile}`, '--window-size=1000,900', `--screenshot=${out}`,
      `${page}?theme=${p.name}`,
    ], { stdio: 'ignore', timeout: 60000 })
    console.log(`preview/${p.name}.png`)
  }
} finally {
  rmSync(profile, { recursive: true, force: true })
}
