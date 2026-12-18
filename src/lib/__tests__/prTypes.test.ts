import { describe, it, expect } from 'vitest'
import { extraPrs } from '../prTypes'

const hist = [
  { lift: 'Bench Press', weight: 200, reps: 5 },
  { lift: 'Bench Press', weight: 225, reps: 3 },
  { lift: 'Bench Press', weight: 95, reps: 10, set_type: 'warmup' },
]
describe('extra PR types', () => {
  it('flags the heaviest weight at a rep count', () => {
    expect(extraPrs(hist, 'Bench Press', 205, 5)).toContain('rep_weight')
    expect(extraPrs(hist, 'Bench Press', 195, 5)).not.toContain('rep_weight')
  })
  it('counts a heavier set with more reps as beating lighter ones', () => {
    expect(extraPrs(hist, 'Bench Press', 190, 4)).not.toContain('rep_weight')
  })
  it('flags a bigger single-set volume, ignores warm-ups and other lifts', () => {
    expect(extraPrs(hist, 'Bench Press', 200, 6)).toContain('set_volume')
    expect(extraPrs(hist, 'Bench Press', 100, 10)).not.toContain('set_volume')
    expect(extraPrs(hist, 'Squat', 100, 5)).toEqual([])
  })
  it('does not call a first-ever set a record', () => {
    expect(extraPrs([], 'Bench Press', 135, 5)).toEqual([])
  })
})
