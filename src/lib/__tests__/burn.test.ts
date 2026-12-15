import { describe, it, expect } from 'vitest'
import { burnOn } from '../burn'

const d = '2026-12-14'
describe('burnOn', () => {
  it('is zero with no rows or no matching date', () => {
    expect(burnOn(null, d, 170)).toBe(0)
    expect(burnOn({ cardioRows: [{ date: '2026-12-13', distance_miles: 3, activity: 'run' }] }, d, 170)).toBe(0)
  })
  it('scales cardio by weight and activity', () => {
    const rows = { cardioRows: [{ date: d, distance_miles: 3, activity: 'run' }] }
    expect(burnOn(rows, d, 200)).toBe(450)
    expect(burnOn(rows, d, 100)).toBe(225)
  })
  it('counts working lifting sets but not warmups', () => {
    const rows = { liftingRows: [
      { date: d, lift: 'a', est_1rm: null, weight: 1, sets: 1, reps: 1, set_type: 'warmup' },
      { date: d, lift: 'a', est_1rm: null, weight: 1, sets: 1, reps: 1 },
      { date: d, lift: 'a', est_1rm: null, weight: 1, sets: 1, reps: 1, set_type: 'working' },
    ] }
    expect(burnOn(rows, d, 170)).toBe(20)
  })
  it('falls back to a default weight', () => {
    expect(burnOn({ skateRows: [{ date: d, miles: 2 }] }, d, null)).toBe(Math.round(2 * 170 * 0.45))
  })
})
