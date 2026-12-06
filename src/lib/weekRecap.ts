import type { RawActivityData } from './xp'
import { computeRing, loadRingSegments, type RingSegment } from './dailyRing'

export interface WeekStats {
  monday: string
  sunday: string
  ringDays: number
  activeDays: number
  workouts: number
  sets: number
  prs: number
  moveMiles: number
  sleepAvg: number | null
  waterAvg: number | null
}

function shift(d: string, n: number): string {
  const x = new Date(d + 'T12:00:00')
  x.setDate(x.getDate() + n)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

export function mondayOf(dateStr: string): string {
  const day = new Date(dateStr + 'T12:00:00').getDay()
  return shift(dateStr, day === 0 ? -6 : 1 - day)
}

const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null)

export function computeWeek(
  r: RawActivityData,
  activeDaySet: Set<string>,
  monday: string,
  segments: RingSegment[] = loadRingSegments(),
): WeekStats {
  const sunday = shift(monday, 6)
  const inWeek = (d: string) => d >= monday && d <= sunday

  const ring = computeRing(r, sunday, segments)
  const lifts = r.liftingRows.filter(x => inWeek(x.date))
  const sleepByDate = new Map<string, number>()
  for (const s of r.sleepRows) if (inWeek(s.date) && s.hours_slept) sleepByDate.set(s.date, Math.max(sleepByDate.get(s.date) ?? 0, s.hours_slept))
  const waterByDate = new Map<string, number>()
  for (const w of r.waterRows) if (inWeek(w.date)) waterByDate.set(w.date, (waterByDate.get(w.date) ?? 0) + Number(w.oz))

  const miles =
    r.cardioRows.filter(x => inWeek(x.date)).reduce((s, x) => s + (x.distance_miles ?? 0), 0) +
    r.skateRows.filter(x => inWeek(x.date)).reduce((s, x) => s + (x.miles ?? 0), 0) +
    r.hikeRows.filter(x => inWeek(x.date)).reduce((s, x) => s + (x.distance_miles ?? 0), 0)

  return {
    monday, sunday,
    ringDays: ring.closedDates.filter(inWeek).length,
    activeDays: [...activeDaySet].filter(inWeek).length,
    workouts: new Set(lifts.map(x => x.date)).size,
    sets: lifts.reduce((s, x) => s + (x.sets ?? 1), 0),
    prs: r.prRows.filter(x => inWeek(x.date)).length,
    moveMiles: Math.round(miles * 10) / 10,
    sleepAvg: avg([...sleepByDate.values()]),
    waterAvg: waterByDate.size ? Math.round([...waterByDate.values()].reduce((a, b) => a + b, 0) / waterByDate.size) : null,
  }
}

export function previousMonday(monday: string): string { return shift(monday, -7) }
