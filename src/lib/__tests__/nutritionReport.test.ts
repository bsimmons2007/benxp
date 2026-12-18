import { describe, it, expect } from 'vitest'
import { weeklyReport } from '../nutritionReport'

const m = (date: string, name: string, calories: number, protein_g: number | null, extra = {}) => ({ date, name, calories, protein_g, ...extra })
describe('weekly nutrition report', () => {
  const meals = [
    m('2026-12-17', 'Oatmeal', 400, 15, { fiber_g: 8 }),
    m('2026-12-17', 'Chicken bowl', 800, 60),
    m('2026-12-16', 'Oatmeal', 400, 15, { fiber_g: 6 }),
    m('2026-12-16', 'Steak', 900, 70),
    m('2026-12-10', 'Pizza', 1000, 30),
    m('2026-12-16', 'Empty', 0, 0),
  ]
  it('averages per logged day and counts protein hit days', () => {
    const r = weeklyReport(meals, '2026-12-17', 90)
    expect(r.week.daysLogged).toBe(2)
    expect(r.week.avgCalories).toBe(1250)
    expect(r.week.proteinHitDays).toBe(1)
    expect(r.week.avgFiber).toBe(7)
  })
  it('compares with the week before and ranks repeat foods', () => {
    const r = weeklyReport(meals, '2026-12-17', 90)
    expect(r.prev.daysLogged).toBe(1)
    expect(r.prev.avgCalories).toBe(1000)
    expect(r.topFoods).toEqual([{ name: 'Oatmeal', count: 2 }])
  })
  it('handles an empty week', () => {
    const r = weeklyReport([], '2026-12-17', 90)
    expect(r.week.daysLogged).toBe(0)
    expect(r.week.avgFiber).toBeNull()
  })
})
