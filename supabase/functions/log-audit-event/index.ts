import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'jsr:@supabase/supabase-js@2'

// Deployed with verify_jwt = true. Mirror of the live function (v2).
const ALLOWED_ACTIONS = new Set([
  'login_failed',
  'login_success',
  'password_change',
  'account_delete',
  'avatar_upload',
  'display_name_change',
])

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
  })
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      },
    })
  }

  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return json({ error: 'Unauthorized' }, 401)

  const serviceClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authErr } = await serviceClient.auth.getUser(token)
  if (authErr || !user) return json({ error: 'Unauthorized' }, 401)

  let body: { action?: string; metadata?: Record<string, unknown> }
  try { body = await req.json() } catch { return json({ error: 'Invalid JSON' }, 400) }

  const { action, metadata = {} } = body
  if (!action || !ALLOWED_ACTIONS.has(action)) {
    return json({ error: 'Invalid action' }, 400)
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const ua = req.headers.get('user-agent') ?? undefined

  const { error } = await serviceClient.from('user_audit_log').insert({
    user_id:    user.id,
    action,
    ip_address: ip ?? null,
    user_agent: ua ?? null,
    metadata:   { ...metadata, ip },
  })

  if (error) {
    console.error('audit log insert failed', error)
    return json({ ok: false }, 500)
  }

  return json({ ok: true })
})
