import { supabase } from './supabase'

export interface FoodItem {
  name: string
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
  serving: string   // e.g. "1 bar (40 g)" or "100 g"
}

const OFF = 'https://world.openfoodfacts.org'
const FIELDS = 'product_name,brands,nutriments,serving_size,serving_quantity'

interface OffProduct {
  product_name?: string
  brands?: string
  serving_size?: string
  serving_quantity?: number | string
  nutriments?: Record<string, number | string | undefined>
}

function num(v: unknown): number { const n = Number(v); return isFinite(n) ? n : 0 }

/** Per-serving values when the label has a serving size, otherwise per 100 g. */
export function offToFood(p: OffProduct): FoodItem | null {
  const n = p.nutriments ?? {}
  const hasServing = n['energy-kcal_serving'] != null
  const kcal = num(hasServing ? n['energy-kcal_serving'] : n['energy-kcal_100g'])
  if (!kcal) return null
  const k = hasServing ? '_serving' : '_100g'
  const brand = (p.brands ?? '').split(',')[0].trim()
  const base = (p.product_name ?? '').trim() || 'Packaged food'
  return {
    name: brand && !base.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${base}` : base,
    calories: Math.round(kcal),
    protein_g: Math.round(num(n['proteins' + k])),
    carbs_g: Math.round(num(n['carbohydrates' + k])),
    fat_g: Math.round(num(n['fat' + k])),
    serving: hasServing ? (p.serving_size?.trim() || '1 serving') : '100 g',
  }
}

export async function lookupBarcode(code: string): Promise<FoodItem | null> {
  const r = await fetch(`${OFF}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`)
  if (!r.ok) return null
  const d = await r.json()
  return d?.status === 1 && d.product ? offToFood(d.product) : null
}

export async function searchFoods(q: string): Promise<FoodItem[]> {
  const r = await fetch(`${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=8&fields=${FIELDS}`)
  if (!r.ok) return []
  const d = await r.json()
  const out: FoodItem[] = []
  for (const p of (d?.products ?? []) as OffProduct[]) { const f = offToFood(p); if (f) out.push(f) }
  return out
}

export interface MealEstimate extends FoodItem { confidence: 'high' | 'medium' | 'low' }

export type EstimateResult = { ok: true; meal: MealEstimate } | { ok: false; reason: 'not_configured' | 'failed' }

export async function estimateMeal(text: string): Promise<EstimateResult> {
  try {
    const { data, error } = await supabase.functions.invoke('estimate-meal', { body: { text } })
    if (error || !data || data.error) {
      const ctx = (error as { context?: { status?: number } } | null)?.context
      return { ok: false, reason: ctx?.status === 503 || data?.error === 'not_configured' || ctx?.status === 404 ? 'not_configured' : 'failed' }
    }
    return { ok: true, meal: { name: data.name, calories: data.calories, protein_g: data.protein_g, carbs_g: data.carbs_g, fat_g: data.fat_g, serving: '1 meal', confidence: data.confidence } }
  } catch { return { ok: false, reason: 'failed' } }
}

export function isBarcode(s: string): boolean { return /^\d{8,14}$/.test(s.trim()) }
