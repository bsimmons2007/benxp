import type { RawActivityData } from './xp'

export type MealRow = RawActivityData['mealRows'][number]

export interface UsualMeal {
  name: string
  meal_type: string
  calories: number
  protein_g: number | null
  carbs_g: number | null
  fat_g: number | null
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
      by.set(key, { name, meal_type: r.meal_type, calories: Math.round(r.calories), protein_g: r.protein_g, carbs_g: r.carbs_g, fat_g: r.fat_g, count: 1, lastDate: r.date })
    }
  }
  return [...by.values()].sort((a, b) => b.count - a.count || b.lastDate.localeCompare(a.lastDate)).slice(0, limit)
}

export function mealsOn(rows: MealRow[], date: string): MealRow[] {
  return rows.filter(r => r.date === date)
}

export function mealInsert(m: { name: string | null; meal_type: string; calories: number; protein_g: number | null; carbs_g: number | null; fat_g: number | null }, userId: string, date: string) {
  return { user_id: userId, date, meal_type: m.meal_type, name: m.name, calories: Math.round(m.calories), protein_g: m.protein_g, carbs_g: m.carbs_g, fat_g: m.fat_g }
}
