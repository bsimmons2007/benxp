import { describe, it, expect } from 'vitest'
import { computeTargets, retarget, DEFAULT_NUTRITION_PROFILE } from '../nutrition'
import { shiftDate } from '../mealQuick'

describe('fat and carb targets', () => {
  const t = computeTargets(180, 15, DEFAULT_NUTRITION_PROFILE)!
  it('split calories so protein, fat and carbs add back to the target', () => {
    const kcal = t.proteinTarget * 4 + t.fatTarget * 9 + t.carbTarget * 4
    expect(Math.abs(kcal - t.target)).toBeLessThanOrEqual(10)
    expect(t.fatTarget).toBe(Math.round((t.target * 0.3) / 9))
  })
  it('respects the fat share setting and ignores nonsense values', () => {
    const low = computeTargets(180, 15, { ...DEFAULT_NUTRITION_PROFILE, fatPct: 0.2 })!
    expect(low.fatTarget).toBeLessThan(t.fatTarget)
    const bad = computeTargets(180, 15, { ...DEFAULT_NUTRITION_PROFILE, fatPct: 5 })!
    expect(bad.fatTarget).toBe(t.fatTarget)
  })
  it('retarget keeps protein and re-splits the rest', () => {
    const r = retarget(t, t.target + 150)
    expect(r.proteinTarget).toBe(t.proteinTarget)
    expect(r.target).toBe(t.target + 150)
    expect(r.carbTarget).toBeGreaterThan(t.carbTarget)
  })
})

describe('shiftDate', () => {
  it('moves across month and year boundaries', () => {
    expect(shiftDate('2026-12-14', -1)).toBe('2026-12-13')
    expect(shiftDate('2027-01-01', -1)).toBe('2026-12-31')
    expect(shiftDate('2026-02-28', 1)).toBe('2026-03-01')
  })
})
