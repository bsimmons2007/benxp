import type { RawActivityData } from './xp'
import { supabase } from './supabase'

export interface Micros { fiber_g?: number | null; sugar_g?: number | null; sodium_mg?: number | null }
export type MealRow = RawActivityData['mealRows'][number] & Micros

export interface UsualMeal {
  name: string
  meal_type: string
  calories: number
  protein_g: number | null
  carbs_g: number | null
  fat_g: number | null
  fiber_g?: number | null
  sugar_g?: number | null
  sodium_mg?: number | null
  count: number
  lastDate: string
}

/** Meals logged most often (same name and calories), for one-tap re-logging. */
export function usualMeals(rows: MealRow[], limit = 6): UsualMeal[] {
  const by = new Map<string, UsualMeal>()
  for (const r of rows) {
    const name = (r.name ?? '').trim()
    if (!name) continue
    const key = `${name.toLowerCase()}|${Math.round(r.calories)}`
    const cur = by.get(key)
    if (cur) {
      cur.count++
      if (r.date > cur.lastDate) { cur.lastDate = r.date; cur.meal_type = r.meal_type }
    } else {
      by.set(key, { name, meal_type: r.meal_type, calories: Math.round(r.calories), protein_g: r.protein_g, carbs_g: r.carbs_g, fat_g: r.fat_g, fiber_g: r.fiber_g, sugar_g: r.sugar_g, sodium_mg: r.sodium_mg, count: 1, lastDate: r.date })
    }
  }
  return [...by.values()].sort((a, b) => b.count - a.count || b.lastDate.localeCompare(a.lastDate)).slice(0, limit)
}

export function mealsOn(rows: MealRow[], date: string): MealRow[] {
  return rows.filter(r => r.date === date)
}

type MealInput = { name: string | null; meal_type: string; calories: number; protein_g: number | null; carbs_g: number | null; fat_g: number | null } & Micros

const MICRO_KEYS = ['fiber_g', 'sugar_g', 'sodium_mg'] as const
const hasVal = (v: unknown): v is number => typeof v === 'number' && isFinite(v)

export type MealInsertRow = { user_id: string; date: string; meal_type: string; name: string | null; calories: number; protein_g: number | null; carbs_g: number | null; fat_g: number | null } & Micros

export function mealInsert(m: MealInput, userId: string, date: string): MealInsertRow {
  const row: Record<string, unknown> = { user_id: userId, date, meal_type: m.meal_type, name: m.name, calories: Math.round(m.calories), protein_g: m.protein_g, carbs_g: m.carbs_g, fat_g: m.fat_g }
  for (const k of MICRO_KEYS) if (hasVal(m[k])) row[k] = m[k]
  return row as unknown as MealInsertRow
}

/** Insert meal rows; if the micros columns are missing (migration not run) retry once without them. */
export async function insertMeals(rows: MealInsertRow[]): Promise<{ ids: string[]; error: boolean }> {
  let res = await supabase.from('meals').insert(rows).select('id')
  if (res.error && rows.some(r => MICRO_KEYS.some(k => hasVal(r[k])))) {
    const stripped = rows.map(r => { const c: MealInsertRow = { ...r }; for (const k of MICRO_KEYS) delete c[k]; return c })
    res = await supabase.from('meals').insert(stripped).select('id')
  }
  if (res.error) return { ids: [], error: true }
  return { ids: ((res.data ?? []) as { id: string }[]).map(r => r.id), error: false }
}

export function sumMicros(items: Micros[]): Micros {
  const out: Micros = {}
  for (const k of MICRO_KEYS) {
    const vals = items.map(i => i[k]).filter(hasVal)
    if (vals.length) out[k] = Math.round(vals.reduce((a, b) => a + b, 0) * 10) / 10
  }
  return out
}

export function microText(m: Micros): string {
  const parts: string[] = []
  if (hasVal(m.fiber_g)) parts.push(`Fiber ${Math.round(m.fiber_g)}g`)
  if (hasVal(m.sugar_g)) parts.push(`Sugar ${Math.round(m.sugar_g)}g`)
  if (hasVal(m.sodium_mg)) parts.push(`Sodium ${Math.round(m.sodium_mg).toLocaleString()}mg`)
  return parts.join(' · ')
}

/** Form strings to micro fields: blank is skipped (or null when clearing an existing value on edit). */
export function microFields(v: { fiber_g: string; sugar_g: string; sodium_mg: string }, clearBlank = false): Micros {
  const out: Micros = {}
  for (const k of MICRO_KEYS) {
    const raw = v[k].trim()
    const n = parseFloat(raw)
    if (raw && isFinite(n) && n >= 0) out[k] = Math.round(n * 10) / 10
    else if (clearBlank) out[k] = null
  }
  return out
}

/** YYYY-MM-DD shifted by whole days (calendar math, no timezone drift). */
export function shiftDate(iso: string, days: number): string {
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
