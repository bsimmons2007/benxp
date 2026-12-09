import { describe, it, expect } from 'vitest'
import { toDisplayWeight, fromDisplayWeight, parseWeightInput, weightInputValue, fmtWeight, toDisplayDistance, fromDisplayDistance } from '../units'

describe('weight units', () => {
  it('leaves pounds untouched', () => {
    expect(toDisplayWeight(225, 'lb')).toBe(225)
    expect(fromDisplayWeight(225, 'lb')).toBe(225)
    expect(parseWeightInput('135.5', 'lb')).toBe(135.5)
  })
  it('converts kg both ways', () => {
    expect(toDisplayWeight(225, 'kg')).toBe(102.1)
    expect(fromDisplayWeight(100, 'kg')).toBeCloseTo(220.46, 1)
    expect(parseWeightInput('100', 'kg')).toBeCloseTo(220.46, 1)
  })
  it('round trips a typed kg value to the same display', () => {
    for (const kg of [20, 42.5, 60, 100, 142.5]) {
      expect(toDisplayWeight(fromDisplayWeight(kg, 'kg'), 'kg')).toBe(kg)
    }
  })
  it('handles blanks', () => {
    expect(Number.isNaN(parseWeightInput('', 'kg'))).toBe(true)
    expect(weightInputValue(null, 'kg')).toBe('')
    expect(fmtWeight(undefined)).toBe('-')
  })
  it('formats', () => {
    expect(fmtWeight(225, 'lb')).toBe('225 lb')
    expect(fmtWeight(225, 'kg')).toBe('102.1 kg')
  })
})

describe('distance units', () => {
  it('converts km both ways', () => {
    expect(toDisplayDistance(3.1, 'km')).toBe(4.99)
    expect(fromDisplayDistance(5, 'km')).toBeCloseTo(3.1069, 3)
    expect(toDisplayDistance(2, 'mi')).toBe(2)
  })
})

import { toDisplayPace, fromDisplayPace, fromDisplayDistance as fdd, toDisplayDistance as tdd } from '../units'
describe('distance and pace', () => {
  it('km round trip and pace', () => {
    expect(fdd(5, 'km')).toBeCloseTo(3.1069, 3)
    expect(tdd(fdd(10, 'km'), 'km')).toBe(10)
    expect(toDisplayPace(8, 'km')).toBeCloseTo(4.97, 2)
    expect(toDisplayPace(8, 'mi')).toBe(8)
    expect(fromDisplayPace(toDisplayPace(8, 'km'), 'km')).toBeCloseTo(8, 1)
  })
})
