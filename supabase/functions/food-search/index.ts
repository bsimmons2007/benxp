// Searches USDA FoodData Central (branded, restaurant and generic foods) and returns per-serving nutrition.
// JWT verification ON. Optional secret FDC_API_KEY (free at api.data.gov); falls back to the shared DEMO_KEY.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

interface Nutrient { nutrientId?: number; value?: number }
interface Food {
  description?: string; brandName?: string; brandOwner?: string; dataType?: string
  servingSize?: number; servingSizeUnit?: string; householdServingFullText?: string
  foodNutrients?: Nutrient[]
}

const title = (s: string) => s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase())

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  let q = ''
  try { q = String((await req.json())?.q ?? '').trim() } catch { return json({ error: 'bad_request' }, 400) }
  if (q.length < 2 || q.length > 100) return json({ error: 'bad_query' }, 400)

  const key = Deno.env.get('FDC_API_KEY') || 'DEMO_KEY'
  const url = 'https://api.nal.usda.gov/fdc/v1/foods/search?' + new URLSearchParams({
    query: q, pageSize: '12', api_key: key,
    dataType: 'Branded,Foundation,SR Legacy',
  })
  const res = await fetch(url)
  if (res.status === 429) return json({ error: 'rate_limited' }, 429)
  if (!res.ok) return json({ error: 'upstream', status: res.status }, 502)
  const data = await res.json()

  const out: Record<string, unknown>[] = []
  for (const f of (data?.foods ?? []) as Food[]) {
    const val = (id: number) => (f.foodNutrients ?? []).find(n => n.nutrientId === id)?.value
    const kcal = val(1008)
    if (!kcal) continue
    const sz = Number(f.servingSize)
    const unit = (f.servingSizeUnit ?? '').toLowerCase()
    const grams = isFinite(sz) && sz > 0 && (unit === 'g' || unit === 'grm' || unit === 'ml' || unit === 'mlt') ? sz : 0
    const factor = grams ? grams / 100 : 1
    const per = (id: number) => (val(id) ?? 0) * factor
    const brand = (f.brandName || f.brandOwner || '').trim()
    const base = title((f.description ?? '').trim()) || 'Food'
    const serving = grams
      ? (f.householdServingFullText?.trim() || `${Math.round(grams)} g`)
      : '100 g'
    out.push({
      name: (brand && !base.toLowerCase().includes(brand.toLowerCase()) ? `${title(brand)} ${base}` : base).slice(0, 80),
      calories: Math.round(kcal * factor),
      protein_g: Math.round(per(1003)),
      carbs_g: Math.round(per(1005)),
      fat_g: Math.round(per(1004)),
      fiber_g: Math.round(per(1079) * 10) / 10,
      sugar_g: Math.round((per(2000) || per(1063)) * 10) / 10,
      sodium_mg: Math.round(per(1093)),
      serving,
      grams: grams || 100,
    })
    if (out.length >= 8) break
  }
  return json({ foods: out })
})
