import { describe, it, expect } from 'vitest'
import { computeRing } from '../dailyRing'
import type { RawActivityData } from '../xp'

const empty = {
  liftingRows: [], cardioRows: [], skateRows: [], hikeRows: [], bbRows: [], pbRows: [], golfRows: [],
  dgRows: [], ttRows: [], poolRows: [], vbRows: [], sbRows: [], sleepRows: [], waterRows: [],
} as unknown as RawActivityData

const segs = ['sleep', 'water', 'move'] as const

describe('computeRing', () => {
  it('closes a day only when every segment is full', () => {
    const r = { ...empty,
      sleepRows: [{ date: '2026-12-05', hours_slept: 7.5 }],
      waterRows: [{ date: '2026-12-05', oz: 64 }],
      cardioRows: [{ date: '2026-12-05' }],
    } as unknown as RawActivityData
    expect(computeRing(r, '2026-12-05', [...segs]).today.closed).toBe(true)
    const partial = { ...r, waterRows: [{ date: '2026-12-05', oz: 40 }] } as unknown as RawActivityData
    const res = computeRing(partial, '2026-12-05', [...segs])
    expect(res.today.closed).toBe(false)
    expect(res.today.water).toBeCloseTo(0.625)
  })

  it('counts a streak back from yesterday when today is still open', () => {
    const day = (d: string) => ({ sleep: { date: d, hours_slept: 8 }, water: { date: d, oz: 64 }, move: { date: d } })
    const days = ['2026-12-03', '2026-12-04'].map(day)
    const r = { ...empty,
      sleepRows: days.map(x => x.sleep), waterRows: days.map(x => x.water), cardioRows: days.map(x => x.move),
    } as unknown as RawActivityData
    const res = computeRing(r, '2026-12-05', [...segs])
    expect(res.current).toBe(2)
    expect(res.best).toBe(2)
  })

  it('respects a reduced segment set', () => {
    const r = { ...empty, waterRows: [{ date: '2026-12-05', oz: 64 }] } as unknown as RawActivityData
    expect(computeRing(r, '2026-12-05', ['water']).today.closed).toBe(true)
  })
})
