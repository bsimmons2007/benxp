import { describe, expect, it } from 'vitest'
import { repBracketBests, rpeAdjustedE1RM } from '../repBrackets'

describe('repBracketBests', () => {
  it('picks the heaviest set per bracket and skips warm-ups', () => {
    const out = repBracketBests([
      { weight: 225, reps: 3 }, { weight: 205, reps: 5 }, { weight: 245, reps: 2, set_type: 'warmup' },
      { weight: 185, reps: 8 }, { weight: 135, reps: 15 },
    ])
    expect(out).toEqual([
      { label: '1-3 reps', weight: 225 }, { label: '4-6 reps', weight: 205 }, { label: '7-12 reps', weight: 185 },
    ])
  })
})

describe('rpeAdjustedE1RM', () => {
  it('adds reps in reserve, capped at 4, and ignores missing or low RPE', () => {
    expect(rpeAdjustedE1RM(200, 5, 8)).toBe(Math.round(200 * (1 + 7 / 30)))
    expect(rpeAdjustedE1RM(200, 5, 6)).toBe(Math.round(200 * (1 + 9 / 30)))
    expect(rpeAdjustedE1RM(200, 5, null)).toBeNull()
    expect(rpeAdjustedE1RM(200, 5, 3)).toBeNull()
  })
})
