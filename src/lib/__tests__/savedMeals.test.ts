import { describe, it, expect } from 'vitest'
import { addSaved, normalizeSaved, removeSaved, renameSaved, proteinProgress, MAX_SAVED_MEALS, type SavedMeal } from '../savedMeals'

const m = (name: string | null, calories = 500) => ({ name, calories, protein_g: 30, carbs_g: null, fat_g: 10 })

describe('savedMeals', () => {
  it('adds, dedupes, rejects blanks', () => {
    const a = addSaved([], m('Oats'), 'a')
    expect(a.status).toBe('added')
    expect(a.list[0]).toMatchObject({ name: 'Oats', protein_g: 30, carbs_g: 0 })
    expect(addSaved(a.list, m(' oats '), 'b').status).toBe('duplicate')
    expect(addSaved(a.list, m('Oats', 600), 'b').status).toBe('added')
    expect(addSaved(a.list, m(null), 'c').status).toBe('invalid')
  })
  it('caps at 30', () => {
    let list: SavedMeal[] = []
    for (let i = 0; i < MAX_SAVED_MEALS; i++) list = addSaved(list, m('x' + i), 'i' + i).list
    expect(list).toHaveLength(MAX_SAVED_MEALS)
    expect(addSaved(list, m('extra'), 'z').status).toBe('full')
    expect(normalizeSaved(Array.from({ length: 40 }, (_, i) => ({ id: 'i' + i, name: 'n' + i, calories: 1 })))).toHaveLength(MAX_SAVED_MEALS)
  })
  it('rename and remove', () => {
    const list = addSaved([], m('A'), 'a').list
    expect(renameSaved(list, 'a', ' B ')[0].name).toBe('B')
    expect(renameSaved(list, 'a', '  ')[0].name).toBe('A')
    expect(removeSaved(list, 'a')).toEqual([])
  })
  it('normalize tolerates junk', () => {
    expect(normalizeSaved(null)).toEqual([])
    expect(normalizeSaved([1, { id: 1 }, { id: 'a', name: '' }, { id: 'a', name: 'ok', calories: 'x' }])).toEqual([{ id: 'a', name: 'ok', calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }])
  })
  it('protein progress', () => {
    expect(proteinProgress(50, null)).toBeNull()
    expect(proteinProgress(50, 100)).toEqual({ frac: 0.5, met: false })
    expect(proteinProgress(150, 100)).toEqual({ frac: 1, met: true })
  })
})
