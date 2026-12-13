import { describe, it, expect } from 'vitest'
import { weightEma, weeklyIntake, intakeInsight, hasEnoughIntake } from '../intakeTrend'

describe('intakeTrend', () => {
  it('ema smooths and handles empty', () => {
    expect(weightEma([])).toEqual([])
    const e = weightEma([{ date: '2026-12-01', weight: 180 }, { date: '2026-12-02', weight: 190 }])
    expect(e[0].value).toBe(180)
    expect(e[1].value).toBe(181)
  })
  it('weekly averages per logged day', () => {
    const meals = [
      { date: '2026-12-13', calories: 1000 }, { date: '2026-12-13', calories: 1000 },
      { date: '2026-12-12', calories: 3000 },
    ]
    const rows = weeklyIntake(meals, [], '2026-12-13', 12)
    expect(rows).toHaveLength(12)
    expect(rows[11].avgCals).toBe(2500)
    expect(rows[11].loggedDays).toBe(2)
    expect(rows[0].avgCals).toBeNull()
  })
  it('empty account gives no insight', () => {
    const rows = weeklyIntake([], [], '2026-12-13')
    expect(hasEnoughIntake(rows)).toBe(false)
    expect(intakeInsight(rows)).toBe('')
  })
  it('insight reports kcal and slope', () => {
    const meals: { date: string; calories: number }[] = []
    for (let i = 0; i < 28; i++) {
      const d = new Date(2026, 10, 16 + i, 12)
      meals.push({ date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, calories: 2610 })
    }
    const weights = [{ date: '2026-11-16', weight: 170 }, { date: '2026-12-13', weight: 174 }]
    const t = intakeInsight(weeklyIntake(meals, weights, '2026-12-13'))
    expect(t).toContain('avg 2,610 kcal/day')
    expect(t).toMatch(/weight trend \+\d\.\d lb\/week/)
  })
})
