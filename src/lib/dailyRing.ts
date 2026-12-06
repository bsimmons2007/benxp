import type { RawActivityData } from './xp'
import { getPref, setPref } from './prefs'

export type RingSegment = 'sleep' | 'water' | 'move'

export const RING_SEGMENTS: RingSegment[] = ['sleep', 'water', 'move']
export const RING_WATER_GOAL = 64

// One goal for the Water page, ring and quick-log. Pref first, then the legacy
// localStorage key the Water page used before the goal was synced.
export function getWaterGoal(): number {
  const pref = Number(getPref<number | null>('waterGoalOz', null))
  if (isFinite(pref) && pref > 0) return pref
  try {
    const legacy = parseInt(localStorage.getItem('youxp-water-goal-oz') ?? '', 10)
    if (isFinite(legacy) && legacy > 0) {
      setPref('waterGoalOz', legacy)   // one-time sync so the extension and push function see it
      return legacy
    }
  } catch { /* storage unavailable */ }
  return RING_WATER_GOAL
}
export const RING_SLEEP_TARGET = 7
// Bonus XP only counts from this date forward so a deploy never rewrites past levels.
export const RING_START = '2026-12-05'

export function loadRingSegments(): RingSegment[] {
  const saved = getPref<RingSegment[] | null>('ringSegments', null)
  const valid = (saved ?? []).filter((s): s is RingSegment => RING_SEGMENTS.includes(s))
  return valid.length ? valid : RING_SEGMENTS
}

export interface RingToday {
  sleep: number      // 0..1
  water: number      // 0..1
  move: number       // 0..1
  sleepHours: number | null
  waterOz: number
  closed: boolean
}

export interface RingResult {
  today: RingToday
  segments: RingSegment[]
  closedDates: string[]
  current: number
  best: number
}

function shiftDay(d: string, delta: number): string {
  const x = new Date(d + 'T12:00:00')
  x.setDate(x.getDate() + delta)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
const prevDay = (d: string) => shiftDay(d, -1)

export function computeRing(r: RawActivityData, todayStr: string, segments: RingSegment[]): RingResult {
  const sleepByDate = new Map<string, number>()
  for (const s of r.sleepRows) {
    sleepByDate.set(s.date, Math.max(sleepByDate.get(s.date) ?? 0, s.hours_slept ?? 0.01))
  }
  const waterByDate = new Map<string, number>()
  for (const w of r.waterRows) waterByDate.set(w.date, (waterByDate.get(w.date) ?? 0) + Number(w.oz))

  const moveDates = new Set<string>([
    ...r.liftingRows.map(x => x.date), ...r.cardioRows.map(x => x.date), ...r.skateRows.map(x => x.date),
    ...r.hikeRows.map(x => x.date), ...r.bbRows.map(x => x.date), ...r.pbRows.map(x => x.date),
    ...r.golfRows.map(x => x.date), ...r.dgRows.map(x => x.date), ...r.ttRows.map(x => x.date),
    ...r.poolRows.map(x => x.date), ...r.vbRows.map(x => x.date), ...r.sbRows.map(x => x.date),
  ])

  const frac = (date: string) => ({
    sleep: sleepByDate.has(date) ? 1 : 0,
    water: Math.min(1, (waterByDate.get(date) ?? 0) / getWaterGoal()),
    move:  moveDates.has(date) ? 1 : 0,
  })
  const isClosed = (f: { sleep: number; water: number; move: number }) => segments.every(s => f[s] >= 1)

  const dates = new Set<string>([...sleepByDate.keys(), ...waterByDate.keys(), ...moveDates])
  const closed = new Set<string>()
  for (const d of dates) if (isClosed(frac(d))) closed.add(d)

  let current = 0
  let d = closed.has(todayStr) ? todayStr : prevDay(todayStr)
  while (closed.has(d)) { current++; d = prevDay(d) }

  let best = 0
  for (const c of closed) {
    if (closed.has(prevDay(c))) continue
    let n = 0, x = c
    while (closed.has(x)) { n++; x = shiftDay(x, 1) }
    best = Math.max(best, n)
  }

  const f = frac(todayStr)
  return {
    today: {
      ...f,
      sleepHours: sleepByDate.get(todayStr) && sleepByDate.get(todayStr)! > 0.05 ? sleepByDate.get(todayStr)! : null,
      waterOz: waterByDate.get(todayStr) ?? 0,
      closed: isClosed(f),
    },
    segments,
    closedDates: [...closed].sort(),
    current,
    best,
  }
}
