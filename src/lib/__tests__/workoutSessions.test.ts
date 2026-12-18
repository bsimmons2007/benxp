import { describe, it, expect } from 'vitest'
import { sessionVolume, defaultTitle } from '../workoutSessions'

describe('session volume', () => {
  it('sums weight x reps x sets for working sets only', () => {
    const v = sessionVolume([
      { weight: '100', sets: '1', reps: '5' },
      { weight: '100', sets: '3', reps: '5' },
      { weight: '45', sets: '2', reps: '10', warmup: true },
      { weight: '', sets: '1', reps: '12' },
      { weight: '0', sets: '1', reps: '0', isTimed: true },
    ])
    expect(v.volume).toBe(2000)
    expect(v.sets).toBe(6)
  })
  it('names a workout from the weekday and time of day', () => {
    const morning = new Date('2026-12-14T08:00:00').getTime()
    expect(defaultTitle('2026-12-14', morning)).toBe('Monday morning workout')
    expect(defaultTitle('2026-12-14', null)).toBe('Monday afternoon workout')
  })
})
