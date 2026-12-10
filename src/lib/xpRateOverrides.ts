import { XP_RATES } from './xp'
import { getPref, setPref } from './prefs'

export type EditableRate = 'per_set' | 'workout_day' | 'new_pr' | 'book_finished' | 'cardio_run_per_mile' | 'sleep_log' | 'water_goal_reached' | 'mood_log'

export const EDITABLE_RATES: { key: EditableRate; label: string }[] = [
  { key: 'per_set', label: 'Gym set' },
  { key: 'workout_day', label: 'Workout day' },
  { key: 'new_pr', label: 'New PR' },
  { key: 'book_finished', label: 'Book finished' },
  { key: 'cardio_run_per_mile', label: 'Cardio mile' },
  { key: 'sleep_log', label: 'Sleep log' },
  { key: 'water_goal_reached', label: 'Water goal' },
  { key: 'mood_log', label: 'Mood log' },
]

const DEFAULTS: Record<EditableRate, number> = EDITABLE_RATES.reduce((o, r) => ({ ...o, [r.key]: XP_RATES[r.key] }), {} as Record<EditableRate, number>)

export const MAX_RATE_MULTIPLIER = 2

export function maxRate(key: EditableRate): number {
  return DEFAULTS[key] * MAX_RATE_MULTIPLIER
}

export function defaultRates(): Record<EditableRate, number> {
  return { ...DEFAULTS }
}

export function loadRateOverrides(): Partial<Record<EditableRate, number>> {
  return getPref<Partial<Record<EditableRate, number>>>('xpRateOverrides', {})
}

/** Mutates the live XP_RATES so every XP computation picks the overrides up. Safe to call repeatedly. */
export function applyXpRateOverrides(): void {
  const o = loadRateOverrides()
  for (const r of EDITABLE_RATES) {
    const v = o[r.key]
    XP_RATES[r.key] = typeof v === 'number' && v >= 0 ? Math.min(v, maxRate(r.key)) : DEFAULTS[r.key]
  }
}

export function saveRateOverrides(rates: Record<EditableRate, number>): void {
  const diff: Partial<Record<EditableRate, number>> = {}
  for (const r of EDITABLE_RATES) {
    const v = Math.min(rates[r.key], maxRate(r.key))
    if (v !== DEFAULTS[r.key]) diff[r.key] = v
  }
  setPref('xpRateOverrides', diff)
  applyXpRateOverrides()
}

// Apply any saved overrides as soon as this module is first imported.
applyXpRateOverrides()
