import { getPref, setPref } from './prefs'

// Everything is STORED in pounds and miles. These helpers only convert at the screen edge:
// toDisplay* when showing a stored value, fromDisplay* when reading what the user typed.
export type WeightUnit = 'lb' | 'kg'
export type DistanceUnit = 'mi' | 'km'

const LB_PER_KG = 2.20462262185
const KM_PER_MI = 1.609344

export function getWeightUnit(): WeightUnit { return getPref<WeightUnit>('weightUnit', 'lb') === 'kg' ? 'kg' : 'lb' }
export function getDistanceUnit(): DistanceUnit { return getPref<DistanceUnit>('distanceUnit', 'mi') === 'km' ? 'km' : 'mi' }
export function setWeightUnit(u: WeightUnit) { setPref('weightUnit', u) }
export function setDistanceUnit(u: DistanceUnit) { setPref('distanceUnit', u) }

const round = (n: number, dp: number) => { const f = 10 ** dp; return Math.round(n * f) / f }

/** stored lb -> number in the user's unit (kg to 1 dp, lb untouched) */
export function toDisplayWeight(lb: number, unit: WeightUnit = getWeightUnit()): number {
  return unit === 'kg' ? round(lb / LB_PER_KG, 1) : lb
}
/** number typed in the user's unit -> lb for storage (kept to 2 dp so kg round trips) */
export function fromDisplayWeight(v: number, unit: WeightUnit = getWeightUnit()): number {
  return unit === 'kg' ? round(v * LB_PER_KG, 2) : v
}
/** string typed by the user -> lb as a number, NaN when blank/invalid */
export function parseWeightInput(s: string, unit: WeightUnit = getWeightUnit()): number {
  const n = parseFloat(s)
  return Number.isFinite(n) ? fromDisplayWeight(n, unit) : NaN
}
/** stored lb -> "225" / "102.1" style string for an input value */
export function weightInputValue(lb: number | null | undefined, unit: WeightUnit = getWeightUnit()): string {
  if (lb == null || !Number.isFinite(Number(lb))) return ''
  return String(toDisplayWeight(Number(lb), unit))
}
/** "225 lb" or "102.1 kg" (whole numbers without decimals) */
export function fmtWeight(lb: number | null | undefined, unit: WeightUnit = getWeightUnit(), dp = 1): string {
  if (lb == null || !Number.isFinite(Number(lb))) return '-'
  const v = toDisplayWeight(Number(lb), unit)
  return `${unit === 'kg' ? round(v, Math.max(dp, 1)) : round(v, dp)} ${unit}`
}
export function weightLabel(unit: WeightUnit = getWeightUnit()): string { return unit === 'kg' ? 'kg' : 'lbs' }

export function toDisplayDistance(mi: number, unit: DistanceUnit = getDistanceUnit()): number {
  return unit === 'km' ? round(mi * KM_PER_MI, 2) : mi
}
export function fromDisplayDistance(v: number, unit: DistanceUnit = getDistanceUnit()): number {
  return unit === 'km' ? round(v / KM_PER_MI, 4) : v
}
export function fmtDistance(mi: number | null | undefined, unit: DistanceUnit = getDistanceUnit(), dp = 1): string {
  if (mi == null || !Number.isFinite(Number(mi))) return '-'
  return `${round(toDisplayDistance(Number(mi), unit), dp)} ${unit}`
}

export function distanceLabel(unit: DistanceUnit = getDistanceUnit()): string { return unit }
export function fmtPace(minPer: number): string {
  if (!isFinite(minPer) || minPer <= 0) return '-'
  let m = Math.floor(minPer), sec = Math.round((minPer - m) * 60)
  if (sec === 60) { m += 1; sec = 0 }
  return `${m}:${String(sec).padStart(2, '0')}`
}
export function paceLabel(unit: DistanceUnit = getDistanceUnit()): string { return `min/${unit}` }
export function toDisplayPace(minPerMi: number, unit: DistanceUnit = getDistanceUnit()): number {
  return unit === 'km' ? round(minPerMi / KM_PER_MI, 2) : minPerMi
}
export function fromDisplayPace(v: number, unit: DistanceUnit = getDistanceUnit()): number {
  return unit === 'km' ? round(v * KM_PER_MI, 4) : v
}
