/** Returns a short sentence like "14 hours of sleep" when a value is outside what a person plausibly logs, else null. */
export function unusualValue(kind: 'sleep_hours' | 'water_oz' | 'weight_lb' | 'miles' | 'reps', value: number): string | null {
  if (!Number.isFinite(value)) return null
  switch (kind) {
    case 'sleep_hours': return value > 12 || (value > 0 && value < 2) ? `${trim(value)} hours of sleep` : null
    case 'water_oz':    return value > 200 ? `${trim(value)} oz of water` : null
    case 'weight_lb':   return value > 1000 ? `${trim(value)} lb on the bar` : null
    case 'miles':       return value > 100 ? `${trim(value)} miles` : null
    case 'reps':        return value > 100 ? `${trim(value)} reps` : null
  }
}

function trim(n: number): string {
  return String(Math.round(n * 10) / 10)
}
