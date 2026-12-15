// Rough training-burn estimates for display only. Never feeds XP, targets or achievements.
import type { RawActivityData } from './xp'

const DEFAULT_LB = 170
const PER_LB_MILE: Record<string, number> = { run: 0.75, walk: 0.53, bike: 0.3, swim: 2.1 }
const OTHER_PER_LB_MILE = 0.5
const HIKE_PER_LB_MILE = 0.7
const HIKE_PER_LB_FT = 0.0006
const SKATE_PER_LB_MILE = 0.45
const KCAL_PER_LIFT_SET = 10

type Rows = Pick<RawActivityData, 'liftingRows' | 'cardioRows' | 'hikeRows' | 'skateRows'>

/** Estimated kcal burned by logged training on one date. Zero when nothing was logged. */
export function burnOn(r: Partial<Rows> | null | undefined, date: string, weightLb: number | null | undefined): number {
  if (!r) return 0
  const lb = weightLb && weightLb > 0 ? weightLb : DEFAULT_LB
  let kcal = 0
  for (const x of r.cardioRows ?? []) if (x.date === date) kcal += (x.distance_miles ?? 0) * lb * (PER_LB_MILE[x.activity] ?? OTHER_PER_LB_MILE)
  for (const x of r.hikeRows ?? []) if (x.date === date) kcal += lb * ((x.distance_miles ?? 0) * HIKE_PER_LB_MILE + (x.elevation_gain_ft ?? 0) * HIKE_PER_LB_FT)
  for (const x of r.skateRows ?? []) if (x.date === date) kcal += (x.miles ?? 0) * lb * SKATE_PER_LB_MILE
  kcal += (r.liftingRows ?? []).filter(x => x.date === date && x.set_type !== 'warmup').length * KCAL_PER_LIFT_SET
  return Math.round(kcal)
}
