export interface WeekIntake {
  weekStart: string
  avgCals: number | null
  loggedDays: number
  trendWeight: number | null
}

const DAY = 86400000
const toMs = (d: string) => new Date(d + 'T12:00:00').getTime()
const toStr = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Time-aware EMA: each weigh-in moves the trend by 1-(1-alpha)^gapDays. Input need not be sorted. */
export function weightEma(points: { date: string; weight: number }[], alpha = 0.1): { date: string; value: number }[] {
  const sorted = [...points].filter(p => Number.isFinite(p.weight)).sort((a, b) => a.date.localeCompare(b.date))
  const out: { date: string; value: number }[] = []
  let prev: number | null = null
  let prevMs = 0
  for (const p of sorted) {
    const ms = toMs(p.date)
    if (prev == null) prev = p.weight
    else {
      const gap = Math.max(1, Math.round((ms - prevMs) / DAY))
      const a = 1 - Math.pow(1 - alpha, gap)
      prev = prev + a * (p.weight - prev)
    }
    prevMs = ms
    out.push({ date: p.date, value: Math.round(prev * 100) / 100 })
  }
  return out
}

/** Trailing 7-day windows ending at `endDate` (inclusive), oldest first. Calorie avg is per logged day. */
export function weeklyIntake(
  meals: { date: string; calories: number }[],
  weights: { date: string; weight: number }[],
  endDate: string,
  weeks = 12,
): WeekIntake[] {
  const calsByDate: Record<string, number> = {}
  for (const m of meals) calsByDate[m.date] = (calsByDate[m.date] ?? 0) + (m.calories || 0)
  const ema = weightEma(weights)
  const endMs = toMs(endDate)
  const out: WeekIntake[] = []
  for (let w = weeks - 1; w >= 0; w--) {
    const wEnd = endMs - w * 7 * DAY
    const days: string[] = []
    for (let i = 6; i >= 0; i--) days.push(toStr(wEnd - i * DAY))
    const logged = days.filter(d => (calsByDate[d] ?? 0) > 0)
    const sum = logged.reduce((s, d) => s + calsByDate[d], 0)
    const endStr = days[6]
    let tw: number | null = null
    for (const e of ema) { if (e.date <= endStr) tw = e.value; else break }
    out.push({
      weekStart: days[0],
      avgCals: logged.length ? Math.round(sum / logged.length) : null,
      loggedDays: logged.length,
      trendWeight: tw,
    })
  }
  return out
}

/** Weeks with at least 3 logged days count as usable. */
export function hasEnoughIntake(rows: WeekIntake[]): boolean {
  return rows.filter(r => r.avgCals != null && r.loggedDays >= 3).length >= 2
}

export function intakeInsight(rows: WeekIntake[]): string {
  const usable = rows.filter(r => r.avgCals != null && r.loggedDays >= 3)
  if (usable.length < 2) return ''
  const avg = Math.round(usable.reduce((s, r) => s + (r.avgCals as number), 0) / usable.length)
  const kcal = `avg ${avg.toLocaleString('en-US')} kcal/day`
  const wts = rows.filter(r => r.trendWeight != null)
  if (wts.length < 2) return kcal
  const first = wts[0], last = wts[wts.length - 1]
  const spanWeeks = (toMs(last.weekStart) - toMs(first.weekStart)) / (7 * DAY)
  if (spanWeeks < 1) return kcal
  const slope = ((last.trendWeight as number) - (first.trendWeight as number)) / spanWeeks
  const r = Math.round(slope * 10) / 10
  if (r === 0) return `${kcal}, weight trend flat`
  return `${kcal}, weight trend ${r > 0 ? '+' : '-'}${Math.abs(r).toFixed(1)} lb/week`
}
