import { describe, it, expect } from 'vitest'
import { platesFor, warmupSets, roundTo } from '../plates'

describe('plate calculator', () => {
  it('loads 225 lb as two 45s a side', () => {
    const r = platesFor(225, 'lb')
    expect(r.perSide).toEqual([45, 45])
    expect(r.short).toBe(0)
  })
  it('handles 135 and small plates', () => {
    expect(platesFor(135, 'lb').perSide).toEqual([45])
    expect(platesFor(95, 'lb').perSide).toEqual([25])
    expect(platesFor(60, 'kg').perSide).toEqual([20])
  })
  it('reports what it cannot make', () => {
    expect(platesFor(46, 'lb').short).toBe(1)
    expect(platesFor(30, 'lb').perSide).toEqual([])
  })
})

describe('warm-up ramp', () => {
  it('ramps from the bar up to under the working weight', () => {
    const w = warmupSets(225, 'lb')
    expect(w[0]).toEqual({ weight: 45, reps: 10 })
    expect(w.every((s, i) => i === 0 || s.weight > w[i - 1].weight)).toBe(true)
    expect(w.every(s => s.weight < 225)).toBe(true)
  })
  it('skips warm-ups for light weights and rounds', () => {
    expect(warmupSets(45, 'lb')).toEqual([])
    expect(roundTo(137, 'lb')).toBe(135)
    expect(roundTo(41, 'kg')).toBe(40)
  })
})
