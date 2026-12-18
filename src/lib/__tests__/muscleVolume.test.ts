import { describe, it, expect } from 'vitest'
import { muscleVolume, groupVolume, weekStart, addDays, setCredit } from '../muscleVolume'

const acts = [
  { exercise_name: 'Bench Press', muscle_key: 'chest_mid', activation: 0.9 },
  { exercise_name: 'Bench Press', muscle_key: 'triceps', activation: 0.35 },
  { exercise_name: 'Bench Press', muscle_key: 'forearms', activation: 0.05 },
]

describe('muscle volume', () => {
  it('finds the Monday of a week', () => {
    expect(weekStart('2026-12-17')).toBe('2026-12-14')
    expect(weekStart('2026-12-14')).toBe('2026-12-14')
    expect(weekStart('2026-12-20')).toBe('2026-12-14')
    expect(addDays('2026-12-14', -7)).toBe('2026-12-07')
  })
  it('credits primary full, secondary half, trace nothing', () => {
    expect(setCredit(0.9)).toBe(1)
    expect(setCredit(0.35)).toBe(0.5)
    expect(setCredit(0.05)).toBe(0)
  })
  it('sums working sets this week, skips warm-ups, compares to last week', () => {
    const rows = [
      { date: '2026-12-15', lift: 'Bench Press', sets: 4 },
      { date: '2026-12-16', lift: 'Bench Press', sets: 3, set_type: 'warmup' },
      { date: '2026-12-09', lift: 'Bench Press', sets: 2 },
      { date: '2026-11-01', lift: 'Bench Press', sets: 9 },
      { date: '2026-12-15', lift: 'Mystery Lift', sets: 5 },
    ]
    const v = muscleVolume(rows, acts, '2026-12-14')
    const chest = v.find(m => m.key === 'chest_mid')!
    const tri = v.find(m => m.key === 'triceps')!
    expect(chest.sets).toBe(4)
    expect(chest.prevSets).toBe(2)
    expect(tri.sets).toBe(2)
    expect(v.find(m => m.key === 'forearms')!.sets).toBe(0)
    expect(groupVolume(v).find(g => g.group === 'chest')!.sets).toBe(4)
  })
})
