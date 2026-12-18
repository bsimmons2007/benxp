import type { RawActivityData } from './xp'
import { getPref, setPref } from './prefs'

export type RingSegment = 'sleep' | 'water' | 'mood' | 'move' | 'fuel'

// Every segment a user can switch on. Fuel (meals logged) is opt-in, so the default set stays the original four.
export const RING_SEGMENTS: RingSegment[] = ['sleep', 'water', 'mood', 'move', 'fuel']
export const DEFAULT_RING_SEGMENTS: RingSegment[] = ['sleep', 'water', 'mood', 'move']
export const RING_FUEL_MEALS = 3
/** Meals needed to fill the Meals segment (setting, 2 to 4). */
export function getFuelMeals(): number {
  const n = Math.round(Number(getPref<number>('ringMeals', RING_FUEL_MEALS)))
  return n >= 2 && n <= 4 ? n : RING_FUEL_MEALS
}
// Fuel only counts toward a closed day from this date, so switching it on never rewrites past days.
export const RING_FUEL_START = '2026-12-13'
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
// Mood became a ring segment on this date; earlier days keep the old sleep+water+move rule.
export const RING_MOOD_START = '2026-12-08'
// A rest day waives the Move segment. Capped per Mon-Sun week so it cannot be claimed every day.
export const REST_DAYS_PER_WEEK = 2

export function loadRingSegments(): RingSegment[] {
  const saved = getPref<RingSegment[] | null>('ringSegments', null)
  const valid = (saved ?? []).filter((s): s is RingSegment => RING_SEGMENTS.includes(s))
  return valid.length ? valid : DEFAULT_RING_SEGMENTS
}

export interface RingToday {
  sleep: number      // 0..1
  water: number      // 0..1
  mood: number       // 0..1
  move: number       // 0..1 (1 on a rest day)
  fuel: number       // 0..1 (meals logged / RING_FUEL_MEALS)
  meals: number
  rest: boolean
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
  restLeft: number   // rest days still available this week
}

function shiftDay(d: string, delta: number): string {
  const x = new Date(d + 'T12:00:00')
  x.setDate(x.getDate() + delta)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
const prevDay = (d: string) => shiftDay(d, -1)

export function weekStartOf(d: string): string {
  const x = new Date(d + 'T12:00:00')
  return shiftDay(d, -((x.getDay() + 6) % 7))
}

/** Only the first REST_DAYS_PER_WEEK marked days in each Mon-Sun week count, whatever the stored list says. */
export function validRestDates(dates: string[]): Set<string> {
  const perWeek = new Map<string, number>()
  const ok = new Set<string>()
  for (const d of [...new Set(dates)].sort()) {
    const wk = weekStartOf(d)
    const n = perWeek.get(wk) ?? 0
    if (n < REST_DAYS_PER_WEEK) { ok.add(d); perWeek.set(wk, n + 1) }
  }
  return ok
}

export function getRestDates(): string[] {
  const v = getPref<string[] | null>('ringRestDates', null)
  return Array.isArray(v) ? v.filter(d => typeof d === 'string') : []
}

export function restLeftThisWeek(todayStr: string, dates: string[] = getRestDates()): number {
  const wk = weekStartOf(todayStr)
  const used = [...validRestDates(dates)].filter(d => weekStartOf(d) === wk).length
  return Math.max(0, REST_DAYS_PER_WEEK - used)
}

/** Marks today as a rest day. Refuses past the weekly cap. */
export function markRestDay(todayStr: string): 'ok' | 'capped' {
  const cur = getRestDates()
  if (cur.includes(todayStr)) return 'ok'
  if (restLeftThisWeek(todayStr, cur) <= 0) return 'capped'
  const keep = cur.filter(d => d >= shiftDay(todayStr, -120))
  setPref('ringRestDates', [...keep, todayStr])
  return 'ok'
}

export function unmarkRestDay(todayStr: string): void {
  setPref('ringRestDates', getRestDates().filter(d => d !== todayStr))
}

export function computeRing(r: RawActivityData, todayStr: string, segments: RingSegment[], restDates: string[] = getRestDates()): RingResult {
  const rest = validRestDates(restDates)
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

  const moodDates = new Set<string>((r.moodRows ?? []).map(x => x.date))
  const mealsByDate = new Map<string, number>()
  for (const m of r.mealRows ?? []) if (m.calories > 0) mealsByDate.set(m.date, (mealsByDate.get(m.date) ?? 0) + 1)

  const frac = (date: string) => ({
    sleep: sleepByDate.has(date) ? 1 : 0,
    water: Math.min(1, (waterByDate.get(date) ?? 0) / getWaterGoal()),
    mood:  moodDates.has(date) ? 1 : 0,
    move:  moveDates.has(date) || rest.has(date) ? 1 : 0,
    fuel:  Math.min(1, (mealsByDate.get(date) ?? 0) / getFuelMeals()),
  })
  const needed = (date: string) => segments.filter(s => (s !== 'mood' || date >= RING_MOOD_START) && (s !== 'fuel' || date >= RING_FUEL_START))
  const isClosed = (f: Record<RingSegment, number>, date: string) => { const nd = needed(date); return nd.length > 0 && nd.every(s => f[s] >= 1) }

  const dates = new Set<string>([...sleepByDate.keys(), ...waterByDate.keys(), ...moodDates, ...moveDates, ...mealsByDate.keys()])
  const closed = new Set<string>()
  // future-dated logs never close a day (they would farm ring XP and the streak)
  for (const d of dates) if (d <= todayStr && isClosed(frac(d), d)) closed.add(d)

  // Gentle day: a day with at least half its segments done keeps the streak alive (it adds no count),
  // at most once per 7 days, so one rough day does not erase a long run. XP still needs a fully closed day.
  const isGentle = (date: string) => {
    const need = needed(date)
    if (!need.length) return false
    const ff = frac(date)
    return need.filter(sg => ff[sg] >= 1).length * 2 >= need.length
  }
  let current = 0
  let d = closed.has(todayStr) ? todayStr : prevDay(todayStr)
  let lastGentle = ''
  for (;;) {
    if (closed.has(d)) { current++; d = prevDay(d); continue }
    if (current > 0 && d <= todayStr && isGentle(d) && (!lastGentle || lastGentle >= shiftDay(d, 7))) {
      lastGentle = d; d = prevDay(d); continue
    }
    break
  }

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
      rest: rest.has(todayStr),
      sleepHours: sleepByDate.get(todayStr) && sleepByDate.get(todayStr)! > 0.05 ? sleepByDate.get(todayStr)! : null,
      waterOz: waterByDate.get(todayStr) ?? 0,
      meals: mealsByDate.get(todayStr) ?? 0,
      closed: isClosed(f, todayStr),
    },
    segments,
    closedDates: [...closed].sort(),
    current,
    best,
    restLeft: restLeftThisWeek(todayStr, restDates),
  }
}
