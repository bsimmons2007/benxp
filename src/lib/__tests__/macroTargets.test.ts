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

import { latestBody, nutritionTargetDays } from '../nutrition'

describe('trust fixes', () => {
  it('latestBody skips rows with no weight', () => {
    const r = latestBody([{ weight_lbs: null, body_fat_pct: null }, { weight_lbs: 181, body_fat_pct: null }, { weight_lbs: 185, body_fat_pct: 14 }])
    expect(r).toEqual({ weight: 181, bodyFat: 14 })
  })
  it('on-target ignores zero protein target, 0-cal rows and future dates', () => {
    const meals = [{ date: '2026-12-14', calories: 2000, protein_g: 150 }]
    expect(nutritionTargetDays(meals, { target: 2000, proteinTarget: 0 }, undefined, '2026-12-20')).toEqual([])
    expect(nutritionTargetDays(meals, { target: 2000, proteinTarget: 150 }, undefined, '2026-12-20')).toEqual(['2026-12-14'])
    expect(nutritionTargetDays(meals, { target: 2000, proteinTarget: 150 }, undefined, '2026-12-13')).toEqual([])
    expect(nutritionTargetDays([{ date: '2026-12-14', calories: 0, protein_g: 150 }], { target: 1, proteinTarget: 1 }, undefined, '2026-12-20')).toEqual([])
  })
})

describe('target snapshots', () => {
  it('judges a day by its saved targets instead of current settings', async () => {
    const { nutritionTargetDays } = await import('../nutrition')
    const meals = [{ date: '2026-12-14', calories: 2000, protein_g: 150 }]
    const now = { target: 3000, proteinTarget: 200 }
    expect(nutritionTargetDays(meals, now, undefined, '2026-12-17')).toEqual([])
    expect(nutritionTargetDays(meals, now, undefined, '2026-12-17', { '2026-12-14': { t: 2000, p: 150 } })).toEqual(['2026-12-14'])
  })
})
