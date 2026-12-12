import { describe, it, expect } from 'vitest'
import { computeRing, loadRingSegments, DEFAULT_RING_SEGMENTS, RING_FUEL_START } from '../dailyRing'
import { nutritionTargetDays, NUTRITION_TARGET_START } from '../nutrition'
import { usualMeals } from '../mealQuick'
import { offToFood, isBarcode } from '../foodLookup'
import type { RawActivityData } from '../xp'

const empty = {
  liftingRows: [], cardioRows: [], skateRows: [], hikeRows: [], bbRows: [], pbRows: [], golfRows: [],
  dgRows: [], ttRows: [], poolRows: [], vbRows: [], sbRows: [], sleepRows: [], waterRows: [], moodRows: [], mealRows: [],
} as unknown as RawActivityData
const meal = (date: string, name: string, calories: number, protein_g: number | null = null) =>
  ({ date, meal_type: 'Lunch', name, calories, protein_g, carbs_g: null, fat_g: null })

describe('fuel ring segment', () => {
  it('is opt-in: the default set does not include it', () => {
    expect(DEFAULT_RING_SEGMENTS).not.toContain('fuel')
    expect(loadRingSegments()).toEqual(DEFAULT_RING_SEGMENTS)
  })
  it('closes the day at 3 meals and counts partial progress', () => {
    const d = RING_FUEL_START
    const two = { ...empty, mealRows: [meal(d, 'a', 400), meal(d, 'b', 500)] } as unknown as RawActivityData
    expect(computeRing(two, d, ['fuel']).today.fuel).toBeCloseTo(2 / 3)
    expect(computeRing(two, d, ['fuel']).today.closed).toBe(false)
    const three = { ...empty, mealRows: [meal(d, 'a', 400), meal(d, 'b', 500), meal(d, 'c', 300)] } as unknown as RawActivityData
    expect(computeRing(three, d, ['fuel']).today.closed).toBe(true)
  })
  it('never closes a day before the fuel start date', () => {
    const d = '2026-12-10'
    const r = { ...empty, mealRows: [meal(d, 'a', 400), meal(d, 'b', 500), meal(d, 'c', 300)] } as unknown as RawActivityData
    expect(computeRing(r, d, ['fuel']).today.closed).toBe(false)
  })
})

describe('nutritionTargetDays', () => {
  const t = { target: 2500, proteinTarget: 160 }
  it('needs protein near target and calories within 15%', () => {
    const d = NUTRITION_TARGET_START
    expect(nutritionTargetDays([meal(d, 'x', 2400, 150)], t)).toEqual([d])
    expect(nutritionTargetDays([meal(d, 'x', 2400, 100)], t)).toEqual([])
    expect(nutritionTargetDays([meal(d, 'x', 3300, 170)], t)).toEqual([])
  })
  it('sums meals per day and ignores days before the start', () => {
    const d = NUTRITION_TARGET_START
    expect(nutritionTargetDays([meal(d, 'a', 1200, 80), meal(d, 'b', 1200, 80)], t)).toEqual([d])
    expect(nutritionTargetDays([meal('2026-12-01', 'a', 2500, 170)], t)).toEqual([])
    expect(nutritionTargetDays([meal(d, 'a', 2500, 170)], null)).toEqual([])
  })
})

describe('usualMeals', () => {
  it('ranks repeated named meals first and skips unnamed ones', () => {
    const rows = [meal('2026-12-01', 'CFA sandwich', 440, 28), meal('2026-12-02', 'CFA sandwich', 440, 28), meal('2026-12-02', 'Oats', 300), { ...meal('2026-12-03', '', 500), name: null }]
    const u = usualMeals(rows)
    expect(u.map(x => x.name)).toEqual(['CFA sandwich', 'Oats'])
    expect(u[0].count).toBe(2)
  })
})

describe('food lookup helpers', () => {
  it('prefers per-serving values and falls back to per 100g', () => {
    const f = offToFood({ product_name: 'Bar', brands: 'Acme', serving_size: '40 g', nutriments: { 'energy-kcal_serving': 160, proteins_serving: 10 } })
    expect(f).toMatchObject({ name: 'Acme Bar', calories: 160, protein_g: 10, serving: '40 g' })
    expect(offToFood({ product_name: 'Rice', nutriments: { 'energy-kcal_100g': 130 } })?.serving).toBe('100 g')
    expect(offToFood({ product_name: 'Nothing', nutriments: {} })).toBeNull()
  })
  it('detects barcodes', () => {
    expect(isBarcode('012345678905')).toBe(true)
    expect(isBarcode('chicken')).toBe(false)
  })
})
