export interface PrRow { lift: string; weight: number | null; reps: number | null; sets?: number | null; set_type?: string | null }
export type ExtraPr = 'rep_weight' | 'set_volume'

export const EXTRA_PR_LABEL: Record<ExtraPr, string> = { rep_weight: 'Rep record', set_volume: 'Volume record' }

/**
 * Records beyond the estimated-1RM PR (which earns XP): the heaviest weight ever at this many reps or more,
 * and the biggest single set by weight x reps. Needs prior history for the lift, warm-ups ignored.
 */
export function extraPrs(history: PrRow[], lift: string, weight: number, reps: number, earlierSets: { weight: number; reps: number }[] = []): ExtraPr[] {
  if (!(weight > 0) || !(reps > 0)) return []
  const prior = history.filter(r => r.lift === lift && r.set_type !== 'warmup' && r.weight && r.reps)
  const sets = [...prior.map(r => ({ weight: r.weight as number, reps: r.reps as number })), ...earlierSets.filter(s => s.weight > 0 && s.reps > 0)]
  if (sets.length === 0) return []
  const out: ExtraPr[] = []
  const bestAtReps = Math.max(0, ...sets.filter(s => s.reps >= reps).map(s => s.weight))
  if (weight > bestAtReps) out.push('rep_weight')
  const bestVol = Math.max(0, ...sets.map(s => s.weight * s.reps))
  if (weight * reps > bestVol) out.push('set_volume')
  return out
}
