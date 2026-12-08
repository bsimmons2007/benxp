import { describe, it, expect } from 'vitest'
import { themeVars } from '../theme'
import { PALETTES } from '../themePalettes'

function toHex(c: string): string | null {
  const m = c.trim().match(/^#([0-9a-f]{6})$/i)
  return m ? `#${m[1]}` : null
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

describe('theme accent contrast (non-text UI, WCAG 3:1)', () => {
  for (const theme of PALETTES) {
    for (const light of [true, false]) {
      it(`${theme.id} ${light ? 'light' : 'dark'}: accent on surface-0`, () => {
        const v = themeVars(theme, light)
        const accent = toHex(v['--accent'] ?? '')
        const bg = toHex(v['--surface-0'] ?? '')
        if (!accent || !bg) return
        expect(ratio(accent, bg)).toBeGreaterThanOrEqual(3)
      })
    }
  }
})
