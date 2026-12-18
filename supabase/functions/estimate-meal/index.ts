// Estimates calories and macros for a free-text meal description. JWT verification ON; also rejects the public anon key and caps 40 estimates per user per hour.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// Signed-in users only (the public anon key also passes verify_jwt, so check the token is a real user) plus a best-effort hourly cap.
const hits = new Map<string, number[]>()
async function guard(req: Request, limitPerHour: number): Promise<Response | null> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const url = Deno.env.get('SUPABASE_URL')
  const anon = Deno.env.get('SUPABASE_ANON_KEY')
  if (!url || !anon) return json({ error: 'misconfigured' }, 500)
  if (!token) return json({ error: 'unauthorized' }, 401)
  const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: `Bearer ${token}` } })
  if (!r.ok) return json({ error: 'unauthorized' }, 401)
  const uid = String((await r.json())?.id ?? '')
  if (!uid) return json({ error: 'unauthorized' }, 401)
  const now = Date.now()
  const recent = (hits.get(uid) ?? []).filter(t => now - t < 3_600_000)
  if (recent.length >= limitPerHour) return json({ error: 'rate_limited' }, 429)
  recent.push(now); hits.set(uid, recent)
  return null
}

// Repeat descriptions are answered from memory for an hour (per instance, best effort).
const cache = new Map<string, { at: number; body: unknown }>()

const SYSTEM = `You estimate nutrition for one meal described in plain words. Reply with ONLY a JSON object:
{"name": string (short, title case), "calories": integer, "protein_g": integer, "carbs_g": integer, "fat_g": integer, "fiber_g": integer, "sugar_g": integer, "sodium_mg": integer, "confidence": "high"|"medium"|"low"}
Rules: use published menu values for chain restaurants when you know them; assume one standard serving unless a size or count is given; sum all items in the description; never refuse, give your best estimate.`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  const blocked = await guard(req, 40)
  if (blocked) return blocked
  const key = Deno.env.get('ANTHROPIC_API_KEY')
  if (!key) return json({ error: 'not_configured' }, 503)

  let text = ''
  try { text = String((await req.json())?.text ?? '').trim() } catch { return json({ error: 'bad_request' }, 400) }
  if (text.length < 2 || text.length > 300) return json({ error: 'bad_text' }, 400)

  const cacheKey = text.toLowerCase().replace(/\s+/g, ' ')
  const hit = cache.get(cacheKey)
  if (hit && Date.now() - hit.at < 3_600_000) return json(hit.body)

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-haiku-5-5',
      max_tokens: 600,
      thinking: { type: 'disabled' },
      system: SYSTEM,
      messages: [{ role: 'user', content: text }],
    }),
  })
  if (!res.ok) return json({ error: 'upstream', status: res.status }, 502)
  const data = await res.json()
  const blocks: { type?: string; text?: string }[] = Array.isArray(data?.content) ? data.content : []
  const raw: string = blocks.filter((b) => b.type === 'text').map((b) => b.text ?? '').join('\n')
  const m = raw.match(/\{[\s\S]*\}/)
  if (!m) return json({ error: 'parse', stop: data?.stop_reason ?? null, types: blocks.map((b) => b.type) }, 502)
  try {
    const o = JSON.parse(m[0])
    const int = (v: unknown) => Math.max(0, Math.round(Number(v) || 0))
    const calories = int(o.calories)
    if (!calories || calories > 5000) return json({ error: 'implausible' }, 502)
    const protein_g = int(o.protein_g), carbs_g = int(o.carbs_g), fat_g = int(o.fat_g)
    let confidence = ['high', 'medium', 'low'].includes(o.confidence) ? o.confidence : 'medium'
    let kcal = calories
    // Sanity check: calories should roughly equal 4 x protein + 4 x carbs + 9 x fat. When they disagree a lot, trust the macros and say so.
    const fromMacros = protein_g * 4 + carbs_g * 4 + fat_g * 9
    if (fromMacros > 0 && Math.abs(fromMacros - calories) / calories > 0.3) { kcal = fromMacros; confidence = 'low' }
    const body = {
      name: String(o.name ?? text).slice(0, 60),
      calories: kcal, protein_g, carbs_g, fat_g,
      fiber_g: Math.min(int(o.fiber_g), carbs_g), sugar_g: Math.min(int(o.sugar_g), carbs_g), sodium_mg: int(o.sodium_mg),
      confidence,
    }
    cache.set(cacheKey, { at: Date.now(), body })
    if (cache.size > 200) cache.delete(cache.keys().next().value as string)
    return json(body)
  } catch { return json({ error: 'parse', stop: data?.stop_reason ?? null }, 502) }
})
