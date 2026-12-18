export interface ProgRow { lift: string; date: string; weight: number | null; reps: number | null; sets?: number | null; set_type?: string | null }

export interface Suggestion { lastDate: string; lastWeight: number; lastReps: number; nextWeight: number; nextReps: number; why: 'add_weight' | 'add_rep' }

/** Reps at which we call a weight "owned" and suggest going up. */
export const TOP_REPS = 8

/**
 * Double progression from the most recent session of a lift (weights in pounds).
 * Every working set hit TOP_REPS+ reps: add weight. Otherwise: same weight, one more rep than the weakest set.
 * `step` is the smallest jump in pounds (5 lb or 2.5 kg = 5.51 lb).
 */
export function suggestNext(rows: ProgRow[], lift: string, step = 5): Suggestion | null {
  const work = rows.filter(r => r.lift === lift && r.set_type !== 'warmup' && r.weight && r.reps)
  if (!work.length) return null
  const lastDate = work.reduce((d, r) => (r.date > d ? r.date : d), '')
  const day = work.filter(r => r.date === lastDate)
  const topWeight = Math.max(...day.map(r => r.weight as number))
  const atTop = day.filter(r => r.weight === topWeight)
  const minReps = Math.min(...atTop.map(r => r.reps as number))
  const maxReps = Math.max(...atTop.map(r => r.reps as number))
  if (minReps >= TOP_REPS) {
    return { lastDate, lastWeight: topWeight, lastReps: minReps, nextWeight: topWeight + step, nextReps: Math.max(5, Math.round(TOP_REPS * 0.7)), why: 'add_weight' }
  }
  return { lastDate, lastWeight: topWeight, lastReps: maxReps, nextWeight: topWeight, nextReps: minReps + 1, why: 'add_rep' }
}
