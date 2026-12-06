import { describe, it, expect } from 'vitest'
import { computeWeek, mondayOf, previousMonday } from '../weekRecap'
import type { RawActivityData } from '../xp'

const empty = {
  liftingRows: [], prRows: [], skateRows: [], cardioRows: [], hikeRows: [], bbRows: [], pbRows: [], golfRows: [],
  dgRows: [], ttRows: [], poolRows: [], vbRows: [], sbRows: [], sleepRows: [], waterRows: [],
} as unknown as RawActivityData

describe('weekRecap', () => {
  it('finds the Monday of a week, including Sundays', () => {
    expect(mondayOf('2026-12-05')).toBe('2026-11-30') // Saturday
    expect(mondayOf('2026-12-06')).toBe('2026-11-30') // Sunday
    expect(mondayOf('2026-11-30')).toBe('2026-11-30')
    expect(previousMonday('2026-11-30')).toBe('2026-11-23')
  })

  it('summarises only rows inside the week', () => {
    const r = { ...empty,
      liftingRows: [
        { date: '2026-11-30', sets: 4 }, { date: '2026-11-30', sets: 3 }, { date: '2026-12-02', sets: 5 },
        { date: '2026-11-29', sets: 9 },
      ],
      prRows: [{ date: '2026-12-02', lift: 'Bench', est_1rm: 200 }],
      cardioRows: [{ date: '2026-12-01', distance_miles: 3 }],
      sleepRows: [{ date: '2026-12-01', hours_slept: 8 }, { date: '2026-12-02', hours_slept: 6 }],
      waterRows: [{ date: '2026-12-01', oz: 64 }],
    } as unknown as RawActivityData
    const w = computeWeek(r, new Set(['2026-11-30', '2026-12-01']), '2026-11-30', ['sleep', 'water', 'move'])
    expect(w.workouts).toBe(2)
    expect(w.sets).toBe(12)
    expect(w.prs).toBe(1)
    expect(w.moveMiles).toBe(3)
    expect(w.sleepAvg).toBe(7)
    expect(w.waterAvg).toBe(64)
    expect(w.activeDays).toBe(2)
    expect(w.ringDays).toBe(1)
  })
})
