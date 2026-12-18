const KEY = 'youxp-rest-secs'
export const REST_CHOICES = [60, 90, 120, 180, 240] as const
export const DEFAULT_REST_SECS = 120

export function getRestSecs(): number {
  try {
    const v = Number(localStorage.getItem(KEY))
    return v >= 15 && v <= 600 ? v : DEFAULT_REST_SECS
  } catch { return DEFAULT_REST_SECS }
}

export function setRestSecs(v: number): void {
  try { localStorage.setItem(KEY, String(Math.max(15, Math.min(600, Math.round(v))))) } catch { /* ignore */ }
}

/** Whole seconds left until an absolute end time (timestamps survive the phone sleeping; intervals do not). */
export function secsLeft(endAt: number, now: number): number {
  return Math.max(0, Math.ceil((endAt - now) / 1000))
}

export function fmtClock(secs: number): string {
  const s = Math.max(0, Math.round(secs))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
