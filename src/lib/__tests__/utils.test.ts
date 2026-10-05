import { describe, it, expect } from 'vitest'
import { isNextCalendarDay } from '../utils'

describe('isNextCalendarDay', () => {
  it('detects consecutive days', () => {
    expect(isNextCalendarDay('2026-07-05', '2026-07-06')).toBe(true)
  })
  it('rejects gaps, repeats and reversed order', () => {
    expect(isNextCalendarDay('2026-07-05', '2026-07-07')).toBe(false)
    expect(isNextCalendarDay('2026-07-05', '2026-07-05')).toBe(false)
    expect(isNextCalendarDay('2026-07-06', '2026-07-05')).toBe(false)
  })
  it('crosses month and year boundaries', () => {
    expect(isNextCalendarDay('2026-01-31', '2026-02-01')).toBe(true)
    expect(isNextCalendarDay('2025-12-31', '2026-01-01')).toBe(true)
    expect(isNextCalendarDay('2024-02-28', '2024-02-29')).toBe(true)
  })
  it('holds across US DST transitions', () => {
    expect(isNextCalendarDay('2026-03-07', '2026-03-08')).toBe(true)
    expect(isNextCalendarDay('2026-03-08', '2026-03-09')).toBe(true)
    expect(isNextCalendarDay('2026-10-31', '2026-11-01')).toBe(true)
    expect(isNextCalendarDay('2026-11-01', '2026-11-02')).toBe(true)
  })
})
