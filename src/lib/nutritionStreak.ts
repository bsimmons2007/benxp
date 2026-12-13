function shift(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T12:00:00')
  d.setDate(d.getDate() + days)
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

/** Consecutive days with at least one meal logged, ending today or yesterday (today not yet logged keeps it alive). No freeze tokens. */
export function nutritionStreak(mealDates: string[], todayStr: string): { days: number; loggedToday: boolean } {
  const set = new Set(mealDates)
  const loggedToday = set.has(todayStr)
  let cursor = loggedToday ? todayStr : shift(todayStr, -1)
  let days = 0
  while (set.has(cursor)) {
    days++
    cursor = shift(cursor, -1)
  }
  return { days, loggedToday }
}
