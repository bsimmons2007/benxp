import type { RawActivityData } from '../../lib/xp'
import { isNextCalendarDay } from '../../lib/utils'

export interface WrappedData {
  year: string
  activeDayCount: number
  categories: { label: string; count: number; unit: string }[]
  miles: { total: number; parts: { label: string; miles: number }[] }
  longestStreak: { length: number; start: string; end: string } | null
  busiest: { date: string; count: number } | null
  prs: number
  books: { count: number; bestMonth: string | null }
  workouts: number
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export function shortDate(d: string) { return `${SHORT[parseInt(d.slice(5, 7)) - 1]} ${parseInt(d.slice(8))}` }

const round1 = (n: number) => Math.round(n * 10) / 10

export function buildWrapped(r: RawActivityData, activeDays: Set<string>, year: string): WrappedData {
  const inYear = (d: string | null | undefined): d is string => !!d && d.startsWith(year)
  const yearDays = [...activeDays].filter(inYear).sort()

  const workoutDays = new Set(r.liftingRows.filter(x => inYear(x.date)).map(x => x.date))
  const cardio = r.cardioRows.filter(x => inYear(x.date))
  const sleep = r.sleepRows.filter(x => inYear(x.date))
  const sportRows = [r.bbRows, r.pbRows, r.golfRows, r.dgRows, r.hikeRows, r.ttRows, r.chessRows, r.poolRows, r.vbRows, r.sbRows]
  const sports = sportRows.reduce((s, rows) => s + rows.filter(x => inYear(x.date)).length, 0)
  const fortnite = r.gameRows.filter(x => inYear(x.date)).length
  const booksDone = r.bookRows.filter(x => inYear(x.date_finished))

  const categories = [
    { label: 'Lifting', count: workoutDays.size, unit: 'days' },
    { label: 'Cardio', count: cardio.length, unit: 'sessions' },
    { label: 'Sleep', count: sleep.length, unit: 'nights' },
    { label: 'Sports', count: sports, unit: 'games' },
    { label: 'Gaming', count: fortnite, unit: 'games' },
    { label: 'Reading', count: booksDone.length, unit: 'books' },
  ].filter(c => c.count > 0).sort((a, b) => b.count - a.count)

  const byActivity = new Map<string, number>()
  for (const c of cardio) byActivity.set(c.activity, (byActivity.get(c.activity) ?? 0) + (c.distance_miles ?? 0))
  const parts = [...byActivity.entries()].map(([k, v]) => ({ label: k.charAt(0).toUpperCase() + k.slice(1), miles: round1(v) }))
  const skate = r.skateRows.filter(x => inYear(x.date)).reduce((s, x) => s + (x.miles ?? 0), 0)
  const hike = r.hikeRows.filter(x => inYear(x.date)).reduce((s, x) => s + (x.distance_miles ?? 0), 0)
  if (skate > 0) parts.push({ label: 'Skate', miles: round1(skate) })
  if (hike > 0) parts.push({ label: 'Hiking', miles: round1(hike) })
  const milesParts = parts.filter(p => p.miles > 0).sort((a, b) => b.miles - a.miles)
  const milesTotal = round1(milesParts.reduce((s, p) => s + p.miles, 0))

  let longest: WrappedData['longestStreak'] = null
  let runStart = ''
  let run = 0
  yearDays.forEach((d, i) => {
    if (i > 0 && isNextCalendarDay(yearDays[i - 1], d)) run++
    else { run = 1; runStart = d }
    if (!longest || run > longest.length) longest = { length: run, start: runStart, end: d }
  })

  const perDay = new Map<string, number>()
  const bump = (d: string) => perDay.set(d, (perDay.get(d) ?? 0) + 1)
  r.liftingRows.forEach(x => inYear(x.date) && bump(x.date))
  cardio.forEach(x => bump(x.date))
  sleep.forEach(x => bump(x.date))
  r.moodRows.forEach(x => inYear(x.date) && bump(x.date))
  r.skateRows.forEach(x => inYear(x.date) && bump(x.date))
  r.gameRows.forEach(x => inYear(x.date) && bump(x.date))
  sportRows.forEach(rows => rows.forEach(x => inYear(x.date) && bump(x.date)))
  let busiest: WrappedData['busiest'] = null
  for (const [date, count] of perDay) if (!busiest || count > busiest.count) busiest = { date, count }

  const monthCounts = new Map<number, number>()
  for (const b of booksDone) { const m = parseInt(b.date_finished!.slice(5, 7)) - 1; monthCounts.set(m, (monthCounts.get(m) ?? 0) + 1) }
  let bestMonth: string | null = null
  let bestN = 0
  for (const [m, n] of monthCounts) if (n > bestN) { bestN = n; bestMonth = MONTHS[m] }

  return {
    year,
    activeDayCount: yearDays.length,
    categories,
    miles: { total: milesTotal, parts: milesParts },
    longestStreak: longest,
    busiest,
    prs: r.prRows.filter(x => inYear(x.date)).length,
    books: { count: booksDone.length, bestMonth: booksDone.length > 1 ? bestMonth : null },
    workouts: workoutDays.size,
  }
}
