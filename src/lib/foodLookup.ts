import { supabase } from './supabase'

export interface FoodItem {
  name: string
  calories: number
  protein_g: number
  carbs_g: number
  fat_g: number
  fiber_g?: number
  sugar_g?: number
  sodium_mg?: number
  serving: string   // e.g. "1 bar (40 g)" or "100 g"
  grams?: number    // weight the values above refer to, when known (enables the grams box)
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

function offMicros(n: Record<string, number | string | undefined>, k: string): Pick<FoodItem, 'fiber_g' | 'sugar_g' | 'sodium_mg'> {
  const out: Pick<FoodItem, 'fiber_g' | 'sugar_g' | 'sodium_mg'> = {}
  if (n['fiber' + k] != null) out.fiber_g = Math.round(num(n['fiber' + k]) * 10) / 10
  if (n['sugars' + k] != null) out.sugar_g = Math.round(num(n['sugars' + k]) * 10) / 10
  if (n['sodium' + k] != null) out.sodium_mg = Math.round(num(n['sodium' + k]) * 1000)
  return out
}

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
    ...offMicros(n, k),
    serving: hasServing ? (p.serving_size?.trim() || '1 serving') : '100 g',
    grams: hasServing ? (num(p.serving_quantity) > 0 ? num(p.serving_quantity) : undefined) : 100,
  }
}

export async function lookupBarcode(code: string): Promise<FoodItem | null> {
  const r = await fetch(`${OFF}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`)
  if (!r.ok) return null
  const d = await r.json()
  return d?.status === 1 && d.product ? offToFood(d.product) : null
}

export type SourceStatus = 'ok' | 'rate_limited' | 'failed'

/** USDA FoodData Central via the food-search edge function (branded, restaurant and generic foods). */
async function searchUsda(q: string): Promise<{ items: FoodItem[]; status: SourceStatus }> {
  try {
    const { data, error } = await supabase.functions.invoke('food-search', { body: { q } })
    if (error || !data?.foods) {
      const code = (error as { context?: { status?: number } } | null)?.context?.status
      return { items: [], status: code === 429 || data?.error === 'rate_limited' ? 'rate_limited' : 'failed' }
    }
    return { items: (data.foods as FoodItem[]).filter(f => f && f.name && f.calories > 0), status: 'ok' }
  } catch { return { items: [], status: 'failed' } }
}

async function searchOff(q: string): Promise<{ items: FoodItem[]; status: SourceStatus }> {
  try {
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), 8000)
    const r = await fetch(`${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=8&fields=${FIELDS}`, { signal: ctl.signal })
    clearTimeout(t)
    if (!r.ok) return { items: [], status: 'failed' }
    const d = await r.json()
    const out: FoodItem[] = []
    for (const p of (d?.products ?? []) as OffProduct[]) { const f = offToFood(p); if (f) out.push(f) }
    return { items: out, status: 'ok' }
  } catch { return { items: [], status: 'failed' } }
}

/** USDA results first, then Open Food Facts. Reports each source's status so the UI can say why a search came up short. */
export async function searchFoodsDetailed(q: string): Promise<{ items: FoodItem[]; usda: SourceStatus; off: SourceStatus }> {
  const [usda, off] = await Promise.all([searchUsda(q), searchOff(q)])
  const seen = new Set<string>()
  const items: FoodItem[] = []
  for (const f of [...usda.items, ...off.items]) {
    const key = `${f.name.toLowerCase()}|${f.calories}`
    if (seen.has(key)) continue
    seen.add(key); items.push(f)
  }
  return { items: items.slice(0, 12), usda: usda.status, off: off.status }
}

export async function searchFoods(q: string): Promise<FoodItem[]> {
  return (await searchFoodsDetailed(q)).items
}

export interface MealEstimate extends FoodItem { confidence: 'high' | 'medium' | 'low' }

export type EstimateResult = { ok: true; meal: MealEstimate } | { ok: false; reason: 'not_configured' | 'rate_limited' | 'signed_out' | 'too_long' | 'network' | 'failed' }

export async function estimateMeal(text: string): Promise<EstimateResult> {
  try {
    const { data, error } = await supabase.functions.invoke('estimate-meal', { body: { text } })
    if (error || !data || data.error) {
      const status = (error as { context?: { status?: number } } | null)?.context?.status
      if (status === 503 || data?.error === 'not_configured' || status === 404) return { ok: false, reason: 'not_configured' }
      if (status === 429) return { ok: false, reason: 'rate_limited' }
      if (status === 401) return { ok: false, reason: 'signed_out' }
      if (status === 400) return { ok: false, reason: 'too_long' }
      if (status == null) return { ok: false, reason: 'network' }
      return { ok: false, reason: 'failed' }
    }
    return { ok: true, meal: { name: data.name, calories: data.calories, protein_g: data.protein_g, carbs_g: data.carbs_g, fat_g: data.fat_g, ...(data.fiber_g != null ? { fiber_g: data.fiber_g } : {}), ...(data.sugar_g != null ? { sugar_g: data.sugar_g } : {}), ...(data.sodium_mg != null ? { sodium_mg: data.sodium_mg } : {}), serving: '1 meal', confidence: data.confidence } }
  } catch { return { ok: false, reason: 'failed' } }
}

export function isBarcode(s: string): boolean { return /^\d{8,14}$/.test(s.trim()) }
