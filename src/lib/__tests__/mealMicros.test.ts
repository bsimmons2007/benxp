import { describe, it, expect } from 'vitest'
import { mealInsert, sumMicros, microText } from '../mealQuick'
import { addSaved, normalizeSaved } from '../savedMeals'
import { offToFood } from '../foodLookup'

describe('meal micros', () => {
  it('mealInsert only includes micros that are set', () => {
    const base = { name: 'x', meal_type: 'Lunch', calories: 500, protein_g: 30, carbs_g: 50, fat_g: 10 }
    expect('fiber_g' in mealInsert(base, 'u', '2026-12-14')).toBe(false)
    const r = mealInsert({ ...base, fiber_g: 6, sodium_mg: 800 }, 'u', '2026-12-14')
    expect(r.fiber_g).toBe(6)
    expect(r.sodium_mg).toBe(800)
    expect('sugar_g' in r).toBe(false)
  })
  it('sumMicros and microText skip missing values', () => {
    const s = sumMicros([{ fiber_g: 3, sodium_mg: 400 }, { fiber_g: 2.5 }, {}])
    expect(s).toEqual({ fiber_g: 5.5, sodium_mg: 400 })
    expect(microText(s)).toBe('Fiber 6g · Sodium 400mg')
    expect(microText({})).toBe('')
  })
  it('saved meals keep micros and recipe items', () => {
    const r = addSaved([], { name: 'Chili', calories: 450, protein_g: 35, carbs_g: 40, fat_g: 14, fiber_g: 9, sodium_mg: 900, items: ['Beans', 'Beef'] }, 'a')
    expect(r.status).toBe('added')
    expect(r.list[0].fiber_g).toBe(9)
    expect(r.list[0].items).toEqual(['Beans', 'Beef'])
    const back = normalizeSaved(JSON.parse(JSON.stringify(r.list)))
    expect(back[0].sodium_mg).toBe(900)
  })
  it('Open Food Facts mapping converts sodium g to mg', () => {
    const f = offToFood({ product_name: 'Bar', nutriments: { 'energy-kcal_serving': 200, proteins_serving: 10, carbohydrates_serving: 20, fat_serving: 8, fiber_serving: 4, sugars_serving: 6, sodium_serving: 0.15 } })
    expect(f?.sodium_mg).toBe(150)
    expect(f?.fiber_g).toBe(4)
    expect(f?.sugar_g).toBe(6)
  })
})
