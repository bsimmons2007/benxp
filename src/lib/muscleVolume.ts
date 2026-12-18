import { MUSCLES, normaliseLiftName, type ActivationRow } from './muscleScore'

export interface VolRow { date: string; lift: string; sets: number | null; set_type?: string | null }

/** A muscle counts a full set when the lift mainly works it, half a set when it assists. */
export const PRIMARY_ACTIVATION = 0.5
export const SECONDARY_ACTIVATION = 0.2

export function setCredit(activation: number): number {
  return activation >= PRIMARY_ACTIVATION ? 1 : activation >= SECONDARY_ACTIVATION ? 0.5 : 0
}

/** Monday (YYYY-MM-DD) of the week containing the given date. */
export function weekStart(iso: string): string {
  const d = new Date(iso + 'T12:00:00Z')
  const dow = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - dow)
  return d.toISOString().slice(0, 10)
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export interface MuscleVolume {
  key: string
  name: string
  group: string
  sets: number
  prevSets: number
}

/**
 * Working sets per muscle in the 7-day window [start, start+6], plus the previous 7 days for comparison.
 * Warm-ups never count. A row with sets=null counts as one set. Unknown lifts contribute nothing.
 */
export function muscleVolume(rows: VolRow[], activations: ActivationRow[], start: string): MuscleVolume[] {
  const byLift = new Map<string, ActivationRow[]>()
  for (const a of activations) {
    const list = byLift.get(a.exercise_name) ?? []
    list.push(a)
    byLift.set(a.exercise_name, list)
  }
  const end = addDays(start, 6)
  const prevStart = addDays(start, -7)
  const prevEnd = addDays(start, -1)
  const cur = new Map<string, number>()
  const prev = new Map<string, number>()
  for (const r of rows) {
    if (r.set_type === 'warmup') continue
    const inCur = r.date >= start && r.date <= end
    const inPrev = r.date >= prevStart && r.date <= prevEnd
    if (!inCur && !inPrev) continue
    const acts = byLift.get(normaliseLiftName(r.lift)) ?? byLift.get(r.lift)
    if (!acts) continue
    const n = r.sets && r.sets > 0 ? r.sets : 1
    for (const a of acts) {
      const credit = setCredit(a.activation)
      if (!credit) continue
      const m = inCur ? cur : prev
      m.set(a.muscle_key, (m.get(a.muscle_key) ?? 0) + n * credit)
    }
  }
  return MUSCLES.map(m => ({ key: m.key, name: m.name, group: m.group, sets: cur.get(m.key) ?? 0, prevSets: prev.get(m.key) ?? 0 }))
}

/** Same totals rolled up to muscle groups (chest, back, legs...). */
export function groupVolume(list: MuscleVolume[]): { group: string; sets: number; prevSets: number }[] {
  const g = new Map<string, { sets: number; prevSets: number }>()
  for (const m of list) {
    const x = g.get(m.group) ?? { sets: 0, prevSets: 0 }
    x.sets += m.sets
    x.prevSets += m.prevSets
    g.set(m.group, x)
  }
  return [...g.entries()].map(([group, v]) => ({ group, ...v })).sort((a, b) => b.sets - a.sets)
}
