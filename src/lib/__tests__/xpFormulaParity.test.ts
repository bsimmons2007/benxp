import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { xpFromAggregates, type XPAggregates } from '../xp'

// Value parity (not just keys/rates): evaluate the XP formula copied into the edge function and the
// Chrome extension against xp.ts on random aggregates. A missing term or wrong multiplier in a copy fails here.
const keys: string[] = JSON.parse(readFileSync('src/lib/__tests__/xpAggregateKeys.json', 'utf8')).keys

function table(src: string): Record<string, number> {
  const block = src.match(/const XP = \{([\s\S]*?)\n\}/)?.[1] ?? ''
  const out: Record<string, number> = {}
  for (const m of block.matchAll(/(\w+):\s*(\d+)/g)) out[m[1]] = Number(m[2])
  return out
}

function randomAgg(seed: number): XPAggregates {
  let s = seed
  const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
  const a: Record<string, number> = {}
  for (const k of keys) a[k] = Math.round(rnd() * 400) / (k.includes('mi') || k.includes('miles') ? 4 : 1)
  for (const k of keys) a[`${k}_season`] = 0
  return a as unknown as XPAggregates
}

describe('XP formula parity', () => {
  const edgeSrc = readFileSync('supabase/functions/send-notifications/index.ts', 'utf8').replace(/\r/g, '')
  const edgeExpr = edgeSrc.match(/const baseXp = Math\.round\(([\s\S]*?)\n  \)\n/)?.[1] ?? ''
  const extSrc = readFileSync('extension/lib.js', 'utf8').replace(/\r/g, '')
  const extExpr = extSrc.match(/return Math\.round\(([\s\S]*?)\n  \)\n\}/)?.[1] ?? ''

  it('finds both formulas', () => { expect(edgeExpr.length).toBeGreaterThan(500); expect(extExpr.length).toBeGreaterThan(500) })

  for (const seed of [1, 2, 3, 4, 5]) {
    const agg = randomAgg(seed)
    const want = xpFromAggregates(agg)
    it(`edge function formula matches xp.ts (seed ${seed})`, () => {
      const n = (k: string) => Number((agg as unknown as Record<string, number>)[k] ?? 0)
      const got = Math.round(new Function('n', 'XP', `return (${edgeExpr})`)(n, table(edgeSrc)))
      expect(got).toBe(want)
    })
    it(`extension formula matches xp.ts (seed ${seed})`, () => {
      const n = (k: string) => Number((agg as unknown as Record<string, number>)[k] ?? 0)
      const got = Math.round(new Function('n', 'XP', `return (${extExpr})`)(n, table(extSrc)))
      expect(got).toBe(want)
    })
  }
})
