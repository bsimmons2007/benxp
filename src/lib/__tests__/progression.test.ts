import { describe, it, expect } from 'vitest'
import { suggestNext } from '../progression'

const d = (date: string, weight: number, reps: number, set_type?: string) => ({ lift: 'Bench Press', date, weight, reps, set_type })
describe('progression suggestion', () => {
  it('adds weight once every working set hit the top of the range', () => {
    const s = suggestNext([d('2026-12-10', 135, 8), d('2026-12-10', 135, 9)], 'Bench Press', 5)!
    expect(s.why).toBe('add_weight')
    expect(s.nextWeight).toBe(140)
  })
  it('asks for one more rep when a set fell short', () => {
    const s = suggestNext([d('2026-12-10', 185, 6), d('2026-12-10', 185, 5)], 'Bench Press')!
    expect(s.why).toBe('add_rep')
    expect(s.nextWeight).toBe(185)
    expect(s.nextReps).toBe(6)
  })
  it('uses the latest session, ignores warm-ups, and returns null with no history', () => {
    const s = suggestNext([d('2026-12-01', 100, 12), d('2026-12-10', 200, 5), d('2026-12-10', 95, 10, 'warmup')], 'Bench Press')!
    expect(s.lastWeight).toBe(200)
    expect(suggestNext([], 'Bench Press')).toBeNull()
  })
})
