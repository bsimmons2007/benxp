import { shiftDate } from './mealQuick'

export interface ReportMeal { date: string; name: string | null; calories: number; protein_g: number | null; fiber_g?: number | null; sodium_mg?: number | null }

export interface WeekStats {
  daysLogged: number
  avgCalories: number
  avgProtein: number
  proteinHitDays: number
  avgFiber: number | null
  avgSodium: number | null
}

export interface WeeklyReport { week: WeekStats; prev: WeekStats; topFoods: { name: string; count: number }[]; start: string; end: string }

function stats(meals: ReportMeal[], proteinTarget: number): WeekStats {
  const days = new Map<string, { cal: number; pro: number; fib: number; fibSeen: boolean; sod: number; sodSeen: boolean }>()
  for (const m of meals) {
    if (!(m.calories > 0)) continue
    const d = days.get(m.date) ?? { cal: 0, pro: 0, fib: 0, fibSeen: false, sod: 0, sodSeen: false }
    d.cal += m.calories
    d.pro += m.protein_g ?? 0
    if (m.fiber_g != null) { d.fib += m.fiber_g; d.fibSeen = true }
    if (m.sodium_mg != null) { d.sod += m.sodium_mg; d.sodSeen = true }
    days.set(m.date, d)
  }
  const n = days.size
  const all = [...days.values()]
  const avg = (f: (d: (typeof all)[number]) => number, list = all) => (list.length ? Math.round(list.reduce((s, d) => s + f(d), 0) / list.length) : 0)
  const withFib = all.filter(d => d.fibSeen)
  const withSod = all.filter(d => d.sodSeen)
  return {
    daysLogged: n,
    avgCalories: avg(d => d.cal),
    avgProtein: avg(d => d.pro),
    proteinHitDays: proteinTarget > 0 ? all.filter(d => d.pro >= proteinTarget * 0.9).length : 0,
    avgFiber: withFib.length ? avg(d => d.fib, withFib) : null,
    avgSodium: withSod.length ? avg(d => d.sod, withSod) : null,
  }
}

/** The 7 days ending `end` (inclusive) against the 7 before, plus the most-logged foods. Zero-calorie rows are ignored. */
export function weeklyReport(meals: ReportMeal[], end: string, proteinTarget: number): WeeklyReport {
  const start = shiftDate(end, -6)
  const prevStart = shiftDate(end, -13)
  const prevEnd = shiftDate(end, -7)
  const cur = meals.filter(m => m.date >= start && m.date <= end)
  const prev = meals.filter(m => m.date >= prevStart && m.date <= prevEnd)
  const counts = new Map<string, number>()
  for (const m of cur) {
    const name = (m.name ?? '').trim()
    if (!name || !(m.calories > 0)) continue
    const k = name.toLowerCase()
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  const display = new Map<string, string>()
  for (const m of cur) { const nm = (m.name ?? '').trim(); if (nm && !display.has(nm.toLowerCase())) display.set(nm.toLowerCase(), nm) }
  const topFoods = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).filter(([, c]) => c >= 2).map(([k, c]) => ({ name: display.get(k) ?? k, count: c }))
  return { week: stats(cur, proteinTarget), prev: stats(prev, proteinTarget), topFoods, start, end }
}
