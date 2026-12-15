// Estimates calories and macros for a free-text meal description. JWT verification ON (signed-in users only).
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const SYSTEM = `You estimate nutrition for one meal described in plain words. Reply with ONLY a JSON object:
{"name": string (short, title case), "calories": integer, "protein_g": integer, "carbs_g": integer, "fat_g": integer, "fiber_g": integer, "sugar_g": integer, "sodium_mg": integer, "confidence": "high"|"medium"|"low"}
Rules: use published menu values for chain restaurants when you know them; assume one standard serving unless a size or count is given; sum all items in the description; never refuse, give your best estimate.`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  const key = Deno.env.get('ANTHROPIC_API_KEY')
  if (!key) return json({ error: 'not_configured' }, 503)

  let text = ''
  try { text = String((await req.json())?.text ?? '').trim() } catch { return json({ error: 'bad_request' }, 400) }
  if (text.length < 2 || text.length > 300) return json({ error: 'bad_text' }, 400)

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
    return json({
      name: String(o.name ?? text).slice(0, 60),
      calories, protein_g: int(o.protein_g), carbs_g: int(o.carbs_g), fat_g: int(o.fat_g),
      fiber_g: int(o.fiber_g), sugar_g: int(o.sugar_g), sodium_mg: int(o.sodium_mg),
      confidence: ['high', 'medium', 'low'].includes(o.confidence) ? o.confidence : 'medium',
    })
  } catch { return json({ error: 'parse', stop: data?.stop_reason ?? null }, 502) }
})
