export type Unit = 'lb' | 'kg'

const PLATES: Record<Unit, number[]> = { lb: [45, 35, 25, 10, 5, 2.5], kg: [25, 20, 15, 10, 5, 2.5, 1.25] }
export const BAR: Record<Unit, number> = { lb: 45, kg: 20 }

export interface PlateResult { perSide: number[]; bar: number; loaded: number; short: number }

/** Greedy plate list for one side of the bar, in the display unit. `short` = leftover that can't be made with these plates. */
export function platesFor(target: number, unit: Unit, bar: number = BAR[unit]): PlateResult {
  let side = Math.max(0, (target - bar) / 2)
  const perSide: number[] = []
  for (const p of PLATES[unit]) {
    while (side + 1e-9 >= p) { perSide.push(p); side -= p }
  }
  const loaded = bar + perSide.reduce((a, b) => a + b, 0) * 2
  return { perSide, bar, loaded, short: Math.round(Math.max(0, target - loaded) * 100) / 100 }
}

export function roundTo(v: number, unit: Unit): number {
  const step = unit === 'kg' ? 2.5 : 5
  return Math.max(0, Math.round(v / step) * step)
}

export interface WarmupSet { weight: number; reps: number }

/** Ramp to a working weight: bar x10, 50% x5, 70% x3, 85% x1. Steps equal to the bar or the working weight are dropped. */
export function warmupSets(working: number, unit: Unit): WarmupSet[] {
  const bar = BAR[unit]
  if (!(working > bar * 1.25)) return []
  const ramp: WarmupSet[] = [{ weight: bar, reps: 10 }, { weight: roundTo(working * 0.5, unit), reps: 5 }, { weight: roundTo(working * 0.7, unit), reps: 3 }, { weight: roundTo(working * 0.85, unit), reps: 1 }]
  const out: WarmupSet[] = []
  for (const s of ramp) {
    if (s.weight >= working) continue
    if (out.length && s.weight <= out[out.length - 1].weight) continue
    out.push(s)
  }
  return out
}
