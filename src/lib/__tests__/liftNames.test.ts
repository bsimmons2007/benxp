import { describe, it, expect } from 'vitest'
import { liftKey, liftNamesFor } from '../liftNames'
import { epleyEst1RM, LIFT_MILESTONES } from '../xp'

describe('liftNames', () => {
  it('maps picker names and legacy names to the same key', () => {
    expect(liftKey('Bench Press')).toBe('Bench')
    expect(liftKey('Bench')).toBe('Bench')
    expect(liftKey('Pull-Up')).toBe('PullUps')
    expect(liftKey('Push-Up')).toBe('PushUps')
    expect(liftKey('Cable Row')).toBe('Cable Row')
  })
  it('every milestone key has a name family', () => {
    for (const key of Object.keys(LIFT_MILESTONES)) expect(liftNamesFor(key).length).toBeGreaterThan(0)
  })
})

describe('epleyEst1RM', () => {
  it('returns the lifted weight for a single', () => {
    expect(epleyEst1RM(305, 1)).toBe(305)
  })
  it('still scales for reps above 1', () => {
    expect(epleyEst1RM(200, 5)).toBeCloseTo(233.3, 1)
  })
})
