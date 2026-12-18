import { describe, it, expect, beforeEach, vi } from 'vitest'
import { secsLeft, fmtClock, getRestSecs, setRestSecs, DEFAULT_REST_SECS } from '../restTimer'

describe('rest timer math', () => {
  it('counts down from an absolute end time and never goes negative', () => {
    expect(secsLeft(10_000, 4_500)).toBe(6)
    expect(secsLeft(10_000, 9_999)).toBe(1)
    expect(secsLeft(10_000, 10_000)).toBe(0)
    expect(secsLeft(10_000, 50_000)).toBe(0)
  })
  it('formats clocks', () => {
    expect(fmtClock(125)).toBe('2:05')
    expect(fmtClock(60)).toBe('1:00')
    expect(fmtClock(-3)).toBe('0:00')
  })
})

describe('rest length preference', () => {
  beforeEach(() => {
    const m = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, removeItem: (k: string) => { m.delete(k) } })
  })
  it('falls back to the default and clamps stored values', () => {
    expect(getRestSecs()).toBe(DEFAULT_REST_SECS)
    setRestSecs(90)
    expect(getRestSecs()).toBe(90)
    setRestSecs(5000)
    expect(getRestSecs()).toBe(600)
  })
})
