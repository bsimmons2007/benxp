/// <reference types="node" />
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8')

function block(start: string): string {
  const i = css.indexOf(start)
  return css.slice(i, css.indexOf('\n}', i))
}
function token(b: string, name: string): string {
  const m = b.match(new RegExp(`${name}:[ \t]*(#[0-9a-fA-F]{6})`))
  if (!m) throw new Error(`missing ${name}`)
  return m[1]
}
function lum(hex: string): number {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
function ratio(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

describe('text token contrast (WCAG AA)', () => {
  for (const [mode, start] of [['light', ':root {'], ['dark', 'html[data-mode="dark"] {']] as const) {
    const b = block(start)
    for (const text of ['--text-primary', '--text-secondary', '--text-tertiary']) {
      for (const surface of ['--surface-0', '--surface-1', '--surface-2']) {
        it(`${mode}: ${text} on ${surface} >= 4.5`, () => {
          expect(ratio(token(b, text), token(b, surface))).toBeGreaterThanOrEqual(4.5)
        })
      }
    }
  }
})
