import { describe, it, expect } from 'vitest'
import { expandSetLog, newEntry } from '../workoutSession'

describe('expandSetLog', () => {
  it('keeps a typed-but-unlogged set as the final set', () => {
    const e = { ...newEntry(), liftName: 'Bench Press', weight: '185', reps: '5', setLog: [{ weight: '135', reps: '8' }], lastLogged: '135|8' }
    const rows = expandSetLog([e])
    expect(rows.map(r => `${r.weight}x${r.reps}:${r.sets}`)).toEqual(['135x8:1', '185x5:1'])
  })
  it('does not double count a set that was just tapped in', () => {
    const e = { ...newEntry(), liftName: 'Bench Press', weight: '135', reps: '8', setLog: [{ weight: '135', reps: '8' }], lastLogged: '135|8' }
    expect(expandSetLog([e])).toHaveLength(1)
    expect(expandSetLog([e])[0].sets).toBe('1')
  })
})
