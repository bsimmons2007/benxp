import { getPref, setPref } from './prefs'

export const SAVED_MEALS_KEY = 'savedMeals'
export const MAX_SAVED_MEALS = 30

export interface SavedMeal {
  id: string
  name: string
  items?: string[]
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
  fiber_g?: number
  sugar_g?: number
  sodium_mg?: number
}

export interface MealLike {
  name: string | null
  calories: number
  protein_g: number | null
  carbs_g: number | null
  fat_g: number | null
  fiber_g?: number | null
  sugar_g?: number | null
  sodium_mg?: number | null
  items?: string[]
}

const opt = (v: unknown): { v?: number } => (typeof v === 'number' && isFinite(v) && v > 0 ? { v: Math.round(v * 10) / 10 } : {})
const microsOf = (o: { fiber_g?: unknown; sugar_g?: unknown; sodium_mg?: unknown }) => ({
  ...(opt(o.fiber_g).v != null ? { fiber_g: opt(o.fiber_g).v } : {}),
  ...(opt(o.sugar_g).v != null ? { sugar_g: opt(o.sugar_g).v } : {}),
  ...(opt(o.sodium_mg).v != null ? { sodium_mg: opt(o.sodium_mg).v } : {}),
})

const num = (v: unknown): number => (typeof v === 'number' && isFinite(v) && v > 0 ? Math.round(v) : 0)

/** Defensive parse of the synced pref: drops malformed entries, enforces the cap. */
export function normalizeSaved(raw: unknown): SavedMeal[] {
  if (!Array.isArray(raw)) return []
  const out: SavedMeal[] = []
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue
    const o = r as Record<string, unknown>
    const name = typeof o.name === 'string' ? o.name.trim() : ''
    if (!name || typeof o.id !== 'string') continue
    const items = Array.isArray(o.items) ? o.items.filter((i): i is string => typeof i === 'string') : undefined
    out.push({ id: o.id, name: name.slice(0, 60), ...(items?.length ? { items } : {}), calories: num(o.calories), protein_g: num(o.protein_g), carbs_g: num(o.carbs_g), fat_g: num(o.fat_g), ...microsOf(o) })
  }
  return out.slice(0, MAX_SAVED_MEALS)
}

export type AddResult = { list: SavedMeal[]; status: 'added' | 'duplicate' | 'full' | 'invalid' }

/** Adds a meal; same name+calories is a duplicate, and the list never exceeds the cap. */
export function addSaved(list: SavedMeal[], m: MealLike, id: string): AddResult {
  const name = (m.name ?? '').trim().slice(0, 60)
  if (!name) return { list, status: 'invalid' }
  const calories = num(m.calories)
  if (list.some(s => s.name.toLowerCase() === name.toLowerCase() && s.calories === calories)) return { list, status: 'duplicate' }
  if (list.length >= MAX_SAVED_MEALS) return { list, status: 'full' }
  const items = (m.items ?? []).filter(i => typeof i === 'string').slice(0, 20)
  const s: SavedMeal = { id, name, ...(items.length ? { items } : {}), calories, protein_g: num(m.protein_g), carbs_g: num(m.carbs_g), fat_g: num(m.fat_g), ...microsOf(m) }
  return { list: [s, ...list], status: 'added' }
}

export function renameSaved(list: SavedMeal[], id: string, name: string): SavedMeal[] {
  const n = name.trim().slice(0, 60)
  if (!n) return list
  return list.map(s => (s.id === id ? { ...s, name: n } : s))
}

export function removeSaved(list: SavedMeal[], id: string): SavedMeal[] {
  return list.filter(s => s.id !== id)
}

export const loadSaved = (): SavedMeal[] => normalizeSaved(getPref<unknown>(SAVED_MEALS_KEY, []))
export const persistSaved = (list: SavedMeal[]): void => setPref(SAVED_MEALS_KEY, list)

export function newSavedId(): string {
  return `sm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

/** Protein ring math: fraction 0..1 plus whether the target is met. Null target means no ring. */
export function proteinProgress(protein: number, target: number | null | undefined): { frac: number; met: boolean } | null {
  if (!target || target <= 0) return null
  const frac = Math.max(0, Math.min(1, protein / target))
  return { frac, met: protein >= target }
}
