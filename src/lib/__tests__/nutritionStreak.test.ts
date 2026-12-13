import { describe, it, expect } from 'vitest'
import { nutritionStreak } from '../nutritionStreak'

describe('nutritionStreak', () => {
  it('is zero with no meals', () => {
    expect(nutritionStreak([], '2026-12-13')).toEqual({ days: 0, loggedToday: false })
  })
  it('counts consecutive days ending today, ignoring duplicates', () => {
    expect(nutritionStreak(['2026-12-13', '2026-12-13', '2026-12-12', '2026-12-11', '2026-12-09'], '2026-12-13')).toEqual({ days: 3, loggedToday: true })
  })
  it('stays alive when only yesterday is logged', () => {
    expect(nutritionStreak(['2026-12-12', '2026-12-11'], '2026-12-13')).toEqual({ days: 2, loggedToday: false })
  })
  it('breaks when yesterday is missing', () => {
    expect(nutritionStreak(['2026-12-11'], '2026-12-13').days).toBe(0)
  })
  it('crosses month and year boundaries', () => {
    expect(nutritionStreak(['2027-01-01', '2026-12-31', '2026-12-30'], '2027-01-01').days).toBe(3)
  })
})
