// Display-only helpers: they never feed XP, PR detection or strength scores.

export const REP_BRACKETS = [
  { key: '1-3', label: '1-3 reps', min: 1, max: 3 },
  { key: '4-6', label: '4-6 reps', min: 4, max: 6 },
  { key: '7-12', label: '7-12 reps', min: 7, max: 12 },
] as const

export interface BracketRow { weight: number | null; reps: number | null; set_type?: string | null }

/** Heaviest weight lifted for each rep bracket. Warm-ups are ignored. */
export function repBracketBests(rows: BracketRow[]): { label: string; weight: number }[] {
  const out: { label: string; weight: number }[] = []
  for (const b of REP_BRACKETS) {
    let best = 0
    for (const r of rows) {
      if (r.set_type === 'warmup' || !r.weight || !r.reps) continue
      if (r.reps >= b.min && r.reps <= b.max && r.weight > best) best = r.weight
    }
    if (best > 0) out.push({ label: b.label, weight: best })
  }
  return out
}

/** Epley estimate counting reps left in the tank (10 - RPE, capped at 4) as extra reps. Informational only. */
export function rpeAdjustedE1RM(weight: number, reps: number, rpe: number | null | undefined): number | null {
  if (!weight || !reps || rpe == null || rpe < 6 || rpe > 10) return null
  const effective = reps + Math.min(4, Math.max(0, 10 - rpe))
  return Math.round(weight * (1 + effective / 30))
}
